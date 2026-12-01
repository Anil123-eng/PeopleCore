import uuid
from datetime import datetime
from typing import Any
from sqlalchemy import String, Text, Integer, DateTime, Boolean, Enum as SQLEnum, ForeignKey, Index, ARRAY
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.core.database import Base
import enum


class ShiftType(str, enum.Enum):
    MORNING = "morning"
    AFTERNOON = "afternoon"
    NIGHT = "night"
    ROTATING = "rotating"
    FLEXIBLE = "flexible"


class Shift(Base):
    __tablename__ = "shifts"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    name: Mapped[str] = mapped_column(String(100), nullable=False)
    code: Mapped[str] = mapped_column(String(20), unique=True, nullable=False)
    department_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("departments.id", ondelete="SET NULL"), nullable=True
    )
    start_time: Mapped[str] = mapped_column(String(5), nullable=False)  # HH:MM
    end_time: Mapped[str] = mapped_column(String(5), nullable=False)    # HH:MM
    break_duration: Mapped[int] = mapped_column(Integer, default=0, nullable=False)  # minutes
    type: Mapped[ShiftType] = mapped_column(
        SQLEnum(ShiftType, name="shift_type", create_type=False),
        default=ShiftType.MORNING,
        nullable=False
    )
    timezone: Mapped[str] = mapped_column(String(50), default="UTC", nullable=False)
    days_of_week: Mapped[list[int]] = mapped_column(ARRAY(Integer), default=[1, 2, 3, 4, 5], nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    grace_period_minutes: Mapped[int] = mapped_column(Integer, default=15, nullable=False)
    overtime_threshold_minutes: Mapped[int] = mapped_column(Integer, default=480, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=datetime.utcnow, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=datetime.utcnow, onupdate=datetime.utcnow, nullable=False)
    created_by: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), nullable=True)
    updated_by: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), nullable=True)

    department: Mapped["Department"] = relationship("Department", back_populates="shifts")
    attendances: Mapped[list["Attendance"]] = relationship("Attendance", back_populates="shift")

    __table_args__ = (
        Index("shifts_code_idx", "code", unique=True),
        Index("shifts_department_id_idx", "department_id"),
        Index("shifts_is_active_idx", "is_active"),
    )