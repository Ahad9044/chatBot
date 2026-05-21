from pathlib import Path

from langchain_core.messages import HumanMessage
from langchain_core.prompts import ChatPromptTemplate
from tavily import TavilyClient


class AINewsNode:
    def __init__(self, llm, output_dir: Path | None = None):
        self.tavily = TavilyClient()
        self.llm = llm
        self.state: dict = {}
        self.output_dir = output_dir or Path(__file__).resolve().parents[2] / "AINews"

    def fetch_news(self, state: dict) -> dict:
        frequency = state["messages"][0].content.lower()
        self.state["frequency"] = frequency
        time_range_map = {"daily": "d", "weekly": "w", "monthly": "m", "year": "y"}
        days_map = {"daily": 1, "weekly": 7, "monthly": 30, "year": 366}

        response = self.tavily.search(
            query="Top Artificial Intelligence (AI) technology news India and globally",
            topic="news",
            time_range=time_range_map[frequency],
            include_answer="advanced",
            max_results=20,
            days=days_map[frequency],
        )
        state["news_data"] = response.get("results", [])
        self.state["news_data"] = state["news_data"]
        return state

    def summarize_news(self, state: dict) -> dict:
        news_items = self.state["news_data"]
        prompt_template = ChatPromptTemplate.from_messages(
            [
                (
                    "system",
                    """Summarize AI news articles into markdown format. For each item include:
            - Date in **YYYY-MM-DD** format in IST timezone
            - Concise sentences summary from latest news
            - Sort news by date wise (latest first)
            - Source URL as link
            Use format:
            ### [Date]
            - [Summary](URL)""",
                ),
                ("user", "Articles:\n{articles}"),
            ]
        )
        articles_str = "\n\n".join(
            [
                f"Content: {item.get('content', '')}\nURL: {item.get('url', '')}\nDate: {item.get('published_date', '')}"
                for item in news_items
            ]
        )
        response = self.llm.invoke(prompt_template.format(articles=articles_str))
        state["summary"] = response.content
        self.state["summary"] = state["summary"]
        return self.state

    def save_result(self, state: dict) -> dict:
        frequency = self.state["frequency"]
        summary = self.state["summary"]
        self.output_dir.mkdir(parents=True, exist_ok=True)
        filename = self.output_dir / f"{frequency}_summary.md"
        with open(filename, "w", encoding="utf-8") as f:
            f.write(f"# {frequency.capitalize()} AI News Summary\n\n")
            f.write(summary)
        self.state["filename"] = str(filename)
        return self.state


def initial_ai_news_state(timeframe_label: str) -> dict:
    """timeframe_label: Daily | Weekly | Monthly"""
    return {"messages": [HumanMessage(content=timeframe_label.strip())]}
