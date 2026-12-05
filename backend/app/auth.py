import time
from functools import wraps

from flask import current_app, g, jsonify, request
from itsdangerous import BadData, SignatureExpired, URLSafeTimedSerializer

from .db import get_db

# In-process activity registry for the public "users online" counter. A user is
# considered online when they made an authenticated request recently. This is
# real data: it is not seeded, estimated, or part of the simulated statistics.
_ACTIVE_USERS: dict[int, float] = {}
ACTIVE_WINDOW_SECONDS = 15 * 60


def mark_active(user_id: int) -> None:
    _ACTIVE_USERS[int(user_id)] = time.time()


def active_user_count() -> int:
    cutoff = time.time() - ACTIVE_WINDOW_SECONDS
    for user_id, seen_at in list(_ACTIVE_USERS.items()):
        if seen_at < cutoff:
            del _ACTIVE_USERS[user_id]
    return len(_ACTIVE_USERS)


def serializer():
    return URLSafeTimedSerializer(current_app.config["SECRET_KEY"], salt="quiet-exchange-auth")


def token_max_age_seconds() -> int:
    try:
        hours = float(current_app.config.get("TOKEN_MAX_AGE_HOURS", 24))
    except (TypeError, ValueError):
        hours = 24
    return max(60, int(hours * 3600))


def create_token(user):
    return serializer().dumps({"id": user["id"], "role": user["role"]})


def require_auth(*roles):
    def decorator(view):
        @wraps(view)
        def wrapped(*args, **kwargs):
            header = request.headers.get("Authorization", "")
            if not header.startswith("Bearer "):
                return jsonify(error="authentication required"), 401
            try:
                data = serializer().loads(header[7:], max_age=token_max_age_seconds())
            except SignatureExpired:
                return jsonify(error="session expired"), 401
            except BadData:
                return jsonify(error="invalid token"), 401
            user_id = data.get("id") if isinstance(data, dict) else None
            if user_id is None:
                return jsonify(error="invalid token"), 401
            user = get_db().execute("SELECT id,username,role,created_at FROM users WHERE id=?", (user_id,)).fetchone()
            if user is None:
                return jsonify(error="user not found"), 401
            if roles and user["role"] not in roles:
                return jsonify(error="insufficient permissions"), 403
            g.user = user
            mark_active(user["id"])
            return view(*args, **kwargs)
        return wrapped
    return decorator
