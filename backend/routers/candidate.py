from fastapi import (
    APIRouter,
    Depends,
    HTTPException
)

from sqlalchemy.orm import Session
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.dialects.mysql import insert

from database import get_db

from models.user import User
from models.candidate import CandidateProfile
from models.skill import Skill, CandidateSkill

from schemas.candidate import (
    CandidateProfileUpdate,
    CandidateProfileResponse
)

from routers.auth import get_current_user


router = APIRouter(
    prefix="/api/candidate",
    tags=["Candidate Profile"]
)


# ==========================================
# 1. CANDIDATE AUTHORIZATION
# ==========================================

def require_candidate(
    current_user: User = Depends(get_current_user)
):

    if current_user.role != "candidate":

        raise HTTPException(
            status_code=403,
            detail="Only candidates can access this resource"
        )

    return current_user


# ==========================================
# 2. FIND CANDIDATE PROFILE
# ==========================================

def find_profile(
    db: Session,
    user_id: int,
    lock: bool = False
):

    query = db.query(CandidateProfile).filter(
        CandidateProfile.user_id == user_id
    )

    if lock:
        query = query.with_for_update()

    profile = query.first()

    if profile is None:

        raise HTTPException(
            status_code=404,
            detail="Candidate profile not found"
        )

    return profile


# ==========================================
# 3. BUILD PROFILE RESPONSE
# ==========================================

def build_profile_response(
    db: Session,
    user: User,
    profile: CandidateProfile
):

    skill_rows = (
        db.query(Skill.skill_name)
        .join(
            CandidateSkill,
            CandidateSkill.skill_id == Skill.skill_id
        )
        .filter(
            CandidateSkill.candidate_id
            == profile.candidate_id
        )
        .distinct()
        .order_by(Skill.skill_name)
        .all()
    )

    skills = [
        row[0] for row in skill_rows
    ]

    return CandidateProfileResponse(
        candidate_id=profile.candidate_id,
        user_id=user.user_id,
        name=user.name,
        email=user.email,
        phone=profile.phone,
        location=profile.location,
        job_title=profile.job_title,
        bio=profile.bio,
        experience=profile.experience,
        education=profile.education,
        skills=skills,
        created_at=profile.created_at,
        updated_at=profile.updated_at
    )


# ==========================================
# 4. GET MY PROFILE
# ==========================================

@router.get(
    "/profile",
    response_model=CandidateProfileResponse
)
def get_my_profile(
    current_user: User = Depends(require_candidate),
    db: Session = Depends(get_db)
):

    try:

        profile = find_profile(
            db,
            current_user.user_id
        )

        return build_profile_response(
            db,
            current_user,
            profile
        )

    except SQLAlchemyError:

        db.rollback()

        raise HTTPException(
            status_code=500,
            detail="Unable to load candidate profile"
        )


# ==========================================
# 5. UPDATE MY PROFILE
# ==========================================

@router.put(
    "/profile",
    response_model=CandidateProfileResponse
)
def update_my_profile(
    data: CandidateProfileUpdate,
    current_user: User = Depends(require_candidate),
    db: Session = Depends(get_db)
):

    try:

        profile = find_profile(
            db,
            current_user.user_id,
            lock=True
        )

        # UPDATE USER INFORMATION

        current_user.name = data.name

        # UPDATE CANDIDATE INFORMATION

        profile.phone = data.phone
        profile.location = data.location
        profile.job_title = data.job_title
        profile.bio = data.bio
        profile.experience = data.experience
        profile.education = data.education

        # FIND EXISTING CANDIDATE SKILLS

        existing_links = (
            db.query(CandidateSkill)
            .filter(
                CandidateSkill.candidate_id
                == profile.candidate_id
            )
            .all()
        )

        existing_by_id = {
            link.skill_id: link
            for link in existing_links
        }

        selected_skill_ids = set()

        # ADD OR REUSE SKILLS

        for skill_name in sorted(
            data.skills,
            key=str.casefold
        ):

            statement = insert(Skill).values(
                skill_name=skill_name
            )

            statement = statement.on_duplicate_key_update(
                skill_name=Skill.skill_name
            )

            db.execute(statement)

            skill = (
                db.query(Skill)
                .filter(
                    Skill.skill_name == skill_name
                )
                .one()
            )

            if skill.skill_id in selected_skill_ids:
                continue

            selected_skill_ids.add(
                skill.skill_id
            )

            if skill.skill_id not in existing_by_id:

                candidate_skill = CandidateSkill(
                    candidate_id=profile.candidate_id,
                    skill_id=skill.skill_id
                )

                db.add(candidate_skill)

        # REMOVE UNSELECTED SKILLS

        for link in existing_links:

            if link.skill_id not in selected_skill_ids:

                db.delete(link)

        # SAVE ALL CHANGES

        db.flush()
        db.refresh(profile)

        response = build_profile_response(
            db,
            current_user,
            profile
        )

        db.commit()

        return response

    except SQLAlchemyError:

        db.rollback()

        raise HTTPException(
            status_code=500,
            detail="Unable to update candidate profile"
        )