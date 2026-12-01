from fastapi import APIRouter, Depends, HTTPException, Request, status, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, and_, or_, desc, asc
from sqlalchemy.orm import selectinload
from typing import List, Optional
import uuid
from datetime import date, datetime
from decimal import Decimal

from app.core.database import get_db
from app.schemas.payroll import (
    PayrollCalculationRequest,
    PayrollCalculationResult,
    PayrollRunInput,
    PayrollRunResponse,
    PayrollPeriodInput,
    PayrollPeriodResponse,
    PayComponentCreate,
    PayComponentResponse,
    SalaryStructureInput,
    SalaryStructureResponse,
    ErrorResponse
)
from app.services.payroll_calculator import calculate_payroll
from app.models import (
    PayrollRun, PayrollPeriod, PayComponent, SalaryStructure, SalaryComponent,
    Employee, PayrollStatus, PayFrequency
)

router = APIRouter()


@router.post("/calculate", response_model=PayrollCalculationResult)
async def calculate_payroll_endpoint(
    request: PayrollCalculationRequest,
    http_request: Request
):
    request_id = http_request.headers.get("X-Request-ID", str(uuid.uuid4()))
    try:
        result = calculate_payroll(request)
        return result
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail={
                "success": False,
                "error": {"code": "CALCULATION_ERROR", "message": str(e)},
                "request_id": request_id
            }
        )


@router.post("/runs", response_model=PayrollRunResponse, status_code=status.HTTP_201_CREATED)
async def create_payroll_run(
    run_input: PayrollRunInput,
    db: AsyncSession = Depends(get_db),
    http_request: Request = None
):
    request_id = http_request.headers.get("X-Request-ID", str(uuid.uuid4())) if http_request else str(uuid.uuid4())
    
    # Validate payroll period
    period_result = await db.execute(
        select(PayrollPeriod).where(PayrollPeriod.id == run_input.payroll_period_id)
    )
    period = period_result.scalar_one_or_none()
    if not period:
        raise HTTPException(
            status_code=404,
            detail={"success": False, "error": {"code": "NOT_FOUND", "message": "Payroll period not found"}, "request_id": request_id}
        )
    
    if period.is_locked:
        raise HTTPException(
            status_code=400,
            detail={"success": False, "error": {"code": "PERIOD_LOCKED", "message": "Cannot run payroll for locked period"}, "request_id": request_id}
        )
    
    # Validate employee
    emp_result = await db.execute(
        select(Employee).where(Employee.id == run_input.employee_id)
    )
    employee = emp_result.scalar_one_or_none()
    if not employee:
        raise HTTPException(
            status_code=404,
            detail={"success": False, "error": {"code": "NOT_FOUND", "message": "Employee not found"}, "request_id": request_id}
        )
    
    # Check if payroll run already exists
    existing_run = await db.execute(
        select(PayrollRun).where(
            and_(
                PayrollRun.payroll_period_id == run_input.payroll_period_id,
                PayrollRun.employee_id == run_input.employee_id
            )
        )
    )
    if existing_run.scalar_one_or_none():
        raise HTTPException(
            status_code=400,
            detail={"success": False, "error": {"code": "CONFLICT", "message": "Payroll run already exists for this employee and period"}, "request_id": request_id}
        )
    
    # Get active salary structure
    salary_structure_result = await db.execute(
        select(SalaryStructure)
        .where(
            and_(
                SalaryStructure.employee_id == run_input.employee_id,
                SalaryStructure.effective_date <= period.end_date,
                or_(
                    SalaryStructure.end_date.is_(None),
                    SalaryStructure.end_date >= period.start_date
                )
            )
        )
        .order_by(desc(SalaryStructure.effective_date))
    )
    salary_structure = salary_structure_result.scalars().first()
    if not salary_structure:
        raise HTTPException(
            status_code=400,
            detail={"success": False, "error": {"code": "NOT_FOUND", "message": "No active salary structure found for employee"}, "request_id": request_id}
        )
    
    # Get salary components
    components_result = await db.execute(
        select(SalaryComponent, PayComponent)
        .join(PayComponent, SalaryComponent.pay_component_id == PayComponent.id)
        .where(SalaryComponent.salary_structure_id == salary_structure.id)
    )
    components = components_result.all()
    
    component_array = []
    for sc, pc in components:
        component_array.append({
            "pay_component_id": str(pc.id),
            "code": pc.code,
            "name": pc.name,
            "type": pc.type.value,
            "amount": float(sc.amount),
            "is_taxable": pc.is_taxable
        })
    
    # Calculate payroll
    gross_pay = sum(c["amount"] for c in component_array if c["type"] == "earning")
    total_deductions = sum(c["amount"] for c in component_array if c["type"] in ["deduction", "tax"])
    net_pay = gross_pay - total_deductions
    
    # Create payroll run
    payroll_run = PayrollRun(
        payroll_period_id=run_input.payroll_period_id,
        employee_id=run_input.employee_id,
        status=PayrollStatus.CALCULATED,
        gross_pay=Decimal(str(gross_pay)),
        total_deductions=Decimal(str(total_deductions)),
        net_pay=Decimal(str(net_pay)),
        components=component_array,
        calculated_at=datetime.utcnow(),
        created_by=uuid.uuid4(),  # Would be from auth context
        updated_by=uuid.uuid4()
    )
    
    db.add(payroll_run)
    await db.commit()
    await db.refresh(payroll_run)
    
    return PayrollRunResponse(
        id=str(payroll_run.id),
        payroll_period_id=str(payroll_run.payroll_period_id),
        employee_id=str(payroll_run.employee_id),
        status=payroll_run.status.value,
        gross_pay=payroll_run.gross_pay,
        total_deductions=payroll_run.total_deductions,
        net_pay=payroll_run.net_pay,
        components=[{
            "pay_component_id": c["pay_component_id"],
            "code": c["code"],
            "name": c["name"],
            "type": c["type"],
            "amount": Decimal(str(c["amount"])),
            "is_taxable": c["is_taxable"]
        } for c in payroll_run.components],
        calculated_at=payroll_run.calculated_at,
        approved_at=payroll_run.approved_at,
        paid_at=payroll_run.paid_at
    )


@router.get("/runs", response_model=List[PayrollRunResponse])
async def list_payroll_runs(
    payroll_period_id: Optional[str] = None,
    employee_id: Optional[str] = None,
    status: Optional[str] = None,
    page: int = 1,
    limit: int = 20,
    db: AsyncSession = Depends(get_db)
):
    query = select(PayrollRun).options(
        selectinload(PayrollRun.payroll_period),
        selectinload(PayrollRun.employee)
    )
    
    conditions = []
    if payroll_period_id:
        conditions.append(PayrollRun.payroll_period_id == uuid.UUID(payroll_period_id))
    if employee_id:
        conditions.append(PayrollRun.employee_id == uuid.UUID(employee_id))
    if status:
        conditions.append(PayrollRun.status == PayrollStatus(status))
    
    if conditions:
        query = query.where(and_(*conditions))
    
    query = query.order_by(desc(PayrollRun.created_at))
    query = query.offset((page - 1) * limit).limit(limit)
    
    result = await db.execute(query)
    runs = result.scalars().all()
    
    return [
        PayrollRunResponse(
            id=str(run.id),
            payroll_period_id=str(run.payroll_period_id),
            employee_id=str(run.employee_id),
            status=run.status.value,
            gross_pay=run.gross_pay,
            total_deductions=run.total_deductions,
            net_pay=run.net_pay,
            components=[{
                "pay_component_id": c["pay_component_id"],
                "code": c["code"],
                "name": c["name"],
                "type": c["type"],
                "amount": Decimal(str(c["amount"])),
                "is_taxable": c["is_taxable"]
            } for c in run.components],
            calculated_at=run.calculated_at,
            approved_at=run.approved_at,
            paid_at=run.paid_at
        )
        for run in runs
    ]


@router.get("/runs/{run_id}", response_model=PayrollRunResponse)
async def get_payroll_run(
    run_id: str,
    db: AsyncSession = Depends(get_db)
):
    result = await db.execute(
        select(PayrollRun)
        .options(
            selectinload(PayrollRun.payroll_period),
            selectinload(PayrollRun.employee)
        )
        .where(PayrollRun.id == uuid.UUID(run_id))
    )
    run = result.scalar_one_or_none()
    if not run:
        raise HTTPException(status_code=404, detail="Payroll run not found")
    
    return PayrollRunResponse(
        id=str(run.id),
        payroll_period_id=str(run.payroll_period_id),
        employee_id=str(run.employee_id),
        status=run.status.value,
        gross_pay=run.gross_pay,
        total_deductions=run.total_deductions,
        net_pay=run.net_pay,
        components=[{
            "pay_component_id": c["pay_component_id"],
            "code": c["code"],
            "name": c["name"],
            "type": c["type"],
            "amount": Decimal(str(c["amount"])),
            "is_taxable": c["is_taxable"]
        } for c in run.components],
        calculated_at=run.calculated_at,
        approved_at=run.approved_at,
        paid_at=run.paid_at
    )


@router.post("/periods", response_model=PayrollPeriodResponse, status_code=status.HTTP_201_CREATED)
async def create_payroll_period(
    period_input: PayrollPeriodInput,
    db: AsyncSession = Depends(get_db)
):
    # Check if code already exists
    existing = await db.execute(
        select(PayrollPeriod).where(PayrollPeriod.code == period_input.code)
    )
    if existing.scalar_one_or_none():
        raise HTTPException(status_code=400, detail="Payroll period code already exists")
    
    period = PayrollPeriod(
        name=period_input.name,
        code=period_input.code,
        start_date=period_input.start_date,
        end_date=period_input.end_date,
        pay_date=period_input.pay_date,
        frequency=PayFrequency(period_input.frequency),
        status=PayrollStatus.DRAFT,
        is_locked=False,
        created_by=uuid.uuid4(),
        updated_by=uuid.uuid4()
    )
    
    db.add(period)
    await db.commit()
    await db.refresh(period)
    
    return PayrollPeriodResponse(
        id=str(period.id),
        name=period.name,
        code=period.code,
        start_date=period.start_date,
        end_date=period.end_date,
        pay_date=period.pay_date,
        frequency=period.frequency.value,
        status=period.status.value,
        is_locked=period.is_locked,
        processed_at=period.processed_at
    )


@router.get("/periods", response_model=List[PayrollPeriodResponse])
async def list_payroll_periods(
    status: Optional[str] = None,
    page: int = 1,
    limit: int = 20,
    db: AsyncSession = Depends(get_db)
):
    query = select(PayrollPeriod)
    
    if status:
        query = query.where(PayrollPeriod.status == PayrollStatus(status))
    
    query = query.order_by(desc(PayrollPeriod.start_date))
    query = query.offset((page - 1) * limit).limit(limit)
    
    result = await db.execute(query)
    periods = result.scalars().all()
    
    return [
        PayrollPeriodResponse(
            id=str(p.id),
            name=p.name,
            code=p.code,
            start_date=p.start_date,
            end_date=p.end_date,
            pay_date=p.pay_date,
            frequency=p.frequency.value,
            status=p.status.value,
            is_locked=p.is_locked,
            processed_at=p.processed_at
        )
        for p in periods
    ]


@router.post("/components", response_model=PayComponentResponse, status_code=status.HTTP_201_CREATED)
async def create_pay_component(
    component_input: PayComponentCreate,
    db: AsyncSession = Depends(get_db)
):
    existing = await db.execute(
        select(PayComponent).where(PayComponent.code == component_input.code)
    )
    if existing.scalar_one_or_none():
        raise HTTPException(status_code=400, detail="Pay component code already exists")
    
    from app.models.pay_component import PayComponentType, CalculationMethod
    
    component = PayComponent(
        code=component_input.code,
        name=component_input.name,
        type=PayComponentType(component_input.type),
        is_taxable=component_input.is_taxable,
        is_fixed=component_input.is_fixed,
        calculation_method=CalculationMethod(component_input.calculation_method),
        formula=component_input.formula,
        percentage_base=component_input.percentage_base,
        max_amount=component_input.max_amount,
        min_amount=component_input.min_amount,
        display_order=component_input.display_order,
        is_active=True,
        applies_to=component_input.applies_to,
        created_by=uuid.uuid4(),
        updated_by=uuid.uuid4()
    )
    
    db.add(component)
    await db.commit()
    await db.refresh(component)
    
    return PayComponentResponse(
        id=str(component.id),
        code=component.code,
        name=component.name,
        type=component.type,
        is_taxable=component.is_taxable,
        is_fixed=component.is_fixed,
        calculation_method=component.calculation_method,
        formula=component.formula,
        percentage_base=component.percentage_base,
        max_amount=component.max_amount,
        min_amount=component.min_amount,
        display_order=component.display_order,
        is_active=component.is_active,
        applies_to=component.applies_to
    )


@router.get("/components", response_model=List[PayComponentResponse])
async def list_pay_components(
    is_active: bool = True,
    db: AsyncSession = Depends(get_db)
):
    query = select(PayComponent).where(PayComponent.is_active == is_active).order_by(PayComponent.display_order)
    result = await db.execute(query)
    components = result.scalars().all()
    
    return [
        PayComponentResponse(
            id=str(c.id),
            code=c.code,
            name=c.name,
            type=c.type,
            is_taxable=c.is_taxable,
            is_fixed=c.is_fixed,
            calculation_method=c.calculation_method,
            formula=c.formula,
            percentage_base=c.percentage_base,
            max_amount=c.max_amount,
            min_amount=c.min_amount,
            display_order=c.display_order,
            is_active=c.is_active,
            applies_to=c.applies_to
        )
        for c in components
    ]


@router.post("/salary-structures", response_model=SalaryStructureResponse, status_code=status.HTTP_201_CREATED)
async def create_salary_structure(
    structure_input: SalaryStructureInput,
    db: AsyncSession = Depends(get_db)
):
    # Validate employee
    emp_result = await db.execute(
        select(Employee).where(Employee.id == structure_input.employee_id)
    )
    employee = emp_result.scalar_one_or_none()
    if not employee:
        raise HTTPException(status_code=404, detail="Employee not found")
    
    # Check for overlapping salary structure
    existing = await db.execute(
        select(SalaryStructure).where(
            and_(
                SalaryStructure.employee_id == structure_input.employee_id,
                SalaryStructure.effective_date == structure_input.effective_date
            )
        )
    )
    if existing.scalar_one_or_none():
        raise HTTPException(status_code=400, detail="Salary structure already exists for this employee and effective date")
    
    structure = SalaryStructure(
        employee_id=structure_input.employee_id,
        effective_date=structure_input.effective_date,
        end_date=structure_input.end_date,
        base_salary=structure_input.base_salary,
        currency=structure_input.currency,
        total_gross=structure_input.base_salary,
        total_deductions=Decimal("0"),
        net_pay=structure_input.base_salary,
        created_by=uuid.uuid4(),
        updated_by=uuid.uuid4()
    )
    
    db.add(structure)
    await db.flush()
    
    # Add salary components
    for comp_input in structure_input.components:
        # Validate pay component
        pc_result = await db.execute(
            select(PayComponent).where(PayComponent.id == comp_input.pay_component_id)
        )
        pc = pc_result.scalar_one_or_none()
        if not pc:
            raise HTTPException(status_code=404, detail=f"Pay component {comp_input.pay_component_id} not found")
        
        salary_comp = SalaryComponent(
            salary_structure_id=structure.id,
            pay_component_id=comp_input.pay_component_id,
            amount=comp_input.amount,
            is_override=comp_input.is_override,
            created_by=uuid.uuid4(),
            updated_by=uuid.uuid4()
        )
        db.add(salary_comp)
    
    await db.commit()
    await db.refresh(structure)
    
    return SalaryStructureResponse(
        id=str(structure.id),
        employee_id=str(structure.employee_id),
        effective_date=structure.effective_date,
        end_date=structure.end_date,
        base_salary=structure.base_salary,
        currency=structure.currency,
        components=[
            {"pay_component_id": str(sc.pay_component_id), "amount": sc.amount, "is_override": sc.is_override}
            for sc in structure.components
        ],
        total_gross=structure.total_gross,
        total_deductions=structure.total_deductions,
        net_pay=structure.net_pay,
        created_at=structure.created_at
    )


@router.get("/salary-structures/{employee_id}", response_model=List[SalaryStructureResponse])
async def get_employee_salary_structures(
    employee_id: str,
    db: AsyncSession = Depends(get_db)
):
    result = await db.execute(
        select(SalaryStructure)
        .options(selectinload(SalaryStructure.components).selectinload(SalaryComponent.pay_component))
        .where(SalaryStructure.employee_id == uuid.UUID(employee_id))
        .order_by(desc(SalaryStructure.effective_date))
    )
    structures = result.scalars().all()
    
    return [
        SalaryStructureResponse(
            id=str(s.id),
            employee_id=str(s.employee_id),
            effective_date=s.effective_date,
            end_date=s.end_date,
            base_salary=s.base_salary,
            currency=s.currency,
            components=[
                {"pay_component_id": str(sc.pay_component_id), "amount": sc.amount, "is_override": sc.is_override}
                for sc in s.components
            ],
            total_gross=s.total_gross,
            total_deductions=s.total_deductions,
            net_pay=s.net_pay,
            created_at=s.created_at
        )
        for s in structures
    ]


@router.patch("/runs/{run_id}/approve", response_model=PayrollRunResponse)
async def approve_payroll_run(
    run_id: str,
    db: AsyncSession = Depends(get_db),
    http_request: Request = None
):
    request_id = http_request.headers.get("X-Request-ID", str(uuid.uuid4())) if http_request else str(uuid.uuid4())
    
    result = await db.execute(
        select(PayrollRun).where(PayrollRun.id == uuid.UUID(run_id))
    )
    run = result.scalar_one_or_none()
    if not run:
        raise HTTPException(status_code=404, detail="Payroll run not found")
    
    if run.status != PayrollStatus.CALCULATED:
        raise HTTPException(status_code=400, detail="Only calculated payroll runs can be approved")
    
    run.status = PayrollStatus.APPROVED
    run.approved_by = uuid.uuid4()  # From auth context
    run.approved_at = datetime.utcnow()
    run.updated_by = uuid.uuid4()
    run.updated_at = datetime.utcnow()
    
    await db.commit()
    await db.refresh(run)
    
    return PayrollRunResponse(
        id=str(run.id),
        payroll_period_id=str(run.payroll_period_id),
        employee_id=str(run.employee_id),
        status=run.status.value,
        gross_pay=run.gross_pay,
        total_deductions=run.total_deductions,
        net_pay=run.net_pay,
        components=[{
            "pay_component_id": c["pay_component_id"],
            "code": c["code"],
            "name": c["name"],
            "type": c["type"],
            "amount": Decimal(str(c["amount"])),
            "is_taxable": c["is_taxable"]
        } for c in run.components],
        calculated_at=run.calculated_at,
        approved_at=run.approved_at,
        paid_at=run.paid_at
    )


@router.patch("/runs/{run_id}/pay", response_model=PayrollRunResponse)
async def mark_payroll_run_paid(
    run_id: str,
    bank_reference: Optional[str] = None,
    notes: Optional[str] = None,
    db: AsyncSession = Depends(get_db),
    http_request: Request = None
):
    request_id = http_request.headers.get("X-Request-ID", str(uuid.uuid4())) if http_request else str(uuid.uuid4())
    
    result = await db.execute(
        select(PayrollRun).where(PayrollRun.id == uuid.UUID(run_id))
    )
    run = result.scalar_one_or_none()
    if not run:
        raise HTTPException(status_code=404, detail="Payroll run not found")
    
    if run.status != PayrollStatus.APPROVED:
        raise HTTPException(status_code=400, detail="Only approved payroll runs can be marked as paid")
    
    run.status = PayrollStatus.PAID
    run.paid_by = uuid.uuid4()  # From auth context
    run.paid_at = datetime.utcnow()
    run.bank_reference = bank_reference
    run.notes = notes
    run.updated_by = uuid.uuid4()
    run.updated_at = datetime.utcnow()
    
    await db.commit()
    await db.refresh(run)
    
    return PayrollRunResponse(
        id=str(run.id),
        payroll_period_id=str(run.payroll_period_id),
        employee_id=str(run.employee_id),
        status=run.status.value,
        gross_pay=run.gross_pay,
        total_deductions=run.total_deductions,
        net_pay=run.net_pay,
        components=[{
            "pay_component_id": c["pay_component_id"],
            "code": c["code"],
            "name": c["name"],
            "type": c["type"],
            "amount": Decimal(str(c["amount"])),
            "is_taxable": c["is_taxable"]
        } for c in run.components],
        calculated_at=run.calculated_at,
        approved_at=run.approved_at,
        paid_at=run.paid_at
    )