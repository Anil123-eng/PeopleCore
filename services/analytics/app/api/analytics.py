from fastapi import APIRouter, Depends, HTTPException, Request, Query
from sqlalchemy.ext.asyncio import AsyncSession
from typing import List, Optional
import uuid
from datetime import date

from app.core.database import get_db
from app.schemas.analytics import (
    AnalyticsRequest,
    AnalyticsResponse,
    ReportType,
    TimeGranularity,
    ErrorResponse
)
from app.services.analytics_engine import generate_analytics_report

router = APIRouter()

@router.post("/reports", response_model=AnalyticsResponse)
async def generate_report(
    request: AnalyticsRequest,
    http_request: Request,
    db: AsyncSession = Depends(get_db)
):
    request_id = http_request.headers.get("X-Request-ID", str(uuid.uuid4()))
    try:
        result = await generate_analytics_report(request, db)
        return result
    except ValueError as e:
        raise HTTPException(
            status_code=400,
            detail={
                "success": False,
                "error": {"code": "VALIDATION_ERROR", "message": str(e)},
                "request_id": request_id
            }
        )
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail={
                "success": False,
                "error": {"code": "REPORT_GENERATION_ERROR", "message": str(e)},
                "request_id": request_id
            }
        )

@router.get("/reports/headcount", response_model=AnalyticsResponse)
async def get_headcount_report(
    start_date: date = Query(...),
    end_date: date = Query(...),
    granularity: TimeGranularity = Query(TimeGranularity.MONTHLY),
    department_ids: Optional[List[str]] = Query(None),
    db: AsyncSession = Depends(get_db),
    http_request: Request = None
):
    request_id = http_request.headers.get("X-Request-ID", str(uuid.uuid4())) if http_request else str(uuid.uuid4())
    request = AnalyticsRequest(
        report_type=ReportType.HEADCOUNT,
        start_date=start_date,
        end_date=end_date,
        granularity=granularity,
        department_ids=department_ids
    )
    return await generate_analytics_report(request, db)

@router.get("/reports/attendance", response_model=AnalyticsResponse)
async def get_attendance_report(
    start_date: date = Query(...),
    end_date: date = Query(...),
    granularity: TimeGranularity = Query(TimeGranularity.MONTHLY),
    department_ids: Optional[List[str]] = Query(None),
    db: AsyncSession = Depends(get_db),
    http_request: Request = None
):
    request_id = http_request.headers.get("X-Request-ID", str(uuid.uuid4())) if http_request else str(uuid.uuid4())
    request = AnalyticsRequest(
        report_type=ReportType.ATTENDANCE,
        start_date=start_date,
        end_date=end_date,
        granularity=granularity,
        department_ids=department_ids
    )
    return await generate_analytics_report(request, db)

@router.get("/reports/leave-utilization", response_model=AnalyticsResponse)
async def get_leave_utilization_report(
    start_date: date = Query(...),
    end_date: date = Query(...),
    granularity: TimeGranularity = Query(TimeGranularity.MONTHLY),
    department_ids: Optional[List[str]] = Query(None),
    db: AsyncSession = Depends(get_db),
    http_request: Request = None
):
    request_id = http_request.headers.get("X-Request-ID", str(uuid.uuid4())) if http_request else str(uuid.uuid4())
    request = AnalyticsRequest(
        report_type=ReportType.LEAVE_UTILIZATION,
        start_date=start_date,
        end_date=end_date,
        granularity=granularity,
        department_ids=department_ids
    )
    return await generate_analytics_report(request, db)

@router.get("/reports/hiring-trends", response_model=AnalyticsResponse)
async def get_hiring_trends_report(
    start_date: date = Query(...),
    end_date: date = Query(...),
    granularity: TimeGranularity = Query(TimeGranularity.MONTHLY),
    department_ids: Optional[List[str]] = Query(None),
    db: AsyncSession = Depends(get_db),
    http_request: Request = None
):
    request_id = http_request.headers.get("X-Request-ID", str(uuid.uuid4())) if http_request else str(uuid.uuid4())
    request = AnalyticsRequest(
        report_type=ReportType.HIRING_TRENDS,
        start_date=start_date,
        end_date=end_date,
        granularity=granularity,
        department_ids=department_ids
    )
    return await generate_analytics_report(request, db)

@router.get("/reports/attrition-trends", response_model=AnalyticsResponse)
async def get_attrition_trends_report(
    start_date: date = Query(...),
    end_date: date = Query(...),
    granularity: TimeGranularity = Query(TimeGranularity.MONTHLY),
    department_ids: Optional[List[str]] = Query(None),
    db: AsyncSession = Depends(get_db),
    http_request: Request = None
):
    request_id = http_request.headers.get("X-Request-ID", str(uuid.uuid4())) if http_request else str(uuid.uuid4())
    request = AnalyticsRequest(
        report_type=ReportType.ATTRITION_TRENDS,
        start_date=start_date,
        end_date=end_date,
        granularity=granularity,
        department_ids=department_ids
    )
    return await generate_analytics_report(request, db)

@router.get("/reports/payroll-summary", response_model=AnalyticsResponse)
async def get_payroll_summary_report(
    start_date: date = Query(...),
    end_date: date = Query(...),
    granularity: TimeGranularity = Query(TimeGranularity.MONTHLY),
    department_ids: Optional[List[str]] = Query(None),
    db: AsyncSession = Depends(get_db),
    http_request: Request = None
):
    request_id = http_request.headers.get("X-Request-ID", str(uuid.uuid4())) if http_request else str(uuid.uuid4())
    request = AnalyticsRequest(
        report_type=ReportType.PAYROLL_SUMMARY,
        start_date=start_date,
        end_date=end_date,
        granularity=granularity,
        department_ids=department_ids
    )
    return await generate_analytics_report(request, db)