# Cypher – AI-Powered Resume Analysis & Job Readiness Platform

Cypher is an AI-powered career preparation platform designed to help job seekers evaluate their resumes, identify skill gaps, prepare for technical assessments, and improve their interview readiness.

The platform connects resume analysis with structured career preparation tools to provide a more organised and personalised job-readiness experience.

## Features

- **Resume Analysis:** Upload and analyse resumes to understand their strengths and areas for improvement.
- **Job Description Matching:** Compare resume content against job descriptions.
- **ATS Compatibility:** Evaluate resume relevance against a target job role.
- **Skill Gap Analysis:** Identify skills that need improvement based on career requirements.
- **Personalised Preparation Plan:** Track learning milestones through a structured 14-day preparation roadmap.
- **Technical Assessments:** Practise technical questions and evaluate subject knowledge.
- **Mock Interviews:** Practise interview questions and review performance.
- **AI-Powered Suggestions:** Get resume improvement recommendations using Google Gemini, when API access is configured.
- **User Authentication:** Secure registration and login functionality.

## Technology Stack

| Component | Technologies |
|---|---|
| Frontend | React, Vite, JavaScript |
| Backend | Python, FastAPI |
| Database | MongoDB Atlas, PyMongo |
| Authentication | JWT, bcrypt |
| AI Integration | Google Gemini API |
| API Testing | Swagger UI |
| Development Tools | Git, GitHub, VS Code |

## Application Architecture

Cypher follows a frontend–backend architecture.

- **Frontend:** React application responsible for the user interface and user interactions.
- **Backend:** FastAPI handles authentication, application logic, resume processing and API requests.
- **Database:** MongoDB Atlas stores application data.
- **AI Integration:** Google Gemini API supports AI-powered resume recommendations.

## Project Structure

```text
cypher/
│
├── backend/
│   ├── app/
│   │   ├── main.py
│   │   ├── routes/
│   │   ├── services/
│   │   └── ...
│   ├── requirements.txt
│   └── .env
│
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   ├── pages/
│   │   ├── services/
│   │   └── ...
│   ├── public/
│   └── package.json
│
├── README.md
└── .gitignore
```

*Note: Folder contents may vary depending on the final implementation.*

## Getting Started

Follow these instructions to run Cypher locally.

### 1. Clone the Repository

```bash
git clone https://github.com/YOUR_USERNAME/cypher.git
cd cypher
```

### 2. Backend Setup

Navigate to the backend directory:

```bash
cd backend
```

Create a virtual environment:

```bash
python -m venv .venv
```

Activate the virtual environment.

**Windows PowerShell:**

```powershell
.venv\Scripts\Activate.ps1
```

Install dependencies:

```bash
pip install -r requirements.txt
```

Create a `.env` file in the backend directory and configure:

```env
MONGODB_URI=your_mongodb_connection_string
MONGODB_DB=your_database_name
JWT_SECRET=your_secret_key

FRONTEND_ORIGINS=http://localhost:5173,http://127.0.0.1:5173

COOKIE_SECURE=false
COOKIE_SAMESITE=lax
COOKIE_DOMAIN=

GEMINI_API_KEY=your_gemini_api_key
GEMINI_MODEL=gemini-2.5-flash
```

Start the backend:

```bash
python -m uvicorn app.main:app --reload --port 8000
```

Backend URL:

`http://localhost:8000`

API documentation:

`http://localhost:8000/api/docs`

### 3. Frontend Setup

Open a new terminal and navigate to the frontend directory:

```bash
cd frontend
```

Install dependencies:

```bash
npm install
```

Start the frontend:

```bash
npm run dev
```

Frontend URL:

`http://localhost:5173`

## Environment Variables

| Variable | Purpose |
|---|---|
| MONGODB_URI | MongoDB Atlas connection string |
| MONGODB_DB | Database name |
| JWT_SECRET | Secret used for JWT authentication |
| FRONTEND_ORIGINS | Allowed frontend origins |
| COOKIE_SECURE | Secure cookie configuration |
| COOKIE_SAMESITE | Cookie SameSite configuration |
| COOKIE_DOMAIN | Optional cookie domain |
| GEMINI_API_KEY | Google Gemini API key |
| GEMINI_MODEL | Gemini model identifier |

**Important:** Never commit `.env` files, API keys, database credentials or authentication secrets to GitHub.

## Future Enhancements

- More advanced role-specific technical assessments.
- Improved AI-based resume evaluation.
- Enhanced job-role recommendations.
- Advanced interview performance analytics.
- Personalised learning recommendations.
- Production deployment and scalability improvements.

## Project Objective

Cypher aims to bridge the gap between academic knowledge and industry expectations by helping individuals understand their current skills, identify improvement areas and prepare more effectively for employment opportunities.

## License

This project is currently developed as an academic and portfolio project. Licensing details can be added when the project license is finalised.
