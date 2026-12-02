/**
 * Cypher API client.
 *
 * Token handling:
 *  - The short-lived ACCESS token (JWT) is kept in memory only (never localStorage),
 *    so injected scripts cannot read it from storage.
 *  - The long-lived REFRESH token lives in an HttpOnly cookie that JavaScript cannot
 *    read. On page load, or when the access token expires, we call /auth/refresh
 *    and the browser attaches that cookie automatically (credentials: "include").
 */
const API_BASE = (import.meta.env.VITE_API_URL || "http://localhost:8000/api").replace(/\/$/, "");

let accessToken = null;
let refreshPromise = null;
const authLostListeners = new Set();

export class ApiError extends Error {
  constructor(message, status = 0) {
    super(message);
    this.status = status;
  }
}

/** Subscribe to "the session ended" events. Returns an unsubscribe function. */
export function onAuthLost(fn) {
  authLostListeners.add(fn);
  return () => authLostListeners.delete(fn);
}

function authLost() {
  accessToken = null;
  authLostListeners.forEach((fn) => fn());
}

/** Single-flight: simultaneous callers share one refresh request. */
export function refreshSession() {
  if (!refreshPromise) {
    refreshPromise = fetch(`${API_BASE}/auth/refresh`, { method: "POST", credentials: "include" })
      .then(async (res) => {
        if (!res.ok) {
          accessToken = null;
          return null;
        }
        const data = await res.json();
        accessToken = data.access_token;
        return data;
      })
      .catch(() => null)
      .finally(() => {
        refreshPromise = null;
      });
  }
  return refreshPromise;
}

async function readBody(res) {
  if (res.status === 204) return null;
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const detail = typeof data?.detail === "string" ? data.detail : `Request failed (${res.status})`;
    throw new ApiError(detail, res.status);
  }
  return data;
}

async function request(path, { method = "GET", json, form, auth = true } = {}, retry = true) {
  const headers = {};
  if (auth && accessToken) headers.Authorization = `Bearer ${accessToken}`;
  let body;
  if (json !== undefined) {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(json);
  } else if (form) {
    body = form; // the browser sets the multipart boundary itself
  }

  let res;
  try {
    res = await fetch(`${API_BASE}${path}`, { method, headers, body, credentials: "include" });
  } catch {
    throw new ApiError("Cannot reach the server. Is the backend running?", 0);
  }

  if (res.status === 401 && auth && retry) {
    const refreshed = await refreshSession();
    if (refreshed) return request(path, { method, json, form, auth }, false);
    authLost();
  }
  return readBody(res);
}

function startSession(data) {
  accessToken = data.access_token;
  return data;
}

export const api = {
  // ---- auth ----
  register: (payload) => request("/auth/register", { method: "POST", json: payload, auth: false }).then(startSession),
  login: (email, password) => request("/auth/login", { method: "POST", json: { email, password }, auth: false }).then(startSession),
  logout: async () => {
    try { await request("/auth/logout", { method: "POST", auth: false }); } finally { accessToken = null; }
  },
  logoutAll: async () => {
    try { await request("/auth/logout-all", { method: "POST" }); } finally { accessToken = null; }
  },

  // ---- profile ----
  updateProfile: (payload) => request("/me", { method: "PUT", json: payload }),
  changePassword: (current_password, new_password) =>
    request("/me/password", { method: "PUT", json: { current_password, new_password } }).then(startSession),
  deleteAccount: async (password) => {
    await request("/me", { method: "DELETE", json: { password } });
    accessToken = null;
  },

  // ---- career ----
  dashboard: () => request("/dashboard"),
  progress: () => request("/progress"),
  currentJob: () => request("/jobs/current"),
  analyzeJob: (payload) => request("/jobs/analyze", { method: "POST", json: payload }),
  latestResume: () => request("/resume/latest"),
  uploadResume: (file) => {
    const form = new FormData();
    form.append("file", file);
    return request("/resume", { method: "POST", form });
  },
  skills: () => request("/skills"),
  saveSkills: (levels) => request("/skills", { method: "PUT", json: { levels } }),
  plan: () => request("/plan"),
  setTask: (index, done) => request(`/plan/tasks/${index}`, { method: "PUT", json: { done } }),

  // ---- assessments ----
  assessmentQuestions: () => request("/assessments/questions"),
  submitAssessment: (answers) => request("/assessments/submit", { method: "POST", json: { answers } }),
  assessmentReview: (id) => request(`/assessments/attempts/${id}`),

  // ---- interview ----
  interviewQuestions: () => request("/interview/questions"),
  submitInterview: (answers) => request("/interview/submit", { method: "POST", json: { answers } }),

  // ---- applications ----
  applications: () => request("/applications"),
  application: (id) => request(`/applications/${id}`),
  addApplication: (payload) => request("/applications", { method: "POST", json: payload }),
  updateApplication: (id, payload) => request(`/applications/${id}`, { method: "PATCH", json: payload }),
  deleteApplication: (id) => request(`/applications/${id}`, { method: "DELETE" }),

  // ---- optional AI ----
  aiStatus: () => request("/ai/status"),
  aiResumeReview: () => request("/ai/resume-analysis", { method: "POST" }),
};
