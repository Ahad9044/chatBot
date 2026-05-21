# Agentic chatbot (full stack)

This folder is a **small full-stack version** of your Streamlit LangGraph app:

- **Frontend:** **JavaScript** + **React** (Vite). It is the website users see: layout, forms, chat, animations.
- **Backend:** **Python** + **FastAPI** + **LangGraph** (same ideas as your `GraphBuilder` / nodes). It holds API keys, calls Groq and Tavily, and runs the graphs.

You do **not** need Docker. You run two processes: one for Python, one for React.

---

## How to explain it in an interview or README

1. **React (JavaScript)** runs in the browser. It loads settings from the API (`/api/meta`), sends the user’s message to `/api/chat` or `/api/ai-news`, and shows the response (plus Framer Motion for motion).
2. **Python** runs on your machine (or a server). **FastAPI** exposes HTTP routes. Those routes build the **LangGraph** graph (basic chat, web tools, or AI news), run it, and return JSON (or markdown fields for news).
3. **API keys** are entered in the React sidebar by each user and sent with each request to the local Python server (not stored in server `.env`).
4. **Conversation history** is saved in the browser (`localStorage`, per use case) and sent with each chat request so the model keeps context. Use **Clear chat** to reset.

---

## Prerequisites

- **Python 3.11+** (3.12 is fine)
- **Node.js 18+** (for `npm`)

---

## 1) Backend (Python)

```bash
cd agentic-chatbot-web/backend
python -m venv .venv
```

Activate the venv:

- **Windows (PowerShell):** `.\.venv\Scripts\Activate.ps1`
- **macOS/Linux:** `source .venv/bin/activate`

Then:

```bash
pip install -r requirements.txt
```

Copy the example env file and edit it:

- **Windows:** `copy .env.example .env`
- **macOS / Linux:** `cp .env.example .env`

**`.env`** is optional (CORS only). Users enter **Groq** and **Tavily** API keys in the web UI sidebar.

Start the API (from the **`backend`** folder):

```bash
python -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

Check: open `http://127.0.0.1:8000/health` — you should see `{"status":"ok"}`.

---

## 2) Frontend (React + JavaScript)

New terminal:

```bash
cd agentic-chatbot-web/frontend
npm install
npm run dev
```

Open the URL Vite prints (usually `http://localhost:5173`).

If the API is not on `http://127.0.0.1:8000`, create **`frontend/.env`**:

```env
VITE_API_URL=http://127.0.0.1:8000
```

---

## Project layout

| Path | Role |
|------|------|
| `frontend/src/App.jsx` | Main React UI |
| `frontend/src/api.js` | `fetch` calls to the Python API |
| `backend/app/main.py` | FastAPI routes (`/api/meta`, `/api/chat`, `/api/ai-news`) |
| `backend/agent/` | LangGraph graphs and nodes (ported from your Streamlit project) |

---

## Build static frontend (optional)

```bash
cd frontend
npm run build
```

Output is in `frontend/dist/`. You can serve that folder with any static host; the API must still be reachable from the browser (same or another origin, with CORS configured on the backend).
