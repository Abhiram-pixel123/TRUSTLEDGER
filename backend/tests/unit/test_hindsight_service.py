from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from concurrent.futures import ThreadPoolExecutor
from threading import Thread, get_ident
from time import sleep

import pytest
from hindsight_client_api.models.retain_response import RetainResponse

from app.core.config import Settings
from app.core.exceptions import HindsightUnavailable
from app.services.hindsight_service import HindsightService


def test_hindsight_connection_failure_is_explicit():
    service = HindsightService(
        Settings(
            database_url="sqlite://",
            hindsight_base_url="http://127.0.0.1:1",
            hindsight_timeout_seconds=0.1,
        )
    )
    try:
        with pytest.raises(HindsightUnavailable):
            service.check_status()
        with pytest.raises(HindsightUnavailable):
            service.ensure_bank("trustledger_test", "Synthetic Test")
    finally:
        service.close()


def test_hindsight_retain_rejects_sdk_response_that_reports_failure():
    service = HindsightService(
        Settings(
            database_url="sqlite://",
            hindsight_base_url="http://127.0.0.1:8888",
        )
    )
    service._client.retain = lambda **_: RetainResponse(
        success=False,
        bank_id="trustledger_test",
        items_count=0,
        **{"async": False},
    )
    try:
        with pytest.raises(HindsightUnavailable, match="not successful"):
            service.retain(
                bank_id="trustledger_test",
                content="synthetic test",
                document_id="incident-test",
                metadata={"source": "unit_test"},
            )
    finally:
        service.close()


def test_hindsight_request_timeout_is_explicit():
    class SlowHandler(BaseHTTPRequestHandler):
        def do_GET(self):
            sleep(0.2)
            self.send_response(200)
            self.end_headers()
            self.wfile.write(b"{}")

        def log_message(self, _format, *_args):
            pass

    server = ThreadingHTTPServer(("127.0.0.1", 0), SlowHandler)
    thread = Thread(target=server.serve_forever, daemon=True)
    thread.start()
    service = HindsightService(
        Settings(
            database_url="sqlite://",
            hindsight_base_url=f"http://127.0.0.1:{server.server_port}",
            hindsight_timeout_seconds=0.05,
        )
    )
    try:
        with pytest.raises(HindsightUnavailable):
            service.check_status()
    finally:
        service.close()
        server.shutdown()
        server.server_close()
        thread.join(timeout=1)


def test_hindsight_event_loop_runtime_error_is_reported_as_unavailable():
    service = HindsightService(
        Settings(
            database_url="sqlite://",
            hindsight_base_url="http://127.0.0.1:8888",
        )
    )

    def fail_health_check():
        raise RuntimeError("Timeout context manager should be used inside a task")

    service._client.get_version = fail_health_check
    try:
        with pytest.raises(HindsightUnavailable, match="health check request failed"):
            service.check_status()
    finally:
        service.close()


def test_hindsight_calls_use_one_worker_thread():
    service = HindsightService(
        Settings(
            database_url="sqlite://",
            hindsight_base_url="http://127.0.0.1:8888",
        )
    )
    try:
        with ThreadPoolExecutor(max_workers=4) as callers:
            results = list(
                callers.map(
                    lambda _: service._execute("test", get_ident),
                    range(12),
                )
            )
        assert len(set(results)) == 1
    finally:
        service.close()
