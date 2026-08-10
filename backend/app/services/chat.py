from __future__ import annotations

import re
from datetime import date, datetime, time, timedelta

from sqlalchemy.ext.asyncio import AsyncSession

from app.schemas.chat import ChatRequest, ChatResponse
from app.models.user import User
from app.services.ai import polish_schedule_answer
from app.services.plans import list_plan_items


QUERY_WORDS = ("what", "show", "list", "scheduled", "schedule", "plans", "items", "tasks", "do i have")


def _parse_relative_date(message: str, today: date) -> date | None:
    normalized = message.lower()
    if "day after tomorrow" in normalized:
        return today + timedelta(days=2)
    if "tomorrow" in normalized:
        return today + timedelta(days=1)
    if "today" in normalized:
        return today

    iso_match = re.search(r"\b(20\d{2}-\d{2}-\d{2})\b", normalized)
    if iso_match:
        return date.fromisoformat(iso_match.group(1))

    slash_match = re.search(r"\b(\d{1,2})[/-](\d{1,2})[/-](20\d{2})\b", normalized)
    if slash_match:
        day, month, year = slash_match.groups()
        return date(int(year), int(month), int(day))

    return None


def _parse_time_value(raw: str) -> time:
    value = raw.strip().lower().replace(".", "")
    match = re.fullmatch(r"(\d{1,2})(?::(\d{2}))?\s*(am|pm)?", value)
    if not match:
        raise ValueError(f"Unsupported time: {raw}")

    hour = int(match.group(1))
    minute = int(match.group(2) or 0)
    meridiem = match.group(3)

    if meridiem == "pm" and hour != 12:
        hour += 12
    if meridiem == "am" and hour == 12:
        hour = 0

    return time(hour=hour, minute=minute)


def _parse_time_window(message: str) -> tuple[time | None, time | None]:
    normalized = message.lower()
    time_pattern = r"\d{1,2}(?::\d{2})?\s*(?:am|pm)?"

    between = re.search(rf"between\s+({time_pattern})\s+(?:and|to|-)\s+({time_pattern})", normalized)
    if between:
        return _parse_time_value(between.group(1)), _parse_time_value(between.group(2))

    from_to = re.search(rf"from\s+({time_pattern})\s+(?:to|-)\s+({time_pattern})", normalized)
    if from_to:
        return _parse_time_value(from_to.group(1)), _parse_time_value(from_to.group(2))

    at_time = re.search(rf"\b(?:at|around)\s+({time_pattern})\b", normalized)
    if at_time:
        start = _parse_time_value(at_time.group(1))
        end_dt = datetime.combine(date.today(), start) + timedelta(hours=1)
        return start, end_dt.time()

    return None, None


def _looks_like_schedule_query(message: str) -> bool:
    normalized = message.lower()
    return any(word in normalized for word in QUERY_WORDS)


def _format_items(items: list) -> str:
    if not items:
        return "You do not have any scheduled items for that time."

    lines = []
    for item in items:
        end = f"-{item.end_time.strftime('%H:%M')}" if item.end_time else ""
        status = "done" if item.completed else item.priority.value
        lines.append(f"{item.start_time.strftime('%H:%M')}{end}: {item.title} ({status})")
    return "Here is what I found:\n" + "\n".join(lines)


async def answer_schedule_question(session: AsyncSession, payload: ChatRequest, user: User) -> ChatResponse:
    today = payload.today or date.today()
    scheduled_date = _parse_relative_date(payload.message, today)
    start_time, end_time = _parse_time_window(payload.message)
    intent = "schedule_query" if _looks_like_schedule_query(payload.message) else "unknown"

    if intent != "schedule_query":
        return ChatResponse(
            answer="I can help with schedule questions like: what do I have tomorrow at 3pm?",
            intent=intent,
        )

    if scheduled_date is None:
        return ChatResponse(
            answer="Which date should I check? You can say today, tomorrow, or a date like 2026-05-18.",
            intent=intent,
        )

    items = await list_plan_items(
        session,
        user,
        scheduled_date=scheduled_date,
        start_time=start_time,
        end_time=end_time,
        include_completed=True,
    )
    answer = _format_items(items)

    context = "\n".join(
        f"- {item.scheduled_date} {item.start_time}-{item.end_time or ''}: {item.title}, priority {item.priority.value}"
        for item in items
    )
    polished = await polish_schedule_answer(
        f"User asked: {payload.message}\nSchedule context:\n{context or 'No matching items.'}\nAnswer briefly."
    )
    if polished:
        answer = polished

    return ChatResponse(
        answer=answer,
        items=items,
        intent=intent,
        date=scheduled_date,
        start_time=start_time,
        end_time=end_time,
    )
