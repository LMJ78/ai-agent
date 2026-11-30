"""学习首页、课程工作台和学习设置。"""

from datetime import date

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.core.deps import get_current_user
from app.db.base import get_db
from app.db.models import User
from app.services.study import (
    build_overview,
    build_workspace,
    get_or_create_profile,
    profile_dict,
)

router = APIRouter()


class StudyProfileIn(BaseModel):
    exam_date: str = Field(default="", max_length=10, description="YYYY-MM-DD，空字符串清除")
    exam_course: str = Field(default="", max_length=64)
    daily_goal_minutes: int = Field(default=120, ge=30, le=600)


@router.get("/study/overview")
def study_overview(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    data = build_overview(db, user.id)
    db.commit()
    return data


@router.get("/study/workspace")
def study_workspace(
    course: str = Query(default="", max_length=64),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    return build_workspace(db, user.id, course=course.strip())


@router.get("/study/profile")
def get_study_profile(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    profile = get_or_create_profile(db, user.id)
    db.commit()
    return profile_dict(profile)


@router.put("/study/profile")
def update_study_profile(
    payload: StudyProfileIn,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    profile = get_or_create_profile(db, user.id)
    if payload.exam_date.strip():
        try:
            profile.exam_date = date.fromisoformat(payload.exam_date.strip())
        except ValueError as exc:
            raise HTTPException(status_code=400, detail="考试日期格式应为 YYYY-MM-DD") from exc
    else:
        profile.exam_date = None
    profile.exam_course = payload.exam_course.strip()[:64]
    profile.daily_goal_minutes = payload.daily_goal_minutes
    db.commit()
    db.refresh(profile)
    return profile_dict(profile)
