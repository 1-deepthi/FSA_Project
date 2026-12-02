import jwt
from fastapi import Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pymongo.database import Database

from .database import get_db
from .security import decode_access_token

bearer = HTTPBearer(auto_error=False)


def get_current_user(
    creds: HTTPAuthorizationCredentials | None = Depends(bearer),
    db: Database = Depends(get_db),
) -> dict:
    unauthorized = HTTPException(
        401, "Please log in to continue.", headers={"WWW-Authenticate": "Bearer"})
    if creds is None or creds.scheme.lower() != "bearer":
        raise unauthorized
    try:
        user_id = decode_access_token(creds.credentials)
    except (jwt.PyJWTError, ValueError):
        raise HTTPException(
            401, "Your session has expired. Please log in again.",
            headers={"WWW-Authenticate": "Bearer"})
    user = db.users.find_one({"_id": user_id})
    if not user:
        raise unauthorized
    return user
