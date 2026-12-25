"""The real Voice Agents SDK against a small local server that stands in for Sarvam."""
import asyncio, json, threading, unittest
from http.server import BaseHTTPRequestHandler, HTTPServer
from unittest import mock

try:
    import sarvam_conv_ai_sdk  # noqa: F401  (Python 3.11+)
    from websockets.asyncio.server import serve
except ImportError:
    serve = None

from app import config, voice_agent


def server_msg(kind, **extra):
    return json.dumps({"type": kind, "origin": "server", "timestamp": 1.0, **extra})


@unittest.skipUnless(serve, "Voice Agents SDK not installed")
class VoiceAgentTest(unittest.TestCase):
    def test_drops_greeting_and_returns_reply(self):
        got = {}

        async def agent_side(ws):
            await ws.recv()  # interaction start
            await ws.send(server_msg("server.media.text", text="Namaste, how can I help?"))
            got["question"] = json.loads(await ws.recv())["text"]
            await ws.send(server_msg("server.media.text", text="Fry the onions first."))

        async def run():
            async with serve(agent_side, "127.0.0.1", 0) as ws_server:
                ws_port = ws_server.sockets[0].getsockname()[1]

                class SignedUrl(BaseHTTPRequestHandler):
                    def do_GET(self):
                        got["path"], got["key"] = self.path, self.headers["X-API-Key"]
                        body = json.dumps({"url": f"ws://127.0.0.1:{ws_port}/ws", "reference_id": "r"}).encode()
                        self.send_response(200)
                        self.send_header("Content-Length", str(len(body)))
                        self.end_headers()
                        self.wfile.write(body)

                    def log_message(self, *a):
                        pass

                http = HTTPServer(("127.0.0.1", 0), SignedUrl)
                threading.Thread(target=http.serve_forever, daemon=True).start()
                try:
                    with mock.patch.multiple(config, HAS_KEY=True, API_KEY="test-key", AGENT_ORG_ID="o",
                                             AGENT_WORKSPACE_ID="w", AGENT_APP_ID="a",
                                             AGENT_BASE_URL=f"http://127.0.0.1:{http.server_port}/"), \
                         mock.patch.multiple(voice_agent, GREETING_QUIET=0.3, REPLY_QUIET=0.3, TIMEOUT=10):
                        return await voice_agent.ask("onion step?", "en-IN")
                finally:
                    http.shutdown()

        with mock.patch.dict("os.environ", {"no_proxy": "127.0.0.1,localhost", "NO_PROXY": "127.0.0.1,localhost"}):
            answer = asyncio.run(run())
        self.assertEqual(answer, "Fry the onions first.")
        self.assertEqual(got["question"], "onion step?")
        self.assertEqual(got["key"], "test-key")
        self.assertIn("orgs/o/workspaces/w/apps/a/url", got["path"])
