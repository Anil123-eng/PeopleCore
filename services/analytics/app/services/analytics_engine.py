from typing import List, Dict, Any, Optional
from datetime import date, datetime, timedelta
from decimal import Decimal
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import text, func, and_, or_
import pandas as pd
from app.schemas.analytics import (
    AnalyticsRequest,
    AnalyticsResponse,
    ReportType,
    TimeGranularity,
    HeadcountDataPoint,
    AttendanceDataPoint,
    LeaveUtilizationDataPoint,
    HiringTrendDataPoint,
    AttritionTrendDataPoint,
    PayrollSummaryDataPoint
)
from app.core.config import get_settings

settings = get_settings()

class AnalyticsEngine:
    def __init__(self, db: AsyncSession):
        self.db = db
    
    async def generate_report(self, request: AnalyticsRequest) -> AnalyticsResponse:
        if request.report_type == ReportType.HEADCOUNT:
            data = await self._generate_headcount_report(request)
        elif request.report_type == ReportType.ATTENDANCE:
            data = await self._generate_attendance_report(request)
        elif request.report_type == ReportType.LEAVE_UTILIZATION:
            data = await self._generate_leave_utilization_report(request)
        elif request.report_type == ReportType.HIRING_TRENDS:
            data = await self._generate_hiring_trends_report(request)
        elif request.report_type == ReportType.ATTRITION_TRENDS:
            data = await self._generate_attrition_trends_report(request)
        elif request.report_type == ReportType.PAYROLL_SUMMARY:
            data = await self._generate_payroll_summary_report(request)
        else:
            raise ValueError(f"Unknown report type: {request.report_type}")
        
        summary = self._calculate_summary(request.report_type, data)
        
        return AnalyticsResponse(
            report_type=request.report_type,
            start_date=request.start_date,
            end_date=request.end_date,
            granularity=request.granularity,
            data=[d.model_dump() if hasattr(d, 'model_dump') else d for d in data],
            summary=summary,
            generated_at=datetime.utcnow()
        )
    
    def _get_periods(self, start_date: date, end_date: date, granularity: TimeGranularity) -> List[tuple]:
        periods = []
        current = start_date
        
        while current <= end_date:
            if granularity == TimeGranularity.DAILY:
                period_end = current
                label = current.isoformat()
                next_current = current + timedelta(days=1)
            elif granularity == TimeGranularity.WEEKLY:
                period_end = current + timedelta(days=6)
                label = f"{current.isoformat()}_{period_end.isoformat()}"
                next_current = current + timedelta(weeks=1)
            elif granularity == TimeGranularity.MONTHLY:
                if current.month == 12:
                    period_end = date(current.year + 1, 1, 1) - timedelta(days=1)
                    next_current = date(current.year + 1, 1, 1)
                else:
                    period_end = date(current.year, current.month + 1, 1) - timedelta(days=1)
                    next_current = date(current.year, current.month + 1, 1)
                label = f"{current.year}-{current.month:02d}"
            elif granularity == TimeGranularity.QUARTERLY:
                quarter = (current.month - 1) // 3 + 1
                quarter_start_month = (quarter - 1) * 3 + 1
                if quarter == 4:
                    period_end = date(current.year, 12, 31)
                    next_current = date(current.year + 1, 1, 1)
                else:
                    next_quarter_start = quarter_start_month + 3
                    period_end = date(current.year, next_quarter_start, 1) - timedelta(days=1)
                    next_current = date(current.year, next_quarter_start, 1)
                label = f"{current.year}-Q{quarter}"
            else:
                period_end = date(current.year, 12, 31)
                label = str(current.year)
                next_current = date(current.year + 1, 1, 1)
            
            periods.append((current, min(period_end, end_date), label))
            current = next_current
        
        return periods
    
    def _build_department_filter(self, department_ids: Optional[List[str]]) -> str:
        if not department_ids:
            return ""
        placeholders = ",".join([f"'{d}'" for d in department_ids])
        return f"AND e.department_id IN ({placeholders})"
    
    async def _generate_headcount_report(self, request: AnalyticsRequest) -> List[HeadcountDataPoint]:
        periods = self._get_periods(request.start_date, request.end_date, request.granularity)
        dept_filter = self._build_department_filter(request.department_ids)
        
        data = []
        for period_start, period_end, label in periods:
            query = text(f"""
                SELECT 
                    COUNT(*) as total_employees,
                    COUNT(*) FILTER (WHERE e.employment_status = 'active') as active_count,
                    COUNT(*) FILTER (WHERE e.employment_status = 'onboarding') as onboarding_count,
                    COUNT(*) FILTER (WHERE e.employment_status = 'on_leave') as on_leave_count,
                    COUNT(*) FILTER (WHERE e.employment_status = 'terminated') as terminated_count,
                    COUNT(*) FILTER (WHERE e.hire_date BETWEEN :period_start AND :period_end) as new_hires,
                    COUNT(*) FILTER (WHERE e.termination_date BETWEEN :period_start AND :period_end) as terminations,
                    d.name as department_name,
                    COUNT(*) FILTER (WHERE d.id IS NOT NULL) as dept_count
                FROM employees e
                LEFT JOIN departments d ON e.department_id = d.id
                WHERE e.hire_date <= :period_end
                AND (e.termination_date IS NULL OR e.termination_date >= :period_start)
                {dept_filter}
                GROUP BY d.name
            """)
            
            result = await self.db.execute(query, {"period_start": period_start, "period_end": period_end})
            rows = result.fetchall()
            
            total_employees = 0
            by_department = {}
            by_status = {
                'active': 0,
                'onboarding': 0,
                'on_leave': 0,
                'terminated': 0
            }
            new_hires = 0
            terminations = 0
            
            for row in rows:
                if row.department_name:
                    by_department[row.department_name] = row.dept_count
                total_employees += row.total_employees
                by_status['active'] += row.active_count
                by_status['onboarding'] += row.onboarding_count
                by_status['on_leave'] += row.on_leave_count
                by_status['terminated'] += row.terminated_count
                new_hires += row.new_hires
                terminations += row.terminations
            
            net_change = new_hires - terminations
            
            data.append(HeadcountDataPoint(
                period=label,
                total_employees=total_employees,
                by_department=by_department,
                by_employment_status=by_status,
                new_hires=new_hires,
                terminations=terminations,
                net_change=net_change
            ))
        
        return data
    
    async def _generate_attendance_report(self, request: AnalyticsRequest) -> List[AttendanceDataPoint]:
        periods = self._get_periods(request.start_date, request.end_date, request.granularity)
        dept_filter = self._build_department_filter(request.department_ids)
        
        data = []
        for period_start, period_end, label in periods:
            query = text(f"""
                SELECT 
                    COUNT(DISTINCT e.id) as total_employees,
                    COUNT(a.id) FILTER (WHERE a.status = 'present') as present_count,
                    COUNT(a.id) FILTER (WHERE a.status = 'absent') as absent_count,
                    COUNT(a.id) FILTER (WHERE a.status = 'late') as late_count,
                    SUM(a.overtime_minutes) as overtime_minutes,
                    d.name as department_name,
                    COUNT(a.id) FILTER (WHERE a.status = 'present') as dept_present,
                    COUNT(a.id) FILTER (WHERE a.status = 'absent') as dept_absent,
                    COUNT(a.id) FILTER (WHERE a.status = 'late') as dept_late
                FROM employees e
                LEFT JOIN attendances a ON e.id = a.employee_id 
                    AND a.date BETWEEN :period_start AND :period_end
                LEFT JOIN departments d ON e.department_id = d.id
                WHERE e.hire_date <= :period_end
                AND (e.termination_date IS NULL OR e.termination_date >= :period_start)
                {dept_filter}
                GROUP BY d.name
            """)
            
            result = await self.db.execute(query, {"period_start": period_start, "period_end": period_end})
            rows = result.fetchall()
            
            total_employees = 0
            present_count = 0
            absent_count = 0
            late_count = 0
            overtime_minutes = 0
            by_department = {}
            
            for row in rows:
                if row.department_name:
                    total_scheduled = row.dept_present + row.dept_absent + row.dept_late
                    by_department[row.department_name] = {
                        'total': total_scheduled,
                        'present': row.dept_present,
                        'absent': row.dept_absent,
                        'late': row.dept_late
                    }
                total_employees += row.total_employees
                present_count += row.present_count or 0
                absent_count += row.absent_count or 0
                late_count += row.late_count or 0
                overtime_minutes += row.overtime_minutes or 0
            
            total_scheduled = present_count + absent_count + late_count
            attendance_rate = Decimal(str(present_count / total_scheduled * 100)) if total_scheduled > 0 else Decimal('0')
            overtime_hours = Decimal(str(overtime_minutes / 60))
            
            data.append(AttendanceDataPoint(
                period=label,
                total_employees=total_employees,
                present_count=present_count,
                absent_count=absent_count,
                late_count=late_count,
                overtime_hours=overtime_hours.quantize(Decimal('0.01')),
                attendance_rate=attendance_rate.quantize(Decimal('0.01')),
                by_department=by_department
            ))
        
        return data
    
    async def _generate_leave_utilization_report(self, request: AnalyticsRequest) -> List[LeaveUtilizationDataPoint]:
        periods = self._get_periods(request.start_date, request.end_date, request.granularity)
        dept_filter = self._build_department_filter(request.department_ids)
        
        data = []
        for period_start, period_end, label in periods:
            query = text(f"""
                SELECT 
                    lr.leave_type,
                    SUM(lb.total_entitled) as total_entitled,
                    SUM(lb.total_used) as total_used,
                    SUM(lb.total_pending) as total_pending,
                    d.name as department_name,
                    SUM(lb.total_entitled) FILTER (WHERE d.id IS NOT NULL) as dept_entitled,
                    SUM(lb.total_used) FILTER (WHERE d.id IS NOT NULL) as dept_used
                FROM leave_balances lb
                JOIN employees e ON lb.employee_id = e.id
                LEFT JOIN departments d ON e.department_id = d.id
                LEFT JOIN leave_requests lr ON e.id = lr.employee_id 
                    AND lr.status = 'approved'
                    AND lr.start_date BETWEEN :period_start AND :period_end
                WHERE lb.year = EXTRACT(YEAR FROM :period_start)::int
                {dept_filter}
                GROUP BY lr.leave_type, d.name
            """)
            
            result = await self.db.execute(query, {"period_start": period_start, "period_end": period_end})
            rows = result.fetchall()
            
            leave_data = {}
            for row in rows:
                leave_type = row.leave_type or 'unknown'
                if leave_type not in leave_data:
                    leave_data[leave_type] = {
                        'total_entitled': Decimal('0'),
                        'total_used': Decimal('0'),
                        'total_pending': Decimal('0'),
                        'by_department': {}
                    }
                
                leave_data[leave_type]['total_entitled'] += Decimal(str(row.total_entitled or 0))
                leave_data[leave_type]['total_used'] += Decimal(str(row.total_used or 0))
                leave_data[leave_type]['total_pending'] += Decimal(str(row.total_pending or 0))
                
                if row.department_name:
                    dept_util = Decimal('0')
                    if row.dept_entitled and row.dept_entitled > 0:
                        dept_util = (Decimal(str(row.dept_used or 0)) / Decimal(str(row.dept_entitled))) * 100
                    leave_data[leave_type]['by_department'][row.department_name] = dept_util.quantize(Decimal('0.01'))
            
            for leave_type, values in leave_data.items():
                total_entitled = values['total_entitled']
                total_used = values['total_used']
                utilization_rate = (total_used / total_entitled * 100) if total_entitled > 0 else Decimal('0')
                
                data.append(LeaveUtilizationDataPoint(
                    period=label,
                    leave_type=leave_type,
                    total_entitled=total_entitled.quantize(Decimal('0.01')),
                    total_used=total_used.quantize(Decimal('0.01')),
                    total_pending=values['total_pending'].quantize(Decimal('0.01')),
                    utilization_rate=utilization_rate.quantize(Decimal('0.01')),
                    by_department=values['by_department']
                ))
        
        return data
    
    async def _generate_hiring_trends_report(self, request: AnalyticsRequest) -> List[HiringTrendDataPoint]:
        periods = self._get_periods(request.start_date, request.end_date, request.granularity)
        dept_filter = self._build_department_filter(request.department_ids)
        
        data = []
        for period_start, period_end, label in periods:
            query = text(f"""
                SELECT 
                    COUNT(*) as hires,
                    d.name as department_name,
                    COUNT(*) FILTER (WHERE d.id IS NOT NULL) as dept_hires
                FROM employees e
                LEFT JOIN departments d ON e.department_id = d.id
                WHERE e.hire_date BETWEEN :period_start AND :period_end
                {dept_filter}
                GROUP BY d.name
            """)
            
            result = await self.db.execute(query, {"period_start": period_start, "period_end": period_end})
            rows = result.fetchall()
            
            hires = 0
            by_department = {}
            by_source = {}
            
            for row in rows:
                if row.department_name:
                    by_department[row.department_name] = row.dept_hires
                hires += row.hires
            
            data.append(HiringTrendDataPoint(
                period=label,
                hires=hires,
                by_department=by_department,
                by_source=by_source,
                avg_time_to_hire=Decimal('0')
            ))
        
        return data
    
    async def _generate_attrition_trends_report(self, request: AnalyticsRequest) -> List[AttritionTrendDataPoint]:
        periods = self._get_periods(request.start_date, request.end_date, request.granularity)
        dept_filter = self._build_department_filter(request.department_ids)
        
        data = []
        for period_start, period_end, label in periods:
            query = text(f"""
                SELECT 
                    COUNT(*) as terminations,
                    d.name as department_name,
                    COUNT(*) FILTER (WHERE d.id IS NOT NULL) as dept_terminations
                FROM employees e
                LEFT JOIN departments d ON e.department_id = d.id
                WHERE e.termination_date BETWEEN :period_start AND :period_end
                {dept_filter}
                GROUP BY d.name
            """)
            
            result = await self.db.execute(query, {"period_start": period_start, "period_end": period_end})
            rows = result.fetchall()
            
            terminations = 0
            by_department = {}
            by_reason = {}
            voluntary = 0
            involuntary = 0
            
            for row in rows:
                if row.department_name:
                    by_department[row.department_name] = row.dept_terminations
                terminations += row.terminations
            
            headcount_query = text(f"""
                SELECT COUNT(*) as avg_headcount
                FROM employees e
                WHERE e.hire_date <= :period_end
                AND (e.termination_date IS NULL OR e.termination_date >= :period_start)
                {dept_filter}
            """)
            
            headcount_result = await self.db.execute(headcount_query, {"period_start": period_start, "period_end": period_end})
            avg_headcount = headcount_result.scalar() or 1
            
            attrition_rate = (Decimal(str(terminations)) / Decimal(str(avg_headcount)) * 100) if avg_headcount > 0 else Decimal('0')
            
            data.append(AttritionTrendDataPoint(
                period=label,
                terminations=terminations,
                attrition_rate=attrition_rate.quantize(Decimal('0.01')),
                by_department=by_department,
                by_reason=by_reason,
                voluntary_count=voluntary,
                involuntary_count=involuntary
            ))
        
        return data
    
    async def _generate_payroll_summary_report(self, request: AnalyticsRequest) -> List[PayrollSummaryDataPoint]:
        periods = self._get_periods(request.start_date, request.end_date, request.granularity)
        dept_filter = self._build_department_filter(request.department_ids)
        
        data = []
        for period_start, period_end, label in periods:
            query = text(f"""
                SELECT 
                    SUM(pr.gross_pay) as total_gross,
                    SUM(pr.total_deductions) as total_deductions,
                    SUM(pr.net_pay) as total_net,
                    COUNT(DISTINCT pr.employee_id) as employee_count,
                    d.name as department_name,
                    SUM(pr.gross_pay) FILTER (WHERE d.id IS NOT NULL) as dept_gross,
                    SUM(pr.total_deductions) FILTER (WHERE d.id IS NOT NULL) as dept_deductions,
                    SUM(pr.net_pay) FILTER (WHERE d.id IS NOT NULL) as dept_net,
                    COUNT(DISTINCT pr.employee_id) FILTER (WHERE d.id IS NOT NULL) as dept_count
                FROM payroll_runs pr
                JOIN employees e ON pr.employee_id = e.id
                LEFT JOIN departments d ON e.department_id = d.id
                JOIN payroll_periods pp ON pr.payroll_period_id = pp.id
                WHERE pp.start_date >= :period_start AND pp.end_date <= :period_end
                AND pr.status IN ('approved', 'paid')
                {dept_filter}
                GROUP BY d.name
            """)
            
            result = await self.db.execute(query, {"period_start": period_start, "period_end": period_end})
            rows = result.fetchall()
            
            total_gross = Decimal('0')
            total_deductions = Decimal('0')
            total_net = Decimal('0')
            employee_count = 0
            by_department = {}
            
            for row in rows:
                dept_gross = Decimal(str(row.dept_gross or 0))
                dept_deductions = Decimal(str(row.dept_deductions or 0))
                dept_net = Decimal(str(row.dept_net or 0))
                dept_count = row.dept_count or 0
                
                total_gross += dept_gross
                total_deductions += dept_deductions
                total_net += dept_net
                employee_count += dept_count
                
                if row.department_name and dept_count > 0:
                    by_department[row.department_name] = {
                        'gross': dept_gross.quantize(Decimal('0.01')),
                        'deductions': dept_deductions.quantize(Decimal('0.01')),
                        'net': dept_net.quantize(Decimal('0.01')),
                        'count': dept_count,
                        'avg_gross': (dept_gross / dept_count).quantize(Decimal('0.01')) if dept_count > 0 else Decimal('0')
                    }
            
            avg_gross = (total_gross / employee_count).quantize(Decimal('0.01')) if employee_count > 0 else Decimal('0')
            
            data.append(PayrollSummaryDataPoint(
                period=label,
                total_gross=total_gross.quantize(Decimal('0.01')),
                total_deductions=total_deductions.quantize(Decimal('0.01')),
                total_net=total_net.quantize(Decimal('0.01')),
                employee_count=employee_count,
                avg_gross=avg_gross,
                by_department=by_department
            ))
        
        return data
    
    def _calculate_summary(self, report_type: ReportType, data: List[Any]) -> Dict[str, Any]:
        if not data:
            return {}
        
        summary = {"periods": len(data)}
        
        if report_type == ReportType.HEADCOUNT:
            latest = data[-1] if data else None
            if latest:
                summary.update({
                    "current_headcount": latest.total_employees,
                    "total_new_hires": sum(d.new_hires for d in data),
                    "total_terminations": sum(d.terminations for d in data),
                    "net_change": latest.net_change
                })
        elif report_type == ReportType.ATTENDANCE:
            avg_rate = sum(d.attendance_rate for d in data) / len(data) if data else 0
            total_overtime = sum(d.overtime_hours for d in data)
            summary.update({
                "avg_attendance_rate": round(avg_rate, 2),
                "total_overtime_hours": float(total_overtime),
                "avg_overtime_per_period": float(total_overtime / len(data)) if data else 0
            })
        elif report_type == ReportType.LEAVE_UTILIZATION:
            summary.update({
                "leave_types_covered": list(set(d.leave_type for d in data))
            })
        elif report_type == ReportType.HIRING_TRENDS:
            total_hires = sum(d.hires for d in data)
            summary.update({
                "total_hires": total_hires,
                "avg_hires_per_period": round(total_hires / len(data), 2) if data else 0
            })
        elif report_type == ReportType.ATTRITION_TRENDS:
            total_term = sum(d.terminations for d in data)
            avg_rate = sum(d.attrition_rate for d in data) / len(data) if data else 0
            summary.update({
                "total_terminations": total_term,
                "avg_attrition_rate": round(float(avg_rate), 2)
            })
        elif report_type == ReportType.PAYROLL_SUMMARY:
            total_gross = sum(d.total_gross for d in data)
            total_net = sum(d.total_net for d in data)
            summary.update({
                "total_gross_pay": float(total_gross),
                "total_net_pay": float(total_net),
                "total_deductions": float(sum(d.total_deductions for d in data)),
                "avg_gross_per_employee": float(total_gross / sum(d.employee_count for d in data)) if sum(d.employee_count for d in data) > 0 else 0
            })
        
        return summary

async def generate_analytics_report(request: AnalyticsRequest, db: AsyncSession) -> AnalyticsResponse:
    engine = AnalyticsEngine(db)
    return await engine.generate_report(request)