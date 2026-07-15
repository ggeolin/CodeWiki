import { useEffect, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Sparkles, Send, Trash2, User } from "lucide-react";
import { api } from "../api";

const SUGGESTIONS_BY_SLUG = {
  overview: ["What are the core pieces?", "Why was Flowbase built this way?"],
  "getting-started": ["How do I run my first flow?", "What does flowbase init create?"],
  architecture: ["How does the execution engine work?", "How is this different from a task queue?"],
  "data-flow": ["What happens if a node fails?", "Can one output feed multiple nodes?"],
  "api-reference": ["What does Engine.run return?", "What methods does Graph expose?"],
  configuration: ["How do I set provider credentials?", "How do environments work?"],
  deployment: ["How do I deploy a flow?", "How does rollback work?"],
  contributing: ["How do I add a new node type?", "What should I check before opening a PR?"],
  faq: ["Can a flow call another flow?", "Is the visual editor required?"],
};

export default function ChatPanel({ page }) {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const scrollRef = useRef(null);
  const cancelledSlugRef = useRef(null);

  useEffect(() => {
    if (!page) return;
    let ignore = false;
    setLoadingHistory(true);
    api
      .chatHistory(page.slug)
      .then((history) => {
        if (ignore) return;
        setMessages(history.map((h) => ({ role: h.role, content: h.content })));
      })
      .catch(() => {})
      .finally(() => !ignore && setLoadingHistory(false));
    return () => {
      ignore = true;
    };
  }, [page?.slug]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, streaming]);

  const send = (text) => {
    const question = (text ?? input).trim();
    if (!question || streaming || !page) return;

    const history = messages.map((m) => ({ role: m.role, content: m.content }));
    const nextMessages = [...messages, { role: "user", content: question }, { role: "assistant", content: "" }];
    setMessages(nextMessages);
    setInput("");
    setStreaming(true);
    const slugAtSend = page.slug;

    api.streamChat(
      { slug: slugAtSend, question, history },
      {
        onToken: (token) => {
          if (cancelledSlugRef.current === slugAtSend) return;
          setMessages((prev) => {
            const copy = [...prev];
            const last = copy[copy.length - 1];
            if (last?.role === "assistant") {
              copy[copy.length - 1] = { ...last, content: last.content + token };
            }
            return copy;
          });
        },
        onDone: () => setStreaming(false),
        onError: () => {
          setStreaming(false);
          setMessages((prev) => {
            const copy = [...prev];
            const last = copy[copy.length - 1];
            if (last?.role === "assistant" && last.content === "") {
              copy[copy.length - 1] = {
                ...last,
                content: "Sorry — I couldn't reach the backend. Is it running on port 8123?",
              };
            }
            return copy;
          });
        },
      }
    );
  };

  const clear = () => {
    cancelledSlugRef.current = page?.slug;
    setMessages([]);
    setStreaming(false);
  };

  const suggestions = page ? SUGGESTIONS_BY_SLUG[page.slug] ?? [] : [];

  return (
    <aside className="relative flex h-full w-[380px] shrink-0 flex-col overflow-hidden border-l border-paper-border bg-paper">
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-px"
        style={{ background: "linear-gradient(90deg, transparent, var(--color-ai), transparent)" }}
      />
      <header className="flex shrink-0 items-center justify-between px-5 py-3.5">
        <div className="flex items-center gap-2">
          <div className="flex h-6 w-6 items-center justify-center rounded-md bg-ai-soft text-ai">
            <Sparkles size={13} />
          </div>
          <div>
            <div className="text-[13.5px] font-semibold text-text">Ask about this page</div>
            <div className="truncate text-[11.5px] text-text-faint">{page?.title ?? "—"}</div>
          </div>
        </div>
        {messages.length > 0 && (
          <button
            onClick={clear}
            title="Clear conversation"
            className="rounded-md p-1.5 text-text-faint transition-colors hover:bg-paper-raised hover:text-text-soft"
          >
            <Trash2 size={14} />
          </button>
        )}
      </header>

      <div ref={scrollRef} className="flex-1 space-y-4 overflow-y-auto px-5 pb-3">
        {loadingHistory ? (
          <div className="pt-6 text-center text-[12.5px] text-text-faint">Loading conversation…</div>
        ) : messages.length === 0 ? (
          <div className="flex flex-col gap-4 pt-2">
            <p className="text-[13px] leading-relaxed text-text-soft">
              Ask a question grounded in <strong className="text-text">{page?.title}</strong>. Answers
              stream in as they're generated, and cite the section they're drawn from.
            </p>
            {suggestions.length > 0 && (
              <div className="flex flex-col gap-1.5">
                {suggestions.map((s) => (
                  <button
                    key={s}
                    onClick={() => send(s)}
                    className="rounded-lg border border-paper-border bg-paper-raised px-3 py-2 text-left text-[12.5px] text-text-soft transition-colors hover:border-ai/40 hover:text-text"
                  >
                    {s}
                  </button>
                ))}
              </div>
            )}
          </div>
        ) : (
          messages.map((m, i) => (
            <ChatBubble
              key={i}
              role={m.role}
              content={m.content}
              streaming={streaming && i === messages.length - 1 && m.role === "assistant"}
            />
          ))
        )}
      </div>

      <div className="shrink-0 border-t border-paper-border p-3">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            send();
          }}
          className="flex items-end gap-2 rounded-xl border border-paper-border bg-paper-raised p-2 focus-within:border-ai/50"
        >
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                send();
              }
            }}
            placeholder="Ask a question…"
            rows={1}
            className="max-h-28 flex-1 resize-none bg-transparent px-1.5 py-1 text-[13px] text-text placeholder:text-text-faint focus:outline-none"
          />
          <button
            type="submit"
            disabled={!input.trim() || streaming}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-ai text-invert transition-opacity hover:opacity-90 disabled:opacity-30"
          >
            <Send size={14} />
          </button>
        </form>
      </div>
    </aside>
  );
}

function ChatBubble({ role, content, streaming }) {
  const isUser = role === "user";
  return (
    <div className={`msg-in flex gap-2.5 ${isUser ? "flex-row-reverse" : ""}`}>
      <div
        className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${
          isUser ? "bg-paper-raised text-text-soft" : "bg-ai-soft text-ai"
        }`}
      >
        {isUser ? <User size={12} /> : <Sparkles size={12} />}
      </div>
      <div
        className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-[13px] leading-relaxed ${
          isUser
            ? "rounded-tr-sm bg-ink text-invert"
            : "rounded-tl-sm border border-paper-border bg-paper text-text"
        }`}
      >
        {content ? (
          isUser ? (
            <span className="whitespace-pre-wrap">{content}</span>
          ) : (
            <div className="chat-prose">
              <ReactMarkdown remarkPlugins={[remarkGfm]}>{content}</ReactMarkdown>
              {streaming && <span className="stream-cursor" />}
            </div>
          )
        ) : (
          <ThinkingDots />
        )}
      </div>
    </div>
  );
}

function ThinkingDots() {
  return (
    <span className="inline-flex items-center gap-1 py-1">
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          className="h-1.5 w-1.5 animate-bounce rounded-full bg-ai/60"
          style={{ animationDelay: `${i * 0.12}s` }}
        />
      ))}
    </span>
  );
}
