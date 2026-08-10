from app.db.session import Base, engine
from app.models.plan_item import PlanItem
from app.models.user import User

__all__ = ["PlanItem", "User"]


async def create_tables() -> None:
    async with engine.begin() as connection:
        await connection.run_sync(Base.metadata.create_all)
        # Existing local records remain unowned so a new account cannot see them.
        await connection.exec_driver_sql("ALTER TABLE plan_items ADD COLUMN IF NOT EXISTS owner_id UUID")
        await connection.exec_driver_sql(
            "CREATE INDEX IF NOT EXISTS ix_plan_items_owner_id ON plan_items (owner_id)"
        )
