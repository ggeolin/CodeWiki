const BASE = "http://127.0.0.1:8123";

async function handle(res) {
  if (!res.ok) {
    let detail = res.statusText;
    try {
      const body = await res.json();
      detail = body.detail || detail;
    } catch {
      /* ignore */
    }
    throw new Error(detail);
  }
  if (res.status === 204) return null;
  return res.json();
}

export const api = {
  listPages: () => fetch(`${BASE}/api/pages`).then(handle),

  getPage: (slug) => fetch(`${BASE}/api/pages/${slug}`).then(handle),

  createPage: (data) =>
    fetch(`${BASE}/api/pages`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    }).then(handle),

  updatePage: (slug, data) =>
    fetch(`${BASE}/api/pages/${slug}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    }).then(handle),

  deletePage: (slug) =>
    fetch(`${BASE}/api/pages/${slug}`, { method: "DELETE" }).then(handle),

  chatHistory: (slug) => fetch(`${BASE}/api/chat/${slug}/history`).then(handle),

  /**
   * Streams a chat answer via SSE-over-fetch. Calls onToken(text) for each
   * chunk and onDone() when the stream finishes.
   */
  async streamChat({ slug, question, history }, { onToken, onDone, onError }) {
    try {
      const res = await fetch(`${BASE}/api/chat/stream`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slug, question, history }),
      });
      if (!res.ok || !res.body) {
        throw new Error(`Chat request failed (${res.status})`);
      }
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        const events = buffer.split("\n\n");
        buffer = events.pop() ?? "";

        for (const raw of events) {
          const lines = raw.split("\n");
          const eventLine = lines.find((l) => l.startsWith("event:"));
          const dataLine = lines.find((l) => l.startsWith("data:"));
          if (!dataLine) continue;
          const payload = dataLine.slice(5).trim();

          if (eventLine?.includes("done")) {
            onDone?.();
            continue;
          }
          try {
            const parsed = JSON.parse(payload);
            if (parsed.token) onToken?.(parsed.token);
          } catch {
            /* ignore malformed chunk */
          }
        }
      }
      onDone?.();
    } catch (err) {
      onError?.(err);
    }
  },
};
