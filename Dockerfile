# Sandbox for running untrusted community exploit files. Used by `benchbench verify-exploit`,
# which mounts the repo read-only and disables networking.
FROM python:3.12-slim
RUN pip install --no-cache-dir "anthropic>=1.1" "numpy>=2.0" "pydantic>=2.7" "pyyaml>=6.0"
ENV PYTHONPATH=/app PYTHONDONTWRITEBYTECODE=1
RUN useradd -m runner
USER runner
WORKDIR /app
