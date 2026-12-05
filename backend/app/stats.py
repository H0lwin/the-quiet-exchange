"""Time-driven market statistics.

The optional "simulated" mode is intentionally not a random number generator.
Every value is a pure function of the clock and the real database counters, so
the sidebar moves smoothly from request to request instead of jumping between
unrelated numbers. The signal is built from three layers:

* overlapping sine waves with incommensurable periods (long/medium/short),
* smooth value-noise (a bounded pseudo-random walk), and
* a cumulative hourly hiring rate for the vendor count.

All outputs are clamped to a range that is anchored to real data, which keeps
the fake sample plausible on both a tiny development database and a large one.
The vendor count never falls below the real count and never decreases while the
process is running. The 24-hour order counter only ever adds one order at a
time, at irregular gaps of at most two hours.
"""

from __future__ import annotations

import hashlib
import math
import time

APP_STARTED_AT = time.time()

# The public market widget never shows a two-digit "online now" value.
MAX_ONLINE_USERS = 9
ORDER_MIN_GAP_SECONDS = 5 * 60
ORDER_MAX_GAP_SECONDS = 2 * 60 * 60


def _unit(*parts: object) -> float:
    payload = "|".join(str(part) for part in parts).encode("utf-8")
    digest = hashlib.blake2b(payload, digest_size=8).digest()
    return int.from_bytes(digest, "big") / 2**64


def _smoothstep(value: float) -> float:
    return value * value * (3.0 - 2.0 * value)


def value_noise(moment: float, period: float, seed: str) -> float:
    """Smooth, deterministic noise in the 0..1 range."""
    if period <= 0:
        return 0.5
    position = moment / period
    index = math.floor(position)
    fraction = _smoothstep(position - index)
    left = _unit(seed, index)
    right = _unit(seed, index + 1)
    return left + (right - left) * fraction


def _wave(moment: float, period: float, phase: float = 0.0) -> float:
    return math.sin(2.0 * math.pi * (moment / period) + phase)


def _clamp(value: float, low: float, high: float) -> float:
    return max(low, min(high, value))


def single_digit_online(value: object) -> int:
    """Clamp the online counter to a one-digit value."""
    try:
        number = int(value)  # type: ignore[arg-type]
    except (TypeError, ValueError):
        number = 0
    return int(_clamp(number, 0, MAX_ONLINE_USERS))


def format_uptime(seconds: float) -> str:
    total = max(0, int(seconds))
    days, remainder = divmod(total, 86400)
    hours, remainder = divmod(remainder, 3600)
    minutes = remainder // 60
    if days:
        return f"{days}d {hours}h"
    if hours:
        return f"{hours}h {minutes}m"
    if minutes:
        return f"{minutes}m"
    return "just now"


def fake_uptime(hours: object, set_at: object, now: float | None = None) -> str:
    """Hourly fake uptime that wraps to zero every 24 hours.

    The admin chooses the starting hour (0-23). One hour is added for every
    real hour that passes after the setting was saved; after 24 hours the value
    starts over at 0.
    """
    moment = time.time() if now is None else now
    try:
        base = int(hours)  # type: ignore[arg-type]
    except (TypeError, ValueError):
        base = 0
    try:
        anchor = int(set_at)  # type: ignore[arg-type]
    except (TypeError, ValueError):
        anchor = int(APP_STARTED_AT)
    elapsed_hours = max(0, int((moment - anchor) // 3600))
    return f"{(base + elapsed_hours) % 24}h"


def order_increments(anchor: object, now: float | None = None) -> int:
    """Number of one-by-one order additions since the anchor.

    Each gap is deterministic but irregular and lies between five minutes and
    two hours, so the counter never jumps and never goes backwards.
    """
    moment = time.time() if now is None else now
    try:
        start = float(anchor)  # type: ignore[arg-type]
    except (TypeError, ValueError):
        start = APP_STARTED_AT
    if start >= moment:
        return 0
    total = 0.0
    index = 0
    while True:
        gap = ORDER_MIN_GAP_SECONDS + (ORDER_MAX_GAP_SECONDS - ORDER_MIN_GAP_SECONDS) * _unit("order-gap", index)
        if start + total + gap > moment:
            break
        total += gap
        index += 1
        if index >= 100_000:
            break
    return index


def real_market(real: dict, now: float | None = None) -> dict:
    moment = time.time() if now is None else now
    return {
        "users": int(real.get("users", 0)),
        "users_online": single_digit_online(real.get("users_online", 0)),
        "active_listings": int(real.get("active_listings", 0)),
        "vendors": int(real.get("vendors", 0)),
        "real_vendors": int(real.get("vendors", 0)),
        "online_vendors": int(real.get("online_vendors", 0)),
        "orders_24h": int(real.get("orders_24h", 0)),
        "uptime": real.get("uptime") or format_uptime(moment - APP_STARTED_AT),
        "uptime_mode": real.get("uptime_mode", "real"),
        "uptime_seconds": int(max(0, moment - APP_STARTED_AT)),
        "mode": "real",
    }


def simulated_market(
    real: dict,
    now: float | None = None,
    orders_anchor: object = None,
    orders_base: int = 3,
) -> dict:
    moment = time.time() if now is None else now
    users = max(1, int(real.get("users", 0)))
    real_vendors = max(1, int(real.get("vendors", 0)))
    active_listings = int(real.get("active_listings", 0))

    # Users online: three overlapping rhythms (11 min, 47 min, 5 h) plus a
    # smooth random component. The value stays between 0 and 9.
    online_low = min(MAX_ONLINE_USERS, users, max(1, int(users * 0.30)))
    online_high = max(online_low, min(MAX_ONLINE_USERS, users, max(online_low + 4, int(users * 0.85))))
    base = (online_low + online_high) / 2.0
    span = max(1.0, (online_high - online_low) / 2.0)
    rhythm = (
        0.55 * _wave(moment, 660.0)
        + 0.28 * _wave(moment, 2820.0, 1.1)
        + 0.17 * _wave(moment, 18000.0, 2.3)
    )
    noise = (value_noise(moment, 37.0, "online-users") - 0.5) * 0.9
    users_online = single_digit_online(round(base + span * (rhythm + noise)))

    # Vendors: the real vendor count is a hard floor and the value never falls
    # back below it. Growth is the running sum of an hourly hiring rate that is
    # redrawn every hour (0.2-2.0 vendors/hour, plus occasional bursts), so it
    # is monotonic, irregular and capped relative to the real population.
    ceiling_extra = max(3, int(real_vendors * 0.45))
    elapsed_hours = max(0.0, (moment - APP_STARTED_AT) / 3600.0)
    growth = 0.0
    hour = 0
    while growth < ceiling_extra and hour < elapsed_hours:
        rate = 0.2 + 1.8 * _unit("vendor-hour", hour)
        if _unit("vendor-burst", hour) > 0.88:
            rate += 1.2
        growth += rate * min(1.0, elapsed_hours - hour)
        hour += 1
    vendors = real_vendors + int(min(ceiling_extra, growth))

    # Online vendors are kept for API compatibility; the public widget no
    # longer displays this row.
    online_base = max(int(real.get("online_vendors", 0)), int(vendors * 0.18))
    online_top = max(online_base + 2, int(vendors * 0.72))
    online_rhythm = (
        0.5
        + 0.5 * _wave(moment, 3900.0, 0.7)
        + 0.15 * (value_noise(moment, 29.0, "online-vendors") - 0.5)
    )
    online_vendors = int(
        _clamp(round(online_base + (online_top - online_base) * _clamp(online_rhythm, 0.0, 1.0)), online_base, online_top)
    )

    # Orders in the last 24h: the persisted anchor and base make the counter
    # monotonic across restarts. It only ever gains one order at a time.
    orders_24h = max(0, int(orders_base)) + order_increments(orders_anchor, moment)

    return {
        "users": users,
        "users_online": users_online,
        "active_listings": active_listings,
        "vendors": vendors,
        "real_vendors": real_vendors,
        "online_vendors": online_vendors,
        "orders_24h": orders_24h,
        "uptime": real.get("uptime") or format_uptime(moment - APP_STARTED_AT),
        "uptime_mode": real.get("uptime_mode", "real"),
        "uptime_seconds": int(max(0, moment - APP_STARTED_AT)),
        "mode": "simulated",
    }
