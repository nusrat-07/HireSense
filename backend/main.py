from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError

from database import engine
from routers.auth import router as auth_router


app = FastAPI(
    title="HireSense API",
    description="Backend API for AI-Based Recruitment and CV Screening System",
    version="1.0.0"
)


# Frontend connection configuration
origins = [
    "http://localhost:5173",
    "http://localhost:5174",
    "http://localhost:5175",
    "http://127.0.0.1:5173",
    "http://127.0.0.1:5174",
    "http://127.0.0.1:5175"
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=False,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"]
)


# Authentication routes
app.include_router(auth_router)


@app.get("/")
def home():
    return {
        "message": "Welcome to HireSense Backend",
        "status": "running"
    }


@app.get("/api/health")
def health_check():
    return {
        "project": "HireSense",
        "backend": "FastAPI",
        "status": "healthy"
    }


@app.get("/api/database/health")
def database_health():
    try:
        with engine.connect() as connection:
            connection.execute(text("SELECT 1"))

        return {
            "database": "hiresense_db",
            "connection": "successful",
            "status": "healthy"
        }

    except SQLAlchemyError:
        raise HTTPException(
            status_code=503,
            detail="Database connection failed"
        )