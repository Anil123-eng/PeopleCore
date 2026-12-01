from pydantic import BaseModel, Field, validator
from typing import List, Optional, Dict, Any
from decimal import Decimal
from datetime import date
from enum import Enum

class PayComponentType(str, Enum):
    EARNING = "earning"
    DEDUCTION = "deduction"
    TAX = "tax"
    BENEFIT = "benefit"

class CalculationMethod(str, Enum):
    FIXED = "fixed"
    PERCENTAGE = "percentage"
    FORMULA = "formula"

class PayComponentBase(BaseModel):
    code: str = Field(..., min_length=1, max_length=20)
    name: str = Field(..., min_length=1, max_length=100)
    type: PayComponentType
    is_taxable: bool = False
    is_fixed: bool = False
    calculation_method: CalculationMethod = CalculationMethod.FIXED
    formula: Optional[str] = None
    percentage_base: Optional[str] = None
    max_amount: Optional[Decimal] = None
    min_amount: Optional[Decimal] = None
    display_order: int = 0
    applies_to: List[str] = []

class PayComponentCreate(PayComponentBase):
    pass

class PayComponentResponse(PayComponentBase):
    id: str
    is_active: bool = True
    
    class Config:
        from_attributes = True

class SalaryComponentInput(BaseModel):
    pay_component_id: str
    amount: Decimal
    is_override: bool = False

class SalaryStructureInput(BaseModel):
    employee_id: str
    effective_date: date
    end_date: Optional[date] = None
    base_salary: Decimal
    currency: str = "USD"
    components: List[SalaryComponentInput] = []

class SalaryStructureResponse(SalaryStructureInput):
    id: str
    total_gross: Decimal
    total_deductions: Decimal
    net_pay: Decimal
    created_at: date
    
    class Config:
        from_attributes = True

class PayrollRunInput(BaseModel):
    payroll_period_id: str
    employee_id: str

class PayrollComponentOutput(BaseModel):
    pay_component_id: str
    code: str
    name: str
    type: PayComponentType
    amount: Decimal
    is_taxable: bool

class PayrollRunResponse(BaseModel):
    id: str
    payroll_period_id: str
    employee_id: str
    status: str
    gross_pay: Decimal
    total_deductions: Decimal
    net_pay: Decimal
    components: List[PayrollComponentOutput]
    calculated_at: Optional[date] = None
    approved_at: Optional[date] = None
    paid_at: Optional[date] = None
    
    class Config:
        from_attributes = True

class PayrollPeriodInput(BaseModel):
    name: str = Field(..., min_length=1, max_length=100)
    code: str = Field(..., min_length=1, max_length=20)
    start_date: date
    end_date: date
    pay_date: date
    frequency: str

class PayrollPeriodResponse(PayrollPeriodInput):
    id: str
    status: str
    is_locked: bool
    processed_at: Optional[date] = None
    
    class Config:
        from_attributes = True

class PayrollCalculationRequest(BaseModel):
    employee_id: str
    period_start: date
    period_end: date
    base_salary: Decimal
    currency: str = "USD"
    components: List[SalaryComponentInput]
    attendance_data: Optional[Dict[str, Any]] = None
    leave_data: Optional[Dict[str, Any]] = None

class PayrollCalculationResult(BaseModel):
    gross_pay: Decimal
    total_deductions: Decimal
    net_pay: Decimal
    components: List[PayrollComponentOutput]
    calculation_details: Dict[str, Any]

class ErrorResponse(BaseModel):
    success: bool = False
    error: Dict[str, Any]
    request_id: str