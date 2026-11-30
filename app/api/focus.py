"""番茄钟专注记录。"""

from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.deps import get_current_user
from app.core.timeutil import now_utc, to_local
from app.db.base import get_db
from app.db.models import FocusSession, User
from app.services.study import build_focus_stats

router = APIRouter()


def _as_utc(value: datetime) -> datetime:
    return value.replace(tzinfo=timezone.utc) if value.tzinfo is None else value.astimezone(timezone.utc)


def _session_dict(row: FocusSession) -> dict:
    ended = to_local(row.ended_at)
    started = to_local(row.started_at)
    return {
        "id": row.id,
        "task": row.task,
        "course": row.course,
        "started_at": started.isoformat() if started else None,
        "ended_at": ended.isoformat() if ended else None,
        "planned_minutes": row.planned_minutes,
        "actual_minutes": row.actual_minutes,
        "completed": row.completed,
    }


class FocusStartIn(BaseModel):
    task: str = Field(default="", max_length=255)
    course: str = Field(default="", max_length=64)
    planned_minutes: int = Field(default=25, ge=1, le=180)
    started_at: datetime | None = None


class FocusEndIn(BaseModel):
    ended_at: datetime | None = None
    completed: bool = True


@router.post("/focus/sessions", status_code=201)
def start_focus(
    payload: FocusStartIn,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    now = now_utc()
    # 页面刷新/异常退出会留下未结束的记录；开始新的之前先关掉，避免脏数据。
    open_rows = db.scalars(
        select(FocusSession).where(
            FocusSession.user_id == user.id,
            FocusSession.ended_at.is_(None),
        )
    ).all()
    for row in open_rows:
        row.ended_at = now
        row.completed = False
        row.actual_minutes = 0

    row = FocusSession(
        user_id=user.id,
        task=payload.task.strip()[:255],
        course=payload.course.strip()[:64],
        planned_minutes=payload.planned_minutes,
        started_at=_as_utc(payload.started_at) if payload.started_at else now,
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return _session_dict(row)


@router.patch("/focus/sessions/{session_id}")
def end_focus(
    session_id: int,
    payload: FocusEndIn,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    row = db.scalar(
        select(FocusSession).where(
            FocusSession.id == session_id,
            FocusSession.user_id == user.id,
        )
    )
    if row is None:
        raise HTTPException(status_code=404, detail="专注记录不存在")
    ended = _as_utc(payload.ended_at) if payload.ended_at else now_utc()
    started = _as_utc(row.started_at)
    if ended < started:
        ended = started
    row.ended_at = ended
    row.actual_minutes = min(240, max(0, int((ended - started).total_seconds() // 60)))
    row.completed = payload.completed
    db.commit()
    db.refresh(row)
    return _session_dict(row)


@router.get("/focus/stats")
def focus_stats(
    days: int = Query(default=7, ge=1, le=90),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    return build_focus_stats(db, user.id, days=days)


@router.get("/focus/sessions")
def focus_sessions(
    limit: int = Query(default=20, ge=1, le=100),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[dict]:
    rows = db.scalars(
        select(FocusSession)
        .where(FocusSession.user_id == user.id)
        .order_by(FocusSession.started_at.desc())
        .limit(limit)
    ).all()
    return [_session_dict(row) for row in rows]
