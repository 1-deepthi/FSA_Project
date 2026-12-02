# Database guide (MongoDB)

Cypher stores everything in MongoDB through PyMongo. Choose **A (Atlas, cloud)** or **B (local)**.

## 1. Option A: MongoDB Atlas (free cloud)
1. Sign up at https://www.mongodb.com/atlas and create a free **M0** cluster.
2. **Database Access** → Add database user (username + password). Prefer letters/digits in the password.
   If it has special characters, URL-encode them (`@` → `%40`, `#` → `%23`, `/` → `%2F`).
3. **Network Access** → Add IP address. For a demo use *Allow access from anywhere* (`0.0.0.0/0`); for
   production add only your server's IPs. (Hosts such as Render/Railway use changing IPs, so `0.0.0.0/0` is common.)
4. **Connect → Drivers** → copy the string and put it in `backend/.env`:
   ```
   MONGODB_URI=mongodb+srv://USER:PASSWORD@cluster0.xxxxx.mongodb.net/?retryWrites=true&w=majority
   MONGODB_DB=cypher
   ```
5. Start the backend. Open http://localhost:8000/api/health → `{"status":"ok"...}`. The database and
   collections are created automatically the first time data is saved.

## 2. Option B: local MongoDB
- Docker: `docker run -d --name cypher-mongo -p 27017:27017 -v cypher-data:/data/db mongo:7`
- or install MongoDB Community Server (https://www.mongodb.com/try/download/community) and start the service.
- `.env`: `MONGODB_URI=mongodb://localhost:27017` and `MONGODB_DB=cypher` (these are the defaults).

## 3. Collections
| Collection | Holds | Key fields / indexes |
|---|---|---|
| `users` | accounts | `email` (**unique**), `password_hash` (bcrypt), `role`, `industry`, `reminders` |
| `refresh_tokens` | login sessions | `token_hash` (**unique**; raw token never stored), `user_id`, `expires_at` (**TTL index**: MongoDB deletes expired ones), `revoked_at`, `replaced_by` |
| `jobs` | analyzed job descriptions | `user_id`, `skills[]` |
| `resumes` | uploaded resume text + score | `user_id`, `job_id`, `score`, `matched[]`, `missing[]` |
| `skill_levels` | self ratings | (`user_id`,`skill`) **unique** |
| `completed_tasks` | 14-day plan progress | (`user_id`,`task_index`) **unique** |
| `applications` | application tracker | `user_id`, `status` |
| `assessment_attempts` | quiz results | `user_id`, `score`, `answers[]` |
| `interview_sessions` | mock interview results | `user_id`, `items[]` |
| `activity` | recent activity feed | `user_id` |
| `readiness_snapshots` | progress chart points | `user_id`, `score` |
| `counters` | integer id sequences | `_id` = collection name, `seq` |

**Why integer ids?** Documents use a counter instead of MongoDB's `ObjectId`, so URLs like `/applications/7` and the
JWT `sub` stay numeric and the frontend needed no change. Ids may have gaps (a failed insert still consumes one).

**Ownership & deletion.** Every user-owned document carries `user_id` and every query filters on it, so one user cannot
read another's data. MongoDB has no cascade delete, so *Delete account* explicitly removes the user's documents in all
user-owned collections (tested).

**Consistency.** Writes are not wrapped in transactions: if the server crashes between "save job" and "write activity
log", one can exist without the other. This is acceptable here; use multi-document transactions (needs a replica set,
which Atlas provides) if you need stricter guarantees.

## 4. Looking at the data
- **Atlas**: Browse Collections. **MongoDB Compass** (GUI): connect with your `MONGODB_URI`.
- **mongosh**: `mongosh "<MONGODB_URI>"` then `use cypher`, `show collections`, `db.users.find({}, {email:1,name:1})`.
- Never share `password_hash` or `token_hash` values.

## 5. Reset / backup
- Reset: `mongosh` → `use cypher` → `db.dropDatabase()`. Indexes are recreated on next backend start.
- Backup: `mongodump --uri "<MONGODB_URI>" --db cypher --out backup/` ; restore with `mongorestore`.
  Atlas free tier has no automatic backups; paid tiers do.

## 6. Changing the data shape later
MongoDB does not enforce a schema, so there is no migration tool. When you add a field, code should tolerate old
documents without it (the code already uses `.get(...)` with defaults for optional fields). For a bulk change, write a
one-off script with `update_many`. New indexes are created automatically by `ensure_indexes()` in `app/models.py`.

## 7. Running the tests
```bash
cd backend && pip install -r requirements-dev.txt
pytest                                                     # in-memory fake MongoDB (mongomock), no server needed
TEST_MONGODB_URI=mongodb://localhost:27017 pytest          # same tests against a real server (uses database "cypher_test")
```
Never point `TEST_MONGODB_URI` at a database you care about: the tests drop `cypher_test` before every test.
