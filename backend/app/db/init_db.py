from app.db.session import Base, engine
from app.models.plan_item import PlanItem

__all__ = ["PlanItem"]


async def create_tables() -> None:
    async with engine.begin() as connection:
        await connection.run_sync(Base.metadata.create_all)
