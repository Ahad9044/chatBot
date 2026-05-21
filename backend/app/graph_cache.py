"""Reuse compiled LangGraph instances (graph compile is slow per request)."""

from __future__ import annotations

from collections import OrderedDict
from typing import Any

_MAX_CACHE = 24
_cache: OrderedDict[tuple[str, str, str, str], Any] = OrderedDict()


def cache_key(usecase: str, model: str, groq_api_key: str, tavily_api_key: str | None) -> tuple[str, str, str, str]:
    g = (groq_api_key or "").strip()
    t = (tavily_api_key or "").strip()
    return (usecase.strip(), model.strip(), g[-16:] if len(g) >= 16 else g, t[-16:] if len(t) >= 16 else t)


def get_cached_graph(usecase: str, model: str, groq_api_key: str, tavily_api_key: str | None, builder):
    key = cache_key(usecase, model, groq_api_key, tavily_api_key)
    if key in _cache:
        _cache.move_to_end(key)
        return _cache[key]

    graph = builder()
    _cache[key] = graph
    if len(_cache) > _MAX_CACHE:
        _cache.popitem(last=False)
    return graph
