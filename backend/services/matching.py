
import json
import re
import unicodedata

from sklearn.feature_extraction.text import (
    TfidfVectorizer,
)

from sklearn.metrics.pairwise import (
    cosine_similarity,
)


MODEL_VERSION = "HireSense-TFIDF-v1.0"


# --------------------------------
# NORMALIZE TEXT
# --------------------------------

def normalize_text(value):

    value = unicodedata.normalize(
        "NFKC",
        str(value or ""),
    )

    return " ".join(
        value.casefold().split()
    )


# --------------------------------
# EXTRACT PARSED CV SKILLS
# --------------------------------

def get_cv_skills(parsed_data):

    try:

        if isinstance(parsed_data, str):
            parsed_data = json.loads(
                parsed_data
            )

        if not isinstance(parsed_data, dict):
            return []

        skills = parsed_data.get(
            "skills",
            [],
        )

        if not isinstance(skills, list):
            return []

        return [
            str(skill).strip()
            for skill in skills
            if isinstance(skill, str)
            and skill.strip()
        ]

    except (
        ValueError,
        TypeError,
    ):

        return []


# --------------------------------
# CHECK SKILL IN CV
# --------------------------------

def contains_skill(cv_text, skill):

    cv_text = normalize_text(cv_text)

    skill = normalize_text(skill)

    if not skill:
        return False

    pattern = (
        r"(?<!\w)"
        + re.escape(skill)
        + r"(?!\w)"
    )

    return bool(
        re.search(
            pattern,
            cv_text,
        )
    )


# --------------------------------
# CALCULATE TEXT SIMILARITY
# --------------------------------

def calculate_text_similarity(
    cv_text,
    job_text,
):

    cv_text = normalize_text(cv_text)

    job_text = normalize_text(job_text)

    if not cv_text or not job_text:
        return 0.0

    try:

        vectorizer = TfidfVectorizer(
            stop_words="english",
            ngram_range=(1, 2),
            sublinear_tf=True,
        )

        vectors = (
            vectorizer.fit_transform(
                [
                    cv_text,
                    job_text,
                ]
            )
        )

        similarity = cosine_similarity(
            vectors[0:1],
            vectors[1:2],
        )[0][0]

        return round(
            max(
                0.0,
                min(
                    100.0,
                    float(similarity) * 100,
                ),
            ),
            2,
        )

    except ValueError:

        return 0.0


# --------------------------------
# MAIN MATCHING ENGINE
# --------------------------------

def calculate_match(
    cv_text,
    parsed_data,
    required_skills,
    job_title="",
    job_description="",
    job_requirements="",
    job_responsibilities="",
):

    cv_text = str(cv_text or "")

    parsed_skills = get_cv_skills(
        parsed_data
    )

    normalized_cv_skills = {
        normalize_text(skill)
        for skill in parsed_skills
    }

    matched_skills = []

    missing_skills = []

    unique_skills = {}

    for skill in required_skills or []:

        normalized = normalize_text(
            skill
        )

        if normalized:

            unique_skills.setdefault(
                normalized,
                str(skill).strip(),
            )

    for normalized, original in (
        unique_skills.items()
    ):

        if (
            normalized
            in normalized_cv_skills
            or contains_skill(
                cv_text,
                original,
            )
        ):

            matched_skills.append(
                original
            )

        else:

            missing_skills.append(
                original
            )

    total_skills = len(
        unique_skills
    )

    if total_skills:

        skill_score = round(
            (
                len(matched_skills)
                / total_skills
            ) * 100,
            2,
        )

    else:

        skill_score = None

    job_text = " ".join(
        str(value or "")
        for value in [
            job_title,
            job_description,
            job_requirements,
            job_responsibilities,
            " ".join(
                unique_skills.values()
            ),
        ]
    )

    text_score = (
        calculate_text_similarity(
            cv_text,
            job_text,
        )
    )

    if skill_score is not None:

        match_score = round(
            skill_score * 0.70
            + text_score * 0.30,
            2,
        )

        explanation = (
            f"{len(matched_skills)} out of "
            f"{total_skills} required skills "
            f"were detected in the CV. "
            f"Skill score: {skill_score}%. "
            f"Text similarity: {text_score}%. "
            "Final score uses 70% skill matching "
            "and 30% text similarity."
        )

    else:

        match_score = text_score

        explanation = (
            "No required skills were specified. "
            "The score is based on "
            "TF-IDF text similarity only."
        )

    if missing_skills:

        explanation += (
            " Skills not detected: "
            + ", ".join(missing_skills)
            + "."
        )

    explanation += (
        " This score is a screening aid, "
        "not a hiring decision or a "
        "verification of skill proficiency."
    )

    return {

        "match_score": match_score,

        "skill_score": skill_score,

        "text_similarity_score": text_score,

        "experience_score": None,

        "education_score": None,

        "matched_skills": matched_skills,

        "missing_skills": missing_skills,

        "explanation": explanation,

        "model_version": MODEL_VERSION,
    }
