const rawBase = import.meta.env.VITE_API_URL ?? "";
const base = rawBase.replace(/\/$/, "");

function formatErrorDetail(detail) {
  if (detail == null) return "";
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail)) {
    return detail
      .map((d) => (typeof d === "object" && d?.msg ? `${d.loc?.join?.(".") ?? ""}: ${d.msg}` : String(d)))
      .join("\n");
  }
  return String(detail);
}

async function readApiError(res) {
  const text = await res.text();
  try {
    const j = JSON.parse(text);
    return formatErrorDetail(j.detail) || text || res.statusText;
  } catch {
    return text || res.statusText;
  }
}

export async function fetchMeta() {
  const r = await fetch(`${base}/api/meta`);
  if (!r.ok) throw new Error(await readApiError(r));
  return r.json();
}

export async function postChat({ message, usecase, model, groqApiKey, tavilyApiKey, history = [] }) {
  const body = {
    message,
    usecase,
    model,
    groq_api_key: groqApiKey,
    tavily_api_key: tavilyApiKey || null,
    history,
  };
  const r = await fetch(`${base}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!r.ok) throw new Error(await readApiError(r));
  return r.json();
}

export async function postAiNews({ timeframe, model, groqApiKey, tavilyApiKey }) {
  const r = await fetch(`${base}/api/ai-news`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      timeframe,
      model,
      groq_api_key: groqApiKey,
      tavily_api_key: tavilyApiKey,
    }),
  });
  if (!r.ok) throw new Error(await readApiError(r));
  return r.json();
}
