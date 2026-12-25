from __future__ import annotations

import json
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

from .controller import ScreeningApiController


def create_server(host: str = "127.0.0.1", port: int = 8080) -> ThreadingHTTPServer:
    controller = ScreeningApiController()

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

        def do_OPTIONS(self) -> None:
            self._send(200, {"ok": True})

        def do_GET(self) -> None:
            if self.path == "/v1/health":
                status, payload = controller.handle_health()
                self._send(status, payload)
            else:
                self._send(404, {"error": "NOT_FOUND"})

        def do_POST(self) -> None:
            if self.path == "/v1/voice/screen":
                length = int(self.headers.get("Content-Length", "0"))
                body = self.rfile.read(length)
                status, payload = controller.handle_screen(body, self.headers.get("Authorization"))
                self._send(status, payload)
            else:
                self._send(404, {"error": "NOT_FOUND"})

        def log_message(self, format: str, *args: object) -> None:
            return

    return ThreadingHTTPServer((host, port), DomixiRequestHandler)


if __name__ == "__main__":
    srv = create_server()
    print("DOMIXI AI Service listening on http://127.0.0.1:8080")
    srv.serve_forever()
