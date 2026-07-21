from __future__ import annotations

from datetime import date as DateType
from datetime import time as TimeType
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field

from app.models.plan_item import Priority


class ChatRequest(BaseModel):
    message: str = Field(min_length=1, max_length=1000)
    today: DateType | None = None
    timezone: str = "Asia/Calcutta"
    speak_response: bool = False


class ChatPlanItem(BaseModel):
    id: UUID
    title: str
    scheduled_date: DateType
    start_time: TimeType
    end_time: TimeType | None = None
    priority: Priority
    completed: bool

    model_config = ConfigDict(from_attributes=True)


class ChatResponse(BaseModel):
    answer: str
    items: list[ChatPlanItem] = []
    intent: str
    date: DateType | None = None
    start_time: TimeType | None = None
    end_time: TimeType | None = None
