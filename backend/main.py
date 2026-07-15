import json
import re

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field

from database import get_db, init_db, now_iso, row_to_dict
from llm import stream_answer
from seed_data import PAGES

app = FastAPI(title="CodeWiki API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ---------------------------------------------------------------- startup --

@app.on_event("startup")
def startup():
    init_db()
    with get_db() as conn:
        count = conn.execute("SELECT COUNT(*) AS c FROM pages").fetchone()["c"]
        if count == 0:
            for page in PAGES:
                conn.execute(
                    """INSERT INTO pages (slug, title, section, content, order_index, updated_at)
                       VALUES (?, ?, ?, ?, ?, ?)""",
                    (
                        page["slug"],
                        page["title"],
                        page["section"],
                        page["content"],
                        page["order_index"],
                        now_iso(),
                    ),
                )


# ----------------------------------------------------------------- models --

class PageCreate(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    section: str = Field(min_length=1, max_length=100)
    content: str = ""
    slug: str | None = None


class PageUpdate(BaseModel):
    title: str | None = None
    section: str | None = None
    content: str | None = None


class ChatRequest(BaseModel):
    slug: str
    question: str = Field(min_length=1, max_length=2000)
    history: list[dict] = []


def slugify(text: str) -> str:
    s = re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")
    return s or "page"


# ----------------------------------------------------------------- pages ---

@app.get("/api/pages")
def list_pages():
    with get_db() as conn:
        rows = conn.execute(
            "SELECT id, slug, title, section, order_index, updated_at "
            "FROM pages ORDER BY section, order_index, title"
        ).fetchall()
        return [row_to_dict(r) for r in rows]


@app.get("/api/pages/{slug}")
def get_page(slug: str):
    with get_db() as conn:
        row = conn.execute("SELECT * FROM pages WHERE slug = ?", (slug,)).fetchone()
        if not row:
            raise HTTPException(404, f"No page with slug '{slug}'")
        return row_to_dict(row)


@app.post("/api/pages", status_code=201)
def create_page(body: PageCreate):
    slug = slugify(body.slug or body.title)
    with get_db() as conn:
        existing = conn.execute("SELECT id FROM pages WHERE slug = ?", (slug,)).fetchone()
        if existing:
            raise HTTPException(409, f"A page with slug '{slug}' already exists")
        max_order = conn.execute(
            "SELECT COALESCE(MAX(order_index), -1) AS m FROM pages WHERE section = ?",
            (body.section,),
        ).fetchone()["m"]
        conn.execute(
            """INSERT INTO pages (slug, title, section, content, order_index, updated_at)
               VALUES (?, ?, ?, ?, ?, ?)""",
            (slug, body.title, body.section, body.content, max_order + 1, now_iso()),
        )
        row = conn.execute("SELECT * FROM pages WHERE slug = ?", (slug,)).fetchone()
        return row_to_dict(row)


@app.put("/api/pages/{slug}")
def update_page(slug: str, body: PageUpdate):
    with get_db() as conn:
        row = conn.execute("SELECT * FROM pages WHERE slug = ?", (slug,)).fetchone()
        if not row:
            raise HTTPException(404, f"No page with slug '{slug}'")

        title = body.title if body.title is not None else row["title"]
        section = body.section if body.section is not None else row["section"]
        content = body.content if body.content is not None else row["content"]

        conn.execute(
            "UPDATE pages SET title = ?, section = ?, content = ?, updated_at = ? WHERE slug = ?",
            (title, section, content, now_iso(), slug),
        )
        updated = conn.execute("SELECT * FROM pages WHERE slug = ?", (slug,)).fetchone()
        return row_to_dict(updated)


@app.delete("/api/pages/{slug}", status_code=204)
def delete_page(slug: str):
    with get_db() as conn:
        row = conn.execute("SELECT id FROM pages WHERE slug = ?", (slug,)).fetchone()
        if not row:
            raise HTTPException(404, f"No page with slug '{slug}'")
        conn.execute("DELETE FROM pages WHERE slug = ?", (slug,))
        conn.execute("DELETE FROM chat_messages WHERE page_slug = ?", (slug,))
    return None


# ------------------------------------------------------------------ chat ---

@app.get("/api/chat/{slug}/history")
def chat_history(slug: str):
    with get_db() as conn:
        rows = conn.execute(
            "SELECT role, content, created_at FROM chat_messages "
            "WHERE page_slug = ? ORDER BY id ASC",
            (slug,),
        ).fetchall()
        return [row_to_dict(r) for r in rows]


@app.post("/api/chat/stream")
async def chat_stream(body: ChatRequest):
    with get_db() as conn:
        page = conn.execute("SELECT * FROM pages WHERE slug = ?", (body.slug,)).fetchone()
        if not page:
            raise HTTPException(404, f"No page with slug '{body.slug}'")
        conn.execute(
            "INSERT INTO chat_messages (page_slug, role, content, created_at) VALUES (?, ?, ?, ?)",
            (body.slug, "user", body.question, now_iso()),
        )

    page_title = page["title"]
    page_content = page["content"]

    async def event_generator():
        full_answer = ""
        async for token in stream_answer(body.question, page_title, page_content, body.history):
            full_answer += token
            yield f"data: {json.dumps({'token': token})}\n\n"

        with get_db() as conn:
            conn.execute(
                "INSERT INTO chat_messages (page_slug, role, content, created_at) VALUES (?, ?, ?, ?)",
                (body.slug, "assistant", full_answer, now_iso()),
            )
        yield f"event: done\ndata: {json.dumps({'done': True})}\n\n"

    return StreamingResponse(
        event_generator(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "X-Accel-Buffering": "no",
        },
    )


@app.get("/api/health")
def health():
    return {"status": "ok"}
