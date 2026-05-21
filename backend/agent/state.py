from typing import Annotated, List

from langchain_core.messages import BaseMessage
from langgraph.graph.message import add_messages
from typing_extensions import NotRequired, TypedDict


class State(TypedDict):
    """Graph state: messages for all graphs; optional fields for AI News pipeline."""

    messages: Annotated[List[BaseMessage], add_messages]
    news_data: NotRequired[list]
    summary: NotRequired[str]
