from __future__ import annotations

from datetime import date, time
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_db_session
from app.schemas.plans import PlanItemCreate, PlanItemRead, PlanItemUpdate
from app.services.plans import (
    create_plan_item,
    delete_plan_item,
    get_plan_item,
    list_plan_items,
    update_plan_item,
)

router = APIRouter(prefix="/plans", tags=["plans"])


@router.post("", response_model=PlanItemRead, status_code=status.HTTP_201_CREATED)
async def create_plan(
    payload: PlanItemCreate,
    session: AsyncSession = Depends(get_db_session),
) -> PlanItemRead:
    return await create_plan_item(session, payload)


@router.get("", response_model=list[PlanItemRead])
async def list_plans(
    scheduled_date: date | None = Query(default=None, alias="date"),
    start_time: time | None = None,
    end_time: time | None = None,
    include_completed: bool = False,
    session: AsyncSession = Depends(get_db_session),
) -> list[PlanItemRead]:
    return await list_plan_items(
        session,
        scheduled_date=scheduled_date,
        start_time=start_time,
        end_time=end_time,
        include_completed=include_completed,
    )


@router.get("/{item_id}", response_model=PlanItemRead)
async def get_plan(
    item_id: UUID,
    session: AsyncSession = Depends(get_db_session),
) -> PlanItemRead:
    item = await get_plan_item(session, item_id)
    if item is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Plan item not found")
    return item


@router.patch("/{item_id}", response_model=PlanItemRead)
async def update_plan(
    item_id: UUID,
    payload: PlanItemUpdate,
    session: AsyncSession = Depends(get_db_session),
) -> PlanItemRead:
    item = await update_plan_item(session, item_id, payload)
    if item is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Plan item not found")
    return item


@router.delete("/{item_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_plan(
    item_id: UUID,
    session: AsyncSession = Depends(get_db_session),
) -> None:
    deleted = await delete_plan_item(session, item_id)
    if not deleted:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Plan item not found")
