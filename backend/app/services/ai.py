from openai import AsyncOpenAI

from app.core.config import get_settings


async def polish_schedule_answer(prompt: str) -> str | None:
    settings = get_settings()
    if not settings.openai_api_key:
        return None

    client = AsyncOpenAI(api_key=settings.openai_api_key)
    response = await client.responses.create(
        model=settings.openai_model,
        input=[
            {
                "role": "system",
                "content": (
                    "You are a concise planner assistant. Answer only from the schedule context "
                    "provided by the app. If there are no items, say that clearly."
                ),
            },
            {"role": "user", "content": prompt},
        ],
    )
    return response.output_text.strip()
