# Backend image for Railway / Render / Fly / Cloud Run.   Build context = the backend/ folder.
FROM python:3.12-slim
ENV PYTHONUNBUFFERED=1 PYTHONDONTWRITEBYTECODE=1 PIP_DISABLE_PIP_VERSION_CHECK=1
WORKDIR /app
COPY requirements-deploy.txt .
RUN pip install --no-cache-dir -r requirements-deploy.txt
COPY algorithms/ algorithms/
COPY api/ api/
COPY data/ data/
COPY map/ map/
COPY results/ results/
RUN mkdir -p results/tower
# IMPORTANT: exactly ONE worker - the backend keeps the current city and background jobs in memory
CMD ["sh", "-c", "uvicorn api.server:app --host 0.0.0.0 --port ${PORT:-8000} --workers 1"]
