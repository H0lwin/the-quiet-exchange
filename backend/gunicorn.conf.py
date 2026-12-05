"""Gunicorn configuration tuned for a single SQLite writer.

SQLite allows many readers but only one writer at a time. One worker with
several threads avoids cross-process write contention while still handling
concurrent requests comfortably at this app's scale.
"""

import os

bind = f"0.0.0.0:{os.getenv('PORT', '5000')}"
workers = int(os.getenv("GUNICORN_WORKERS", "1"))
threads = int(os.getenv("GUNICORN_THREADS", "8"))
timeout = int(os.getenv("GUNICORN_TIMEOUT", "60"))
graceful_timeout = 30
keepalive = 5
accesslog = "-"
errorlog = "-"
loglevel = os.getenv("GUNICORN_LOG_LEVEL", "info")
