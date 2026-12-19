from collections.abc import Callable
from concurrent.futures import ThreadPoolExecutor
from typing import Any, TypeVar

from aiohttp import ClientError
from hindsight_client import Hindsight
from hindsight_client_api.exceptions import ApiException
from hindsight_client_api.models.retain_response import RetainResponse
from urllib3.exceptions import HTTPError

from app.agents.prompts import INVESTIGATOR_MISSION, RETENTION_MISSION
from app.core.config import Settings, get_settings
from app.core.exceptions import HindsightUnavailable

T = TypeVar("T")


class HindsightService:
    def __init__(self, settings: Settings | None = None) -> None:
        config = settings or get_settings()
        client_options: dict[str, object] = {
            "base_url": config.hindsight_base_url,
            "timeout": config.hindsight_timeout_seconds,
            "max_attempts": 1,
            "user_agent": "TrustLedger/0.1",
        }
        if config.hindsight_api_key is not None:
            api_key = config.hindsight_api_key.get_secret_value()
            if api_key:
                client_options["api_key"] = api_key
        self._client = Hindsight(**client_options)
        self._executor = ThreadPoolExecutor(
            max_workers=1, thread_name_prefix="hindsight-sdk"
        )
        self._closed = False

    def _execute(self, operation: str, call: Callable[[], T]) -> T:
        try:
            return self._executor.submit(call).result()
        except (ApiException, ClientError, HTTPError, OSError) as exc:
            raise HindsightUnavailable(
                f"Hindsight {operation} request failed"
            ) from exc
        except RuntimeError as exc:
            if str(exc) != "Timeout context manager should be used inside a task":
                raise
            raise HindsightUnavailable(
                f"Hindsight {operation} request failed"
            ) from exc

    def ensure_bank(self, bank_id: str, organization_name: str) -> None:
        self._execute(
            "bank setup",
            lambda: self._client.create_bank(
                bank_id=bank_id,
                name=f"TrustLedger — {organization_name}",
                background=(
                    "Organisational vendor-payment fraud and business email "
                    "compromise investigations, evidence provenance, verified "
                    "findings, rejected hypotheses, and incident relationships."
                ),
                retain_mission=RETENTION_MISSION,
                reflect_mission=INVESTIGATOR_MISSION,
                disposition={"skepticism": 5, "literalism": 5, "empathy": 2},
            ),
        )

    def retain(
        self,
        *,
        bank_id: str,
        content: str,
        document_id: str,
        metadata: dict[str, str],
        timestamp: str | None = None,
    ) -> RetainResponse:
        response = self._execute(
            "retain",
            lambda: self._client.retain(
                bank_id=bank_id,
                content=content,
                context="TrustLedger incident investigation record",
                document_id=document_id,
                metadata=metadata,
                timestamp=timestamp,
                retain_async=False,
            ),
        )
        if not response.success:
            raise HindsightUnavailable("Hindsight retain operation was not successful")
        return response

    def recall(self, *, bank_id: str, query: str) -> list[dict[str, Any]]:
        response = self._execute(
            "recall",
            lambda: self._client.recall(
                bank_id=bank_id,
                query=query,
                budget="high",
                max_tokens=4096,
                include_chunks=False,
            ),
        )
        return [
            {
                "memory_id": result.id,
                "text": result.text,
                "type": result.type or "unknown",
                "document_id": result.document_id,
                "metadata": result.metadata or {},
            }
            for result in response.results
        ]

    def reflect(
        self,
        *,
        bank_id: str,
        query: str,
        response_schema: dict[str, object],
    ) -> tuple[str, dict[str, object] | None, list[dict[str, Any]]]:
        response = self._execute(
            "reflect",
            lambda: self._client.reflect(
                bank_id=bank_id,
                query=query,
                budget="high",
                response_schema=response_schema,
                include_facts=True,
            ),
        )
        sources = []
        if response.based_on is not None and response.based_on.memories is not None:
            sources = [
                {
                    "memory_id": memory.id,
                    "document_id": memory.document_id,
                    "metadata": memory.metadata or {},
                }
                for memory in response.based_on.memories
                if memory.id is not None
            ]
        return response.text, response.structured_output, sources

    def check_status(self) -> dict[str, str]:
        version = self._execute("health check", self._client.get_version)
        return {"status": "ok", "api_version": version.api_version}

    def close(self) -> None:
        if self._closed:
            return
        self._closed = True
        try:
            self._executor.submit(self._client.close).result()
        finally:
            self._executor.shutdown(wait=True)
