"""
Mock "LLM" used to power the chat panel.

This is deliberately isolated behind a single async generator function,
`stream_answer`, so it's a one-function swap to call a real model later:

    async def stream_answer(question, page_title, page_content, history):
        async with client.messages.stream(
            model="claude-sonnet-5",
            messages=[*history, {"role": "user", "content": question}],
            system=f"Answer questions about this doc:\\n\\n{page_content}",
        ) as stream:
            async for text in stream.text_stream:
                yield text

For now it does simple extractive matching against the current page's
markdown so answers are still grounded in real doc content, and streams
the response word-by-word to exercise the same UI path a real model would.
"""
import asyncio
import re


def _split_paragraphs(markdown: str) -> list[tuple[str, str]]:
    """Return (heading, paragraph_text) pairs from a markdown document."""
    lines = markdown.split("\n")
    current_heading = ""
    buf: list[str] = []
    out: list[tuple[str, str]] = []

    def flush():
        text = "\n".join(buf).strip()
        if text and not text.startswith("```"):
            out.append((current_heading, text))

    for line in lines:
        if line.startswith("#"):
            flush()
            buf.clear()
            current_heading = line.lstrip("#").strip()
        elif line.strip() == "":
            flush()
            buf.clear()
        else:
            buf.append(line)
    flush()
    return out


_STOPWORDS = {
    "the", "a", "an", "is", "are", "was", "were", "does", "do", "did",
    "how", "what", "why", "when", "where", "which", "who", "to", "of",
    "in", "on", "for", "and", "or", "it", "this", "that", "can", "i",
    "you", "your", "my", "me", "about", "explain", "tell",
}


def _score(paragraph: str, question_words: set[str]) -> int:
    words = set(re.findall(r"[a-z0-9_]+", paragraph.lower()))
    return len(words & question_words)


def _best_matches(markdown: str, question: str, k: int = 2) -> list[tuple[str, str]]:
    paragraphs = _split_paragraphs(markdown)
    q_words = set(re.findall(r"[a-z0-9_]+", question.lower())) - _STOPWORDS
    scored = sorted(paragraphs, key=lambda p: _score(p[1], q_words), reverse=True)
    scored = [p for p in scored if _score(p[1], q_words) > 0]
    return scored[:k] if scored else paragraphs[:1]


def _compose_answer(question: str, page_title: str, page_content: str) -> str:
    matches = _best_matches(page_content, question)
    if not matches:
        return (
            f"I couldn't find anything in **{page_title}** that speaks "
            f"directly to that. Try rephrasing, or ask about a specific "
            f"section of the page."
        )

    opener = f"Based on **{page_title}**"
    if matches[0][0]:
        opener += f" (section \u201c{matches[0][0]}\u201d)"
    opener += ":\n\n"

    body_parts = []
    for heading, text in matches:
        snippet = text.strip()
        # Keep snippets reasonably short for a chat bubble.
        if len(snippet) > 480:
            snippet = snippet[:480].rsplit(" ", 1)[0] + "..."
        body_parts.append(snippet)

    body = "\n\n".join(body_parts)
    closer = "\n\nLet me know if you'd like more detail on any part of this."
    return opener + body + closer


async def stream_answer(question: str, page_title: str, page_content: str, history=None):
    """Yield the mock answer in word-sized chunks to simulate token streaming."""
    answer = _compose_answer(question, page_title, page_content)
    tokens = re.findall(r"\S+\s*", answer)
    for token in tokens:
        yield token
        await asyncio.sleep(0.018)
