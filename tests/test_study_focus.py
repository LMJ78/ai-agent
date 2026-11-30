"""学习首页、课程工作台、专注记录与课件上下文。"""

from datetime import datetime, timedelta, timezone
from types import SimpleNamespace
import uuid

from fastapi.testclient import TestClient
from sqlalchemy import delete, select

from app.api.chat import _document_context
from app.db.base import SessionLocal
from app.db.init import DEMO_USERNAME
from app.db.models import Chunk, Document, FocusSession, StudyProfile, User
from app.main import app
from app.services.study import _review_chapter_key


def _user_id() -> int:
    with SessionLocal() as db:
        value = db.scalar(select(User.id).where(User.username == DEMO_USERNAME))
    assert value is not None
    return value


def test_study_profile_overview_and_workspace() -> None:
    user_id = _user_id()
    with SessionLocal() as db:
        original = db.scalar(select(StudyProfile).where(StudyProfile.user_id == user_id))
        original_values = (
            (original.exam_date, original.exam_course, original.daily_goal_minutes)
            if original
            else None
        )

    try:
        with TestClient(app) as client:
            saved = client.put(
                "/api/study/profile",
                json={
                    "exam_date": "2030-01-20",
                    "exam_course": "算法设计与分析",
                    "daily_goal_minutes": 90,
                },
            )
            assert saved.status_code == 200
            assert saved.json()["daily_goal_minutes"] == 90

            overview = client.get("/api/study/overview")
            assert overview.status_code == 200
            body = overview.json()
            assert body["profile"]["exam_course"] == "算法设计与分析"
            assert body["exam_days"] is not None and body["exam_days"] > 0
            assert "suggestions" in body and "courses" in body

            workspace = client.get(
                "/api/study/workspace", params={"course": "算法设计与分析"}
            )
            assert workspace.status_code == 200
            assert workspace.json()["course"] == "算法设计与分析"
            assert "chapters" in workspace.json()
    finally:
        with SessionLocal() as db:
            row = db.scalar(select(StudyProfile).where(StudyProfile.user_id == user_id))
            if original_values is None:
                if row:
                    db.delete(row)
            elif row:
                row.exam_date, row.exam_course, row.daily_goal_minutes = original_values
            db.commit()


def test_focus_session_lifecycle_and_stats() -> None:
    user_id = _user_id()
    prefix = f"W7专注-{uuid.uuid4().hex[:6]}"
    started = datetime.now(timezone.utc) - timedelta(minutes=20)

    try:
        with TestClient(app) as client:
            created = client.post(
                "/api/focus/sessions",
                json={
                    "task": prefix,
                    "course": "算法设计与分析",
                    "planned_minutes": 25,
                    "started_at": started.isoformat(),
                },
            )
            assert created.status_code == 201
            session_id = created.json()["id"]

            ended = client.patch(
                f"/api/focus/sessions/{session_id}",
                json={
                    "ended_at": (started + timedelta(minutes=20)).isoformat(),
                    "completed": True,
                },
            )
            assert ended.status_code == 200
            assert ended.json()["actual_minutes"] == 20
            assert ended.json()["completed"] is True

            stats = client.get("/api/focus/stats", params={"days": 7})
            assert stats.status_code == 200
            assert stats.json()["today_minutes"] >= 20
    finally:
        with SessionLocal() as db:
            db.execute(delete(FocusSession).where(FocusSession.task.like(f"{prefix}%"), FocusSession.user_id == user_id))
            db.commit()


def test_document_context_uses_shared_courseware() -> None:
    user_id = _user_id()
    with SessionLocal() as db:
        doc = db.scalar(
            select(Document)
            .where(Document.user_id == 0)
            .order_by(Document.id.asc())
        )
        assert doc is not None
        chunk = db.scalar(
            select(Chunk)
            .where(Chunk.document_id == doc.id)
            .order_by(Chunk.ordinal.asc())
        )
        assert chunk is not None
        context_doc, context_chunk = _document_context(db, user_id, doc.id, None)
        assert context_doc.id == doc.id
        assert context_chunk is not None
        assert context_chunk.document_id == doc.id

        # 不是自己的私有文档必须拒绝。
        private = db.scalar(
            select(Document)
            .where(Document.user_id.notin_([user_id, 0]))
            .order_by(Document.id.asc())
        )
        if private is not None:
            try:
                _document_context(db, user_id, private.id, None)
            except Exception as exc:  # HTTPException
                assert "404" in str(exc) or "文档" in str(exc)
            else:
                raise AssertionError("不应允许读取别人的私有文档")


def test_review_chapter_alias_maps_topic_to_courseware_chapter() -> None:
    docs = [
        SimpleNamespace(chapter="ch02", filename="ch0201 递归与分治策略.pptx"),
        SimpleNamespace(chapter="ch03", filename="ch0301 动态规划算法策略.pptx"),
        SimpleNamespace(chapter="ch04", filename="ch0401 贪心算法.pptx"),
    ]
    assert _review_chapter_key("动态规划", docs) == "ch03"
    assert _review_chapter_key("第 3 章 动态规划", docs) == "ch03"
    assert _review_chapter_key("分治", docs) == "ch02"
    assert _review_chapter_key("ch04", docs) == "ch04"
