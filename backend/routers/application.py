
import json

from datetime import date

from fastapi import (
    APIRouter,
    Depends,
    HTTPException,
    status,
)

from sqlalchemy.orm import Session
from sqlalchemy.exc import (
    SQLAlchemyError,
    IntegrityError,
)

from database import get_db

from models.user import User
from models.candidate import CandidateProfile
from models.recruiter import RecruiterProfile
from models.job import Job
from models.cv import CV
from models.application import Application
from models.ai_match import AIMatchResult

from schemas.application import (
    ApplicationCreate,
    ApplicationStatusUpdate,
    ApplicationResponse,
)

from routers.auth import get_current_user


router = APIRouter(
    prefix="/api/applications",
    tags=["Application Management"],
)


# --------------------------------
# CANDIDATE AUTHORIZATION
# --------------------------------

def get_candidate(db, current_user):

    if current_user.role != "candidate":
        raise HTTPException(
            status_code=403,
            detail="Only candidates can perform this action.",
        )

    candidate = (
        db.query(CandidateProfile)
        .filter(
            CandidateProfile.user_id
            == current_user.user_id
        )
        .first()
    )

    if not candidate:
        raise HTTPException(
            status_code=404,
            detail="Candidate profile not found.",
        )

    return candidate


# --------------------------------
# RECRUITER AUTHORIZATION
# --------------------------------

def get_recruiter(db, current_user):

    if current_user.role != "recruiter":
        raise HTTPException(
            status_code=403,
            detail="Only recruiters can perform this action.",
        )

    recruiter = (
        db.query(RecruiterProfile)
        .filter(
            RecruiterProfile.user_id
            == current_user.user_id
        )
        .first()
    )

    if not recruiter:
        raise HTTPException(
            status_code=404,
            detail="Recruiter profile not found.",
        )

    return recruiter


# --------------------------------
# DECODE AI MATCH SKILLS
# --------------------------------

def decode_skills(value):

    if not value:
        return []

    try:

        if isinstance(value, str):
            value = json.loads(value)

        if not isinstance(value, list):
            return []

        return [
            skill
            for skill in value
            if isinstance(skill, str)
        ]

    except (ValueError, TypeError):

        return []


# --------------------------------
# BUILD APPLICATION RESPONSE
# --------------------------------

def build_response(application, db):

    job = db.get(
        Job,
        application.job_id,
    )

    candidate = db.get(
        CandidateProfile,
        application.candidate_id,
    )

    cv = db.get(
        CV,
        application.cv_id,
    )

    user = (
        db.get(User, candidate.user_id)
        if candidate
        else None
    )

    recruiter = (
        db.get(
            RecruiterProfile,
            job.recruiter_id,
        )
        if job
        else None
    )

    # LOAD ACTUAL AI MATCH RESULT

    ai_result = (
        db.query(AIMatchResult)
        .filter(
            AIMatchResult.application_id
            == application.application_id
        )
        .first()
    )

    return ApplicationResponse(

        application_id=application.application_id,

        job_id=application.job_id,

        candidate_id=application.candidate_id,

        cv_id=application.cv_id,

        cover_letter=application.cover_letter,

        status=application.status,

        applied_at=application.applied_at,

        updated_at=application.updated_at,

        job_title=(
            job.job_title
            if job
            else None
        ),

        company_name=(
            recruiter.company_name
            if recruiter
            else None
        ),

        job_location=(
            job.location
            if job
            else None
        ),

        candidate_name=(
            user.name
            if user
            else None
        ),

        candidate_email=(
            user.email
            if user
            else None
        ),

        candidate_phone=(
            candidate.phone
            if candidate
            else None
        ),

        cv_name=(
            cv.file_name
            if cv
            else None
        ),

        match_score=(
            float(ai_result.match_score)
            if ai_result
            and ai_result.match_score is not None
            else None
        ),

        skill_score=(
            float(ai_result.skill_score)
            if ai_result
            and ai_result.skill_score is not None
            else None
        ),

        matched_skills=(
            decode_skills(
                ai_result.matched_skills
            )
            if ai_result
            else []
        ),

        missing_skills=(
            decode_skills(
                ai_result.missing_skills
            )
            if ai_result
            else []
        ),
    )


# --------------------------------
# FIND APPLICATION
# --------------------------------

def find_application(
    application_id,
    db,
    lock=False,
):

    query = (
        db.query(Application)
        .filter(
            Application.application_id
            == application_id
        )
    )

    if lock:
        query = query.with_for_update()

    application = query.first()

    if not application:
        raise HTTPException(
            status_code=404,
            detail="Application not found.",
        )

    return application


# --------------------------------
# VERIFY APPLICATION ACCESS
# --------------------------------

def verify_access(
    application,
    current_user,
    db,
):

    if current_user.role == "candidate":

        candidate = get_candidate(
            db,
            current_user,
        )

        if (
            application.candidate_id
            != candidate.candidate_id
        ):
            raise HTTPException(
                status_code=404,
                detail="Application not found.",
            )

    elif current_user.role == "recruiter":

        recruiter = get_recruiter(
            db,
            current_user,
        )

        job = db.get(
            Job,
            application.job_id,
        )

        if (
            not job
            or job.recruiter_id
            != recruiter.recruiter_id
        ):
            raise HTTPException(
                status_code=404,
                detail="Application not found.",
            )

    else:
        raise HTTPException(
            status_code=403,
            detail="Access denied.",
        )


# --------------------------------
# APPLY FOR JOB
# --------------------------------

@router.post(
    "",
    response_model=ApplicationResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_application(
    payload: ApplicationCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(
        get_current_user
    ),
):

    try:

        candidate = get_candidate(
            db,
            current_user,
        )

        job = (
            db.query(Job)
            .filter(
                Job.job_id == payload.job_id
            )
            .with_for_update()
            .first()
        )

        if not job:
            raise HTTPException(
                status_code=404,
                detail="Job not found.",
            )

        if job.status != "active":
            raise HTTPException(
                status_code=400,
                detail="This job is not accepting applications.",
            )

        if (
            job.deadline
            and job.deadline < date.today()
        ):
            raise HTTPException(
                status_code=400,
                detail="Application deadline has passed.",
            )

        cv = (
            db.query(CV)
            .filter(
                CV.cv_id == payload.cv_id,

                CV.candidate_id
                == candidate.candidate_id,
            )
            .first()
        )

        if not cv:
            raise HTTPException(
                status_code=404,
                detail="CV not found.",
            )

        if cv.parsing_status != "completed":
            raise HTTPException(
                status_code=400,
                detail="CV parsing must be completed before applying.",
            )

        existing = (
            db.query(Application)
            .filter(
                Application.job_id
                == payload.job_id,

                Application.candidate_id
                == candidate.candidate_id,
            )
            .with_for_update()
            .first()
        )

        if existing:
            raise HTTPException(
                status_code=409,
                detail="You have already applied for this job.",
            )

        application = Application(

            job_id=payload.job_id,

            candidate_id=candidate.candidate_id,

            cv_id=payload.cv_id,

            cover_letter=payload.cover_letter,

            status="applied",
        )

        db.add(application)

        db.flush()

        db.refresh(application)

        response = build_response(
            application,
            db,
        )

        db.commit()

        return response

    except HTTPException:

        db.rollback()

        raise

    except IntegrityError:

        db.rollback()

        raise HTTPException(
            status_code=409,
            detail="Application conflicts with existing data.",
        )

    except SQLAlchemyError:

        db.rollback()

        raise HTTPException(
            status_code=500,
            detail="Unable to submit application.",
        )


# --------------------------------
# CANDIDATE APPLICATION HISTORY
# --------------------------------

@router.get(
    "/my-applications",
    response_model=list[ApplicationResponse],
)
def get_my_applications(
    db: Session = Depends(get_db),
    current_user: User = Depends(
        get_current_user
    ),
):

    candidate = get_candidate(
        db,
        current_user,
    )

    applications = (
        db.query(Application)
        .filter(
            Application.candidate_id
            == candidate.candidate_id
        )
        .order_by(
            Application.applied_at.desc(),
            Application.application_id.desc(),
        )
        .all()
    )

    return [
        build_response(application, db)
        for application in applications
    ]


# --------------------------------
# RECRUITER APPLICANT LIST
# --------------------------------

@router.get(
    "/recruiter",
    response_model=list[ApplicationResponse],
)
def get_recruiter_applications(
    job_id: int | None = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(
        get_current_user
    ),
):

    recruiter = get_recruiter(
        db,
        current_user,
    )

    query = (
        db.query(Application)
        .join(
            Job,
            Application.job_id == Job.job_id,
        )
        .filter(
            Job.recruiter_id
            == recruiter.recruiter_id
        )
    )

    if job_id is not None:

        job = (
            db.query(Job)
            .filter(
                Job.job_id == job_id,

                Job.recruiter_id
                == recruiter.recruiter_id,
            )
            .first()
        )

        if not job:
            raise HTTPException(
                status_code=404,
                detail="Job not found.",
            )

        query = query.filter(
            Application.job_id == job_id
        )

    applications = (
        query.order_by(
            Application.applied_at.desc(),
            Application.application_id.desc(),
        )
        .all()
    )

    return [
        build_response(application, db)
        for application in applications
    ]


# --------------------------------
# APPLICATION DETAILS
# --------------------------------

@router.get(
    "/{application_id}",
    response_model=ApplicationResponse,
)
def get_application_details(
    application_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(
        get_current_user
    ),
):

    application = find_application(
        application_id,
        db,
    )

    verify_access(
        application,
        current_user,
        db,
    )

    return build_response(
        application,
        db,
    )


# --------------------------------
# RECRUITER UPDATE STATUS
# --------------------------------

@router.patch(
    "/{application_id}/status",
    response_model=ApplicationResponse,
)
def update_application_status(
    application_id: int,
    payload: ApplicationStatusUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(
        get_current_user
    ),
):

    try:

        get_recruiter(
            db,
            current_user,
        )

        application = find_application(
            application_id,
            db,
            lock=True,
        )

        verify_access(
            application,
            current_user,
            db,
        )

        allowed_transitions = {

            "applied": {
                "under_review",
                "shortlisted",
                "rejected",
            },

            "under_review": {
                "shortlisted",
                "rejected",
            },

            "shortlisted": {
                "under_review",
                "selected",
                "rejected",
            },

            "interview_scheduled": {
                "selected",
                "rejected",
            },

            "selected": set(),

            "rejected": set(),

            "withdrawn": set(),
        }

        current_status = application.status

        new_status = payload.status

        if current_status == new_status:

            return build_response(
                application,
                db,
            )

        if new_status not in (
            allowed_transitions.get(
                current_status,
                set(),
            )
        ):
            raise HTTPException(
                status_code=400,
                detail=(
                    f"Cannot change status from "
                    f"{current_status} to {new_status}."
                ),
            )

        if new_status in {"selected", "rejected"}:

            from models.interview import Interview

            active_interview = (
                db.query(Interview)
                .filter(
                    Interview.application_id
                    == application.application_id,

                    Interview.status.in_([
                        "scheduled",
                        "rescheduled",
                    ]),
                )
                .with_for_update()
                .first()
            )

            if active_interview:
                raise HTTPException(
                    status_code=409,
                    detail=(
                        "Finish or cancel the active interview "
                        "before making a final hiring decision."
                    ),
                )

        application.status = new_status

        db.flush()

        db.refresh(application)

        response = build_response(
            application,
            db,
        )

        db.commit()

        return response

    except HTTPException:

        db.rollback()

        raise

    except SQLAlchemyError:

        db.rollback()

        raise HTTPException(
            status_code=500,
            detail="Unable to update application status.",
        )


# --------------------------------
# CANDIDATE WITHDRAW APPLICATION
# --------------------------------

@router.patch(
    "/{application_id}/withdraw",
    response_model=ApplicationResponse,
)
def withdraw_application(
    application_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(
        get_current_user
    ),
):

    try:

        get_candidate(
            db,
            current_user,
        )

        application = find_application(
            application_id,
            db,
            lock=True,
        )

        verify_access(
            application,
            current_user,
            db,
        )

        if application.status not in {
            "applied",
            "under_review",
            "shortlisted",
        }:
            raise HTTPException(
                status_code=400,
                detail="This application cannot be withdrawn at its current stage.",
            )

        application.status = "withdrawn"

        db.flush()

        db.refresh(application)

        response = build_response(
            application,
            db,
        )

        db.commit()

        return response

    except HTTPException:

        db.rollback()

        raise

    except SQLAlchemyError:

        db.rollback()

        raise HTTPException(
            status_code=500,
            detail="Unable to withdraw application.",
        )
