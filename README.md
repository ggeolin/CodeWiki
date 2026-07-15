# CodeWiki

A markdown-based code wiki with a live AI chat panel, in the spirit of
Google's CodeWiki / DeepWiki-style docs tools — three panes: a page
navigator, a markdown reader/editor, and a streaming Q&A assistant scoped
to whatever page you're reading.

- **Frontend:** React + Vite + Tailwind CSS v4
- **Backend:** FastAPI + SQLite
- **Chat:** Server-Sent Events (SSE) streaming, currently backed by a mock
  "LLM" so the whole thing runs with zero API keys

## Quick start

You'll need two terminals — one for the backend, one for the frontend.

### 1. Backend

```bash
cd backend
python3 -m venv venv && source venv/bin/activate   # optional but recommended
pip install -r requirements.txt
uvicorn main:app --reload --port 8123
```

This creates `backend/wiki.db` on first run and seeds it with a sample
wiki (an 9-page docs set for a fictional project called "Flowbase") so
there's real content to browse and chat about immediately.

### 2. Frontend

```bash
cd frontend
npm install
npm run dev
```

Open **http://localhost:5173**. The frontend expects the API at
`http://127.0.0.1:8123` (see `frontend/src/api.js` — change `BASE` there
if you run the backend elsewhere).

## What's implemented

1. **Markdown-native storage.** Every page is stored as raw markdown text
   in SQLite (`pages.content`). The editor is a direct textarea over that
   markdown — what you save is exactly what's in the database, no hidden
   transformation.
2. **Read / Edit toggle.** Preview renders the markdown (GFM tables,
   fenced code blocks with syntax highlighting, etc.); Edit exposes the
   raw source with a Save button that PUTs it back to the API.
3. **Streaming chat, scoped to the open page.** The right panel asks
   questions against whichever page is open, and the answer streams in
   token-by-token over SSE rather than appearing all at once.
4. Multi-page wiki with a grouped sidebar, search-filter, and a "New
   page" flow for adding pages on the fly.
5. Chat history persists per page (`chat_messages` table) and reloads
   when you revisit a page.

## Swapping in a real LLM

The mock model lives entirely in `backend/llm.py`, behind one function:

```python
async def stream_answer(question, page_title, page_content, history):
    ...
    yield token
```

Right now it does simple extractive matching against the page's markdown
and streams the result word-by-word — grounded, but not a real model. To
use Anthropic's API instead, replace the body with something like:

```python
import anthropic
client = anthropic.AsyncAnthropic()  # reads ANTHROPIC_API_KEY

async def stream_answer(question, page_title, page_content, history):
    async with client.messages.stream(
        model="claude-sonnet-5",
        max_tokens=1024,
        system=f"Answer questions about this documentation page:\n\n{page_content}",
        messages=[*history, {"role": "user", "content": question}],
    ) as stream:
        async for text in stream.text_stream:
            yield text
```

No changes are needed anywhere else — `main.py`'s `/api/chat/stream`
endpoint already forwards whatever `stream_answer` yields as SSE chunks,
and the frontend already parses SSE.

## Project layout

```
backend/
  main.py          FastAPI app: page CRUD + streaming chat endpoint
  database.py       SQLite connection + schema
  seed_data.py       Sample wiki content (9 pages)
  llm.py               Mock LLM — swap this for a real provider
  requirements.txt

frontend/
  src/
    App.jsx                 Top-level layout & state
    api.js                    fetch client incl. SSE stream parser
    components/
      Sidebar.jsx              Page navigator
      DocumentPanel.jsx    Markdown preview/edit
      ChatPanel.jsx           Streaming chat
      NewPageModal.jsx    "New page" form
    index.css                  Design tokens (Tailwind v4 @theme) + prose styles
```

## Notes

- CORS is currently locked to `localhost:5173` in `backend/main.py` — update
  `allow_origins` if you serve the frontend elsewhere.
- The database file (`backend/wiki.db`) is gitignored-worthy but included
  in `.gitignore` isn't set up since this isn't a git repo yet — delete
  `wiki.db` any time to reseed from scratch.
- Fonts (Fraunces / Inter / JetBrains Mono) load from Google Fonts via
  `index.html`. If you're running somewhere without internet access,
  swap those `<link>` tags for local font files.
