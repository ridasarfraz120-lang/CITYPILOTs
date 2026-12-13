"""Start the CityPilot server on this PC (port 8000).

The website (also the one on Vercel) looks for this server first and uses it when it is running, so planning is instant and
works without internet. If it is not running, the website uses the Railway server instead.

    cd backend
    python scripts/start_local.py            # default port 8000
    python scripts/start_local.py --port 8001
"""
import argparse
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

ap = argparse.ArgumentParser()
ap.add_argument("--port", type=int, default=8000)
ap.add_argument("--host", default="127.0.0.1")
a = ap.parse_args()

os.environ.setdefault("OEL_GROUP", "Asjid Siddique:511847;Ibrahim Masood:511880")
os.environ.setdefault("OEL_CORS_ORIGINS", "*")
try:
    import uvicorn
except ImportError:
    sys.exit("uvicorn is missing. Run: pip install -r requirements.txt")

print(f"\nCityPilot server on http://{a.host}:{a.port}")
print("Open the website now (Vercel or http://localhost:3000). It finds this server by itself.")
print("Chrome may ask once to allow access to devices on your network: choose Allow.\n")
uvicorn.run("api.server:app", host=a.host, port=a.port, log_level="warning")
