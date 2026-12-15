"""A tiny fake OpenAI-compatible LLM server (port 8765) so the UI tests can exercise the real-provider code path without a real API key.  Key: test-key, models: fake-small, fake-large."""
import json, re, sys, threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import os; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from algorithms import llm_agent as L
KEY = "test-key"; STATE = {"calls": 0, "limit_once": True}

def decide(user):
    text = re.search(r"Request: (.*)", user).group(1); n = int(re.search(r"has (\d+) stops", user).group(1))
    trace = []; 
    for m in re.finditer(r"Action: (\w+) (\{.*?\})\nObservation: (.*)", user):
        obs = m.group(3); data = None
        try: data = json.loads(obs)
        except Exception: pass
        trace.append({"action": m.group(1), "args": json.loads(m.group(2)), "observation": obs, "data": data})
    fb = re.search(r"Validator feedback \(fix your arguments\): (.*)", user)
    sim = L.SimulatedLLM(abs(hash(text)) % 1000 + len(trace)); sim.start(3, text, n)
    for _ in range(len(trace)): pass
    # replay the stage machine to the current point
    sim.stage = 0 if not trace else 1
    if trace and any(t["action"] == "fuel_check" for t in trace): sim.stage = 2
    if trace and any(t["action"] == "simulate" for t in trace): sim.stage = 3
    return sim.next(trace, fb.group(1) if fb else "")

class H(BaseHTTPRequestHandler):
    def log_message(self, *a): pass
    def _send(self, code, obj):
        b = json.dumps(obj).encode(); self.send_response(code); self.send_header("content-type", "application/json"); self.send_header("content-length", str(len(b))); self.end_headers(); self.wfile.write(b)
    def _auth(self):
        if self.headers.get("authorization") != f"Bearer {KEY}": self._send(401, {"error": "bad key"}); return False
        return True
    def do_GET(self):
        if not self._auth(): return
        if self.path.endswith("/models"): self._send(200, {"data": [{"id": "models/fake-small"}, {"id": "fake-large"}]})
        else: self._send(404, {})
    def do_POST(self):
        if not self._auth(): return
        body = json.loads(self.rfile.read(int(self.headers["content-length"])))
        STATE["calls"] += 1
        if STATE["limit_once"] and STATE["calls"] == 2: STATE["limit_once"] = False; self.send_response(429); self.send_header("retry-after", "0"); self.end_headers(); return
        if body["model"] != "fake-small" and body["model"] != "fake-large": self._send(404, {}); return
        user = body["messages"][-1]["content"]
        if user == "ping": txt = "OK"
        else: txt = "Here is my decision:\n```json\n" + json.dumps(decide(user)) + "\n```"
        self._send(200, {"choices": [{"message": {"role": "assistant", "content": txt}}]})

def start(port=8765):
    srv = ThreadingHTTPServer(("127.0.0.1", port), H); threading.Thread(target=srv.serve_forever, daemon=True).start(); return srv
if __name__ == "__main__":
    start(); import time; time.sleep(1e6)
