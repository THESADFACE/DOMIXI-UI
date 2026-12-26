from __future__ import annotations

import json
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlsplit

from .controller import MAX_PAYLOAD_BYTES, ScreeningApiController


def create_server(
    host: str = "127.0.0.1",
    port: int = 8080,
    controller: ScreeningApiController | None = None,
) -> ThreadingHTTPServer:
    active_controller = controller or ScreeningApiController()

    class DomixiRequestHandler(BaseHTTPRequestHandler):
        def _send(self, status: int, body: dict) -> None:
            raw = json.dumps(body, ensure_ascii=False).encode("utf-8")
            self.send_response(status)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Access-Control-Allow-Origin", "*")
            self.send_header("Access-Control-Allow-Headers", "Content-Type, Authorization")
            self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
            self.send_header("Content-Length", str(len(raw)))
            self.end_headers()
            self.wfile.write(raw)

        def _read_validated_body(self) -> bytes | None:
            raw_length = self.headers.get("Content-Length")
            if raw_length is None:
                self._send(
                    400,
                    {
                        "error": "INVALID_CONTENT_LENGTH",
                        "detail": "Missing Content-Length header.",
                    },
                )
                return None
            try:
                length = int(raw_length.strip())
            except ValueError:
                self._send(
                    400,
                    {
                        "error": "INVALID_CONTENT_LENGTH",
                        "detail": "Content-Length header must be a non-negative integer.",
                    },
                )
                return None
            if length < 0:
                self._send(
                    400,
                    {
                        "error": "INVALID_CONTENT_LENGTH",
                        "detail": "Content-Length must be >= 0.",
                    },
                )
                return None
            if length > MAX_PAYLOAD_BYTES:
                self._send(
                    413,
                    {
                        "error": "PAYLOAD_TOO_LARGE",
                        "detail": "Payload exceeds 64KB limit (raw audio is forbidden).",
                    },
                )
                return None
            return self.rfile.read(length)

        def do_OPTIONS(self) -> None:
            self._send(200, {"ok": True})

        def do_GET(self) -> None:
            route = urlsplit(self.path).path
            if route == "/v1/health":
                status, payload = active_controller.handle_health()
                self._send(status, payload)
            elif route == "/v1/study/summary":
                status, payload = active_controller.handle_study_summary(
                    self.headers.get("Authorization")
                )
                self._send(status, payload)
            else:
                self._send(404, {"error": "NOT_FOUND"})

        def do_POST(self) -> None:
            route = urlsplit(self.path).path
            if route not in ("/v1/voice/screen", "/v1/study/records"):
                self._send(404, {"error": "NOT_FOUND"})
                return

            body = self._read_validated_body()
            if body is None:
                return

            auth_header = self.headers.get("Authorization")
            if route == "/v1/voice/screen":
                status, payload = active_controller.handle_screen(body, auth_header)
                self._send(status, payload)
            elif route == "/v1/study/records":
                status, payload = active_controller.handle_submit_study_record(body, auth_header)
                self._send(status, payload)

        def log_message(self, format: str, *args: object) -> None:
            return

    return ThreadingHTTPServer((host, port), DomixiRequestHandler)


if __name__ == "__main__":
    srv = create_server()
    print("DOMIXI AI Service listening on http://127.0.0.1:8080")
    srv.serve_forever()
