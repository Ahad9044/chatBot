import { AnimatePresence, motion } from "framer-motion";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import { fetchMeta, postAiNews, postChat } from "./api.js";
import {
  clearChatHistory,
  loadChatHistory,
  saveChatHistory,
  trimHistoryForApi,
} from "./chatHistory.js";
import MessageBubble from "./components/MessageBubble.jsx";

const DEFAULT_META = {
  page_title: "Agentic AI",
  usecase_options: ["Basic Chatbot", "Chatbot With Web", "AI News"],
  groq_model_options: ["llama-3.1-8b-instant", "llama-3.3-70b-versatile", "openai/gpt-oss-120b"],
};

function Field({ label, children, hint }) {
  return (
    <motion.div
      initial={{ opacity: 0, x: -8 }}
      animate={{ opacity: 1, x: 0 }}
      className="space-y-1.5"
    >
      <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500">
        {label}
      </label>
      {children}
      {hint ? <p className="text-xs text-slate-500">{hint}</p> : null}
    </motion.div>
  );
}

const selectClass =
  "w-full rounded-xl border border-white/10 bg-slate-900/80 px-3 py-2.5 text-sm text-white outline-none transition focus:border-cyan-400/50 focus:ring-2 focus:ring-cyan-400/20 disabled:opacity-50";

const inputClass =
  "w-full rounded-xl border border-white/10 bg-slate-900/80 px-3 py-2.5 text-sm text-white outline-none transition placeholder:text-slate-600 focus:border-cyan-400/50 focus:ring-2 focus:ring-cyan-400/20";

export default function App() {
  const [meta, setMeta] = useState(null);
  const [metaLoading, setMetaLoading] = useState(true);
  const [metaError, setMetaError] = useState("");

  const [usecase, setUsecase] = useState(DEFAULT_META.usecase_options[0]);
  const [model, setModel] = useState(DEFAULT_META.groq_model_options[0]);
  const [groqKey, setGroqKey] = useState("");
  const [tavilyKey, setTavilyKey] = useState("");
  const [showGroqKey, setShowGroqKey] = useState(false);
  const [showTavilyKey, setShowTavilyKey] = useState(false);

  const [input, setInput] = useState("");
  const [timeline, setTimeline] = useState([]);
  const [newsMd, setNewsMd] = useState("");
  const [timeframe, setTimeframe] = useState("Daily");

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const messagesEndRef = useRef(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setMetaLoading(true);
      try {
        const m = await fetchMeta();
        if (cancelled) return;
        setMeta(m);
        setUsecase(m.usecase_options[0] ?? DEFAULT_META.usecase_options[0]);
        setModel(m.groq_model_options[0] ?? DEFAULT_META.groq_model_options[0]);
        setMetaError("");
      } catch (e) {
        if (!cancelled) {
          setMetaError(
            (e?.message || String(e)) +
              " — Start the Python backend: uvicorn app.main:app --reload --port 8000"
          );
        }
      } finally {
        if (!cancelled) setMetaLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const options = meta ?? DEFAULT_META;
  const isNews = usecase === "AI News";
  const needsTavily = isNews || usecase === "Chatbot With Web";

  const keysReady = useMemo(() => {
    if (!groqKey.trim()) return false;
    if (needsTavily && !tavilyKey.trim()) return false;
    return true;
  }, [groqKey, tavilyKey, needsTavily]);

  const validateKeys = useCallback(() => {
    if (!groqKey.trim()) {
      setError("Enter your Groq API key in the sidebar.");
      return false;
    }
    if (needsTavily && !tavilyKey.trim()) {
      setError("This use case needs a Tavily API key in the sidebar.");
      return false;
    }
    return true;
  }, [groqKey, tavilyKey, needsTavily]);

  const onSendChat = useCallback(async () => {
    const msg = input.trim();
    if (!msg || busy || isNews) return;
    if (!validateKeys()) return;

    const priorHistory = timeline;
    const optimistic = [...priorHistory, { role: "user", content: msg }];
    setTimeline(optimistic);
    setInput("");
    setBusy(true);
    setError("");

    try {
      const res = await postChat({
        message: msg,
        usecase,
        model,
        history: trimHistoryForApi(priorHistory),
        groqApiKey: groqKey.trim(),
        tavilyApiKey: needsTavily ? tavilyKey.trim() : null,
      });
      setTimeline(res.messages ?? optimistic);
    } catch (e) {
      setTimeline(priorHistory);
      setInput(msg);
      setError(e?.message || String(e));
    } finally {
      setBusy(false);
    }
  }, [busy, input, isNews, model, usecase, groqKey, tavilyKey, needsTavily, validateKeys, timeline]);

  const onClearChat = useCallback(() => {
    setTimeline([]);
    clearChatHistory(usecase);
    setError("");
  }, [usecase]);

  const onFetchNews = useCallback(async () => {
    if (busy || !isNews) return;
    if (!validateKeys()) return;

    setBusy(true);
    setError("");
    setNewsMd("");
    try {
      const res = await postAiNews({
        timeframe,
        model,
        groqApiKey: groqKey.trim(),
        tavilyApiKey: tavilyKey.trim(),
      });
      setNewsMd(res.markdown ?? "");
    } catch (e) {
      setError(e?.message || String(e));
    } finally {
      setBusy(false);
    }
  }, [busy, isNews, model, timeframe, groqKey, tavilyKey, validateKeys]);

  useEffect(() => {
    if (!isNews) {
      setTimeline(loadChatHistory(usecase));
    } else {
      setTimeline([]);
    }
    setNewsMd("");
    setError("");
  }, [usecase, isNews]);

  useEffect(() => {
    if (!isNews && timeline.length > 0) {
      saveChatHistory(usecase, timeline);
    }
  }, [timeline, usecase, isNews]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [timeline, busy]);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="relative flex min-h-screen flex-col lg:flex-row"
    >
      {/* Ambient background */}
      <motion.div
        aria-hidden
        className="pointer-events-none fixed inset-0 -z-10 overflow-hidden"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
      >
        <div className="absolute -left-32 top-0 h-96 w-96 rounded-full bg-cyan-500/20 blur-[120px]" />
        <motion.div
          className="absolute -right-24 top-1/4 h-80 w-80 rounded-full bg-indigo-600/25 blur-[100px]"
          animate={{ scale: [1, 1.08, 1], opacity: [0.4, 0.55, 0.4] }}
          transition={{ duration: 8, repeat: Infinity, ease: "easeInOut" }}
        />
        <div className="absolute bottom-0 left-1/3 h-72 w-72 rounded-full bg-violet-600/15 blur-[90px]" />
      </motion.div>

      {/* Sidebar */}
      <aside className="w-full shrink-0 border-b border-white/10 bg-slate-950/70 p-5 backdrop-blur-xl lg:w-80 lg:border-b-0 lg:border-r xl:w-96">
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-6 flex items-center gap-3"
        >
          <motion.div
            className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-cyan-400 to-indigo-500 text-lg font-bold shadow-lg shadow-cyan-500/25"
            whileHover={{ scale: 1.05, rotate: 3 }}
          >
            AI
          </motion.div>
          <motion.div>
            <h1 className="text-lg font-bold tracking-tight text-white">{options.page_title}</h1>
            <p className="text-xs text-slate-500">LangGraph · React · Python</p>
          </motion.div>
        </motion.div>

        {metaLoading ? (
          <p className="mb-4 animate-pulse text-xs text-cyan-400/80">Connecting to backend…</p>
        ) : null}
        {metaError ? (
          <p className="mb-4 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
            {metaError}
          </p>
        ) : null}

        <div className="space-y-4">
          <Field label="Use case">
            <select
              className={selectClass}
              value={usecase}
              onChange={(e) => setUsecase(e.target.value)}
            >
              {options.usecase_options.map((u) => (
                <option key={u} value={u}>
                  {u}
                </option>
              ))}
            </select>
          </Field>

          <Field label="Groq model">
            <select className={selectClass} value={model} onChange={(e) => setModel(e.target.value)}>
              {options.groq_model_options.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </Field>

          <Field
            label="Groq API key"
            hint={
              <>
                Get one at{" "}
                <a
                  href="https://console.groq.com/keys"
                  target="_blank"
                  rel="noreferrer"
                  className="text-cyan-400 hover:underline"
                >
                  console.groq.com
                </a>
                . Stored only in your browser session.
              </>
            }
          >
            <motion.div className="relative" whileFocus={{ scale: 1.01 }}>
              <input
                type={showGroqKey ? "text" : "password"}
                className={inputClass}
                value={groqKey}
                onChange={(e) => setGroqKey(e.target.value)}
                placeholder="gsk_..."
                autoComplete="off"
              />
              <button
                type="button"
                onClick={() => setShowGroqKey((v) => !v)}
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg px-2 py-1 text-[10px] font-medium text-slate-400 hover:bg-white/5 hover:text-white"
              >
                {showGroqKey ? "Hide" : "Show"}
              </button>
            </motion.div>
          </Field>

          <AnimatePresence>
            {needsTavily ? (
              <motion.div
                key="tavily"
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
              >
                <Field
                  label="Tavily API key"
                  hint={
                    <>
                      Required for web search / news.{" "}
                      <a
                        href="https://app.tavily.com"
                        target="_blank"
                        rel="noreferrer"
                        className="text-cyan-400 hover:underline"
                      >
                        app.tavily.com
                      </a>
                    </>
                  }
                >
                  <motion.div className="relative" whileFocus={{ scale: 1.01 }}>
                    <input
                      type={showTavilyKey ? "text" : "password"}
                      className={inputClass}
                      value={tavilyKey}
                      onChange={(e) => setTavilyKey(e.target.value)}
                      placeholder="tvly-..."
                      autoComplete="off"
                    />
                    <button
                      type="button"
                      onClick={() => setShowTavilyKey((v) => !v)}
                      className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg px-2 py-1 text-[10px] font-medium text-slate-400 hover:bg-white/5 hover:text-white"
                    >
                      {showTavilyKey ? "Hide" : "Show"}
                    </button>
                  </motion.div>
                </Field>
              </motion.div>
            ) : null}
          </AnimatePresence>

          {isNews ? (
            <Field label="News timeframe">
              <select
                className={selectClass}
                value={timeframe}
                onChange={(e) => setTimeframe(e.target.value)}
              >
                <option>Daily</option>
                <option>Weekly</option>
                <option>Monthly</option>
              </select>
            </Field>
          ) : null}
        </div>

        <motion.p
          className="mt-6 rounded-xl border border-dashed border-white/10 bg-white/[0.02] p-3 text-xs leading-relaxed text-slate-500"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.2 }}
        >
          Your API keys are sent only to your local Python server for each request. They are not saved on the
          server disk.
          <span className="mt-2 block text-cyan-500/80">
            Tip: use <strong className="text-cyan-400">llama-3.1-8b-instant</strong> for fastest replies. Clear
            long chats if responses slow down.
          </span>
        </motion.p>
      </aside>

      {/* Main panel */}
      <main className="relative z-10 flex min-h-[60vh] flex-1 flex-col p-4 lg:min-h-screen lg:p-6">
        <motion.section
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ type: "spring", stiffness: 200, damping: 24 }}
          className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-3xl border border-white/10 bg-slate-900/40 shadow-2xl shadow-black/40 backdrop-blur-md"
        >
          <header className="flex items-center justify-between border-b border-white/10 px-5 py-4">
            <div>
              <h2 className="text-lg font-semibold text-white">{isNews ? "AI News Explorer" : "Chat"}</h2>
              <p className="text-xs text-slate-500">
                {usecase}
                {!isNews && timeline.length > 0 ? ` · ${timeline.length} messages (saved locally)` : ""}
              </p>
            </div>
            <motion.div className="flex items-center gap-2">
              {!isNews && timeline.length > 0 ? (
                <motion.button
                  type="button"
                  whileHover={{ scale: 1.03 }}
                  whileTap={{ scale: 0.97 }}
                  onClick={onClearChat}
                  disabled={busy}
                  className="rounded-xl border border-white/10 bg-slate-800/80 px-3 py-1.5 text-xs font-medium text-slate-300 hover:border-rose-500/40 hover:text-rose-200 disabled:opacity-50"
                >
                  Clear chat
                </motion.button>
              ) : null}
              <span
                className={`rounded-full px-3 py-1 text-xs font-medium ${
                  keysReady
                    ? "border border-emerald-500/40 bg-emerald-500/10 text-emerald-300"
                    : "border border-slate-600/50 bg-slate-800/50 text-slate-400"
                }`}
              >
                {keysReady ? "Keys ready" : "Add API keys"}
              </span>
            </motion.div>
          </header>

          <AnimatePresence>
            {error ? (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                className="mx-4 mt-3 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-200"
              >
                {error}
              </motion.div>
            ) : null}
          </AnimatePresence>

          {isNews ? (
            <motion.div
              className="flex flex-1 flex-col overflow-auto p-5"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
            >
              <motion.button
                type="button"
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                onClick={onFetchNews}
                disabled={busy}
                className="mb-5 w-full rounded-2xl bg-gradient-to-r from-cyan-500 to-indigo-500 py-3 text-sm font-semibold text-slate-950 shadow-lg shadow-cyan-500/20 disabled:opacity-50"
              >
                {busy ? "Fetching & summarizing…" : "Fetch latest AI news"}
              </motion.button>
              {newsMd ? (
                <motion.article
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="prose-agent rounded-2xl border border-white/5 bg-slate-950/50 p-5"
                >
                  <ReactMarkdown>{newsMd}</ReactMarkdown>
                </motion.article>
              ) : (
                <p className="text-center text-sm text-slate-500">
                  Choose a timeframe and fetch. Results appear as markdown.
                </p>
              )}
            </motion.div>
          ) : (
            <>
              <motion.div
                layout
                className="relative z-10 flex flex-1 flex-col gap-3 overflow-y-auto p-5"
              >
                {timeline.length === 0 ? (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.98 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="flex flex-1 flex-col items-center justify-center gap-3 text-center"
                  >
                    <div className="rounded-2xl border border-dashed border-white/10 bg-white/[0.02] px-8 py-10">
                      <p className="text-sm text-slate-400">
                        Enter your Groq key, type a message below, and press Send.
                      </p>
                    </div>
                  </motion.div>
                ) : (
                  <>
                    {timeline.map((item, idx) => (
                      <MessageBubble key={`${idx}-${item.role}-${item.content?.slice(0, 24)}`} item={item} index={idx} />
                    ))}
                    {busy ? (
                      <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        className="mr-auto flex items-center gap-2 rounded-2xl border border-cyan-400/20 bg-cyan-500/10 px-4 py-2 text-xs text-cyan-200"
                      >
                        <span className="h-3 w-3 animate-spin rounded-full border-2 border-cyan-400/30 border-t-cyan-400" />
                        Thinking…
                      </motion.div>
                    ) : null}
                    <motion.div ref={messagesEndRef} />
                  </>
                )}
              </motion.div>

              {/* Composer — explicit z-index, no disabled unless sending */}
              <div className="relative z-20 shrink-0 border-t border-white/10 bg-slate-950/60 p-4 backdrop-blur-sm">
                <textarea
                  id="chat-input"
                  name="message"
                  rows={3}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey && (e.metaKey || e.ctrlKey)) {
                      e.preventDefault();
                      onSendChat();
                    }
                  }}
                  placeholder="Ask anything… (Ctrl+Enter to send, Shift+Enter for new line)"
                  readOnly={busy}
                  className="pointer-events-auto w-full resize-y rounded-2xl border border-white/15 bg-slate-900 px-4 py-3 text-sm text-white outline-none ring-0 transition placeholder:text-slate-600 focus:border-cyan-400/60 focus:ring-2 focus:ring-cyan-400/25 read-only:opacity-60"
                />
                <motion.div
                  className="mt-3 flex flex-wrap items-center justify-between gap-3"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                >
                  <span className="text-xs text-slate-500">Ctrl+Enter to send · Shift+Enter for newline</span>
                  <motion.button
                    type="button"
                    whileHover={{ scale: 1.03 }}
                    whileTap={{ scale: 0.97 }}
                    onClick={onSendChat}
                    disabled={busy || !input.trim()}
                    className="rounded-xl bg-gradient-to-r from-cyan-400 to-indigo-500 px-6 py-2.5 text-sm font-semibold text-slate-950 shadow-lg shadow-cyan-500/25 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    {busy ? "Sending…" : "Send"}
                  </motion.button>
                </motion.div>
              </div>
            </>
          )}
        </motion.section>
      </main>
    </motion.div>
  );
}
