
import json
from datetime import datetime, timezone
from pathlib import Path
from uuid import uuid4

from fastapi import (
    APIRouter,
    Depends,
    HTTPException,
    UploadFile,
    File,
    status,
)

from fastapi.responses import FileResponse
from sqlalchemy.orm import Session
from sqlalchemy.exc import SQLAlchemyError

from database import get_db

from models.user import User
from models.candidate import CandidateProfile
from models.cv import CV

from schemas.cv import (
    CVResponse,
    CVDetailResponse,
)

from routers.auth import get_current_user
from services.cv_parser import parse_cv


router = APIRouter(
    prefix="/api/cv",
    tags=["CV Management"],
)


BASE_DIR = Path(__file__).resolve().parent.parent

UPLOAD_DIR = BASE_DIR / "uploads" / "cvs"

UPLOAD_DIR.mkdir(
    parents=True,
    exist_ok=True,
)

MAX_FILE_SIZE = 5 * 1024 * 1024

ALLOWED_EXTENSIONS = {
    ".pdf",
    ".docx",
}

MEDIA_TYPES = {
    ".pdf": "application/pdf",
    ".docx": (
        "application/vnd.openxmlformats-"
        "officedocument.wordprocessingml.document"
    ),
}


# --------------------------------
# CANDIDATE AUTHORIZATION
# --------------------------------

def get_candidate_profile(
    db: Session,
    current_user: User,
):

    if current_user.role != "candidate":
        raise HTTPException(
            status_code=403,
            detail="Only candidates can manage CVs.",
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
# VERIFY CV OWNERSHIP
# --------------------------------

def get_owned_cv(
    cv_id: int,
    candidate_id: int,
    db: Session,
):

    cv = (
        db.query(CV)
        .filter(
            CV.cv_id == cv_id,
            CV.candidate_id == candidate_id,
        )
        .first()
    )

    if not cv:
        raise HTTPException(
            status_code=404,
            detail="CV not found.",
        )

    return cv


# --------------------------------
# UPLOAD AND PARSE CV
# --------------------------------

@router.post(
    "/upload",
    response_model=CVDetailResponse,
    status_code=status.HTTP_201_CREATED,
)
def upload_cv(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(
        get_current_user
    ),
):

    saved_path = None
    committed = False

    try:

        candidate = get_candidate_profile(
            db,
            current_user,
        )

        original_name = Path(
            (file.filename or "").replace("\\", "/")
        ).name

        extension = Path(
            original_name
        ).suffix.lower()

        if extension not in ALLOWED_EXTENSIONS:
            raise HTTPException(
                status_code=400,
                detail="Only PDF and DOCX files are allowed.",
            )

        if len(original_name) > 255:
            raise HTTPException(
                status_code=400,
                detail="File name is too long.",
            )

        content = file.file.read(
            MAX_FILE_SIZE + 1
        )

        file_size = len(content)

        if file_size == 0:
            raise HTTPException(
                status_code=400,
                detail="The uploaded file is empty.",
            )

        if file_size > MAX_FILE_SIZE:
            raise HTTPException(
                status_code=413,
                detail="CV file size cannot exceed 5 MB.",
            )

        # Basic file signature validation

        if (
            extension == ".pdf"
            and not content.startswith(b"%PDF-")
        ):
            raise HTTPException(
                status_code=400,
                detail="Invalid PDF file.",
            )

        if (
            extension == ".docx"
            and not content.startswith(b"PK\x03\x04")
        ):
            raise HTTPException(
                status_code=400,
                detail="Invalid DOCX file.",
            )

        # Generate a unique and safe file name

        stored_name = (
            uuid4().hex + extension
        )

        saved_path = UPLOAD_DIR / stored_name

        saved_path.write_bytes(content)

        # Parse actual CV content

        try:
            result = parse_cv(saved_path)

        except Exception:
            raise HTTPException(
                status_code=422,
                detail=(
                    "Unable to read the CV. "
                    "Upload a valid PDF or DOCX "
                    "containing readable text."
                ),
            )

        relative_path = (
            saved_path
            .relative_to(BASE_DIR)
            .as_posix()
        )

        cv = CV(
            candidate_id=candidate.candidate_id,

            file_name=original_name,

            file_path=relative_path,

            file_type=extension.lstrip("."),

            file_size=file_size,

            extracted_text=result[
                "extracted_text"
            ],

            parsed_data=json.dumps(
                result["parsed_data"],
                ensure_ascii=False,
            ),

            parsing_status="completed",

            parsed_at=datetime.now(
                timezone.utc
            ).replace(tzinfo=None),
        )

        db.add(cv)

        db.flush()

        db.refresh(cv)

        response = (
            CVDetailResponse.model_validate(cv)
        )

        db.commit()

        committed = True

        return response

    except HTTPException:
        db.rollback()
        raise

    except SQLAlchemyError:
        db.rollback()

        raise HTTPException(
            status_code=500,
            detail="Unable to save CV information.",
        )

    except OSError:
        db.rollback()

        raise HTTPException(
            status_code=500,
            detail="Unable to store the uploaded file.",
        )

    finally:

        file.file.close()

        if saved_path and not committed:
            try:
                saved_path.unlink(
                    missing_ok=True
                )
            except OSError:
                pass


# --------------------------------
# GET MY CVS
# --------------------------------

@router.get(
    "/my-cvs",
    response_model=list[CVDetailResponse],
)
def get_my_cvs(
    db: Session = Depends(get_db),
    current_user: User = Depends(
        get_current_user
    ),
):

    candidate = get_candidate_profile(
        db,
        current_user,
    )

    cvs = (
        db.query(CV)
        .filter(
            CV.candidate_id
            == candidate.candidate_id
        )
        .order_by(
            CV.uploaded_at.desc(),
            CV.cv_id.desc(),
        )
        .all()
    )

    return cvs


# --------------------------------
# GET CV DETAILS
# --------------------------------

@router.get(
    "/{cv_id}",
    response_model=CVDetailResponse,
)
def get_cv_details(
    cv_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(
        get_current_user
    ),
):

    candidate = get_candidate_profile(
        db,
        current_user,
    )

    return get_owned_cv(
        cv_id,
        candidate.candidate_id,
        db,
    )


# --------------------------------
# DOWNLOAD CV
# --------------------------------

@router.get(
    "/{cv_id}/download",
)
def download_cv(
    cv_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    from models.application import Application
    from models.job import Job
    from models.recruiter import RecruiterProfile

    if current_user.role == "candidate":
        candidate = get_candidate_profile(
            db, current_user
        )

        cv = get_owned_cv(
            cv_id, candidate.candidate_id, db
        )

    elif current_user.role == "recruiter":
        cv = (
            db.query(CV)
            .join(
                Application,
                Application.cv_id == CV.cv_id
            )
            .join(
                Job,
                Job.job_id == Application.job_id
            )
            .join(
                RecruiterProfile,
                RecruiterProfile.recruiter_id == Job.recruiter_id
            )
            .filter(
                CV.cv_id == cv_id,
                CV.candidate_id == Application.candidate_id,
                RecruiterProfile.user_id == current_user.user_id,
                Application.status != "withdrawn",
            )
            .first()
        )

        if not cv:
            raise HTTPException(
                status_code=404,
                detail="CV not found or access denied.",
            )

    else:
        raise HTTPException(
            status_code=403,
            detail="Access denied.",
        )

    file_path = (
        BASE_DIR / cv.file_path
    ).resolve()

    if not file_path.is_relative_to(
        UPLOAD_DIR.resolve()
    ):
        raise HTTPException(
            status_code=404,
            detail="CV file not found.",
        )

    if not file_path.is_file():
        raise HTTPException(
            status_code=404,
            detail="CV file not found.",
        )

    return FileResponse(
        path=str(file_path),

        filename=cv.file_name,

        media_type=MEDIA_TYPES.get(
            file_path.suffix.lower(),
            "application/octet-stream",
        ),

        headers={
            "Cache-Control": "no-store",
            "X-Content-Type-Options": "nosniff",
        },
    )
