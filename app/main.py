"""FastAPI 入口。

启动方式（在 ai-agent 目录下）：
    uvicorn app.main:app --reload
"""

import asyncio
import logging
from contextlib import asynccontextmanager, suppress

from fastapi import Depends, FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.api.auth import router as auth_router
from app.api.calendar import router as calendar_router
from app.api.chat import router as chat_router
from app.api.courses import router as courses_router
from app.api.documents import router as documents_router
from app.api.focus import router as focus_router
from app.api.habits import router as habits_router
from app.api.memories import router as memories_router
from app.api.life import router as life_router
from app.api.news import router as news_router
from app.api.notifications import router as notifications_router
from app.api.push import router as push_router
from app.api.questions import router as questions_router
from app.api.quizzes import router as quizzes_router
from app.api.review import router as review_router
from app.api.sessions import router as sessions_router
from app.api.settings import router as settings_router
from app.api.study import router as study_router
from app.api.todos import router as todos_router
from app.api.usage import router as usage_router
from app.config import settings
from app.db.base import get_db
from app.db.init import init_db
from app.services.reminders import reminder_loop

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s %(levelname)s %(name)s - %(message)s",
)


@asynccontextmanager
async def lifespan(_app: FastAPI):
    # 应用启动时建表、准备 demo 用户；只执行一次。
    init_db()
    reminder_task = None
    if settings.reminder_worker_enabled:
        reminder_task = asyncio.create_task(reminder_loop())
    logging.getLogger(__name__).info("数据库就绪，服务启动")
    try:
        yield
    finally:
        if reminder_task is not None:
            reminder_task.cancel()
            with suppress(asyncio.CancelledError):
                await reminder_task


app = FastAPI(
    title=settings.app_name,
    version="0.1.0",
    description="学习助手 + 生活伴侣 AI Agent（W4：解题老师 + 生活记忆 + 待办提醒）",
    lifespan=lifespan,
)

app.include_router(auth_router, prefix="/api", tags=["auth"])
app.include_router(chat_router, prefix="/api", tags=["chat"])
app.include_router(documents_router, prefix="/api", tags=["documents"])
app.include_router(courses_router, prefix="/api", tags=["courses"])
app.include_router(sessions_router, prefix="/api", tags=["sessions"])
app.include_router(questions_router, prefix="/api", tags=["questions"])
app.include_router(quizzes_router, prefix="/api", tags=["quizzes"])
app.include_router(memories_router, prefix="/api", tags=["memories"])
app.include_router(push_router, prefix="/api", tags=["push"])
app.include_router(todos_router, prefix="/api", tags=["todos"])
app.include_router(review_router, prefix="/api", tags=["review"])
app.include_router(calendar_router, prefix="/api", tags=["calendar"])
app.include_router(settings_router, prefix="/api", tags=["settings"])
app.include_router(news_router, prefix="/api", tags=["news"])
app.include_router(notifications_router, prefix="/api", tags=["notifications"])
app.include_router(habits_router, prefix="/api", tags=["habits"])
app.include_router(usage_router, prefix="/api", tags=["usage"])
app.include_router(life_router, prefix="/api", tags=["life"])
app.include_router(study_router, prefix="/api", tags=["study"])
app.include_router(focus_router, prefix="/api", tags=["focus"])

# React 开发服务器（Vite）直接请求 8000 时使用；生产同源部署不需要。
app.add_middleware(
    CORSMiddleware,
    allow_origins=[origin.strip() for origin in settings.frontend_origins.split(",") if origin.strip()],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health", tags=["system"])
def health(db: Session = Depends(get_db)) -> dict[str, str]:
    """健康检查：能查到数据库才算真的健康。"""
    db.execute(text("SELECT 1"))
    return {
        "status": "ok",
        "app": settings.app_name,
        "env": settings.app_env,
        "model": settings.deepseek_model,
    }


@app.get("/", tags=["system"])
def root() -> dict[str, str]:
    return {
        "name": settings.app_name,
        "docs": "/docs",
        "health": "/health",
        "chat": "POST /api/chat",
    }
