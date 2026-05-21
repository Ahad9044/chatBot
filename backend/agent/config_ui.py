from configparser import ConfigParser
from pathlib import Path


def _ini_path() -> Path:
    return Path(__file__).resolve().parent / "uiconfigfile.ini"


class Config:
    def __init__(self, config_file: str | Path | None = None):
        path = Path(config_file) if config_file else _ini_path()
        self.config = ConfigParser()
        self.config.read(path, encoding="utf-8")

    def get_llm_options(self) -> list[str]:
        return [x.strip() for x in self.config["DEFAULT"].get("LLM_OPTIONS", "").split(",") if x.strip()]

    def get_usecase_options(self) -> list[str]:
        raw = self.config["DEFAULT"].get("USECASE_OPTIONS", "")
        return [x.strip() for x in raw.split(",") if x.strip()]

    def get_groq_model_options(self) -> list[str]:
        return [x.strip() for x in self.config["DEFAULT"].get("GROQ_MODEL_OPTIONS", "").split(",") if x.strip()]

    def get_page_title(self) -> str:
        return self.config["DEFAULT"].get("PAGE_TITLE", "Agentic AI").strip()
