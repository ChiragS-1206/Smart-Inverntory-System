from fastapi import APIRouter, HTTPException, Depends, status
from fastapi.security import OAuth2PasswordBearer
import bcrypt
from jose import JWTError, jwt
from datetime import datetime, timedelta
from typing import Optional

from ..models.user import UserRegister, UserLogin, User, Token, TokenData
from ..database import execute_query
from ..config.settings import settings

router = APIRouter()

# OAuth2 token scheme
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="api/auth/login")

# ==================== PASSWORD FUNCTIONS ====================

def hash_password(password: str) -> str:
    """Hash password using bcrypt directly"""
    # Convert password to bytes and hash it
    password_bytes = password.encode('utf-8')
    salt = bcrypt.gensalt()
    hashed = bcrypt.hashpw(password_bytes, salt)
    return hashed.decode('utf-8')

def verify_password(plain_password: str, hashed_password: str) -> bool:
    """Verify password against hash"""
    password_bytes = plain_password.encode('utf-8')
    hashed_bytes = hashed_password.encode('utf-8')
    return bcrypt.checkpw(password_bytes, hashed_bytes)

# ==================== JWT TOKEN FUNCTIONS ====================

def create_access_token(data: dict, expires_delta: Optional[timedelta] = None):
    """Create JWT access token"""
    to_encode = data.copy()
    
    if expires_delta:
        expire = datetime.utcnow() + expires_delta
    else:
        expire = datetime.utcnow() + timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    
    to_encode.update({"exp": expire})
    encoded_jwt = jwt.encode(to_encode, settings.SECRET_KEY, algorithm=settings.ALGORITHM)
    return encoded_jwt

async def get_current_user(token: str = Depends(oauth2_scheme)) -> User:
    """Get current authenticated user from JWT token"""
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )
    
    try:
        # Decode JWT token
        payload = jwt.decode(token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM])
        email: str = payload.get("sub")
        user_id: int = payload.get("user_id")
        
        if email is None or user_id is None:
            raise credentials_exception
        
        token_data = TokenData(email=email, user_id=user_id)
    
    except JWTError:
        raise credentials_exception
    
    # Get user from database
    query = "SELECT id, shop_name, owner_name, email, location, created_at FROM users WHERE id = %s"
    user_data = execute_query(query, (token_data.user_id,), fetch_one=True)
    
    if user_data is None:
        raise credentials_exception
    
    return User(**user_data)

# ==================== API ROUTES ====================

@router.post("/register", response_model=dict)
async def register(user: UserRegister):
    """
    Register new user/shop owner
    
    - Creates new user account
    - Hashes password securely
    - Returns success message
    """
    # Check if email already exists
    check_query = "SELECT id FROM users WHERE email = %s"
    existing_user = execute_query(check_query, (user.email,), fetch_one=True)
    
    if existing_user:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Email already registered"
        )
    
    # Hash password
    hashed_password = hash_password(user.password)
    
    # Insert new user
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
async def login(user: UserLogin):
    """
    Login user and return JWT token
    
    - Validates email and password
    - Returns JWT access token
    - Token valid for 24 hours (1440 minutes)
    """
    # Get user from database
    query = "SELECT * FROM users WHERE email = %s"
    user_data = execute_query(query, (user.email,), fetch_one=True)
    
    # Verify user exists and password is correct
    if not user_data or not verify_password(user.password, user_data['password_hash']):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password"
        )
    
    # Create access token
    access_token = create_access_token(
        data={"sub": user.email, "user_id": user_data['id']}
    )
    
    # Remove password_hash from response
    user_data.pop('password_hash')
    
    return Token(
        access_token=access_token,
        token_type="bearer",
        user=User(**user_data)
    )

@router.get("/me", response_model=User)
async def get_current_user_info(current_user: User = Depends(get_current_user)):
    """
    Get current logged-in user information
    
    - Requires valid JWT token
    - Returns user profile
    """
    return current_user

@router.post("/logout", response_model=dict)
async def logout():
    """
    Logout user (client-side token removal)
    
    - JWT tokens are stateless
    - Client should delete token after this call
    """
    return {
        "success": True,
        "message": "Logged out successfully. Please delete your token."
    }
