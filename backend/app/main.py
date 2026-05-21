from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware

from agent.config_ui import Config
from app.schemas import (
    AiNewsRequest,
    AiNewsResponse,
    ChatRequest,
    ChatResponse,
    MetaResponse,
)
from app.services import (
    build_messages_for_turn,
    default_model_name,
    get_graph,
    merge_basic_turn,
    run_ai_news,
    run_basic_chatbot,
    run_basic_chatbot_fast,
    run_chatbot_with_web,
)
from app.settings import get_settings

app = FastAPI(title="Agentic Chatbot API", version="0.1.0")

_settings = get_settings()


def _cors_origins() -> list[str]:
    return [o.strip() for o in _settings.cors_origins.split(",") if o.strip()]


app.add_middleware(
    CORSMiddleware,
    allow_origins=_cors_origins(),
    allow_origin_regex=r"http://(localhost|127\.0\.0\.1)(:\d+)?",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health")
def health():
    return {"status": "ok"}


@app.get("/api/meta", response_model=MetaResponse)
def meta():
    c = Config()
    return MetaResponse(
        page_title=c.get_page_title(),
        llm_options=c.get_llm_options(),
        usecase_options=c.get_usecase_options(),
        groq_model_options=c.get_groq_model_options(),
    )


@app.post("/api/chat", response_model=ChatResponse)
def chat(req: ChatRequest):
    usecase = req.usecase.strip()
    if usecase == "AI News":
        raise HTTPException(status_code=400, detail="Use POST /api/ai-news for AI News.")
    model = default_model_name(req.model)

    try:
        if usecase == "Basic Chatbot":
            lc_messages = build_messages_for_turn(req.history, req.message, include_tools=False)
            reply = run_basic_chatbot_fast(req.groq_api_key, model, lc_messages)
            full = merge_basic_turn(req.history, req.message, reply)
            return ChatResponse(messages=full)

        graph = get_graph(usecase, model, req.groq_api_key, req.tavily_api_key)
        lc_messages = build_messages_for_turn(req.history, req.message, include_tools=False)

        if usecase == "Chatbot With Web":
            full = run_chatbot_with_web(graph, lc_messages, req.history)
            return ChatResponse(messages=full[-40:])

        reply = run_basic_chatbot(graph, lc_messages)
        full = merge_basic_turn(req.history, req.message, reply)
        return ChatResponse(messages=full)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e)) from e
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e)) from e


@app.post("/api/ai-news", response_model=AiNewsResponse)
def ai_news(req: AiNewsRequest):
    model = default_model_name(req.model)
    try:
        graph = get_graph("AI News", model, req.groq_api_key, req.tavily_api_key)
        md = run_ai_news(graph, req.timeframe)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e)) from e
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e)) from e
    return AiNewsResponse(markdown=md)
