import uuid
from datetime import datetime
from sqlalchemy import String, Text, DateTime, Boolean, Enum as SQLEnum, ForeignKey, Index
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.core.database import Base
import enum


class PayComponentType(str, enum.Enum):
    EARNING = "earning"
    DEDUCTION = "deduction"
    TAX = "tax"
    BENEFIT = "benefit"


class CalculationMethod(str, enum.Enum):
    FIXED = "fixed"
    PERCENTAGE = "percentage"
    FORMULA = "formula"


class PayComponent(Base):
    __tablename__ = "pay_components"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    code: Mapped[str] = mapped_column(String(20), unique=True, nullable=False)
    name: Mapped[str] = mapped_column(String(100), nullable=False)
    type: Mapped[PayComponentType] = mapped_column(
        SQLEnum(PayComponentType, name="pay_component_type", create_type=False),
        nullable=False
    )
    is_taxable: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    is_fixed: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    calculation_method: Mapped[CalculationMethod] = mapped_column(
        SQLEnum(CalculationMethod, name="calculation_method", create_type=False),
        default=CalculationMethod.FIXED,
        nullable=False
    )
    formula: Mapped[str | None] = mapped_column(Text, nullable=True)
    percentage_base: Mapped[str | None] = mapped_column(String(50), nullable=True)
    max_amount: Mapped[float | None] = mapped_column(nullable=True)
    min_amount: Mapped[float | None] = mapped_column(nullable=True)
    display_order: Mapped[int] = mapped_column(default=0, nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    applies_to: Mapped[list[str]] = mapped_column(default=list, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=datetime.utcnow, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=datetime.utcnow, onupdate=datetime.utcnow, nullable=False)
    created_by: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), nullable=True)
    updated_by: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), nullable=True)

    salary_components: Mapped[list["SalaryComponent"]] = relationship("SalaryComponent", back_populates="pay_component")

    __table_args__ = (
        Index("pay_components_code_idx", "code", unique=True),
        Index("pay_components_type_idx", "type"),
        Index("pay_components_is_active_idx", "is_active"),
    )