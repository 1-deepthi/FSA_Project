import os
import tempfile

# Must be set before the app is imported (settings are read once).
_tmp = tempfile.mkdtemp()
# In-memory fake MongoDB by default. To run the same tests against a real server:
#   TEST_MONGODB_URI=mongodb://localhost:27017 pytest        (uses the throw-away database "cypher_test")
os.environ["MONGODB_URI"] = os.environ.get("TEST_MONGODB_URI", "mongomock://")
os.environ["MONGODB_DB"] = "cypher_test"
os.environ["JWT_SECRET"] = "test-secret-test-secret-test-secret-123456"
os.environ["RATE_LIMIT_ENABLED"] = "false"
os.environ["GEMINI_API_KEY"] = ""

import pytest
from fastapi.testclient import TestClient

from app import ratelimit
from app.database import client as mongo_client
from app.main import app


@pytest.fixture()
def client():
    ratelimit.reset_all()
    mongo_client.drop_database("cypher_test")  # fresh, empty database for every test
    with TestClient(app) as c:
        yield c


def signup(client, email="a@example.com", password="Password1", name="Alice Tester", role="Data Analyst"):
    r = client.post("/api/auth/register", json={"name": name, "email": email, "password": password, "role": role})
    assert r.status_code == 201, r.text
    return r.json()["access_token"]


def auth(token):
    return {"Authorization": f"Bearer {token}"}


JOB = ("We are looking for a Data Analyst with Python, SQL, Excel, statistics, data visualization, "
       "Power BI, communication and problem-solving skills.")
RESUME = ("Alice Tester. Data analyst. Built Python and SQL projects, Excel dashboards, "
          "presented findings with strong communication to stakeholders. Used Power BI for reporting. "
          "Studied statistics at university.")
