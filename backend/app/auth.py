from functools import wraps

from flask import current_app, g, jsonify, request
from itsdangerous import BadSignature, URLSafeTimedSerializer

from .db import get_db


def serializer():
    return URLSafeTimedSerializer(current_app.config["SECRET_KEY"], salt="quiet-exchange-auth")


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
                data = serializer().loads(header[7:], max_age=60 * 60 * 12)
            except BadSignature:
                return jsonify(error="invalid or expired token"), 401
            user = get_db().execute("SELECT id,username,role,created_at FROM users WHERE id=?", (data["id"],)).fetchone()
            if user is None:
                return jsonify(error="user not found"), 401
            if roles and user["role"] not in roles:
                return jsonify(error="insufficient permissions"), 403
            g.user = user
            return view(*args, **kwargs)
        return wrapped
    return decorator
