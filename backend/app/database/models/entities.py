from typing import TYPE_CHECKING
from uuid import UUID, uuid4

from sqlalchemy import ForeignKey, String, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database.base import Base
from app.database.models.common import TimestampMixin

if TYPE_CHECKING:
    from app.database.models.incidents import Incident


class Entity(Base, TimestampMixin):
    __tablename__ = "entities"
    __table_args__ = (
        UniqueConstraint(
            "organization_id",
            "entity_type",
            "normalized_value",
            name="uq_entities_org_type_value",
        ),
    )

    id: Mapped[UUID] = mapped_column(primary_key=True, default=uuid4)
    organization_id: Mapped[UUID] = mapped_column(
        ForeignKey("organizations.id", ondelete="CASCADE"), nullable=False, index=True
    )
    entity_type: Mapped[str] = mapped_column(String(32), nullable=False)
    entity_value: Mapped[str] = mapped_column(String(320), nullable=False)
    normalized_value: Mapped[str] = mapped_column(String(320), nullable=False)
    incident_links: Mapped[list["IncidentEntity"]] = relationship(
        back_populates="entity", cascade="all, delete-orphan"
    )


class IncidentEntity(Base):
    __tablename__ = "incident_entities"

    incident_id: Mapped[UUID] = mapped_column(
        ForeignKey("incidents.id", ondelete="CASCADE"), primary_key=True
    )
    entity_id: Mapped[UUID] = mapped_column(
        ForeignKey("entities.id", ondelete="CASCADE"), primary_key=True
    )
    relationship_type: Mapped[str] = mapped_column(
        String(32), nullable=False, default="extracted"
    )
    incident: Mapped["Incident"] = relationship(back_populates="entity_links")
    entity: Mapped[Entity] = relationship(back_populates="incident_links")
