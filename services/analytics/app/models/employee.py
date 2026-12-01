import uuid
from datetime import date, datetime
from decimal import Decimal
from sqlalchemy import String, Text, Numeric, Date, DateTime, Boolean, Enum as SQLEnum, ForeignKey, Index
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.core.database import Base
import enum


class EmploymentStatus(str, enum.Enum):
    ACTIVE = "active"
    ONBOARDING = "onboarding"
    ON_LEAVE = "on_leave"
    TERMINATED = "terminated"
    SUSPENDED = "suspended"


class PayFrequency(str, enum.Enum):
    WEEKLY = "weekly"
    BIWEEKLY = "biweekly"
    SEMIMONTHLY = "semimonthly"
    MONTHLY = "monthly"


class Employee(Base):
    __tablename__ = "employees"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="RESTRICT"), unique=True, nullable=False
    )
    employee_number: Mapped[str] = mapped_column(String(50), unique=True, nullable=False)
    department_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("departments.id", ondelete="RESTRICT"), nullable=False
    )
    position_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("positions.id", ondelete="RESTRICT"), nullable=False
    )
    manager_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("employees.id", ondelete="SET NULL"), nullable=True
    )
    hire_date: Mapped[date] = mapped_column(Date, nullable=False)
    termination_date: Mapped[date | None] = mapped_column(Date, nullable=True)
    employment_status: Mapped[EmploymentStatus] = mapped_column(
        SQLEnum(EmploymentStatus, name="employment_status", create_type=False),
        default=EmploymentStatus.ACTIVE,
        nullable=False
    )
    salary: Mapped[Decimal] = mapped_column(Numeric(15, 2), nullable=False)
    currency: Mapped[str] = mapped_column(String(3), default="USD", nullable=False)
    pay_frequency: Mapped[PayFrequency] = mapped_column(
        SQLEnum(PayFrequency, name="pay_frequency", create_type=False),
        default=PayFrequency.MONTHLY,
        nullable=False
    )
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=datetime.utcnow, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=datetime.utcnow, onupdate=datetime.utcnow, nullable=False)
    created_by: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), nullable=True)
    updated_by: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), nullable=True)

    user: Mapped["User"] = relationship("User", back_populates="employee")
    department: Mapped["Department"] = relationship("Department", back_populates="employees")
    position: Mapped["Position"] = relationship("Position", back_populates="employees")
    manager: Mapped["Employee"] = relationship("Employee", remote_side="Employee.id", back_populates="subordinates")
    subordinates: Mapped[list["Employee"]] = relationship("Employee", back_populates="manager")
    addresses: Mapped[list["Address"]] = relationship("Address", back_populates="employee", cascade="all, delete-orphan")
    bank_accounts: Mapped[list["BankAccount"]] = relationship("BankAccount", back_populates="employee", cascade="all, delete-orphan")
    emergency_contacts: Mapped[list["EmergencyContact"]] = relationship("EmergencyContact", back_populates="employee", cascade="all, delete-orphan")
    attendances: Mapped[list["Attendance"]] = relationship("Attendance", back_populates="employee", cascade="all, delete-orphan")
    leave_balances: Mapped[list["LeaveBalance"]] = relationship("LeaveBalance", back_populates="employee", cascade="all, delete-orphan")
    leave_requests: Mapped[list["LeaveRequest"]] = relationship("LeaveRequest", back_populates="employee", cascade="all, delete-orphan")
    payroll_runs: Mapped[list["PayrollRun"]] = relationship("PayrollRun", back_populates="employee", cascade="all, delete-orphan")
    payslips: Mapped[list["Payslip"]] = relationship("Payslip", back_populates="employee", cascade="all, delete-orphan")
    salary_structures: Mapped[list["SalaryStructure"]] = relationship("SalaryStructure", back_populates="employee", cascade="all, delete-orphan")
    performance_reviews: Mapped[list["PerformanceReview"]] = relationship("PerformanceReview", back_populates="employee", cascade="all, delete-orphan")
    documents: Mapped[list["Document"]] = relationship("Document", back_populates="employee", cascade="all, delete-orphan")

    __table_args__ = (
        Index("employees_employee_number_idx", "employee_number", unique=True),
        Index("employees_user_id_idx", "user_id", unique=True),
        Index("employees_department_id_idx", "department_id"),
        Index("employees_position_id_idx", "position_id"),
        Index("employees_manager_id_idx", "manager_id"),
        Index("employees_employment_status_idx", "employment_status"),
    )