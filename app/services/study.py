"""学习首页与课程工作台的聚合查询。

这里不新增业务数据，只把错题、课件、会话、专注记录拼成前端能直接用的形状。
"""

from __future__ import annotations

from collections import Counter, defaultdict
from datetime import date, datetime, time, timedelta, timezone
import re

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.constants import SHARED_USER_ID
from app.core.timeutil import at_local_day, local_date, to_local, to_utc
from app.db.models import (
    ChatSession,
    Document,
    FocusSession,
    Question,
    ReviewItem,
    StudyProfile,
    User,
)

DEFAULT_DAILY_GOAL = 120


def _iso(value: datetime | None) -> str | None:
    if value is None:
        return None
    local = to_local(value)
    return local.isoformat() if local else None


def _as_utc(value: datetime | None) -> datetime | None:
    if value is None:
        return None
    return value.replace(tzinfo=timezone.utc) if value.tzinfo is None else value.astimezone(timezone.utc)


def get_or_create_profile(db: Session, user_id: int) -> StudyProfile:
    profile = db.scalar(select(StudyProfile).where(StudyProfile.user_id == user_id))
    if profile is None:
        profile = StudyProfile(user_id=user_id)
        db.add(profile)
        db.flush()
    return profile


def profile_dict(profile: StudyProfile) -> dict:
    return {
        "exam_date": profile.exam_date.isoformat() if profile.exam_date else "",
        "exam_course": profile.exam_course or "",
        "daily_goal_minutes": profile.daily_goal_minutes or DEFAULT_DAILY_GOAL,
    }


def _review_stats(db: Session, user_id: int) -> dict:
    now = datetime.now(timezone.utc)
    rows = db.scalars(select(ReviewItem).where(ReviewItem.user_id == user_id)).all()
    active = sum(1 for row in rows if row.status == "active")
    mastered = sum(1 for row in rows if row.status == "mastered")
    due = sum(
        1
        for row in rows
        if row.status == "active"
        and (next_at := _as_utc(row.next_review_at)) is not None
        and next_at <= now
    )
    return {"active": active, "mastered": mastered, "due": due, "total": len(rows)}


def _focus_stats(db: Session, user_id: int, days: int = 7) -> dict:
    start_day = local_date() - timedelta(days=days - 1)
    since = at_local_day(start_day, "00:00", time.min)
    rows = db.scalars(
        select(FocusSession)
        .where(
            FocusSession.user_id == user_id,
            FocusSession.completed.is_(True),
            FocusSession.started_at >= since,
        )
        .order_by(FocusSession.started_at.asc())
    ).all()

    today = local_date()
    today_minutes = 0
    week_start = today - timedelta(days=today.weekday())
    week_minutes = 0
    by_day: dict[str, int] = defaultdict(int)
    by_course: dict[str, int] = defaultdict(int)
    for row in rows:
        # 跨零点结束的专注，按结束那天计入，避免 23:58 开始的番茄钟在第二天“消失”。
        local = to_local(row.ended_at or row.started_at)
        if local is None:
            continue
        minutes = max(0, int(row.actual_minutes or 0))
        by_day[local.date().isoformat()] += minutes
        by_course[row.course or "未分类"] += minutes
        if local.date() == today:
            today_minutes += minutes
        if local.date() >= week_start:
            week_minutes += minutes

    # 连续学习天数：从今天或昨天往前数，允许今天还没开始。
    dates = set(by_day)
    streak = 0
    cursor = today
    if cursor.isoformat() not in dates:
        cursor -= timedelta(days=1)
    while cursor.isoformat() in dates:
        streak += 1
        cursor -= timedelta(days=1)

    return {
        "today_minutes": today_minutes,
        "week_minutes": week_minutes,
        "streak_days": streak,
        "sessions": len(rows),
        "by_day": [
            {"date": day, "minutes": minutes}
            for day, minutes in sorted(by_day.items())
        ],
        "by_course": [
            {"course": course, "minutes": minutes}
            for course, minutes in sorted(by_course.items(), key=lambda item: -item[1])
        ],
    }


def build_focus_stats(db: Session, user_id: int, days: int = 7) -> dict:
    return _focus_stats(db, user_id, days=days)


def _course_summaries(db: Session, user_id: int) -> list[dict]:
    docs = db.execute(
        select(Document.course, func.count(Document.id))
        .where(Document.user_id.in_([user_id, SHARED_USER_ID]))
        .group_by(Document.course)
    ).all()
    sessions = db.execute(
        select(ChatSession.course, func.count(ChatSession.id))
        .where(ChatSession.user_id == user_id, ChatSession.mode == "study")
        .group_by(ChatSession.course)
    ).all()
    reviews = db.execute(
        select(ReviewItem.course, func.count(ReviewItem.id))
        .where(ReviewItem.user_id == user_id)
        .group_by(ReviewItem.course)
    ).all()

    merged: dict[str, dict] = {}
    for name, count in docs:
        key = (name or "未分类").strip() or "未分类"
        merged.setdefault(key, {"name": key, "documents": 0, "sessions": 0, "reviews": 0})["documents"] += count
    for name, count in sessions:
        key = (name or "未分类").strip() or "未分类"
        merged.setdefault(key, {"name": key, "documents": 0, "sessions": 0, "reviews": 0})["sessions"] += count
    for name, count in reviews:
        key = (name or "未分类").strip() or "未分类"
        merged.setdefault(key, {"name": key, "documents": 0, "sessions": 0, "reviews": 0})["reviews"] += count

    result = list(merged.values())
    result.sort(key=lambda item: (-item["documents"], -item["sessions"], item["name"]))
    return result


def _recent_sessions(db: Session, user_id: int, limit: int = 5) -> list[dict]:
    rows = db.scalars(
        select(ChatSession)
        .where(ChatSession.user_id == user_id, ChatSession.mode == "study")
        .order_by(ChatSession.updated_at.desc())
        .limit(limit)
    ).all()
    return [
        {
            "id": row.id,
            "title": row.title,
            "course": row.course or "",
            "updated_at": _iso(row.updated_at),
        }
        for row in rows
    ]


def build_overview(db: Session, user_id: int) -> dict:
    profile = get_or_create_profile(db, user_id)
    reviews = _review_stats(db, user_id)
    focus = _focus_stats(db, user_id, days=7)
    courses = _course_summaries(db, user_id)
    recent = _recent_sessions(db, user_id)
    documents = db.scalar(
        select(func.count(Document.id)).where(
            Document.user_id.in_([user_id, SHARED_USER_ID])
        )
    ) or 0
    questions = db.scalar(
        select(func.count(Question.id)).where(Question.user_id == user_id)
    ) or 0

    exam_days = None
    if profile.exam_date:
        exam_days = max(0, (profile.exam_date - local_date()).days)

    suggestions: list[dict] = []
    if reviews["due"] > 0:
        suggestions.append(
            {
                "kind": "review",
                "title": f"先复习 {reviews['due']} 道到期错题",
                "body": "趁记忆还热，按 3 / 7 / 14 天的节奏过一遍。",
                "action": "review",
            }
        )
    if focus["today_minutes"] < profile.daily_goal_minutes:
        remain = profile.daily_goal_minutes - focus["today_minutes"]
        suggestions.append(
            {
                "kind": "focus",
                "title": f"今天还差 {remain} 分钟专注",
                "body": "开一个 25 分钟番茄钟，只做一件事。",
                "action": "focus",
            }
        )
    if recent:
        suggestions.append(
            {
                "kind": "chat",
                "title": f"继续「{recent[0]['title']}」",
                "body": recent[0]["course"] or "上次的学习对话",
                "action": "chat",
                "session_id": recent[0]["id"],
            }
        )
    if not suggestions:
        suggestions.append(
            {
                "kind": "knowledge",
                "title": "从一章课件开始",
                "body": "打开知识库，挑一章今天想推进的内容。",
                "action": "knowledge",
            }
        )

    return {
        "profile": profile_dict(profile),
        "exam_days": exam_days,
        "stats": {
            **reviews,
            "today_focus_minutes": focus["today_minutes"],
            "week_focus_minutes": focus["week_minutes"],
            "streak_days": focus["streak_days"],
            "documents": documents,
            "questions": questions,
        },
        "focus": focus,
        "courses": courses[:6],
        "recent_sessions": recent,
        "suggestions": suggestions[:3],
    }


def _review_chapter_key(chapter: str, docs: list[Document]) -> str:
    """把「动态规划」这类错题章节归到「ch03」课件章节。

    课件章节是 ch01/ch02，错题是用户填的「动态规划」「第 3 章 动态规划」。
    直接按字符串分组会让每章掌握度永远是 0；这里用课件文件名做一次兜底映射。
    """
    text = (chapter or "").strip()
    if not text:
        return "未分类"
    if re.fullmatch(r"ch\d+", text, re.IGNORECASE):
        return text
    core = re.sub(r"^第?\s*\d+\s*章?\s*", "", text).strip()
    if not core:
        return text
    hits = [
        doc.chapter or "未分类"
        for doc in docs
        if core in (doc.filename or "") or core in (doc.chapter or "")
    ]
    if not hits:
        return text
    return Counter(hits).most_common(1)[0][0]


def build_workspace(db: Session, user_id: int, course: str = "") -> dict:
    doc_stmt = select(Document).where(Document.user_id.in_([user_id, SHARED_USER_ID]))
    review_stmt = select(ReviewItem).where(ReviewItem.user_id == user_id)
    if course:
        doc_stmt = doc_stmt.where(Document.course == course)
        review_stmt = review_stmt.where(ReviewItem.course == course)
    docs = db.scalars(doc_stmt.order_by(Document.chapter, Document.filename)).all()
    reviews = db.scalars(review_stmt).all()

    now = datetime.now(timezone.utc)
    chapters: dict[str, dict] = {}

    def chapter_entry(name: str) -> dict:
        return chapters.setdefault(
            name,
            {
                "chapter": name,
                "documents": [],
                "document_count": 0,
                "question_count": 0,
                "review_total": 0,
                "review_active": 0,
                "review_due": 0,
                "review_mastered": 0,
            },
        )

    for doc in docs:
        entry = chapter_entry(doc.chapter or "未分类")
        entry["documents"].append(
            {
                "id": doc.id,
                "filename": doc.filename,
                "chapter": doc.chapter or "",
                "course": doc.course or "",
            }
        )
        entry["document_count"] += 1

    for item in reviews:
        entry = chapter_entry(_review_chapter_key(item.chapter or "", docs))
        entry["review_total"] += 1
        if item.status == "mastered":
            entry["review_mastered"] += 1
        else:
            entry["review_active"] += 1
            next_at = _as_utc(item.next_review_at)
            if next_at is not None and next_at <= now:
                entry["review_due"] += 1

    q_stmt = select(Question.chapter, func.count(Question.id)).where(
        Question.user_id == user_id
    )
    if course:
        q_stmt = q_stmt.where(Question.course == course)
    for chapter, count in db.execute(q_stmt.group_by(Question.chapter)).all():
        chapter_entry(chapter or "未分类")["question_count"] += count

    chapter_list = []
    for entry in chapters.values():
        total = entry["review_total"]
        entry["mastery"] = round(entry["review_mastered"] / total * 100) if total else 0
        chapter_list.append(entry)
    chapter_list.sort(key=lambda item: item["chapter"])

    total_docs = sum(item["document_count"] for item in chapter_list)
    total_questions = sum(item["question_count"] for item in chapter_list)
    total_reviews = sum(item["review_total"] for item in chapter_list)
    total_due = sum(item["review_due"] for item in chapter_list)
    total_mastered = sum(item["review_mastered"] for item in chapter_list)

    return {
        "course": course or "全部课程",
        "chapters": chapter_list,
        "stats": {
            "documents": total_docs,
            "questions": total_questions,
            "reviews": total_reviews,
            "due": total_due,
            "mastery": round(total_mastered / total_reviews * 100) if total_reviews else 0,
        },
        "recent_sessions": [
            item for item in _recent_sessions(db, user_id, 8) if not course or item["course"] == course
        ][:5],
    }
