# Multi-Agent News Verifier

A two-tier web application that classifies news claims as **Real**, **Fake**, or **Unverified** by routing input through an ensemble of six specialised "agents" (extraction, bias, fact-check, logic, source credibility, verdict synthesis). The backend serves a React/Vite single-page app, persists per-user history to SQLite, and runs the agent pipeline against a local Ollama model with a deterministic offline mock fallback.

---

## Project Title & Description

**Title:** Multi-Agent News Verifier
**Description:** An end-to-end news verification product — users sign up, paste a URL or article text, and receive a 6-agent forensic breakdown (claim extraction, bias analysis, fact-check, logical-fallacy detection, source credibility, final verdict with confidence score). All verifications are saved to per-user history for later review.

---

## Tech Stack

**Frontend**
- React 19 + Vite 8
- Framer Motion (animations), Lucide-React (icons)
- Axios (HTTP), React Router DOM (route primitives)

**Backend**
- Node.js 20+ (ES modules)
- Express 5
- SQLite (`sqlite3`) for users + verification history
- `bcryptjs` password hashing, `jsonwebtoken` JWT auth
- `axios` for HTTP, `dotenv` for env loading

**LLM**
- Local Ollama (default model `llama3.2`) — no API key required
- Deterministic 6-agent mock fallback when Ollama is offline

**Deployment**
- Frontend: Vercel (static SPA, with `_redirects` for client-side routing)
- Backend: any Node host (Render / Railway / Fly / ngrok-tunnelled local)

---

## Prerequisites

- **Node.js** ≥ 18 (tested on 20.x)
- **npm** ≥ 9
- **Ollama** ≥ 0.4 (optional but recommended — install from <https://ollama.com>)
- **Git**

---

## Setup & Installation

```bash
# 1. Clone the repository
git clone https://github.com/<your-username>/multi-agent-news-detection.git
cd multi-agent-news-detection

# 2. Backend
cd backend
npm install
cp .env.example .env
# Generate a strong JWT secret and put it in backend/.env:
node -e "console.log(require('crypto').randomBytes(48).toString('base64'))"
# Paste the output as JWT_SECRET=... inside backend/.env

# 3. (Optional) Pull the local LLM
ollama pull llama3.2

# 4. Frontend
cd ../frontend
npm install
cp .env.example .env.production
# Set VITE_API_BASE_URL to your backend URL (e.g. http://localhost:3000 for dev)
```

---

## Running the Project

**Backend** (from `backend/`):

```bash
npm start          # Production-style start on $PORT
npm run test:ollama  # Diagnostic: verifies Ollama connectivity + sample run
npm run eval       # Offline accuracy benchmark against 50 known-true/false claims
```

**Frontend** (from `frontend/`):

```bash
npm run dev        # Vite dev server on http://localhost:5173
npm run build      # Production build → dist/
npm run preview    # Serve the production build locally
npm run lint       # ESLint
```

For full end-to-end testing:
1. Start the backend (`cd backend && npm start`)
2. Start the frontend (`cd frontend && npm run dev`)
3. Open <http://localhost:5173>, sign up, paste text or a URL, click **Confirm Claims**

---

## API Endpoints

All routes are prefixed with `/api`. Body and response payloads are JSON. JWT-protected routes require `Authorization: Bearer <token>`.

| Method | Route                  | Auth | Request Body                       | Response                                          |
| ------ | ---------------------- | ---- | ---------------------------------- | ------------------------------------------------- |
| GET    | `/health`              | No   | —                                  | `{ status, provider, ollamaConnected, model, ... }` |
| GET    | `/health/ollama`       | No   | —                                  | Ollama reachability probe                         |
| POST   | `/signup`              | No   | `{ username, password }`           | `{ success, message }`                            |
| POST   | `/login`               | No   | `{ username, password }`           | `{ token, username }`                             |
| POST   | `/verify`              | Yes  | `{ text? , url? }`                 | `{ verdict, confidenceScore, summary, agents }`   |
| GET    | `/history`             | Yes  | —                                  | `Verification[]`                                   |
| DELETE | `/history/:id`         | Yes  | —                                  | `{ success, message }`                            |
| DELETE | `/history`             | Yes  | —                                  | `{ success, message, count }`                     |

---

## Environment Variables

All variables are documented in `backend/.env.example` and `frontend/.env.example`. Replace placeholders before deploying.

| Variable             | Where           | Required | Default                  | Purpose                                            |
| -------------------- | --------------- | -------- | ------------------------ | -------------------------------------------------- |
| `PORT`               | backend         | no       | `3000`                   | Express listen port                                |
| `HOST`               | backend         | no       | `0.0.0.0`                | Bind interface                                     |
| `PUBLIC_URL`         | backend         | no       | `''`                     | Exposed in `/health` for the SPA                   |
| `OLLAMA_HOST`        | backend         | no       | `http://localhost:11434` | Ollama daemon endpoint                             |
| `OLLAMA_MODEL`       | backend         | no       | `llama3.2`               | Model pulled via `ollama pull`                     |
| `JWT_SECRET`         | backend         | **yes**  | —                        | JWT signing key (≥ 16 chars, rotate per env)       |
| `VITE_API_BASE_URL`  | frontend        | yes (prod) | `http://localhost:3000` (dev) | Backend API base URL for the SPA bundle        |

---

## Assumptions & Decisions

- **Local-first LLM.** Default engine is local Ollama — no paid API keys are required to run the app end-to-end. A deterministic mock engine produces plausible outputs when Ollama is offline so the UI remains demo-able.
- **JWT in localStorage.** Acceptable for a portfolio / demo deployment; for a multi-tenant production system move to HTTP-only cookies + refresh tokens and add CSRF protection.
- **SQLite, single file.** Chosen for zero-ops deployment. Migrate to PostgreSQL for any multi-instance / horizontal-scale setup.
- **CORS.** Allows any `*.vercel.app` and any `*.ngrok*` origin so the Vercel SPA can hit an ngrok-tunnelled backend during development. Tighten to a single allow-list once production domains are known.
- **Article scraping** uses Jina Reader with a direct-fetch + HTML-strip fallback. Sites that block automated tools return a clear "paste text instead" message rather than a stack trace.
- **Truncation.** Text longer than 8 000 characters is truncated before the LLM call to avoid token-limit / rate-limit failures. The full input is still stored in history.
- **Dependencies pruned.** Unused packages (`@google/genai`, `groq-sdk`, `cheerio`) were removed during the production-prep pass.
- **No real secrets in source.** All `.env` files in the repo contain placeholders. Rotate any secret that previously appeared in commit history before going live.
