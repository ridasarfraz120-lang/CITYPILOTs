"""llm_agent/llm_client.py - Talks to a REAL LLM over plain HTTPS: provider presets (Gemini, Grok, Groq, OpenRouter ...), API-key config, rate limiting, chat_text, list_models, test_connection."""
import json
import os
import re


# ------------------------------------------------------------------ real LLM providers (runtime-configurable: provider + API key + model)
PROVIDERS = {
    "gemini": {"label": "Google AI Studio (Gemini)", "base_url": "https://generativelanguage.googleapis.com/v1beta/openai", "key_url": "https://aistudio.google.com/apikey", "default_model": "gemini-flash-latest", "rpm": 10, "needs_key": True,
               "note": "Free tier with rate limits (check Google's current limits). Key from Google AI Studio."},
    "grok": {"label": "Grok (xAI)", "base_url": "https://api.x.ai/v1", "key_url": "https://console.x.ai", "default_model": "grok-3-mini", "rpm": 20, "needs_key": True,
             "note": "xAI API key from console.x.ai (free credits depend on xAI's current offer). Use 'Load models' to see the model ids your key can use."},
    "groq": {"label": "Groq", "base_url": "https://api.groq.com/openai/v1", "key_url": "https://console.groq.com/keys", "default_model": "llama-3.3-70b-versatile", "rpm": 25, "needs_key": True, "note": "Free tier, very fast; per-minute token caps apply."},
    "openrouter": {"label": "OpenRouter (free models end in :free)", "base_url": "https://openrouter.ai/api/v1", "key_url": "https://openrouter.ai/keys", "default_model": "meta-llama/llama-3.3-70b-instruct:free", "rpm": 15, "needs_key": True,
                   "note": "One key, many models; pick a model whose id ends in :free. Free models come and go - use 'Load models'."},
    "cerebras": {"label": "Cerebras", "base_url": "https://api.cerebras.ai/v1", "key_url": "https://cloud.cerebras.ai", "default_model": "llama-3.3-70b", "rpm": 25, "needs_key": True, "note": "Free tier with a small context cap."},
    "mistral": {"label": "Mistral", "base_url": "https://api.mistral.ai/v1", "key_url": "https://console.mistral.ai/api-keys", "default_model": "mistral-small-latest", "rpm": 20, "needs_key": True, "note": "Experimental free tier."},
    "github": {"label": "GitHub Models", "base_url": "https://models.inference.ai.azure.com", "key_url": "https://github.com/settings/tokens", "default_model": "gpt-4o-mini", "rpm": 10, "needs_key": True, "note": "Use a GitHub token; free credits for developers."},
    "nvidia": {"label": "NVIDIA NIM", "base_url": "https://integrate.api.nvidia.com/v1", "key_url": "https://build.nvidia.com", "default_model": "meta/llama-3.1-70b-instruct", "rpm": 20, "needs_key": True, "note": "Free developer credits."},
    "openai": {"label": "OpenAI", "base_url": "https://api.openai.com/v1", "key_url": "https://platform.openai.com/api-keys", "default_model": "gpt-4o-mini", "rpm": 60, "needs_key": True, "note": "Paid."},
    "anthropic": {"label": "Anthropic (Claude)", "base_url": "https://api.anthropic.com/v1", "key_url": "https://console.anthropic.com/settings/keys", "default_model": "claude-sonnet-4-5", "rpm": 50, "needs_key": True, "native": "anthropic", "note": "Paid."},
    "ollama": {"label": "Ollama (local, no key)", "base_url": "http://localhost:11434/v1", "key_url": "https://ollama.com/download", "default_model": "llama3.1", "rpm": 600, "needs_key": False, "note": "Runs on your own machine; pull a model first (ollama pull llama3.1)."},
    "custom": {"label": "Custom OpenAI-compatible URL", "base_url": "", "key_url": "", "default_model": "", "rpm": 30, "needs_key": True, "note": "Any server that speaks POST /chat/completions (LM Studio, vLLM, LiteLLM, a company gateway ...)."},
    "higgsfield": {"label": "Higgsfield (media API - not usable)", "base_url": "https://platform.higgsfield.ai", "key_url": "https://higgsfield.ai", "default_model": "", "rpm": 0, "needs_key": True, "supported": False,
                   "note": "Higgsfield's API generates images/video through an asynchronous queue; it has no text chat endpoint, so it cannot act as the dispatcher LLM. Pick a text provider instead."},
}


class LLMError(Exception):
    """Friendly, user-facing error from a real LLM provider (bad key, rate limit, unknown model ...)."""


def resolve_config(cfg=None):
    """Merge a runtime config (from the UI) or environment variables with the provider preset. Returns a complete config dict (key included)."""
    cfg = dict(cfg or {})
    if not cfg.get("provider"):
        env = os.environ.get("OEL_LLM", "mock").lower()
        cfg["provider"] = env if env in PROVIDERS else "mock"
    prov = cfg["provider"]
    if prov == "mock": return {"provider": "mock"}
    if prov == "langchain": prov = cfg["provider"] = "openai"
    preset = PROVIDERS.get(prov)
    if preset is None: raise LLMError(f"unknown provider '{prov}'")
    if preset.get("supported") is False: raise LLMError(preset["note"])
    out = {"provider": prov, "base_url": (cfg.get("base_url") or preset["base_url"]).rstrip("/"), "model": cfg.get("model") or os.environ.get("OEL_MODEL") or preset["default_model"],
           "api_key": cfg.get("api_key") or os.environ.get("OEL_API_KEY") or os.environ.get(f"{prov.upper()}_API_KEY", "") or (os.environ.get("GEMINI_API_KEY", "") if prov == "gemini" else ""),
           "temperature": float(cfg.get("temperature", 0)), "rpm": int(cfg.get("rpm") or preset["rpm"]), "native": preset.get("native")}
    if not cfg.get("rpm") and re.match(r"https?://(localhost|127\.0\.0\.1)", out["base_url"]): out["rpm"] = 6000          # local servers have no rate limit
    if preset["needs_key"] and not out["api_key"]: raise LLMError(f"no API key for {preset['label']} - enter it in Settings (or set OEL_API_KEY)")
    if not out["base_url"]: raise LLMError("base URL missing for the custom provider")
    if not out["model"]: raise LLMError("model name missing - pick one with 'Load models'")
    return out


def public_config(cfg):
    """Config without the secret - safe to show / log."""
    c = dict(cfg or {}); k = c.pop("api_key", ""); c["has_key"] = bool(k); c["key_hint"] = ("…" + k[-4:]) if k else ""; return c


_LAST_CALL = {}


def _http_json(method, url, headers, payload=None, timeout=60, rpm=30, retries=3):
    import time, httpx
    host = url.split("/")[2]; net_fail = 0
    for attempt in range(retries + 1):
        gap = 60.0 / max(1, rpm) - (time.time() - _LAST_CALL.get(url, 0))                  # stay under the provider's requests-per-minute limit
        if gap > 0 and method == "POST": time.sleep(min(gap, 8))
        _LAST_CALL[url] = time.time()
        try:
            proxy = os.environ.get("OEL_PROXY") or None                                    # optional, e.g. http://127.0.0.1:7890 (Python ignores the browser's / Windows proxy)
            r = httpx.request(method, url, headers=headers, json=payload, timeout=httpx.Timeout(timeout, connect=15), **({"proxy": proxy} if proxy else {}))
        except httpx.ConnectError as e:
            net_fail += 1
            if net_fail <= 2: time.sleep(1.5); continue                                    # a flaky connection often works on the 2nd / 3rd try
            raise LLMError(f"cannot reach {host} from the BACKEND ({type(e).__name__}: {str(e)[:110]}). The browser can be online while Python is not: check internet / VPN / firewall / antivirus, "
                           f"or set the OEL_PROXY environment variable (e.g. http://127.0.0.1:7890) and restart the backend")
        except httpx.TimeoutException: raise LLMError(f"{host} did not answer in time (timeout) - slow or blocked connection; try again")
        except httpx.HTTPError as e: raise LLMError(f"network error talking to {host}: {type(e).__name__}: {str(e)[:110]}")
        if r.status_code == 429 and attempt < retries:
            time.sleep(min(float(r.headers.get("retry-after", 2 + 3 * attempt) or 3), 25)); continue
        if r.status_code in (401, 403): raise LLMError(f"the provider rejected the API key or model ({r.status_code}): {r.text[:140]}")
        if r.status_code == 404: raise LLMError("model or endpoint not found (404) - use 'Load models' to pick a valid model id")
        if r.status_code == 429: raise LLMError("rate limit reached (429) - wait a minute or choose another provider/model")
        if r.status_code >= 400: raise LLMError(f"provider error {r.status_code}: {r.text[:160]}")
        try: return r.json()
        except Exception: raise LLMError("the provider did not return JSON")


def _headers(cfg):
    if cfg.get("native") == "anthropic": return {"x-api-key": cfg["api_key"], "anthropic-version": "2023-06-01", "content-type": "application/json"}
    h = {"content-type": "application/json"}
    if cfg.get("api_key"): h["authorization"] = f"Bearer {cfg['api_key']}"
    return h


def chat_text(cfg, system, user, max_tokens=1500):
    """One chat completion -> text. Works for every OpenAI-compatible provider and natively for Anthropic.
    max_tokens is generous because 'thinking' models (Gemini flash, Grok mini ...) use part of it for reasoning BEFORE they write the answer."""
    if cfg.get("native") == "anthropic":
        d = _http_json("POST", cfg["base_url"] + "/messages", _headers(cfg), {"model": cfg["model"], "max_tokens": max_tokens, "temperature": cfg["temperature"], "system": system, "messages": [{"role": "user", "content": user}]}, rpm=cfg["rpm"])
        return "".join(b.get("text", "") for b in d.get("content", []))
    d = _http_json("POST", cfg["base_url"] + "/chat/completions", _headers(cfg), {"model": cfg["model"], "temperature": cfg["temperature"], "max_tokens": max_tokens, "messages": [{"role": "system", "content": system}, {"role": "user", "content": user}]}, rpm=cfg["rpm"])
    try: ch = d["choices"][0]; msg = ch.get("message") or {}
    except Exception: raise LLMError(f"unexpected response shape from the provider: {str(d)[:200]}")
    text = msg.get("content")
    if text is None:
        raise LLMError(f"the model returned no text (finish_reason={ch.get('finish_reason')}) - it probably used all its tokens thinking. Pick a smaller / non-thinking model with 'Load models' (e.g. a '-flash-lite' or '-instruct' model) and try again")
    return text


def list_models(cfg):
    d = _http_json("GET", cfg["base_url"] + "/models", _headers(cfg), rpm=600)
    items = d.get("data") or d.get("models") or []
    ids = sorted({(m.get("id") if isinstance(m, dict) else str(m)).replace("models/", "") for m in items if m})
    return ids


def test_connection(cfg):
    import time
    t0 = time.time(); text = chat_text(cfg, "Reply with the single word OK.", "ping", max_tokens=400)
    return {"ok": True, "reply": text.strip()[:40], "latency_ms": round((time.time() - t0) * 1000), "model": cfg["model"], "provider": cfg["provider"]}


class HTTPChatLLM:
    """The dispatcher LLM for every real provider. It only sends text and reads text: the PROMPT (system prompt + user message) is written in langgraph_agent.py."""
    def __init__(self, cfg):
        self.cfg = cfg; self.last_raw = None

    def start(self, level, text, n_stops):
        self.text, self.n = text, n_stops

    def next(self, trace, feedback):
        from .langgraph_agent import system_prompt, user_message          # imported here: langgraph_agent imports this file too
        out = chat_text(self.cfg, system_prompt(), user_message(self.n, self.text, trace, feedback))
        self.last_raw = out                                                  # the GUI shows the raw reply
        m = re.search(r"\{.*\}", out, re.S)
        try: d = json.loads(m.group(0)); d.setdefault("args", {}); return d
        except Exception: return {"thought": "unparseable model output", "action": "final_answer", "args": {"summary": out[:80], "within_budget": None}}


def get_llm(seed=0, config=None):
    """config=None -> environment (OEL_LLM=mock|gemini|groq|openrouter|...|anthropic|openai, OEL_API_KEY, OEL_MODEL). A UI-supplied dict overrides it."""
    cfg = resolve_config(config)
    from .simulated_llm import SimulatedLLM
    return SimulatedLLM(seed) if cfg["provider"] == "mock" else HTTPChatLLM(cfg)
