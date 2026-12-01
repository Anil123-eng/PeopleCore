from pydantic import BaseModel, Field
from typing import List, Optional, Dict, Any
from decimal import Decimal
from datetime import date, datetime
from enum import Enum

class ReportType(str, Enum):
    HEADCOUNT = "headcount"
    ATTENDANCE = "attendance"
    LEAVE_UTILIZATION = "leave_utilization"
    HIRING_TRENDS = "hiring_trends"
    ATTRITION_TRENDS = "attrition_trends"
    PAYROLL_SUMMARY = "payroll_summary"

class TimeGranularity(str, Enum):
    DAILY = "daily"
    WEEKLY = "weekly"
    MONTHLY = "monthly"
    QUARTERLY = "quarterly"
    YEARLY = "yearly"

class AnalyticsRequest(BaseModel):
    report_type: ReportType
    start_date: date
    end_date: date
    granularity: TimeGranularity = TimeGranularity.MONTHLY
    department_ids: Optional[List[str]] = None
    filters: Optional[Dict[str, Any]] = None

class HeadcountDataPoint(BaseModel):
    period: str
    total_employees: int
    by_department: Dict[str, int]
    by_employment_status: Dict[str, int]
    new_hires: int
    terminations: int
    net_change: int

class AttendanceDataPoint(BaseModel):
    period: str
    total_employees: int
    present_count: int
    absent_count: int
    late_count: int
    overtime_hours: Decimal
    attendance_rate: Decimal
    by_department: Dict[str, Dict[str, int]]

class LeaveUtilizationDataPoint(BaseModel):
    period: str
    leave_type: str
    total_entitled: Decimal
    total_used: Decimal
    total_pending: Decimal
    utilization_rate: Decimal
    by_department: Dict[str, Decimal]

class HiringTrendDataPoint(BaseModel):
    period: str
    hires: int
    by_department: Dict[str, int]
    by_source: Dict[str, int]
    avg_time_to_hire: Decimal

class AttritionTrendDataPoint(BaseModel):
    period: str
    terminations: int
    attrition_rate: Decimal
    by_department: Dict[str, int]
    by_reason: Dict[str, int]
    voluntary_count: int
    involuntary_count: int

class PayrollSummaryDataPoint(BaseModel):
    period: str
    total_gross: Decimal
    total_deductions: Decimal
    total_net: Decimal
    employee_count: int
    avg_gross: Decimal
    by_department: Dict[str, Dict[str, Decimal]]

class AnalyticsResponse(BaseModel):
    report_type: ReportType
    start_date: date
    end_date: date
    granularity: TimeGranularity
    data: List[Dict[str, Any]]
    summary: Dict[str, Any]
    generated_at: datetime

class ErrorResponse(BaseModel):
    success: bool = False
    error: Dict[str, Any]
    request_id: str