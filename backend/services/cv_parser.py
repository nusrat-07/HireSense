
import re
from pathlib import Path
from zipfile import ZipFile

import pymupdf
from docx import Document


MAX_PDF_PAGES = 50
MAX_TEXT_LENGTH = 200000
MAX_DOCX_UNCOMPRESSED = 30 * 1024 * 1024


SKILL_KEYWORDS = [
    "Python",
    "Java",
    "JavaScript",
    "TypeScript",
    "C",
    "C++",
    "C#",
    "PHP",
    "Ruby",
    "Go",
    "Kotlin",
    "Swift",
    "HTML",
    "CSS",
    "React",
    "Angular",
    "Vue.js",
    "Node.js",
    "Express.js",
    "FastAPI",
    "Django",
    "Flask",
    "Spring Boot",
    "Laravel",
    "MySQL",
    "PostgreSQL",
    "MongoDB",
    "SQLite",
    "SQL",
    "Redis",
    "Git",
    "GitHub",
    "Docker",
    "Kubernetes",
    "Linux",
    "AWS",
    "Azure",
    "Google Cloud",
    "REST API",
    "GraphQL",
    "Machine Learning",
    "Deep Learning",
    "Artificial Intelligence",
    "Natural Language Processing",
    "Data Analysis",
    "Data Science",
    "TensorFlow",
    "PyTorch",
    "Scikit-learn",
    "Pandas",
    "NumPy",
    "OpenCV",
    "Figma",
    "UI Design",
    "UX Design",
    "Adobe Photoshop",
    "Microsoft Excel",
    "Power BI",
    "Tableau",
    "Communication",
    "Leadership",
    "Teamwork",
    "Problem Solving",
    "Project Management",
    "Agile",
    "Scrum",
    "Software Testing",
    "Selenium",
    "Postman",
    "Flutter",
    "React Native",
    "Android",
    "Firebase",
]


def extract_pdf_text(file_path):
    pages = []

    with pymupdf.open(str(file_path)) as document:

        if document.needs_pass:
            raise ValueError(
                "Password-protected PDF is not supported."
            )

        if len(document) > MAX_PDF_PAGES:
            raise ValueError(
                "PDF cannot contain more than 50 pages."
            )

        for page in document:
            pages.append(page.get_text())

    return "\n".join(pages)


def extract_docx_text(file_path):

    with ZipFile(file_path) as archive:
        total_size = sum(
            item.file_size
            for item in archive.infolist()
        )

        if total_size > MAX_DOCX_UNCOMPRESSED:
            raise ValueError(
                "DOCX expanded size exceeds the allowed limit."
            )

    document = Document(str(file_path))

    content = []

    for paragraph in document.paragraphs:
        if paragraph.text.strip():
            content.append(paragraph.text)

    for table in document.tables:
        for row in table.rows:
            for cell in row.cells:
                if cell.text.strip():
                    content.append(cell.text)

    return "\n".join(content)


def clean_text(raw_text):

    raw_text = raw_text.replace("\x00", "")

    raw_text = re.sub(
        r"[ \t]+",
        " ",
        raw_text,
    )

    raw_text = re.sub(
        r"\n{3,}",
        "\n\n",
        raw_text,
    )

    return raw_text.strip()


def extract_skills(cv_text):

    detected_skills = []

    for skill in SKILL_KEYWORDS:

        pattern = (
            r"(?<![\w+#])"
            + re.escape(skill)
            + r"(?![\w+#])"
        )

        if re.search(
            pattern,
            cv_text,
            flags=re.IGNORECASE,
        ):
            detected_skills.append(skill)

    return sorted(
        set(detected_skills),
        key=str.lower,
    )


def extract_emails(cv_text):

    emails = re.findall(
        r"[A-Za-z0-9._%+-]+"
        r"@[A-Za-z0-9.-]+"
        r"\.[A-Za-z]{2,}",
        cv_text,
    )

    return list(dict.fromkeys(emails))


def parse_cv(file_path):

    file_path = Path(file_path)

    extension = file_path.suffix.lower()

    if extension == ".pdf":
        raw_text = extract_pdf_text(file_path)

    elif extension == ".docx":
        raw_text = extract_docx_text(file_path)

    else:
        raise ValueError(
            "Only PDF and DOCX files are supported."
        )

    extracted_text = clean_text(raw_text)

    if not extracted_text:
        raise ValueError(
            "No readable text found in the CV. "
            "Scanned PDFs are not supported."
        )

    if len(extracted_text) > MAX_TEXT_LENGTH:
        raise ValueError(
            "CV contains too much text."
        )

    parsed_data = {
        "skills": extract_skills(extracted_text),
        "emails": extract_emails(extracted_text),
        "word_count": len(extracted_text.split()),
        "character_count": len(extracted_text),
        "parser_version": "1.0",
    }

    return {
        "extracted_text": extracted_text,
        "parsed_data": parsed_data,
    }
