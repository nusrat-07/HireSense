
from datetime import datetime, timezone, timedelta

from fastapi import (
    APIRouter,
    Depends,
    HTTPException,
)

from sqlalchemy.orm import Session
from sqlalchemy.exc import SQLAlchemyError

from database import get_db

from models.user import User
from models.candidate import CandidateProfile
from models.recruiter import RecruiterProfile
from models.application import Application
from models.job import Job
from models.interview import Interview

from schemas.interview import (
    InterviewCreate,
    InterviewUpdate,
    InterviewFeedback,
    InterviewResponse,
)

from routers.auth import get_current_user

from routers.application import (
    get_candidate,
    get_recruiter,
    find_application,
    verify_access,
)


router = APIRouter(
    prefix="/api/interviews",
    tags=["Interview Management"],
)

LOCAL_TIMEZONE = timezone(timedelta(hours=6))

ACTIVE_STATUSES = {
    "scheduled",
    "rescheduled",
}


# --------------------------------
# VALIDATE INTERVIEW TIME
# --------------------------------

def validate_schedule(payload):

    scheduled_at = datetime.combine(
        payload.interview_date,
        payload.interview_time,
    ).replace(tzinfo=LOCAL_TIMEZONE)

    if scheduled_at <= datetime.now(LOCAL_TIMEZONE):

        raise HTTPException(
            status_code=400,
            detail="Interview must be scheduled in the future.",
        )


# --------------------------------
# BUILD RESPONSE
# --------------------------------

def build_response(interview, db, current_user):

    application = db.get(
        Application,
        interview.application_id,
    )

    candidate = db.get(
        CandidateProfile,
        application.candidate_id,
    )

    user = (
        db.get(User, candidate.user_id)
        if candidate else None
    )

    job = db.get(
        Job,
        application.job_id,
    )

    recruiter = (
        db.get(RecruiterProfile, job.recruiter_id)
        if job else None
    )

    return InterviewResponse(

        interview_id=interview.interview_id,

        application_id=interview.application_id,

        interview_date=interview.interview_date,

        interview_time=interview.interview_time,

        duration_minutes=interview.duration_minutes,

        interview_mode=interview.interview_mode,

        interview_round=interview.interview_round,

        meeting_link=interview.meeting_link,

        location=interview.location,

        instructions=interview.instructions,

        status=interview.status,

        feedback=(
            interview.feedback
            if current_user.role == "recruiter"
            else None
        ),

        rating=(
            interview.rating
            if current_user.role == "recruiter"
            else None
        ),

        candidate_name=user.name if user else None,

        candidate_email=user.email if user else None,

        job_title=job.job_title if job else None,

        company_name=(
            recruiter.company_name
            if recruiter else None
        ),

        created_at=interview.created_at,

        updated_at=interview.updated_at,
    )


# --------------------------------
# FIND INTERVIEW
# --------------------------------

def find_interview(interview_id, db):

    interview = db.get(
        Interview,
        interview_id,
    )

    if not interview:

        raise HTTPException(
            status_code=404,
            detail="Interview not found.",
        )

    return interview


# --------------------------------
# VERIFY INTERVIEW ACCESS
# --------------------------------

def get_owned_interview(
    interview_id,
    db,
    current_user,
    lock=False,
):

    interview = find_interview(
        interview_id,
        db,
    )

    application = find_application(
        interview.application_id,
        db,
        lock=lock,
    )

    verify_access(
        application,
        current_user,
        db,
    )

    if lock:

        interview = (
            db.query(Interview)
            .filter(
                Interview.interview_id == interview_id
            )
            .populate_existing()
            .with_for_update()
            .first()
        )

    return interview, application


# --------------------------------
# SCHEDULE INTERVIEW
# --------------------------------

@router.post(
    "",
    response_model=InterviewResponse,
    status_code=201,
)
def schedule_interview(
    payload: InterviewCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):

    try:

        get_recruiter(db, current_user)

        application = find_application(
            payload.application_id,
            db,
            lock=True,
        )

        verify_access(
            application,
            current_user,
            db,
        )

        if application.status not in {
            "shortlisted",
            "interview_scheduled",
        }:

            raise HTTPException(
                status_code=400,
                detail="Candidate must be shortlisted first.",
            )

        validate_schedule(payload)

        existing = (
            db.query(Interview)
            .filter(
                Interview.application_id
                == payload.application_id,

                Interview.status.in_(
                    ACTIVE_STATUSES
                ),
            )
            .with_for_update()
            .first()
        )

        if existing:

            raise HTTPException(
                status_code=409,
                detail="An active interview already exists.",
            )

        completed_round = (
            db.query(Interview)
            .filter(
                Interview.application_id
                == payload.application_id,

                Interview.interview_round
                == payload.interview_round,

                Interview.status == "completed",
            )
            .first()
        )

        if completed_round:

            raise HTTPException(
                status_code=409,
                detail="This interview round is already completed.",
            )

        interview = Interview(

            **payload.model_dump(),

            status="scheduled",
        )

        db.add(interview)

        application.status = "interview_scheduled"

        db.flush()

        db.refresh(interview)

        response = build_response(
            interview,
            db,
            current_user,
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
            detail="Unable to schedule interview.",
        )


# --------------------------------
# CANDIDATE INTERVIEW LIST
# --------------------------------

@router.get(
    "/my-interviews",
    response_model=list[InterviewResponse],
)
def get_my_interviews(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):

    candidate = get_candidate(
        db,
        current_user,
    )

    interviews = (
        db.query(Interview)
        .join(
            Application,
            Interview.application_id
            == Application.application_id,
        )
        .filter(
            Application.candidate_id
            == candidate.candidate_id,
        )
        .order_by(
            Interview.interview_date.desc(),
            Interview.interview_time.desc(),
        )
        .all()
    )

    return [
        build_response(item, db, current_user)
        for item in interviews
    ]


# --------------------------------
# RECRUITER INTERVIEW LIST
# --------------------------------

@router.get(
    "/recruiter",
    response_model=list[InterviewResponse],
)
def get_recruiter_interviews(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):

    recruiter = get_recruiter(
        db,
        current_user,
    )

    interviews = (
        db.query(Interview)
        .join(
            Application,
            Interview.application_id
            == Application.application_id,
        )
        .join(
            Job,
            Application.job_id == Job.job_id,
        )
        .filter(
            Job.recruiter_id
            == recruiter.recruiter_id,
        )
        .order_by(
            Interview.interview_date.desc(),
            Interview.interview_time.desc(),
        )
        .all()
    )

    return [
        build_response(item, db, current_user)
        for item in interviews
    ]


# --------------------------------
# INTERVIEW DETAILS
# --------------------------------

@router.get(
    "/{interview_id}",
    response_model=InterviewResponse,
)
def get_interview_details(
    interview_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):

    interview, application = get_owned_interview(
        interview_id,
        db,
        current_user,
    )

    return build_response(
        interview,
        db,
        current_user,
    )


# --------------------------------
# RESCHEDULE INTERVIEW
# --------------------------------

@router.put(
    "/{interview_id}",
    response_model=InterviewResponse,
)
def reschedule_interview(
    interview_id: int,
    payload: InterviewUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):

    try:

        get_recruiter(db, current_user)

        interview, application = get_owned_interview(
            interview_id,
            db,
            current_user,
            lock=True,
        )

        if (
            interview.status not in ACTIVE_STATUSES
            or application.status != "interview_scheduled"
        ):

            raise HTTPException(
                status_code=400,
                detail="This interview cannot be rescheduled.",
            )

        validate_schedule(payload)

        for key, value in payload.model_dump().items():

            setattr(
                interview,
                key,
                value,
            )

        interview.status = "rescheduled"

        db.flush()

        db.refresh(interview)

        response = build_response(
            interview,
            db,
            current_user,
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
            detail="Unable to reschedule interview.",
        )


# --------------------------------
# CANCEL INTERVIEW
# --------------------------------

@router.patch(
    "/{interview_id}/cancel",
    response_model=InterviewResponse,
)
def cancel_interview(
    interview_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):

    try:

        get_recruiter(db, current_user)

        interview, application = get_owned_interview(
            interview_id,
            db,
            current_user,
            lock=True,
        )

        if interview.status not in ACTIVE_STATUSES:

            raise HTTPException(
                status_code=400,
                detail="This interview cannot be cancelled.",
            )

        interview.status = "cancelled"

        if application.status == "interview_scheduled":

            application.status = "shortlisted"

        db.flush()

        db.refresh(interview)

        response = build_response(
            interview,
            db,
            current_user,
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
            detail="Unable to cancel interview.",
        )


# --------------------------------
# COMPLETE INTERVIEW AND FEEDBACK
# --------------------------------

@router.patch(
    "/{interview_id}/complete",
    response_model=InterviewResponse,
)
def complete_interview(
    interview_id: int,
    payload: InterviewFeedback,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):

    try:

        get_recruiter(db, current_user)

        interview, application = get_owned_interview(
            interview_id,
            db,
            current_user,
            lock=True,
        )

        if interview.status not in ACTIVE_STATUSES:

            raise HTTPException(
                status_code=400,
                detail="This interview cannot be completed.",
            )

        scheduled_at = datetime.combine(
            interview.interview_date,
            interview.interview_time,
        ).replace(tzinfo=LOCAL_TIMEZONE)

        if scheduled_at > datetime.now(LOCAL_TIMEZONE):

            raise HTTPException(
                status_code=400,
                detail="Interview has not started yet.",
            )

        interview.status = "completed"

        interview.feedback = payload.feedback

        interview.rating = payload.rating

        db.flush()

        db.refresh(interview)

        response = build_response(
            interview,
            db,
            current_user,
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
            detail="Unable to complete interview.",
        )
