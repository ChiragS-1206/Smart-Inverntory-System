from fastapi import APIRouter, HTTPException, Depends, status, Request
from fastapi.security import OAuth2PasswordBearer
import bcrypt
from jose import JWTError, jwt
from datetime import datetime, timedelta
from typing import Optional
from collections import defaultdict
import time

from ..models.user import UserRegister, UserLogin, User, Token, TokenData
from ..database import execute_query
from ..config.settings import settings

router = APIRouter()

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="api/auth/login")

# ==================== SIMPLE IN-MEMORY RATE LIMITER ====================
# For production, replace with Redis-based rate limiting

_login_attempts: dict = defaultdict(list)
MAX_ATTEMPTS = 5
WINDOW_SECONDS = 300  # 5 minutes


def check_rate_limit(ip: str):
    """Block IP if too many failed login attempts in the time window"""
    now = time.time()
    attempts = _login_attempts[ip]

    # Remove attempts outside the window
    _login_attempts[ip] = [t for t in attempts if now - t < WINDOW_SECONDS]

    if len(_login_attempts[ip]) >= MAX_ATTEMPTS:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=f"Too many login attempts. Please try again in {WINDOW_SECONDS // 60} minutes."
        )


def record_failed_attempt(ip: str):
    _login_attempts[ip].append(time.time())


def clear_attempts(ip: str):
    _login_attempts.pop(ip, None)


# ==================== PASSWORD FUNCTIONS ====================

def hash_password(password: str) -> str:
    """Hash password using bcrypt"""
    password_bytes = password.encode("utf-8")
    salt = bcrypt.gensalt(rounds=12)  # increased rounds for better security
    hashed = bcrypt.hashpw(password_bytes, salt)
    return hashed.decode("utf-8")


def verify_password(plain_password: str, hashed_password: str) -> bool:
    """Verify password against bcrypt hash"""
    return bcrypt.checkpw(
        plain_password.encode("utf-8"),
        hashed_password.encode("utf-8")
    )


# ==================== JWT TOKEN FUNCTIONS ====================

def create_access_token(data: dict, expires_delta: Optional[timedelta] = None) -> str:
    """Create a signed JWT access token"""
    to_encode = data.copy()
    expire = datetime.utcnow() + (
        expires_delta or timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    )
    to_encode.update({"exp": expire, "iat": datetime.utcnow()})
    return jwt.encode(to_encode, settings.SECRET_KEY, algorithm=settings.ALGORITHM)


async def get_current_user(token: str = Depends(oauth2_scheme)) -> User:
    """Validate JWT token and return the authenticated user"""
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )

    try:
        payload = jwt.decode(
            token,
            settings.SECRET_KEY,
            algorithms=[settings.ALGORITHM]
        )
        email: str = payload.get("sub")
        user_id: int = payload.get("user_id")

        if email is None or user_id is None:
            raise credentials_exception

        token_data = TokenData(email=email, user_id=user_id)

    except JWTError:
        raise credentials_exception

    query = """
        SELECT id, shop_name, owner_name, email, location, created_at
        FROM users WHERE id = %s
    """
    user_data = execute_query(query, (token_data.user_id,), fetch_one=True)

    if user_data is None:
        raise credentials_exception

    return User(**user_data)


# ==================== AUTH ROUTES ====================

@router.post("/register", response_model=dict, status_code=status.HTTP_201_CREATED)
async def register(user: UserRegister):
    """
    Register a new shop owner account.
    - Email must be unique
    - Password must be 8+ chars with uppercase, digit, and special character
    """
    # Check duplicate email
    existing = execute_query(
        "SELECT id FROM users WHERE email = %s",
        (user.email,),
        fetch_one=True
    )
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="An account with this email already exists"
        )

    hashed_password = hash_password(user.password)

    insert_query = """
        INSERT INTO users (shop_name, owner_name, email, password_hash, location)
        VALUES (%s, %s, %s, %s, %s)
    """

    try:
        user_id = execute_query(
            insert_query,
            (user.shop_name, user.owner_name, user.email, hashed_password, user.location)
        )
        return {
            "success": True,
            "message": "Registration successful! Please login.",
            "user_id": user_id
        }

    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Registration failed: {str(e)}"
        )


@router.post("/login", response_model=Token)
async def login(user: UserLogin, request: Request):
    """
    Login and receive a JWT access token.
    - Rate limited to 5 attempts per 5 minutes per IP
    - Token valid for 24 hours
    """
    client_ip = request.client.host
    check_rate_limit(client_ip)

    user_data = execute_query(
        "SELECT * FROM users WHERE email = %s",
        (user.email,),
        fetch_one=True
    )

    if not user_data or not verify_password(user.password, user_data["password_hash"]):
        record_failed_attempt(client_ip)
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password"
        )

    # Successful login — clear failed attempts
    clear_attempts(client_ip)

    access_token = create_access_token(
        data={"sub": user.email, "user_id": user_data["id"]}
    )

    user_data.pop("password_hash")

    return Token(
        access_token=access_token,
        token_type="bearer",
        user=User(**user_data)
    )


@router.get("/me", response_model=User)
async def get_current_user_info(current_user: User = Depends(get_current_user)):
    """Get the currently authenticated user's profile"""
    return current_user


@router.post("/logout", response_model=dict)
async def logout():
    """
    Logout endpoint.
    NOTE: JWT tokens are stateless — this endpoint signals the client
    to delete its stored token. For true server-side invalidation,
    implement a Redis token blacklist.
    """
    return {
        "success": True,
        "message": "Logged out successfully. Please delete your token on the client."
    }