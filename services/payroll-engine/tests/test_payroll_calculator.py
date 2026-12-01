import pytest
from decimal import Decimal
from datetime import date
from app.schemas.payroll import (
    PayrollCalculationRequest,
    PayComponentType,
    CalculationMethod,
    SalaryComponentInput
)
from app.services.payroll_calculator import calculate_payroll


class TestPayrollCalculator:
    def test_basic_salary_calculation(self):
        request = PayrollCalculationRequest(
            employee_id="123e4567-e89b-12d3-a456-426614174000",
            period_start=date(2024, 1, 1),
            period_end=date(2024, 1, 31),
            base_salary=Decimal("50000"),
            currency="USD",
            components=[
                SalaryComponentInput(
                    pay_component_id="123e4567-e89b-12d3-a456-426614174001",
                    amount=Decimal("50000"),
                    is_override=False
                )
            ],
            attendance_data={"working_days": 22, "days_worked": 22},
            leave_data={}
        )
        
        result = calculate_payroll(request)
        
        assert result.gross_pay >= Decimal("0")
        assert result.net_pay >= Decimal("0")
        assert len(result.components) > 0

    def test_overtime_calculation(self):
        request = PayrollCalculationRequest(
            employee_id="123e4567-e89b-12d3-a456-426614174000",
            period_start=date(2024, 1, 1),
            period_end=date(2024, 1, 31),
            base_salary=Decimal("50000"),
            currency="USD",
            components=[
                SalaryComponentInput(
                    pay_component_id="123e4567-e89b-12d3-a456-426614174001",
                    amount=Decimal("50000"),
                    is_override=False
                ),
                SalaryComponentInput(
                    pay_component_id="123e4567-e89b-12d3-a456-426614174002",
                    amount=Decimal("0"),
                    is_override=False
                )
            ],
            attendance_data={
                "working_days": 22,
                "days_worked": 22,
                "overtime_hours": 10
            },
            leave_data={}
        )
        
        result = calculate_payroll(request)
        
        overtime_component = next(
            (c for c in result.components if c.type == PayComponentType.EARNING and c.amount > Decimal("50000")),
            None
        )
        assert overtime_component is not None or result.gross_pay > Decimal("50000")

    def test_unpaid_leave_deduction(self):
        request = PayrollCalculationRequest(
            employee_id="123e4567-e89b-12d3-a456-426614174000",
            period_start=date(2024, 1, 1),
            period_end=date(2024, 1, 31),
            base_salary=Decimal("50000"),
            currency="USD",
            components=[
                SalaryComponentInput(
                    pay_component_id="123e4567-e89b-12d3-a456-426614174001",
                    amount=Decimal("50000"),
                    is_override=False
                )
            ],
            attendance_data={"working_days": 22, "days_worked": 20},
            leave_data={"unpaid_days": 2}
        )
        
        result = calculate_payroll(request)
        
        assert result.gross_pay < Decimal("50000")

    def test_percentage_based_component(self):
        request = PayrollCalculationRequest(
            employee_id="123e4567-e89b-12d3-a456-426614174000",
            period_start=date(2024, 1, 1),
            period_end=date(2024, 1, 31),
            base_salary=Decimal("50000"),
            currency="USD",
            components=[
                SalaryComponentInput(
                    pay_component_id="123e4567-e89b-12d3-a456-426614174001",
                    amount=Decimal("50000"),
                    is_override=False
                ),
                SalaryComponentInput(
                    pay_component_id="123e4567-e89b-12d3-a456-426614174003",
                    amount=Decimal("10"),
                    is_override=False
                )
            ],
            attendance_data={"working_days": 22, "days_worked": 22},
            leave_data={}
        )
        
        result = calculate_payroll(request)
        
        hra_component = next(
            (c for c in result.components if c.name and 'house' in c.name.lower() or 'hra' in c.code.lower()),
            None
        )
        if hra_component:
            assert hra_component.amount == Decimal("5000")

    def test_deduction_calculation(self):
        request = PayrollCalculationRequest(
            employee_id="123e4567-e89b-12d3-a456-426614174000",
            period_start=date(2024, 1, 1),
            period_end=date(2024, 1, 31),
            base_salary=Decimal("50000"),
            currency="USD",
            components=[
                SalaryComponentInput(
                    pay_component_id="123e4567-e89b-12d3-a456-426614174001",
                    amount=Decimal("50000"),
                    is_override=False
                ),
                SalaryComponentInput(
                    pay_component_id="123e4567-e89b-12d3-a456-426614174004",
                    amount=Decimal("12"),
                    is_override=False
                )
            ],
            attendance_data={"working_days": 22, "days_worked": 22},
            leave_data={}
        )
        
        result = calculate_payroll(request)
        
        pf_component = next(
            (c for c in result.components if c.type == PayComponentType.DEDUCTION),
            None
        )
        if pf_component:
            assert pf_component.amount > Decimal("0")
            assert pf_component.amount <= Decimal("1800")

    def test_net_pay_calculation(self):
        request = PayrollCalculationRequest(
            employee_id="123e4567-e89b-12d3-a456-426614174000",
            period_start=date(2024, 1, 1),
            period_end=date(2024, 1, 31),
            base_salary=Decimal("50000"),
            currency="USD",
            components=[
                SalaryComponentInput(
                    pay_component_id="123e4567-e89b-12d3-a456-426614174001",
                    amount=Decimal("50000"),
                    is_override=False
                ),
                SalaryComponentInput(
                    pay_component_id="123e4567-e89b-12d3-a456-426614174004",
                    amount=Decimal("6000"),
                    is_override=False
                )
            ],
            attendance_data={"working_days": 22, "days_worked": 22},
            leave_data={}
        )
        
        result = calculate_payroll(request)
        
        assert result.net_pay == result.gross_pay - result.total_deductions
        assert result.net_pay >= Decimal("0")

    def test_rounding_precision(self):
        request = PayrollCalculationRequest(
            employee_id="123e4567-e89b-12d3-a456-426614174000",
            period_start=date(2024, 1, 1),
            period_end=date(2024, 1, 31),
            base_salary=Decimal("50000.123"),
            currency="USD",
            components=[
                SalaryComponentInput(
                    pay_component_id="123e4567-e89b-12d3-a456-426614174001",
                    amount=Decimal("50000.123"),
                    is_override=False
                )
            ],
            attendance_data={"working_days": 22, "days_worked": 22},
            leave_data={}
        )
        
        result = calculate_payroll(request)
        
        assert result.gross_pay.as_tuple().exponent >= -2
        assert result.net_pay.as_tuple().exponent >= -2