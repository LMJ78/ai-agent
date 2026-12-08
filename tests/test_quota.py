"""每日额度保护的回归测试。"""

from fastapi.testclient import TestClient
from sqlalchemy import func, select

from app.api import chat as chat_module
from app.config import settings
from app.db.base import SessionLocal
from app.db.init import DEMO_USERNAME
from app.db.models import ChatSession, User
from app.main import app
from app.services.quota import quota_status


def _demo_id() -> int:
    with SessionLocal() as db:
        user = db.scalar(select(User).where(User.username == DEMO_USERNAME))
        assert user is not None
        return user.id


def test_quota_status_has_user_and_global() -> None:
    with SessionLocal() as db:
        status = quota_status(db, _demo_id())

    assert status["enabled"] is True
    assert status["date"]
    assert status["reset_at"]
    assert status["retry_after_seconds"] > 0
    assert status["limits"]["turns"] == settings.daily_user_turns
    assert status["global_limits"]["cost_yuan"] == settings.daily_global_cost_yuan
    assert {"turns", "tokens", "cost_yuan"} <= set(status["user"])
    assert {"turns", "tokens", "cost_yuan"} <= set(status["global"])
    assert 0 <= status["user"]["cost_yuan"]["percent"] <= 100


def test_quota_api_returns_today_limits() -> None:
    with TestClient(app) as client:
        resp = client.get("/api/usage/quota")

    assert resp.status_code == 200
    data = resp.json()
    assert data["enabled"] is True
    assert data["exceeded"] is False


def test_user_turn_limit_rejects_chat(monkeypatch) -> None:
    monkeypatch.setattr(settings, "quota_enabled", True)
    monkeypatch.setattr(settings, "daily_user_turns", 0)
    monkeypatch.setattr(chat_module, "get_client", lambda: object())

    with SessionLocal() as db:
        before = db.scalar(
            select(func.count(ChatSession.id)).where(ChatSession.user_id == _demo_id())
        )

    with TestClient(app) as client:
        resp = client.post("/api/chat", json={"message": "额度测试"})

    assert resp.status_code == 429
    assert "AI 额度" in resp.json()["detail"]
    assert int(resp.headers["retry-after"]) > 0

    with SessionLocal() as db:
        after = db.scalar(
            select(func.count(ChatSession.id)).where(ChatSession.user_id == _demo_id())
        )
    assert after == before


def test_global_cost_limit_marks_quota_exceeded(monkeypatch) -> None:
    monkeypatch.setattr(settings, "quota_enabled", True)
    monkeypatch.setattr(settings, "daily_global_cost_yuan", 0.0)

    with SessionLocal() as db:
        status = quota_status(db, _demo_id())

    assert status["exceeded"] is True
    assert "全站费用" in status["message"]
