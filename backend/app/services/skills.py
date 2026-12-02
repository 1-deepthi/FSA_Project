"""Rule-based skill detection. Deterministic: no AI involved."""
import re

CATALOG: dict[str, list[str]] = {
    "Python": ["python"],
    "SQL": ["sql", "mysql", "postgresql", "postgres", "sqlite"],
    "Excel": ["excel", "spreadsheet", "spreadsheets"],
    "Statistics": ["statistics", "statistical"],
    "Power BI": ["power bi", "powerbi"],
    "Tableau": ["tableau"],
    "Data Visualization": ["data visualization", "data visualisation", "dashboards", "dashboard"],
    "Machine Learning": ["machine learning", "scikit-learn", "sklearn"],
    "Communication": ["communication", "communications", "communicate", "communicated",
                      "communicating", "stakeholder", "stakeholders"],
    "Problem Solving": ["problem solving", "problem-solving"],
    "React": ["react", "react.js", "reactjs"],
    "JavaScript": ["javascript"],
    "Java": ["java"],
    "C++": ["c++"],
    "AWS": ["aws", "amazon web services"],
    "Git": ["git", "github"],
    "MongoDB": ["mongodb"],
    "Data Cleaning": ["data cleaning", "data cleansing", "data wrangling", "data preparation"],
}

_PATTERNS = {
    name: re.compile(
        r"(?<![a-z0-9])(?:" + "|".join(re.escape(a) for a in aliases) + r")(?![a-z0-9])", re.I)
    for name, aliases in CATALOG.items()
}


def extract_skills(text: str) -> list[str]:
    """Skills mentioned in the text, most-mentioned first."""
    counts = [(name, len(p.findall(text))) for name, p in _PATTERNS.items()]
    return [n for n, c in sorted(counts, key=lambda x: -x[1]) if c > 0]


def score_resume(text: str, required: list[str]) -> dict:
    found = extract_skills(text)
    found_lower = {f.lower() for f in found}
    matched = [s for s in required if s.lower() in found_lower]
    missing = [s for s in required if s not in matched]
    score = round(len(matched) / max(len(required), 1) * 100) if required else 0
    return {"score": score, "found": found, "matched": matched, "missing": missing}
