"""api/perf.py - speed on weak connections: gzip, ETag/304 for read endpoints, long cache headers for saved figures and tables.

Why: on a slow phone connection the cost is bytes and round trips. gzip cuts JSON (city grids, tables) to a fraction, a 304 answer to an
unchanged GET carries no body at all, and figures/tables are fetched once and then served from the browser cache."""
import hashlib
from fastapi import FastAPI, Request, Response
from fastapi.middleware.gzip import GZipMiddleware

NO_ETAG = ("/api/health", "/api/ping", "/api/jobs/")            # tiny or always-changing answers
STATIC_CACHE = "public, max-age=3600, stale-while-revalidate=86400"


def install(app: FastAPI) -> None:
    @app.middleware("http")
    async def etag_and_cache(request: Request, call_next):
        resp = await call_next(request)
        if request.method != "GET":
            return resp
        path = request.url.path
        if path.startswith(("/figures/", "/tables/")):
            resp.headers["Cache-Control"] = STATIC_CACHE
            return resp
        ctype = resp.headers.get("content-type", "")
        if path.startswith("/api/") and resp.status_code == 200 and "application/json" in ctype and not path.startswith(NO_ETAG):
            body = b"".join([chunk async for chunk in resp.body_iterator])
            etag = 'W/"' + hashlib.md5(body).hexdigest() + '"'
            headers = {k: v for k, v in resp.headers.items() if k.lower() not in ("content-length", "content-encoding")}
            headers["ETag"] = etag
            headers["Cache-Control"] = "no-cache"                  # the browser may keep it but must ask first (answered with a tiny 304)
            if request.headers.get("if-none-match") == etag:
                return Response(status_code=304, headers=headers)
            return Response(content=body, status_code=200, headers=headers, media_type="application/json")
        return resp

    @app.middleware("http")
    async def private_network(request: Request, call_next):
        """A website on the internet (Vercel) may call this server when it runs on the visitor's own PC.
        Chrome asks first with a preflight that carries Access-Control-Request-Private-Network; answering yes lets the site use the local server."""
        resp = await call_next(request)
        if request.method == "OPTIONS" and request.headers.get("access-control-request-private-network") == "true":
            resp.headers["Access-Control-Allow-Private-Network"] = "true"
        return resp

    app.add_middleware(GZipMiddleware, minimum_size=700, compresslevel=5)   # added last = outermost: compresses the final body
