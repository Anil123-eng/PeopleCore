from decimal import Decimal, ROUND_HALF_UP, getcontext
from typing import Dict, List, Any, Optional
from datetime import date, datetime
import math
import re
from app.schemas.payroll import (
    PayrollCalculationRequest,
    PayrollCalculationResult,
    PayrollComponentOutput,
    PayComponentType,
    CalculationMethod,
    SalaryComponentInput
)
from app.core.config import get_settings

settings = get_settings()
getcontext().prec = 28
getcontext().rounding = ROUND_HALF_UP

class PayrollCalculationEngine:
    def __init__(self):
        self.precision = settings.payroll_precision
        self.rounding_mode = getattr(__import__('decimal'), settings.rounding_mode, ROUND_HALF_UP)
    
    def round_amount(self, amount: Decimal) -> Decimal:
        quantize_exp = Decimal('0.1') ** self.precision
        return amount.quantize(quantize_exp, rounding=self.rounding_mode)
    
    def calculate(self, request: PayrollCalculationRequest) -> PayrollCalculationResult:
        components_output = []
        calculation_details = {}
        
        earning_components = [c for c in request.components if c.type == PayComponentType.EARNING]
        deduction_components = [c for c in request.components if c.type in [PayComponentType.DEDUCTION, PayComponentType.TAX]]
        benefit_components = [c for c in request.components if c.type == PayComponentType.BENEFIT]
        
        calculation_details['base_salary'] = str(request.base_salary)
        calculation_details['currency'] = request.currency
        
        attendance_data = request.attendance_data or {}
        leave_data = request.leave_data or {}
        
        working_days = attendance_data.get('working_days', 22)
        days_worked = attendance_data.get('days_worked', working_days)
        overtime_hours = Decimal(str(attendance_data.get('overtime_hours', 0)))
        late_minutes = attendance_data.get('late_minutes', 0)
        unpaid_leave_days = Decimal(str(leave_data.get('unpaid_days', 0)))
        
        calculation_details['working_days'] = working_days
        calculation_details['days_worked'] = days_worked
        calculation_details['overtime_hours'] = str(overtime_hours)
        calculation_details['late_minutes'] = late_minutes
        calculation_details['unpaid_leave_days'] = str(unpaid_leave_days)
        
        daily_rate = self.round_amount(request.base_salary / Decimal(str(working_days)))
        calculation_details['daily_rate'] = str(daily_rate)
        
        hourly_rate = self.round_amount(daily_rate / Decimal('8'))
        calculation_details['hourly_rate'] = str(hourly_rate)
        
        overtime_rate = self.round_amount(hourly_rate * Decimal('1.5'))
        calculation_details['overtime_rate'] = str(overtime_rate)
        
        for component in earning_components:
            amount = self._calculate_component_amount(
                component, 
                request.base_salary,
                daily_rate,
                hourly_rate,
                overtime_rate,
                overtime_hours,
                days_worked,
                working_days,
                unpaid_leave_days,
                calculation_details
            )
            
            components_output.append(PayrollComponentOutput(
                pay_component_id=component.pay_component_id,
                code=component.code if hasattr(component, 'code') else '',
                name=component.name if hasattr(component, 'name') else '',
                type=PayComponentType.EARNING,
                amount=amount,
                is_taxable=component.is_taxable if hasattr(component, 'is_taxable') else True
            ))
            
            calculation_details[f'{component.pay_component_id}_amount'] = str(amount)
        
        gross_pay = sum(c.amount for c in components_output)
        gross_pay = self.round_amount(gross_pay)
        calculation_details['gross_pay'] = str(gross_pay)
        
        taxable_income = sum(
            c.amount for c in components_output 
            if c.is_taxable and c.type == PayComponentType.EARNING
        )
        taxable_income = self.round_amount(taxable_income)
        calculation_details['taxable_income'] = str(taxable_income)
        
        for component in deduction_components + benefit_components:
            amount = self._calculate_component_amount(
                component,
                request.base_salary,
                daily_rate,
                hourly_rate,
                overtime_rate,
                overtime_hours,
                days_worked,
                working_days,
                unpaid_leave_days,
                calculation_details,
                gross_pay=gross_pay,
                taxable_income=taxable_income
            )
            
            components_output.append(PayrollComponentOutput(
                pay_component_id=component.pay_component_id,
                code=component.code if hasattr(component, 'code') else '',
                name=component.name if hasattr(component, 'name') else '',
                type=component.type,
                amount=amount,
                is_taxable=component.is_taxable if hasattr(component, 'is_taxable') else False
            ))
            
            calculation_details[f'{component.pay_component_id}_amount'] = str(amount)
        
        total_deductions = sum(
            c.amount for c in components_output 
            if c.type in [PayComponentType.DEDUCTION, PayComponentType.TAX]
        )
        total_deductions = self.round_amount(total_deductions)
        calculation_details['total_deductions'] = str(total_deductions)
        
        net_pay = self.round_amount(gross_pay - total_deductions)
        calculation_details['net_pay'] = str(net_pay)
        
        return PayrollCalculationResult(
            gross_pay=gross_pay,
            total_deductions=total_deductions,
            net_pay=net_pay,
            components=components_output,
            calculation_details=calculation_details
        )
    
    def _calculate_component_amount(
        self,
        component: SalaryComponentInput,
        base_salary: Decimal,
        daily_rate: Decimal,
        hourly_rate: Decimal,
        overtime_rate: Decimal,
        overtime_hours: Decimal,
        days_worked: int,
        working_days: int,
        unpaid_leave_days: Decimal,
        calculation_details: Dict[str, Any],
        gross_pay: Optional[Decimal] = None,
        taxable_income: Optional[Decimal] = None
    ) -> Decimal:
        if component.is_override:
            return self.round_amount(component.amount)
        
        calc_method = component.calculation_method
        formula = component.formula
        percentage_base = component.percentage_base
        
        if calc_method == CalculationMethod.FIXED:
            amount = component.amount
            
        elif calc_method == CalculationMethod.PERCENTAGE:
            base_value = self._get_percentage_base(
                percentage_base, base_salary, gross_pay, taxable_income
            )
            amount = self.round_amount(base_value * (component.amount / Decimal('100')))
            
        elif calc_method == CalculationMethod.FORMULA and formula:
            amount = self._evaluate_formula(
                formula,
                base_salary,
                daily_rate,
                hourly_rate,
                overtime_rate,
                overtime_hours,
                days_worked,
                working_days,
                unpaid_leave_days,
                gross_pay,
                taxable_income
            )
            
        else:
            amount = component.amount
        
        if component.max_amount is not None:
            amount = min(amount, component.max_amount)
        
        if component.min_amount is not None:
            amount = max(amount, component.min_amount)
        
        return self.round_amount(amount)
    
    def _get_percentage_base(
        self,
        percentage_base: Optional[str],
        base_salary: Decimal,
        gross_pay: Optional[Decimal],
        taxable_income: Optional[Decimal]
    ) -> Decimal:
        if not percentage_base:
            return base_salary
        
        base_map = {
            'BASE': base_salary,
            'GROSS': gross_pay or base_salary,
            'TAXABLE': taxable_income or base_salary,
            'DAILY_RATE': None
        }
        
        return base_map.get(percentage_base.upper(), base_salary)
    
    def _evaluate_formula(
        self,
        formula: str,
        base_salary: Decimal,
        daily_rate: Decimal,
        hourly_rate: Decimal,
        overtime_rate: Decimal,
        overtime_hours: Decimal,
        days_worked: int,
        working_days: int,
        unpaid_leave_days: Decimal,
        gross_pay: Optional[Decimal],
        taxable_income: Optional[Decimal]
    ) -> Decimal:
        variables = {
            'BASE': base_salary,
            'DAILY_RATE': daily_rate,
            'HOURLY_RATE': hourly_rate,
            'OVERTIME_RATE': overtime_rate,
            'OVERTIME_HOURS': overtime_hours,
            'DAYS_WORKED': Decimal(str(days_worked)),
            'WORKING_DAYS': Decimal(str(working_days)),
            'UNPAID_LEAVE_DAYS': unpaid_leave_days,
            'GROSS': gross_pay or Decimal('0'),
            'TAXABLE_INCOME': taxable_income or Decimal('0')
        }
        
        safe_formula = formula
        for var_name, var_value in variables.items():
            safe_formula = safe_formula.replace(var_name, str(var_value))
        
        safe_formula = re.sub(r'[^0-9+\-*/().\s]', '', safe_formula)
        
        try:
            result = eval(safe_formula, {"__builtins__": {}}, {})
            return self.round_amount(Decimal(str(result)))
        except Exception:
            return Decimal('0')

def calculate_payroll(request: PayrollCalculationRequest) -> PayrollCalculationResult:
    engine = PayrollCalculationEngine()
    return engine.calculate(request)