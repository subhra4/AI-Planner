from __future__ import annotations

from datetime import date, datetime, time
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, model_validator

from app.models.plan_item import Priority


class PlanItemBase(BaseModel):
    title: str = Field(min_length=1, max_length=160)
    notes: str | None = Field(default=None, max_length=4000)
    scheduled_date: date
    start_time: time
    end_time: time | None = None
    priority: Priority = Priority.medium
    timezone: str = Field(default="Asia/Calcutta", min_length=1, max_length=80)

    @model_validator(mode="after")
    def validate_time_window(self) -> "PlanItemBase":
        if self.end_time is not None and self.end_time <= self.start_time:
            raise ValueError("end_time must be later than start_time")
        return self


class PlanItemCreate(PlanItemBase):
    pass


class PlanItemUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=160)
    notes: str | None = Field(default=None, max_length=4000)
    scheduled_date: date | None = None
    start_time: time | None = None
    end_time: time | None = None
    priority: Priority | None = None
    timezone: str | None = Field(default=None, min_length=1, max_length=80)
    completed: bool | None = None


class PlanItemRead(PlanItemBase):
    id: UUID
    completed: bool
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)
