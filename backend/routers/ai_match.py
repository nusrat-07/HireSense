
import json

from datetime import datetime

from fastapi import (
    APIRouter,
    Depends,
    HTTPException,
)

from sqlalchemy.orm import Session
from sqlalchemy.exc import SQLAlchemyError

from database import get_db

from models.user import User
from models.application import Application
from models.job import Job, JobSkill
from models.skill import Skill
from models.cv import CV
from models.ai_match import AIMatchResult

from schemas.ai_match import AIMatchResponse

from services.matching import calculate_match

from routers.auth import get_current_user

from routers.application import (
    get_recruiter,
    find_application,
    verify_access,
)


router = APIRouter(
    prefix="/api/ai",
    tags=["AI Matching"],
)


# --------------------------------
# DECODE STORED SKILLS
# --------------------------------

def decode_skills(value):

    try:

        if isinstance(value, str):
            value = json.loads(value)

        return (
            value
            if isinstance(value, list)
            else []
        )

    except (ValueError, TypeError):

        return []


# --------------------------------
# BUILD MATCH RESPONSE
# --------------------------------

def build_match_response(result):

    return AIMatchResponse(

        match_id=result.match_id,

        application_id=result.application_id,

        match_score=result.match_score,

        skill_score=result.skill_score,

        experience_score=result.experience_score,

        education_score=result.education_score,

        matched_skills=decode_skills(
            result.matched_skills
        ),

        missing_skills=decode_skills(
            result.missing_skills
        ),

        explanation=result.explanation,

        model_version=result.model_version,

        generated_at=result.generated_at,
    )


# --------------------------------
# GENERATE AI MATCH RESULT
# --------------------------------

@router.post(
    "/match/{application_id}",
    response_model=AIMatchResponse,
)
def generate_match(
    application_id: int,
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

        job = db.get(
            Job,
            application.job_id,
        )

        cv = db.get(
            CV,
            application.cv_id,
        )

        if not job or not cv:

            raise HTTPException(
                status_code=404,
                detail="Job or CV not found.",
            )

        if (
            cv.candidate_id
            != application.candidate_id
        ):

            raise HTTPException(
                status_code=400,
                detail="Invalid CV ownership.",
            )

        if cv.parsing_status != "completed":

            raise HTTPException(
                status_code=400,
                detail="CV parsing is not completed.",
            )

        if not (
            cv.extracted_text
            and cv.extracted_text.strip()
        ):

            raise HTTPException(
                status_code=400,
                detail="No readable CV text found.",
            )

        skill_rows = (
            db.query(Skill.skill_name)
            .join(
                JobSkill,
                JobSkill.skill_id
                == Skill.skill_id,
            )
            .filter(
                JobSkill.job_id
                == job.job_id,

                JobSkill.is_required
                == True,
            )
            .order_by(
                Skill.skill_name
            )
            .all()
        )

        required_skills = [
            row[0]
            for row in skill_rows
        ]

        scores = calculate_match(

            cv_text=cv.extracted_text,

            parsed_data=cv.parsed_data,

            required_skills=required_skills,

            job_title=job.job_title,

            job_description=job.description,

            job_requirements=job.requirements,

            job_responsibilities=job.responsibilities,
        )

        result = (
            db.query(AIMatchResult)
            .filter(
                AIMatchResult.application_id
                == application_id
            )
            .with_for_update()
            .first()
        )

        if not result:

            result = AIMatchResult(
                application_id=application_id
            )

            db.add(result)

        result.match_score = (
            scores["match_score"]
        )

        result.skill_score = (
            scores["skill_score"]
        )

        result.experience_score = (
            scores["experience_score"]
        )

        result.education_score = (
            scores["education_score"]
        )

        result.matched_skills = json.dumps(
            scores["matched_skills"],
            ensure_ascii=False,
        )

        result.missing_skills = json.dumps(
            scores["missing_skills"],
            ensure_ascii=False,
        )

        result.explanation = (
            scores["explanation"]
        )

        result.model_version = (
            scores["model_version"]
        )

        result.generated_at = datetime.now()

        db.flush()

        db.refresh(result)

        response = build_match_response(
            result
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
            detail="Unable to save AI matching result.",
        )


# --------------------------------
# GET SAVED AI MATCH RESULT
# --------------------------------

@router.get(
    "/match/{application_id}",
    response_model=AIMatchResponse,
)
def get_match_result(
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

    result = (
        db.query(AIMatchResult)
        .filter(
            AIMatchResult.application_id
            == application_id
        )
        .first()
    )

    if not result:

        raise HTTPException(
            status_code=404,
            detail="AI matching result not generated yet.",
        )

    return build_match_response(
        result
    )
