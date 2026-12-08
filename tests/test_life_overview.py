"""生活首页聚合接口。"""

import uuid
from datetime import date, datetime, time, timezone

from fastapi.testclient import TestClient
from sqlalchemy import delete, select

from app.core.timeutil import CHINA_TZ
from app.db.base import SessionLocal
from app.db.init import DEMO_USERNAME
from app.db.models import ChatSession, Habit, HabitLog, Message, NewsItem, Todo, User
from app.main import app


def _user_id() -> int:
    with SessionLocal() as db:
        value = db.scalar(select(User.id).where(User.username == DEMO_USERNAME))
    assert value is not None
    return value


def test_life_overview_aggregates_today() -> None:
    prefix = f"W生活首页-{uuid.uuid4().hex[:6]}"
    user_id = _user_id()
    now = datetime.now(timezone.utc).replace(microsecond=0)
    today = date.today()
    today_noon = datetime.combine(today, time(12, 0), tzinfo=CHINA_TZ)

    with SessionLocal() as db:
        db.add(
            Todo(
                user_id=user_id,
                title=f"{prefix}-交实验报告",
                due_at=today_noon,
            )
        )
        habit = Habit(user_id=user_id, name=f"{prefix}-喝水", icon="💧", remind_at="20:30")
        db.add(habit)
        db.flush()
        db.add(HabitLog(habit_id=habit.id, user_id=user_id, log_date=today))
        session = ChatSession(
            user_id=user_id,
            title=f"{prefix}-聊两句",
            mode="life",
            course="",
        )
        db.add(session)
        db.flush()
        db.add(
            Message(
                session_id=session.id,
                user_id=user_id,
                role="user",
                content="今天有点累",
            )
        )
        db.add(
            NewsItem(
                user_id=user_id,
                news_date=today,
                category="科技/AI",
                title=f"{prefix}-新闻",
                summary="摘要",
                url=f"https://example.com/{uuid.uuid4().hex}",
                source="example.com",
                fetched_at=now,
            )
        )
        db.commit()
        session_id = session.id

    try:
        with TestClient(app) as client:
            response = client.get("/api/life/overview")
            assert response.status_code == 200
            data = response.json()
            assert data["date"] == today.isoformat()
            assert data["greeting"]
            assert data["stats"]["todos"] >= 1
            assert data["stats"]["habits_done"] >= 1
            assert any(item["title"].startswith(prefix) for item in data["todos"])
            assert any(item["name"].startswith(prefix) for item in data["habits"]["items"])
            assert any(item["title"].startswith(prefix) for item in data["news"])
            assert any(item["id"] == session_id for item in data["sessions"])
    finally:
        with SessionLocal() as db:
            db.execute(delete(Todo).where(Todo.title.like(f"{prefix}%")))
            db.execute(delete(NewsItem).where(NewsItem.title.like(f"{prefix}%")))
            sessions = db.scalars(select(ChatSession.id).where(ChatSession.title.like(f"{prefix}%"))).all()
            if sessions:
                db.execute(delete(Message).where(Message.session_id.in_(sessions)))
                db.execute(delete(ChatSession).where(ChatSession.id.in_(sessions)))
            habit_ids = db.scalars(select(Habit.id).where(Habit.name.like(f"{prefix}%"))).all()
            if habit_ids:
                db.execute(delete(HabitLog).where(HabitLog.habit_id.in_(habit_ids)))
                db.execute(delete(Habit).where(Habit.id.in_(habit_ids)))
            db.commit()
