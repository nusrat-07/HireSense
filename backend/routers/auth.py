
import os
import secrets
from pathlib import Path

from dotenv import load_dotenv
from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from sqlalchemy.orm import Session
from sqlalchemy.exc import IntegrityError, SQLAlchemyError

from database import get_db
from models.user import User
from models.candidate import CandidateProfile
from models.recruiter import RecruiterProfile

from schemas.auth import (
    RegisterRequest,
    LoginRequest,
    AuthResponse,
    UserResponse
)

from utils.security import hash_password, verify_password
from utils.token import create_access_token, decode_access_token


load_dotenv(
    Path(__file__).resolve().parent.parent / ".env"
)

RECRUITER_ACCESS_CODE = os.getenv("RECRUITER_ACCESS_CODE")

router = APIRouter(
    prefix="/api/auth",
    tags=["Authentication"]
)

bearer_scheme = HTTPBearer(auto_error=False)

DUMMY_PASSWORD_HASH = hash_password(secrets.token_urlsafe(32))


# ==========================================
# 1. USER REGISTRATION
# ==========================================

@router.post(
    "/register",
    response_model=AuthResponse,
    status_code=status.HTTP_201_CREATED
)
def register(
    data: RegisterRequest,
    db: Session = Depends(get_db)
):

    if data.role == "recruiter":

        if not RECRUITER_ACCESS_CODE:
            raise HTTPException(
                status_code=503,
                detail="Recruiter registration is unavailable"
            )

        submitted_code = (data.access_code or "").encode("utf-8")
        expected_code = RECRUITER_ACCESS_CODE.encode("utf-8")

        if not secrets.compare_digest(
            submitted_code,
            expected_code
        ):
            raise HTTPException(
                status_code=403,
                detail="Invalid recruiter access code"
            )

    try:

        existing_user = db.query(User).filter(
            User.email == data.email
        ).first()

        if existing_user:
            raise HTTPException(
                status_code=409,
                detail="An account with this email already exists"
            )

        new_user = User(
            name=data.name,
            email=data.email,
            password_hash=hash_password(data.password),
            role=data.role
        )

        db.add(new_user)
        db.flush()

        if data.role == "candidate":

            candidate = CandidateProfile(
                user_id=new_user.user_id
            )

            db.add(candidate)

        elif data.role == "recruiter":

            recruiter = RecruiterProfile(
                user_id=new_user.user_id,
                company_name=data.company_name
            )

            db.add(recruiter)

        access_token = create_access_token(
            new_user.user_id
        )

        response = AuthResponse(
            message="Account created successfully",
            access_token=access_token,
            user=new_user
        )

        db.commit()

        return response

    except IntegrityError:

        db.rollback()

        raise HTTPException(
            status_code=409,
            detail="Account creation conflicts with existing data"
        )

    except SQLAlchemyError:

        db.rollback()

        raise HTTPException(
            status_code=500,
            detail="Unable to create account"
        )


# ==========================================
# 2. USER LOGIN
# ==========================================

@router.post(
    "/login",
    response_model=AuthResponse
)
def login(
    data: LoginRequest,
    db: Session = Depends(get_db)
):

    try:

        user = db.query(User).filter(
            User.email == data.email
        ).first()

        stored_hash = (
            user.password_hash
            if user
            else DUMMY_PASSWORD_HASH
        )

        try:
            password_valid = verify_password(
                data.password,
                stored_hash
            )
        except (ValueError, TypeError):
            password_valid = False

        if not user or not password_valid:

            raise HTTPException(
                status_code=401,
                detail="Invalid email or password",
                headers={"WWW-Authenticate": "Bearer"}
            )

        access_token = create_access_token(
            user.user_id
        )

        return AuthResponse(
            message="Login successful",
            access_token=access_token,
            user=user
        )

    except SQLAlchemyError:

        raise HTTPException(
            status_code=500,
            detail="Unable to log in"
        )


# ==========================================
# 3. JWT AUTHENTICATION
# ==========================================

def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(
        bearer_scheme
    ),
    db: Session = Depends(get_db)
):

    unauthorized = HTTPException(
        status_code=401,
        detail="Invalid or expired access token",
        headers={"WWW-Authenticate": "Bearer"}
    )

    if credentials is None:
        raise unauthorized

    user_id = decode_access_token(
        credentials.credentials
    )

    if user_id is None:
        raise unauthorized

    try:

        user = db.query(User).filter(
            User.user_id == user_id
        ).first()

    except SQLAlchemyError:

        raise HTTPException(
            status_code=503,
            detail="Database unavailable"
        )

    if user is None:
        raise unauthorized

    return user


# ==========================================
# 4. GET LOGGED-IN USER
# ==========================================

@router.get(
    "/me",
    response_model=UserResponse
)
def get_my_account(
    current_user: User = Depends(get_current_user)
):

    return current_user
