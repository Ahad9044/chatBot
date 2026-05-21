import os

from langchain_core.messages import AIMessage, BaseMessage, HumanMessage, ToolMessage

from agent.config_ui import Config
from agent.graph_builder import GraphBuilder
from agent.llm_groq import get_groq_chat_model
from agent.nodes.ai_news_node import initial_ai_news_state
from app.graph_cache import get_cached_graph
from app.schemas import ChatMessageItem

# Smaller window = fewer tokens = faster Groq responses
MAX_CONTEXT_MESSAGES = 20
MAX_MESSAGE_CHARS = 2500


def _set_tavily_key(tavily_api_key: str) -> None:
    key = tavily_api_key.strip()
    if key:
        os.environ["TAVILY_API_KEY"] = key


def _clip(text: str) -> str:
    t = str(text or "")
    if len(t) <= MAX_MESSAGE_CHARS:
        return t
    return t[:MAX_MESSAGE_CHARS] + "…"


def _serialize_messages(messages: list[BaseMessage]) -> list[ChatMessageItem]:
    items: list[ChatMessageItem] = []
    for m in messages:
        if isinstance(m, HumanMessage):
            items.append(ChatMessageItem(role="user", content=_clip(m.content)))
        elif isinstance(m, ToolMessage):
            items.append(ChatMessageItem(role="tool", content=_clip(m.content)))
        elif isinstance(m, AIMessage):
            text = m.content or ""
            if isinstance(text, list):
                text = " ".join(str(part) for part in text)
            if str(text).strip():
                items.append(ChatMessageItem(role="assistant", content=_clip(text)))
    return items


def _history_to_lc(history: list[ChatMessageItem], *, include_tools: bool) -> list[BaseMessage]:
    """Replay chat history. Tool turns are skipped by default (saves tokens, faster)."""
    trimmed = history[-MAX_CONTEXT_MESSAGES:]
    lc: list[BaseMessage] = []
    for item in trimmed:
        role = (item.role or "").strip().lower()
        content = _clip(item.content)
        if not content.strip():
            continue
        if role == "user":
            lc.append(HumanMessage(content=content))
        elif role == "assistant":
            lc.append(AIMessage(content=content))
        elif role == "tool" and include_tools:
            lc.append(ToolMessage(content=content, tool_call_id="history"))
    return lc


def build_messages_for_turn(
    history: list[ChatMessageItem],
    new_message: str,
    *,
    include_tools: bool = False,
) -> list[BaseMessage]:
    lc = _history_to_lc(history, include_tools=include_tools)
    lc.append(HumanMessage(content=_clip(new_message.strip())))
    return lc


def run_basic_chatbot_fast(groq_api_key: str, model_name: str, lc_messages: list[BaseMessage]) -> str:
    """Skip LangGraph compile — single LLM call (fastest path)."""
    llm = get_groq_chat_model(groq_api_key, model_name)
    response = llm.invoke(lc_messages)
    return str(response.content or "")


def run_basic_chatbot(graph, lc_messages: list[BaseMessage]) -> str:
    res = graph.invoke({"messages": lc_messages})
    messages = res.get("messages") or []
    if not messages:
        return ""
    last = messages[-1]
    return str(getattr(last, "content", last) or "")


def run_chatbot_with_web(
    graph,
    lc_messages: list[BaseMessage],
    history: list[ChatMessageItem],
) -> list[ChatMessageItem]:
    prior_len = len(_history_to_lc(history, include_tools=False))
    res = graph.invoke({"messages": lc_messages})
    raw = res.get("messages") or []
    new_raw = raw[prior_len:] if prior_len < len(raw) else raw
    new_items = _serialize_messages(new_raw)
    return list(history) + new_items


def merge_basic_turn(history: list[ChatMessageItem], user_text: str, assistant_text: str) -> list[ChatMessageItem]:
    updated = list(history)
    updated.append(ChatMessageItem(role="user", content=user_text))
    updated.append(ChatMessageItem(role="assistant", content=assistant_text))
    return updated[-MAX_CONTEXT_MESSAGES:]


def run_ai_news(graph, timeframe: str) -> str:
    label = timeframe.strip()
    if label not in ("Daily", "Weekly", "Monthly"):
        raise ValueError("timeframe must be Daily, Weekly, or Monthly")
    state = graph.invoke(initial_ai_news_state(label))
    md = state.get("summary") or ""
    if not md:
        raise ValueError("No summary returned from AI News graph.")
    return md


def get_graph(usecase: str, model_name: str, groq_api_key: str, tavily_api_key: str | None = None):
    def _build():
        groq = (groq_api_key or "").strip()
        if not groq:
            raise ValueError("Groq API key is required.")
        u = usecase.strip()
        if u in ("Chatbot With Web", "AI News"):
            tav = (tavily_api_key or "").strip()
            if not tav:
                raise ValueError("Tavily API key is required for this use case.")
            _set_tavily_key(tav)
        llm = get_groq_chat_model(groq, model_name)
        return GraphBuilder(llm).setup_graph(u)

    return get_cached_graph(usecase, model_name, groq_api_key, tavily_api_key, _build)


def default_model_name(model_from_request: str | None) -> str:
    cfg = Config()
    options = cfg.get_groq_model_options()
    if model_from_request and model_from_request.strip() in options:
        return model_from_request.strip()
    return options[0] if options else "llama-3.1-8b-instant"
