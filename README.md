# HireSense

## An AI-Based Recruitment and CV Screening System

HireSense is a web-based recruitment platform that connects
candidates and recruiters through a centralized hiring system.

## Features

### Candidate
- Registration and login
- Candidate profile management
- Job browsing and applications
- PDF and DOCX CV upload
- Automated CV parsing
- Application status tracking
- Interview schedule viewing

### Recruiter
- Registration and login
- Recruitment dashboard
- Job posting and management
- Applicant review
- AI-based CV screening
- Skill gap analysis
- Candidate shortlisting
- Interview scheduling and rescheduling
- Interview feedback and hiring decisions

## Technology Stack

- Frontend: React.js, Vite, JavaScript, CSS
- Backend: Python, FastAPI, SQLAlchemy
- Database: MySQL-compatible MariaDB
- Authentication: JWT and Argon2
- AI: Scikit-learn, TF-IDF and Cosine Similarity

## AI Matching

Final Match Score = 70% Skill Score + 30% Text Similarity

When required skills are unavailable, text similarity
is used as the matching score.

The AI score supports recruiter decisions rather than
automatically selecting or rejecting candidates.

## Installation

### Clone Repository

    git clone -b latest-integrated https://github.com/nusrat-07/HireSense.git
    cd HireSense

### Database Setup

Start MySQL from XAMPP.

Create the hiresense_db database and import:

    backend/database/hiresense_db.sql

Create a dedicated database user with appropriate permissions.

### Backend Setup

    cd backend
    python -m venv venv
    .\venv\Scripts\Activate.ps1
    python -m pip install -r requirements.txt
    Copy-Item .env.example .env

Configure database credentials and a secure JWT secret
of at least 64 characters in the .env file.

    python -m uvicorn main:app --reload --port 8001

API documentation: http://127.0.0.1:8001/docs

### Frontend Setup

Open another terminal in the project root.

    npm install
    npm run dev -- --port 5175

Application: http://localhost:5175

## Security

- Password hashing
- JWT authentication
- Role-based authorization
- Protected API endpoints
- Resource ownership validation
- Environment-based secret management

## Future Enhancements

- Email-based password recovery
- Automated interview notifications
- Recruiter identity verification
- Video meeting integration
- Advanced semantic CV matching
- Production deployment

## Academic Project

Group 4

HireSense - Where Talent Meets Opportunity.
