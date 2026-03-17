import mysql.connector
from mysql.connector import pooling, Error
from .config.settings import settings
from contextlib import contextmanager
import logging

# Setup logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# Create MySQL connection pool for better performance
try:
    connection_pool = pooling.MySQLConnectionPool(
        pool_name="inventory_pool",
        pool_size=5,
        pool_reset_session=True,
        host=settings.DB_HOST,
        user=settings.DB_USER,
        password=settings.DB_PASSWORD,
        database=settings.DB_NAME,
        port=settings.DB_PORT,
        autocommit=False
    )
    logger.info("✅ Database connection pool created successfully")
except Error as e:
    logger.error(f"❌ Error creating connection pool: {e}")
    raise

@contextmanager
def get_db_connection():
    """
    Context manager for database connections
    Automatically handles commit/rollback and connection closing
    """
    connection = None
    try:
        connection = connection_pool.get_connection()
        yield connection
        connection.commit()
    except Error as e:
        if connection:
            connection.rollback()
        logger.error(f"Database error: {e}")
        raise e
    finally:
        if connection and connection.is_connected():
            connection.close()

def get_db_cursor(connection):
    """Get cursor with dictionary return type"""
    return connection.cursor(dictionary=True)

def execute_query(query: str, params: tuple = None, fetch_one: bool = False, fetch_all: bool = False):
    """
    Execute a single SQL query
    
    Args:
        query: SQL query string
        params: Query parameters tuple
        fetch_one: Return single row
        fetch_all: Return all rows
    
    Returns:
        Query result (lastrowid, single row, or all rows)
    """
    with get_db_connection() as conn:
        cursor = get_db_cursor(conn)
        try:
            cursor.execute(query, params or ())
            
            if fetch_one:
                result = cursor.fetchone()
            elif fetch_all:
                result = cursor.fetchall()
            else:
                result = cursor.lastrowid
            
            return result
        except Error as e:
            logger.error(f"Query execution error: {e}")
            raise e
        finally:
            cursor.close()

def test_connection():
    """Test database connection"""
    try:
        with get_db_connection() as conn:
            cursor = get_db_cursor(conn)
            cursor.execute("SELECT 1 as test")
            result = cursor.fetchone()
            cursor.close()
            
            if result and result['test'] == 1:
                logger.info("✅ Database connection test successful")
                return True
            return False
    except Error as e:
        logger.error(f"❌ Connection test failed: {e}")
        return False
