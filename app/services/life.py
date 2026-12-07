"""生活模式首页聚合：今天的日程、待办、习惯和新闻。"""

from datetime import date, datetime, time, timedelta, timezone
from typing import Any

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.timeutil import CHINA_TZ, local_date, to_local, to_utc
from app.db.models import (
    CalendarEvent,
    ChatSession,
    Habit,
    HabitLog,
    Message,
    NewsItem,
    Todo,
)
from app.services.calendar import occurrences_between

WEEKDAYS = ("周一", "周二", "周三", "周四", "周五", "周六", "周日")


def _iso(value: datetime | None) -> str:
    if value is None:
        return ""
    if value.tzinfo is None:
        value = value.replace(tzinfo=timezone.utc)
    return value.isoformat()


def _greeting(now: datetime) -> str:
    hour = now.hour
    if hour < 6:
        return "夜深了"
    if hour < 11:
        return "早上好"
    if hour < 14:
        return "中午好"
    if hour < 18:
        return "下午好"
    return "晚上好"


def _today_events(db: Session, user_id: int, today: date) -> list[dict[str, Any]]:
    start = datetime.combine(today, time.min, tzinfo=CHINA_TZ)
    end = start + timedelta(days=1)
    start_utc, end_utc = to_utc(start), to_utc(end)
    rows = db.scalars(
        select(CalendarEvent).where(CalendarEvent.user_id == user_id)
    ).all()
    items: list[dict[str, Any]] = []
    for event in rows:
        duration = (
            event.end_at - event.start_at
            if event.end_at and event.start_at
            else timedelta(minutes=60)
        )
        for occurrence in occurrences_between(event, start_utc, end_utc):
            items.append(
                {
                    "id": event.id,
                    "title": event.title,
                    "location": event.location,
                    "course": event.course,
                    "start_at": _iso(occurrence),
                    "end_at": _iso(occurrence + duration),
                    "recurrence": event.recurrence,
                }
            )
    items.sort(key=lambda item: item["start_at"])
    return items


def _today_todos(db: Session, user_id: int, today: date) -> list[dict[str, Any]]:
    rows = db.scalars(
        select(Todo).where(Todo.user_id == user_id, Todo.done.is_(False))
    ).all()
    items: list[dict[str, Any]] = []
    for todo in rows:
        if todo.due_at is None:
            continue
        local_due = to_local(todo.due_at)
        if local_due.date() > today:
            continue
        items.append(
            {
                "id": todo.id,
                "title": todo.title,
                "due_at": _iso(todo.due_at),
                "overdue": local_due.date() < today,
            }
        )
    items.sort(key=lambda item: item["due_at"])
    return items[:6]


def _habit_overview(db: Session, user_id: int, today: date) -> dict[str, Any]:
    habits = db.scalars(
        select(Habit)
        .where(Habit.user_id == user_id, Habit.active.is_(True))
        .order_by(Habit.sort_order, Habit.id)
    ).all()
    logs = db.scalars(
        select(HabitLog).where(
            HabitLog.user_id == user_id,
            HabitLog.log_date >= today - timedelta(days=60),
        )
    ).all()
    by_habit: dict[int, set[date]] = {}
    for log in logs:
        by_habit.setdefault(log.habit_id, set()).add(log.log_date)

    done_today = {item.habit_id for item in logs if item.log_date == today}
    items: list[dict[str, Any]] = []
    for habit in habits:
        dates = by_habit.get(habit.id, set())
        streak = 0
        cursor = today
        while cursor in dates:
            streak += 1
            cursor -= timedelta(days=1)
        items.append(
            {
                "id": habit.id,
                "name": habit.name,
                "icon": habit.icon,
                "remind_at": habit.remind_at,
                "done_today": habit.id in done_today,
                "streak": streak,
            }
        )
    return {
        "total": len(habits),
        "done": len(done_today & {habit.id for habit in habits}),
        "items": items,
    }


def _news_highlights(db: Session, user_id: int, today: date) -> list[dict[str, Any]]:
    rows = db.scalars(
        select(NewsItem)
        .where(NewsItem.user_id == user_id, NewsItem.news_date == today)
        .order_by(NewsItem.id.desc())
        .limit(4)
    ).all()
    return [
        {
            "id": item.id,
            "title": item.title,
            "summary": item.summary,
            "url": item.url,
            "source": item.source,
            "category": item.category,
            "read": item.read_at is not None,
            "starred": bool(item.starred),
        }
        for item in rows
    ]


def _recent_sessions(db: Session, user_id: int) -> list[dict[str, Any]]:
    rows = db.scalars(
        select(ChatSession)
        .where(ChatSession.user_id == user_id, ChatSession.mode == "life")
        .order_by(ChatSession.updated_at.desc(), ChatSession.id.desc())
        .limit(3)
    ).all()
    return [
        {
            "id": item.id,
            "title": item.title,
            "updated_at": _iso(item.updated_at),
            "message_count": db.scalar(
                select(func.count(Message.id)).where(
                    Message.session_id == item.id,
                    Message.user_id == user_id,
                )
            )
            or 0,
        }
        for item in rows
    ]


def build_life_overview(db: Session, user_id: int) -> dict[str, Any]:
    today = local_date()
    now = datetime.now(CHINA_TZ)
    events = _today_events(db, user_id, today)
    todos = _today_todos(db, user_id, today)
    habits = _habit_overview(db, user_id, today)
    news = _news_highlights(db, user_id, today)
    sessions = _recent_sessions(db, user_id)

    # 首页只给一个“现在最值得做”的提示，不在后端编太多文案。
    suggestion = ""
    if events:
        suggestion = f"下一件：{events[0]['title']}"
    elif todos:
        suggestion = f"还有 {len(todos)} 件待办，先挑一件做完"
    elif habits["total"] > habits["done"]:
        suggestion = "今天还没打卡，先花一分钟照顾自己"
    elif news:
        suggestion = "今天的新闻已经整理好了，翻两分钟看看"

    return {
        "date": today.isoformat(),
        "weekday": WEEKDAYS[today.weekday()],
        "greeting": _greeting(now),
        "suggestion": suggestion,
        "events": events,
        "todos": todos,
        "habits": habits,
        "news": news,
        "sessions": sessions,
        "stats": {
            "events": len(events),
            "todos": len(todos),
            "habits_done": habits["done"],
            "habits_total": habits["total"],
            "news": len(news),
        },
    }
