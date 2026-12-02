"""MongoDB connection (PyMongo, synchronous: the route functions run in FastAPI's thread pool).

Ids: every collection uses a small integer `_id` handed out by an atomic counter
(`counters` collection). This keeps the API identical to the SQL version (numeric ids in URLs
and in the JWT `sub`), so the frontend did not need to change.
"""
import logging

from pymongo import MongoClient, ReturnDocument
from pymongo.database import Database
from pymongo.errors import DuplicateKeyError

from .config import get_settings
from .models import utcnow

log = logging.getLogger("cypher")
settings = get_settings()


def _make_client():
    uri = settings.mongodb_uri.strip()
    if uri.startswith("mongomock://"):
        # In-memory fake used ONLY by the automated tests. Data is lost when the process ends.
        import mongomock
        return mongomock.MongoClient(tz_aware=True)
    kwargs = dict(tz_aware=True, serverSelectionTimeoutMS=8000, appname="cypher")
    if uri.startswith("mongodb+srv://") or "mongodb.net" in uri:
        try:                                  # Atlas needs a CA bundle on some Windows/macOS setups
            import certifi
            kwargs["tlsCAFile"] = certifi.where()
        except ImportError:
            pass
    return MongoClient(uri, **kwargs)


client = _make_client()
db: Database = client[settings.mongodb_db]


def get_db() -> Database:
    return db


def next_id(database: Database, name: str) -> int:
    """Atomic auto-increment per collection."""
    for _ in range(3):
        try:
            doc = database.counters.find_one_and_update(
                {"_id": name}, {"$inc": {"seq": 1}}, upsert=True,
                return_document=ReturnDocument.AFTER)
            return int(doc["seq"])
        except DuplicateKeyError:             # two first-ever inserts raced; the retry will succeed
            continue
    raise RuntimeError("Could not allocate an id.")


def insert(database: Database, collection: str, **fields) -> dict:
    """Insert a document with a fresh integer _id and created_at; returns the stored document."""
    doc = {"_id": next_id(database, collection), **fields}
    doc.setdefault("created_at", utcnow())
    database[collection].insert_one(doc)
    return doc
