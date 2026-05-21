from langchain_groq import ChatGroq


def get_groq_chat_model(api_key: str, model: str) -> ChatGroq:
    key = (api_key or "").strip()
    name = (model or "").strip()
    if not key:
        raise ValueError("GROQ_API_KEY is missing or empty.")
    if not name:
        raise ValueError("Groq model name is missing or empty.")
    return ChatGroq(
        api_key=key,
        model=name,
        temperature=0.6,
        max_tokens=2048,
    )
