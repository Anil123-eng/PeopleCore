import pytest
from datetime import date, timedelta
from decimal import Decimal
from app.schemas.analytics import (
    AnalyticsRequest,
    ReportType,
    TimeGranularity
)


class TestAnalyticsSchemas:
    def test_analytics_request_creation(self):
        request = AnalyticsRequest(
            report_type=ReportType.HEADCOUNT,
            start_date=date(2024, 1, 1),
            end_date=date(2024, 12, 31),
            granularity=TimeGranularity.MONTHLY,
            department_ids=["123e4567-e89b-12d3-a456-426614174000"],
            filters={"status": "active"}
        )
        
        assert request.report_type == ReportType.HEADCOUNT
        assert request.start_date == date(2024, 1, 1)
        assert request.end_date == date(2024, 12, 31)
        assert request.granularity == TimeGranularity.MONTHLY
        assert len(request.department_ids) == 1
        assert request.filters["status"] == "active"

    def test_report_type_enum(self):
        assert ReportType.HEADCOUNT == "headcount"
        assert ReportType.ATTENDANCE == "attendance"
        assert ReportType.LEAVE_UTILIZATION == "leave_utilization"
        assert ReportType.HIRING_TRENDS == "hiring_trends"
        assert ReportType.ATTRITION_TRENDS == "attrition_trends"
        assert ReportType.PAYROLL_SUMMARY == "payroll_summary"

    def test_time_granularity_enum(self):
        assert TimeGranularity.DAILY == "daily"
        assert TimeGranularity.WEEKLY == "weekly"
        assert TimeGranularity.MONTHLY == "monthly"
        assert TimeGranularity.QUARTERLY == "quarterly"
        assert TimeGranularity.YEARLY == "yearly"

    def test_default_granularity(self):
        request = AnalyticsRequest(
            report_type=ReportType.HEADCOUNT,
            start_date=date(2024, 1, 1),
            end_date=date(2024, 12, 31)
        )
        
        assert request.granularity == TimeGranularity.MONTHLY

    def test_optional_fields(self):
        request = AnalyticsRequest(
            report_type=ReportType.ATTENDANCE,
            start_date=date(2024, 1, 1),
            end_date=date(2024, 1, 31),
            granularity=TimeGranularity.DAILY
        )
        
        assert request.department_ids is None
        assert request.filters is None


class TestDateRangeValidation:
    def test_valid_date_range(self):
        request = AnalyticsRequest(
            report_type=ReportType.HEADCOUNT,
            start_date=date(2024, 1, 1),
            end_date=date(2024, 12, 31)
        )
        
        assert request.start_date <= request.end_date

    def test_same_day_range(self):
        request = AnalyticsRequest(
            report_type=ReportType.ATTENDANCE,
            start_date=date(2024, 1, 15),
            end_date=date(2024, 1, 15),
            granularity=TimeGranularity.DAILY
        )
        
        assert request.start_date == request.end_date