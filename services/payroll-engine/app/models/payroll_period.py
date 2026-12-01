import uuid
from datetime import date, datetime
from sqlalchemy import String, Date, DateTime, Boolean, Enum as SQLEnum, ForeignKey, Index
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.core.database import Base
import enum


class PayrollStatus(str, enum.Enum):
    DRAFT = "draft"
    CALCULATED = "calculated"
    APPROVED = "approved"
    PROCESSED = "processed"
    PAID = "paid"
    CANCELLED = "cancelled"


class PayFrequency(str, enum.Enum):
    WEEKLY = "weekly"
    BIWEEKLY = "biweekly"
    SEMIMONTHLY = "semimonthly"
    MONTHLY = "monthly"


class PayrollPeriod(Base):
    __tablename__ = "payroll_periods"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    name: Mapped[str] = mapped_column(String(100), nullable=False)
    code: Mapped[str] = mapped_column(String(20), unique=True, nullable=False)
    start_date: Mapped[date] = mapped_column(Date, nullable=False)
    end_date: Mapped[date] = mapped_column(Date, nullable=False)
    pay_date: Mapped[date] = mapped_column(Date, nullable=False)
    frequency: Mapped[PayFrequency] = mapped_column(
        SQLEnum(PayFrequency, name="pay_frequency", create_type=False),
        nullable=False
    )
    status: Mapped[PayrollStatus] = mapped_column(
        SQLEnum(PayrollStatus, name="payroll_status", create_type=False),
        default=PayrollStatus.DRAFT,
        nullable=False
    )
    is_locked: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    processed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    processed_by: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=datetime.utcnow, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=datetime.utcnow, onupdate=datetime.utcnow, nullable=False)
    created_by: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), nullable=True)
    updated_by: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), nullable=True)

    payroll_runs: Mapped[list["PayrollRun"]] = relationship("PayrollRun", back_populates="payroll_period", cascade="all, delete-orphan")
    payslips: Mapped[list["Payslip"]] = relationship("Payslip", back_populates="payroll_period")
    processed_by_user: Mapped["User"] = relationship("User", foreign_keys=[processed_by])

    __table_args__ = (
        Index("payroll_periods_code_idx", "code", unique=True),
        Index("payroll_periods_date_range_idx", "start_date", "end_date"),
        Index("payroll_periods_status_idx", "status"),
    )