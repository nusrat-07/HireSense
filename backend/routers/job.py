from datetime import date

from fastapi import (
    APIRouter,
    Depends,
    HTTPException
)

from sqlalchemy import or_
from sqlalchemy.orm import Session
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.dialects.mysql import insert

from database import get_db

from models.user import User
from models.recruiter import RecruiterProfile
from models.job import Job, JobSkill
from models.skill import Skill

from schemas.job import (
    JobCreate,
    JobUpdate,
    JobStatusUpdate,
    JobResponse
)

from routers.auth import get_current_user


router = APIRouter(
    prefix="/api/jobs",
    tags=["Job Management"]
)


# ==========================================
# 1. RECRUITER AUTHORIZATION
# ==========================================

def require_recruiter(
    current_user: User = Depends(get_current_user)
):

    if current_user.role != "recruiter":

        raise HTTPException(
            status_code=403,
            detail="Only recruiters can manage jobs"
        )

    return current_user


def get_recruiter_profile(
    db: Session,
    user_id: int
):

    recruiter = (
        db.query(RecruiterProfile)
        .filter(
            RecruiterProfile.user_id == user_id
        )
        .first()
    )

    if recruiter is None:

        raise HTTPException(
            status_code=404,
            detail="Recruiter profile not found"
        )

    return recruiter


# ==========================================
# 2. FIND JOB
# ==========================================

def find_job(
    db: Session,
    job_id: int,
    lock: bool = False
):

    query = db.query(Job).filter(
        Job.job_id == job_id
    )

    if lock:
        query = query.with_for_update()

    job = query.first()

    if job is None:

        raise HTTPException(
            status_code=404,
            detail="Job not found"
        )

    return job


# ==========================================
# 3. VERIFY JOB OWNERSHIP
# ==========================================

def verify_ownership(
    job: Job,
    recruiter: RecruiterProfile
):

    if job.recruiter_id != recruiter.recruiter_id:

        raise HTTPException(
            status_code=403,
            detail="You can only manage your own jobs"
        )


# ==========================================
# 4. DEADLINE VALIDATION
# ==========================================

def validate_deadline(
    deadline,
    job_status
):

    if (
        job_status == "active"
        and deadline is not None
        and deadline < date.today()
    ):

        raise HTTPException(
            status_code=422,
            detail="Job deadline cannot be in the past"
        )


# ==========================================
# 5. SAVE REQUIRED SKILLS
# ==========================================

def save_job_skills(
    db: Session,
    job_id: int,
    skills: list[str]
):

    existing_links = (
        db.query(JobSkill)
        .filter(JobSkill.job_id == job_id)
        .all()
    )

    existing_by_id = {
        link.skill_id: link
        for link in existing_links
    }

    selected_ids = set()

    for skill_name in sorted(
        skills,
        key=str.casefold
    ):

        statement = insert(Skill).values(
            skill_name=skill_name
        )

        statement = (
            statement.on_duplicate_key_update(
                skill_name=Skill.skill_name
            )
        )

        db.execute(statement)

        skill = (
            db.query(Skill)
            .filter(
                Skill.skill_name == skill_name
            )
            .one()
        )

        if skill.skill_id in selected_ids:
            continue

        selected_ids.add(skill.skill_id)

        if skill.skill_id not in existing_by_id:

            db.add(
                JobSkill(
                    job_id=job_id,
                    skill_id=skill.skill_id,
                    is_required=True
                )
            )

        else:

            existing_by_id[
                skill.skill_id
            ].is_required = True

    for link in existing_links:

        if link.skill_id not in selected_ids:

            db.delete(link)


# ==========================================
# 6. BUILD JOB RESPONSE
# ==========================================

def build_job_response(
    db: Session,
    job: Job
):

    recruiter = (
        db.query(RecruiterProfile)
        .filter(
            RecruiterProfile.recruiter_id
            == job.recruiter_id
        )
        .first()
    )

    skill_rows = (
        db.query(Skill.skill_name)
        .join(
            JobSkill,
            JobSkill.skill_id == Skill.skill_id
        )
        .filter(
            JobSkill.job_id == job.job_id,
            JobSkill.is_required == True
        )
        .distinct()
        .order_by(Skill.skill_name)
        .all()
    )

    return JobResponse(
        job_id=job.job_id,
        recruiter_id=job.recruiter_id,
        company_name=recruiter.company_name,
        job_title=job.job_title,
        category=job.category,
        description=job.description,
        requirements=job.requirements,
        responsibilities=job.responsibilities,
        location=job.location,
        job_type=job.job_type,
        work_mode=job.work_mode,
        salary_min=job.salary_min,
        salary_max=job.salary_max,
        experience_required=job.experience_required,
        education_required=job.education_required,
        vacancies=job.vacancies,
        deadline=job.deadline,
        status=job.status,
        skills=[row[0] for row in skill_rows],
        created_at=job.created_at,
        updated_at=job.updated_at
    )


# ==========================================
# 7. POST NEW JOB
# ==========================================

@router.post(
    "",
    response_model=JobResponse,
    status_code=201
)
def create_job(
    data: JobCreate,
    current_user: User = Depends(require_recruiter),
    db: Session = Depends(get_db)
):

    try:

        recruiter = get_recruiter_profile(
            db,
            current_user.user_id
        )

        validate_deadline(
            data.deadline,
            data.status
        )

        job_data = data.model_dump(
            exclude={"skills"}
        )

        job = Job(
            recruiter_id=recruiter.recruiter_id,
            **job_data
        )

        db.add(job)
        db.flush()

        save_job_skills(
            db,
            job.job_id,
            data.skills
        )

        db.flush()
        db.refresh(job)

        response = build_job_response(
            db,
            job
        )

        db.commit()

        return response

    except SQLAlchemyError:

        db.rollback()

        raise HTTPException(
            status_code=500,
            detail="Unable to create job"
        )


# ==========================================
# 8. LIST AVAILABLE JOBS
# ==========================================

@router.get(
    "",
    response_model=list[JobResponse]
)
def list_jobs(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):

    try:

        jobs = (
            db.query(Job)
            .filter(
                Job.status == "active",
                or_(
                    Job.deadline.is_(None),
                    Job.deadline >= date.today()
                )
            )
            .order_by(Job.created_at.desc())
            .all()
        )

        return [
            build_job_response(db, job)
            for job in jobs
        ]

    except SQLAlchemyError:

        raise HTTPException(
            status_code=500,
            detail="Unable to load jobs"
        )


# ==========================================
# 9. RECRUITER'S OWN JOBS
# ==========================================

@router.get(
    "/my-jobs",
    response_model=list[JobResponse]
)
def get_my_jobs(
    current_user: User = Depends(require_recruiter),
    db: Session = Depends(get_db)
):

    try:

        recruiter = get_recruiter_profile(
            db,
            current_user.user_id
        )

        jobs = (
            db.query(Job)
            .filter(
                Job.recruiter_id
                == recruiter.recruiter_id
            )
            .order_by(Job.created_at.desc())
            .all()
        )

        return [
            build_job_response(db, job)
            for job in jobs
        ]

    except SQLAlchemyError:

        raise HTTPException(
            status_code=500,
            detail="Unable to load your jobs"
        )


# ==========================================
# 10. GET JOB DETAILS
# ==========================================

@router.get(
    "/{job_id}",
    response_model=JobResponse
)
def get_job_details(
    job_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):

    try:

        job = find_job(db, job_id)

        is_available = (
            job.status == "active"
            and (
                job.deadline is None
                or job.deadline >= date.today()
            )
        )

        if not is_available:

            if current_user.role != "recruiter":

                raise HTTPException(
                    status_code=404,
                    detail="Job is not available"
                )

            recruiter = get_recruiter_profile(
                db,
                current_user.user_id
            )

            verify_ownership(job, recruiter)

        return build_job_response(
            db,
            job
        )

    except SQLAlchemyError:

        raise HTTPException(
            status_code=500,
            detail="Unable to load job details"
        )


# ==========================================
# 11. EDIT JOB
# ==========================================

@router.put(
    "/{job_id}",
    response_model=JobResponse
)
def update_job(
    job_id: int,
    data: JobUpdate,
    current_user: User = Depends(require_recruiter),
    db: Session = Depends(get_db)
):

    try:

        recruiter = get_recruiter_profile(
            db,
            current_user.user_id
        )

        job = find_job(
            db,
            job_id,
            lock=True
        )

        verify_ownership(
            job,
            recruiter
        )

        validate_deadline(
            data.deadline,
            data.status
        )

        job_data = data.model_dump(
            exclude={"skills"}
        )

        for field, value in job_data.items():

            setattr(
                job,
                field,
                value
            )

        save_job_skills(
            db,
            job.job_id,
            data.skills
        )

        db.flush()
        db.refresh(job)

        response = build_job_response(
            db,
            job
        )

        db.commit()

        return response

    except SQLAlchemyError:

        db.rollback()

        raise HTTPException(
            status_code=500,
            detail="Unable to update job"
        )


# ==========================================
# 12. CHANGE JOB STATUS
# ==========================================

@router.patch(
    "/{job_id}/status",
    response_model=JobResponse
)
def update_job_status(
    job_id: int,
    data: JobStatusUpdate,
    current_user: User = Depends(require_recruiter),
    db: Session = Depends(get_db)
):

    try:

        recruiter = get_recruiter_profile(
            db,
            current_user.user_id
        )

        job = find_job(
            db,
            job_id,
            lock=True
        )

        verify_ownership(
            job,
            recruiter
        )

        validate_deadline(
            job.deadline,
            data.status
        )

        job.status = data.status

        db.flush()
        db.refresh(job)

        response = build_job_response(
            db,
            job
        )

        db.commit()

        return response

    except SQLAlchemyError:

        db.rollback()

        raise HTTPException(
            status_code=500,
            detail="Unable to update job status"
        )