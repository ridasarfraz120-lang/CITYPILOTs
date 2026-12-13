"""Weak-connection speed features: gzip, ETag/304, cache headers, ping."""
from fastapi.testclient import TestClient
from api.server import app

c = TestClient(app)


def test_ping_is_tiny():
    r = c.get("/api/ping")
    assert r.status_code == 200 and r.json() == {"ok": True, "app": "citypilot"}


def test_gzip_for_big_json():
    r = c.get("/api/instance", headers={"Accept-Encoding": "gzip"})
    assert r.status_code == 200
    assert r.headers.get("content-encoding") == "gzip"


def test_etag_then_304_without_body():
    first = c.get("/api/requests", headers={"Accept-Encoding": "identity"})
    etag = first.headers.get("etag")
    assert etag and first.headers["cache-control"] == "no-cache"
    again = c.get("/api/requests", headers={"If-None-Match": etag, "Accept-Encoding": "identity"})
    assert again.status_code == 304 and again.content == b""


def test_post_is_never_cached():
    r = c.post("/api/heuristics", json={})
    assert "etag" not in r.headers


def test_figures_get_long_cache():
    r = c.get("/figures/fig_pruning.png")
    assert r.status_code == 200 and "max-age=3600" in r.headers["cache-control"]


def test_ping_identifies_the_app():
    assert c.get("/api/ping").json()["app"] == "citypilot"


def test_private_network_preflight_is_allowed():
    r = c.options("/api/ping", headers={"Origin": "https://citypilot-silk.vercel.app", "Access-Control-Request-Method": "GET",
                                          "Access-Control-Request-Private-Network": "true"})
    assert r.headers.get("access-control-allow-private-network") == "true"
    assert r.headers.get("access-control-allow-origin") in ("*", "https://citypilot-silk.vercel.app")
