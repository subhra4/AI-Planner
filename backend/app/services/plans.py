from __future__ import annotations

from datetime import date, time
from uuid import UUID

from sqlalchemy import Select, and_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.plan_item import PlanItem
from app.models.user import User
from app.schemas.plans import PlanItemCreate, PlanItemUpdate


def _apply_time_filters(statement: Select, start_time: time | None, end_time: time | None) -> Select:
    if start_time and end_time:
        return statement.where(
            and_(
                PlanItem.start_time < end_time,
                (PlanItem.end_time.is_(None) & (PlanItem.start_time >= start_time))
                | (PlanItem.end_time.is_not(None) & (PlanItem.end_time > start_time)),
            )
        )
    if start_time:
        return statement.where(PlanItem.start_time >= start_time)
    if end_time:
        return statement.where(PlanItem.start_time < end_time)
    return statement


async def create_plan_item(session: AsyncSession, payload: PlanItemCreate, user: User) -> PlanItem:
    item = PlanItem(**payload.model_dump(), owner_id=user.id)
    session.add(item)
    await session.commit()
    await session.refresh(item)
    return item


async def list_plan_items(
    session: AsyncSession,
    user: User,
    scheduled_date: date | None = None,
    start_time: time | None = None,
    end_time: time | None = None,
    include_completed: bool = False,
) -> list[PlanItem]:
    statement = select(PlanItem).where(PlanItem.owner_id == user.id)
    if scheduled_date:
        statement = statement.where(PlanItem.scheduled_date == scheduled_date)
    if not include_completed:
        statement = statement.where(PlanItem.completed.is_(False))
    statement = _apply_time_filters(statement, start_time, end_time)
    statement = statement.order_by(PlanItem.scheduled_date, PlanItem.start_time, PlanItem.priority.desc())
    result = await session.execute(statement)
    return list(result.scalars().all())


async def get_plan_item(session: AsyncSession, item_id: UUID, user: User) -> PlanItem | None:
    result = await session.execute(
        select(PlanItem).where(PlanItem.id == item_id, PlanItem.owner_id == user.id)
    )
    return result.scalar_one_or_none()


async def update_plan_item(
    session: AsyncSession,
    item_id: UUID,
    payload: PlanItemUpdate,
    user: User,
) -> PlanItem | None:
    item = await get_plan_item(session, item_id, user)
    if item is None:
        return None

    updates = payload.model_dump(exclude_unset=True)
    for key, value in updates.items():
        setattr(item, key, value)

    await session.commit()
    await session.refresh(item)
    return item


async def delete_plan_item(session: AsyncSession, item_id: UUID, user: User) -> bool:
    item = await get_plan_item(session, item_id, user)
    if item is None:
        return False

    await session.delete(item)
    await session.commit()
    return True
