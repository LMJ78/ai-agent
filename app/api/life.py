"""生活模式首页接口。"""

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.deps import get_current_user
from app.db.base import get_db
from app.db.models import User
from app.services.life import build_life_overview

router = APIRouter()


@router.get("/life/overview")
def life_overview(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    return build_life_overview(db, user.id)
