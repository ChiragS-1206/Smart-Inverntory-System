import mysql.connector
from mysql.connector import pooling, Error
from .config.settings import settings
from contextlib import contextmanager
import logging

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# ==================== CONNECTION POOL ====================

try:
    connection_pool = pooling.MySQLConnectionPool(
        pool_name="inventory_pool",
        pool_size=10,               # increased from 5 for better concurrency
        pool_reset_session=True,
        host=settings.DB_HOST,
        user=settings.DB_USER,
        password=settings.DB_PASSWORD,
        database=settings.DB_NAME,
        port=settings.DB_PORT,
        autocommit=False,
        charset="utf8mb4",          # proper unicode support
        collation="utf8mb4_unicode_ci"
    )
    logger.info("✅ Database connection pool created successfully")
except Error as e:
    logger.error(f"❌ Error creating connection pool: {e}")
    raise

# ==================== CONNECTION CONTEXT MANAGER ====================

@contextmanager
def get_db_connection():
    """
    Context manager for database connections.
    Automatically handles commit/rollback and connection release.
    """
    connection = None
    try:
        connection = connection_pool.get_connection()
        yield connection
        connection.commit()
    except Error as e:
        if connection:
            try:
                connection.rollback()
            except Error:
                pass
        logger.error(f"Database error: {e}")
        raise
    finally:
        if connection and connection.is_connected():
            connection.close()


def get_db_cursor(connection):
    """Get cursor with dictionary return type"""
    return connection.cursor(dictionary=True)


# ==================== QUERY EXECUTOR ====================

def execute_query(
    query: str,
    params: tuple = None,
    fetch_one: bool = False,
    fetch_all: bool = False
):
    """
    Execute a single SQL query safely.

    Args:
        query:      SQL query string with %s placeholders
        params:     Query parameters tuple (optional)
        fetch_one:  Return single row as dict
        fetch_all:  Return all rows as list of dicts

    Returns:
        - fetch_one=True  → dict or None
        - fetch_all=True  → list of dicts
        - otherwise       → lastrowid (int) for INSERT, rowcount for UPDATE/DELETE
    """
    with get_db_connection() as conn:
        cursor = get_db_cursor(conn)
        try:
            cursor.execute(query, params or ())

            if fetch_one:
                return cursor.fetchone()
            elif fetch_all:
                return cursor.fetchall()
            else:
                return cursor.lastrowid

        except Error as e:
            logger.error(f"Query execution error: {e}\nQuery: {query}\nParams: {params}")
            raise
        finally:
            cursor.close()


# ==================== HEALTH CHECK ====================

def test_connection() -> bool:
    """Test database connection — returns True if healthy"""
    try:
        with get_db_connection() as conn:
            cursor = get_db_cursor(conn)
            cursor.execute("SELECT 1 AS test")
            result = cursor.fetchone()
            cursor.close()
            return bool(result and result.get("test") == 1)
    except Error as e:
        logger.error(f"❌ Connection test failed: {e}")
        return False