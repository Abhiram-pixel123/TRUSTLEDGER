import json
from typing import Any

from app.core.config import get_settings


class RequestSizeLimitMiddleware:
    def __init__(self, app: Any) -> None:
        self.app = app

    async def __call__(self, scope: dict, receive: Any, send: Any) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return

        limit = get_settings().max_request_bytes
        body = bytearray()
        too_large = False
        more_body = True
        while more_body:
            message = await receive()
            if message["type"] == "http.disconnect":
                return
            if message["type"] != "http.request":
                continue
            chunk = message.get("body", b"")
            if len(body) + len(chunk) > limit:
                too_large = True
            elif not too_large:
                body.extend(chunk)
            more_body = message.get("more_body", False)

        if too_large:
            response_body = json.dumps(
                {"detail": f"Request body exceeds the {limit}-byte limit"}
            ).encode("utf-8")
            await send(
                {
                    "type": "http.response.start",
                    "status": 413,
                    "headers": [
                        (b"content-type", b"application/json"),
                        (b"content-length", str(len(response_body)).encode("ascii")),
                    ],
                }
            )
            await send({"type": "http.response.body", "body": response_body})
            return

        body_sent = False

        async def replay_body() -> dict:
            nonlocal body_sent
            if body_sent:
                return {"type": "http.request", "body": b"", "more_body": False}
            body_sent = True
            return {"type": "http.request", "body": bytes(body), "more_body": False}

        await self.app(scope, replay_body, send)
