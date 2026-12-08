from fastapi import (
    FastAPI,
    Depends,
    HTTPException,
)

from fastapi.middleware.cors import CORSMiddleware

from sqlalchemy import text
from sqlalchemy.orm import Session
from sqlalchemy.exc import SQLAlchemyError

from database import get_db

from routers.auth import router as auth_router
from routers.candidate import router as candidate_router
from routers.job import router as job_router
from routers.cv import router as cv_router
from routers.application import router as application_router
from routers.ai_match import router as ai_match_router
from routers.interview import router as interview_router


app = FastAPI(
    title="HireSense API",
    description="Backend API for HireSense AI Recruitment Platform",
    version="1.0.0",
)


origins = [
    "http://localhost:5173",
    "http://localhost:5174",
    "http://localhost:5175",
    "http://127.0.0.1:5173",
    "http://127.0.0.1:5174",
    "http://127.0.0.1:5175",
]


app.add_middleware(
    CORSMiddleware,

    allow_origins=origins,

    allow_credentials=False,

    allow_methods=[
        "GET",
        "POST",
        "PUT",
        "PATCH",
        "DELETE",
        "OPTIONS",
    ],

    allow_headers=[
        "Authorization",
        "Content-Type",
    ],

    expose_headers=[
        "Content-Disposition",
    ],
)


app.include_router(auth_router)

app.include_router(candidate_router)

app.include_router(job_router)

app.include_router(cv_router)

app.include_router(application_router)

app.include_router(ai_match_router)

app.include_router(interview_router)


@app.get("/")
def root():

    return {
        "message": "Welcome to HireSense API",
        "version": "1.0.0",
    }


@app.get("/api/health")
def health_check():

    return {
        "status": "healthy",
        "message": "HireSense backend is running",
    }


@app.get("/api/database/health")
def database_health(
    db: Session = Depends(get_db),
):

    try:

        db.execute(text("SELECT 1"))

        return {
            "status": "connected",
            "database": "hiresense_db",
        }

    except SQLAlchemyError:

        raise HTTPException(
            status_code=503,
            detail="Database connection failed.",
        )