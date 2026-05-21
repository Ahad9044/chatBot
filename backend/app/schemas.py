from __future__ import annotations

from pydantic import BaseModel, Field


class MetaResponse(BaseModel):
    page_title: str
    llm_options: list[str]
    usecase_options: list[str]
    groq_model_options: list[str]


class ChatRequest(BaseModel):
    message: str = Field(..., min_length=1, max_length=32000)
    usecase: str
    model: str | None = None
    groq_api_key: str = Field(..., min_length=1)
    tavily_api_key: str | None = None
    history: list[ChatMessageItem] = Field(default_factory=list)


class ChatMessageItem(BaseModel):
    role: str
    content: str


class ChatResponse(BaseModel):
    messages: list[ChatMessageItem]


class AiNewsRequest(BaseModel):
    timeframe: str = Field(..., description="Daily, Weekly, or Monthly")
    model: str | None = None
    groq_api_key: str = Field(..., min_length=1)
    tavily_api_key: str = Field(..., min_length=1)


class AiNewsResponse(BaseModel):
    markdown: str
