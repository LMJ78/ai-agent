"""每日 AI 额度：用户级 + 全站级，防止 200 元预算被一晚上烧完。"""

from datetime import datetime, time, timedelta

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.config import settings
from app.core.timeutil import CHINA_TZ, local_date
from app.db.models import UsageDaily


class QuotaExceeded(Exception):
    """额度用尽；API 层转成 429。"""

    def __init__(self, status: dict):
        self.status = status
        self.message = status["message"]
        self.retry_after_seconds = status["retry_after_seconds"]
        super().__init__(self.message)


def _safe(value) -> float:
    return float(value or 0)


def _pct(used: float, limit: float) -> float:
    if limit <= 0:
        return 100.0
    return round(min(100.0, used / limit * 100), 1)


def _parts(row: UsageDaily | None, limits: dict) -> dict:
    input_tokens = int(row.input_tokens or 0) if row else 0
    output_tokens = int(row.output_tokens or 0) if row else 0
    turns = int(row.turns or 0) if row else 0
    cost = round(_safe(row.cost_yuan if row else 0), 4)
    tokens = input_tokens + output_tokens

    def block(used: float, limit: float) -> dict:
        return {
            "used": round(used, 4) if isinstance(used, float) else used,
            "limit": limit,
            "remaining": round(max(0.0, limit - used), 4) if isinstance(limit, float) else max(0, limit - used),
            "percent": _pct(used, limit),
        }

    return {
        "turns": block(turns, limits["turns"]),
        "tokens": block(tokens, limits["tokens"]),
        "cost_yuan": block(cost, limits["cost_yuan"]),
    }


def _reset_info() -> tuple[str, int]:
    now = datetime.now(CHINA_TZ)
    tomorrow = datetime.combine(now.date() + timedelta(days=1), time.min, tzinfo=CHINA_TZ)
    return tomorrow.isoformat(), max(0, int((tomorrow - now).total_seconds()))


def _message(user: dict, global_: dict, limits: dict, global_limits: dict) -> str:
    reasons: list[str] = []
    if user["turns"]["used"] >= user["turns"]["limit"]:
        reasons.append(f"轮次 {user['turns']['used']}/{limits['turns']}")
    if user["tokens"]["used"] >= user["tokens"]["limit"]:
        reasons.append(f"Token {user['tokens']['used']}/{limits['tokens']}")
    if user["cost_yuan"]["used"] >= user["cost_yuan"]["limit"]:
        reasons.append(f"费用 ¥{user['cost_yuan']['used']:.2f}/{limits['cost_yuan']:.2f}")
    if global_["cost_yuan"]["used"] >= global_["cost_yuan"]["limit"]:
        reasons.append(
            f"全站费用 ¥{global_['cost_yuan']['used']:.2f}/{global_limits['cost_yuan']:.2f}"
        )
    if global_["turns"]["used"] >= global_["turns"]["limit"]:
        reasons.append(f"全站轮次 {global_['turns']['used']}/{global_limits['turns']}")
    if global_["tokens"]["used"] >= global_["tokens"]["limit"]:
        reasons.append(f"全站 Token {global_['tokens']['used']}/{global_limits['tokens']}")
    if not reasons:
        reasons.append("今日额度已用完")

    return (
        "今天的 AI 额度已用完（"
        + "，".join(reasons)
        + "）。明天 00:00 自动重置；如果确实需要继续，请联系管理员调整额度。"
    )


def quota_status(db: Session, user_id: int) -> dict:
    """返回当前用户和全站的今日额度；只读，不改库。"""
    today = local_date()
    limits = {
        "turns": settings.daily_user_turns,
        "tokens": settings.daily_user_tokens,
        "cost_yuan": settings.daily_user_cost_yuan,
    }
    global_limits = {
        "turns": settings.daily_global_turns,
        "tokens": settings.daily_global_tokens,
        "cost_yuan": settings.daily_global_cost_yuan,
    }

    user_row = db.scalar(
        select(UsageDaily).where(
            UsageDaily.user_id == user_id,
            UsageDaily.date == today,
        )
    )
    global_row = db.execute(
        select(
            func.coalesce(func.sum(UsageDaily.turns), 0),
            func.coalesce(func.sum(UsageDaily.input_tokens), 0),
            func.coalesce(func.sum(UsageDaily.output_tokens), 0),
            func.coalesce(func.sum(UsageDaily.cost_yuan), 0.0),
        ).where(UsageDaily.date == today)
    ).one()
    global_proxy = UsageDaily(
        turns=int(global_row[0] or 0),
        input_tokens=int(global_row[1] or 0),
        output_tokens=int(global_row[2] or 0),
        cost_yuan=_safe(global_row[3]),
    )

    user = _parts(user_row, limits)
    global_ = _parts(global_proxy, global_limits)
    exceeded = (
        user["turns"]["used"] >= limits["turns"]
        or user["tokens"]["used"] >= limits["tokens"]
        or user["cost_yuan"]["used"] >= limits["cost_yuan"]
        or global_["turns"]["used"] >= global_limits["turns"]
        or global_["tokens"]["used"] >= global_limits["tokens"]
        or global_["cost_yuan"]["used"] >= global_limits["cost_yuan"]
    )
    reset_at, retry_after = _reset_info()
    status = {
        "enabled": settings.quota_enabled,
        "date": today.isoformat(),
        "reset_at": reset_at,
        "retry_after_seconds": retry_after,
        "warn_percent": settings.quota_warn_percent,
        "limits": limits,
        "global_limits": global_limits,
        "user": user,
        "global": global_,
        "exceeded": exceeded,
        "message": "",
    }
    if exceeded:
        status["message"] = _message(user, global_, limits, global_limits)
    return status


def ensure_quota(db: Session, user_id: int) -> dict:
    """聊天前调用；超限抛 429 用的异常。"""
    status = quota_status(db, user_id)
    if settings.quota_enabled and status["exceeded"]:
        raise QuotaExceeded(status)
    return status
