from types import SimpleNamespace

import pytest

from app.services import feedback


def test_gemini_project_access_error_is_actionable(monkeypatch):
    class Response:
        status_code = 403

        @staticmethod
        def json():
            return {
                "error": {
                    "status": "PERMISSION_DENIED",
                    "message": "The Gemini API free tier is not available for this project.",
                }
            }

    class Client:
        def __init__(self, timeout):
            pass

        def __enter__(self):
            return self

        def __exit__(self, *args):
            pass

        @staticmethod
        def post(*args, **kwargs):
            return Response()

    monkeypatch.setattr(
        feedback,
        "get_settings",
        lambda: SimpleNamespace(ai_enabled=True, gemini_model="gemini-test", gemini_api_key="test-key"),
    )
    monkeypatch.setattr(feedback.httpx, "Client", Client)

    with pytest.raises(feedback.GeminiServiceError, match="Enable billing"):
        feedback._gemini("prompt", "system")
