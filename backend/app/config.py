"""Settings come from environment variables (or a local .env file that is never committed).

On a laptop the defaults run everything locally. On Azure, the same variables are set on the
Container App, with secrets coming from Key Vault, so the code does not change between the two.
"""
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    # Database: SQLite for quick local runs and tests, PostgreSQL in Docker and on Azure.
    database_url: str = "sqlite+aiosqlite:///./accel_local.db"

    # Browsers and apps allowed to call the API. https://localhost is the Android app.
    cors_origins: str = (
        "http://localhost:8080,http://127.0.0.1:8080,https://localhost,capacitor://localhost"
    )

    # "Reset demo" in the app and console wipes journeys. Switch off outside demos.
    allow_demo_reset: bool = True

    # Staff-only endpoints. Empty = open (laptop). On Azure: Entra ID sign-in instead.
    agent_api_key: str = ""

    # AI advisor. The key lives only on the server, never in the app.
    ai_provider: str = "none"  # none | gemini | azure_openai
    gemini_api_key: str = ""
    gemini_model: str = "gemini-3.5-flash-lite"
    # Tried in order when the main model is busy, over its quota, slow or unavailable (each has its own quota).
    gemini_fallback_models: str = "gemini-flash-lite-latest,gemini-3.1-flash-lite"
    azure_openai_endpoint: str = ""
    azure_openai_key: str = ""
    azure_openai_deployment: str = ""
    azure_openai_api_version: str = "2024-10-21"

    # Document storage (Azure Blob; Azurite locally). Empty = storage switched off.
    blob_connection_string: str = ""
    blob_container: str = "kyc-documents"
    blob_public_endpoint: str = ""  # address the phone uses for uploads, if different
    upload_link_minutes: int = 10

    # Live updates through Azure Web PubSub (empty = live connections stay inside this server).
    webpubsub_connection_string: str = ""
    webpubsub_hub: str = "accel"

    # Event queue through Azure Service Bus (empty = broadcast straight from the request).
    servicebus_connection_string: str = ""
    servicebus_queue: str = "journey-events"

    # Backup document reader: Azure AI Document Intelligence (empty = off; the phone reads alone).
    docintel_endpoint: str = ""
    docintel_key: str = ""

    data_dir: str = str(Path(__file__).resolve().parent.parent / "data")

    @property
    def cors_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]


settings = Settings()
