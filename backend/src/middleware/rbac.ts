import { Request, Response, NextFunction } from 'express';
import { UserRole } from '@peoplecore/shared';
import { logger } from '../utils/logger';

const roleHierarchy: Record<UserRole, number> = {
  [UserRole.EMPLOYEE]: 1,
  [UserRole.MANAGER]: 2,
  [UserRole.HR_OFFICER]: 3,
  [UserRole.PAYROLL_SPECIALIST]: 4,
  [UserRole.ADMINISTRATOR]: 5
};

const permissionMap: Record<string, UserRole[]> = {
  'employees:read': [UserRole.EMPLOYEE, UserRole.MANAGER, UserRole.HR_OFFICER, UserRole.PAYROLL_SPECIALIST, UserRole.ADMINISTRATOR],
  'employees:write': [UserRole.HR_OFFICER, UserRole.ADMINISTRATOR],
  'employees:delete': [UserRole.ADMINISTRATOR],
  'departments:read': [UserRole.EMPLOYEE, UserRole.MANAGER, UserRole.HR_OFFICER, UserRole.PAYROLL_SPECIALIST, UserRole.ADMINISTRATOR],
  'departments:write': [UserRole.HR_OFFICER, UserRole.ADMINISTRATOR],
  'departments:delete': [UserRole.ADMINISTRATOR],
  'attendance:read': [UserRole.EMPLOYEE, UserRole.MANAGER, UserRole.HR_OFFICER, UserRole.PAYROLL_SPECIALIST, UserRole.ADMINISTRATOR],
  'attendance:write': [UserRole.MANAGER, UserRole.HR_OFFICER, UserRole.ADMINISTRATOR],
  'attendance:correction:write': [UserRole.EMPLOYEE, UserRole.MANAGER, UserRole.HR_OFFICER, UserRole.ADMINISTRATOR],
  'attendance:delete': [UserRole.ADMINISTRATOR],
  'shifts:read': [UserRole.EMPLOYEE, UserRole.MANAGER, UserRole.HR_OFFICER, UserRole.PAYROLL_SPECIALIST, UserRole.ADMINISTRATOR],
  'shifts:write': [UserRole.HR_OFFICER, UserRole.ADMINISTRATOR],
  'shifts:delete': [UserRole.ADMINISTRATOR],
  'holidays:read': [UserRole.EMPLOYEE, UserRole.MANAGER, UserRole.HR_OFFICER, UserRole.PAYROLL_SPECIALIST, UserRole.ADMINISTRATOR],
  'holidays:write': [UserRole.HR_OFFICER, UserRole.ADMINISTRATOR],
  'holidays:delete': [UserRole.ADMINISTRATOR],
  'leave:read': [UserRole.EMPLOYEE, UserRole.MANAGER, UserRole.HR_OFFICER, UserRole.PAYROLL_SPECIALIST, UserRole.ADMINISTRATOR],
  'leave:write': [UserRole.EMPLOYEE, UserRole.MANAGER, UserRole.HR_OFFICER, UserRole.ADMINISTRATOR],
  'leave:approve': [UserRole.MANAGER, UserRole.HR_OFFICER, UserRole.ADMINISTRATOR],
  'leave:delete': [UserRole.ADMINISTRATOR],
  'payroll:read': [UserRole.PAYROLL_SPECIALIST, UserRole.HR_OFFICER, UserRole.ADMINISTRATOR],
  'payroll:write': [UserRole.PAYROLL_SPECIALIST, UserRole.ADMINISTRATOR],
  'payroll:approve': [UserRole.PAYROLL_SPECIALIST, UserRole.ADMINISTRATOR],
  'payroll:delete': [UserRole.ADMINISTRATOR],
  'performance:read': [UserRole.EMPLOYEE, UserRole.MANAGER, UserRole.HR_OFFICER, UserRole.ADMINISTRATOR],
  'performance:write': [UserRole.MANAGER, UserRole.HR_OFFICER, UserRole.ADMINISTRATOR],
  'performance:delete': [UserRole.ADMINISTRATOR],
  'documents:read': [UserRole.EMPLOYEE, UserRole.MANAGER, UserRole.HR_OFFICER, UserRole.PAYROLL_SPECIALIST, UserRole.ADMINISTRATOR],
  'documents:write': [UserRole.EMPLOYEE, UserRole.HR_OFFICER, UserRole.ADMINISTRATOR],
  'documents:delete': [UserRole.ADMINISTRATOR],
  'audit:read': [UserRole.HR_OFFICER, UserRole.ADMINISTRATOR],
  'admin:all': [UserRole.ADMINISTRATOR]
};

export function requirePermission(permission: string) {
  return (req: Request, res: Response, next: NextFunction) => {
    const requestId = req.headers['x-request-id'] as string;
    const log = logger.child({ requestId });

    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: {
          code: 'UNAUTHORIZED',
          message: 'Authentication required'
        },
        requestId
      });
    }

    const allowedRoles = permissionMap[permission];
    
    if (!allowedRoles) {
      log.warn(`Unknown permission: ${permission}`);
      return res.status(403).json({
        success: false,
        error: {
          code: 'FORBIDDEN',
          message: 'Invalid permission'
        },
        requestId
      });
    }

    const userRole = req.user.role as UserRole;
    
    if (!allowedRoles.includes(userRole)) {
      log.warn(`Access denied for role ${userRole} to permission ${permission}`);
      return res.status(403).json({
        success: false,
        error: {
          code: 'FORBIDDEN',
          message: 'Insufficient permissions'
        },
        requestId
      });
    }

    next();
  };
}

export function requireRole(...roles: UserRole[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    const requestId = req.headers['x-request-id'] as string;
    const log = logger.child({ requestId });

    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: {
          code: 'UNAUTHORIZED',
          message: 'Authentication required'
        },
        requestId
      });
    }

    const userRole = req.user.role as UserRole;
    const userLevel = roleHierarchy[userRole];
    const requiredLevel = Math.max(...roles.map(r => roleHierarchy[r]));

    if (userLevel < requiredLevel) {
      log.warn(`Access denied for role ${userRole}, required one of ${roles.join(', ')}`);
      return res.status(403).json({
        success: false,
        error: {
          code: 'FORBIDDEN',
          message: 'Insufficient role level'
        },
        requestId
      });
    }

    next();
  };
}

export function requireOwnershipOrPermission(
  getResourceOwnerId: (req: Request) => Promise<string | null>,
  permission: string
) {
  return async (req: Request, res: Response, next: NextFunction) => {
    const requestId = req.headers['x-request-id'] as string;
    const log = logger.child({ requestId });

    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: {
          code: 'UNAUTHORIZED',
          message: 'Authentication required'
        },
        requestId
      });
    }

    const allowedRoles = permissionMap[permission];
    const userRole = req.user.role as UserRole;

    if (allowedRoles?.includes(userRole)) {
      return next();
    }

    const ownerId = await getResourceOwnerId(req);
    
    if (ownerId && ownerId === req.user.id) {
      return next();
    }

    log.warn(`Access denied: not owner and no permission ${permission}`);
    return res.status(403).json({
      success: false,
      error: {
        code: 'FORBIDDEN',
        message: 'Access denied'
      },
      requestId
    });
  };
}

export const rbacMiddleware = (req: Request, res: Response, next: NextFunction) => {
  req.checkPermission = (permission: string): boolean => {
    if (!req.user) return false;
    const allowedRoles = permissionMap[permission];
    if (!allowedRoles) return false;
    return allowedRoles.includes(req.user.role as UserRole);
  };

  req.checkRole = (...roles: UserRole[]): boolean => {
    if (!req.user) return false;
    const userRole = req.user.role as UserRole;
    const userLevel = roleHierarchy[userRole];
    const requiredLevel = Math.max(...roles.map(r => roleHierarchy[r]));
    return userLevel >= requiredLevel;
  };

  next();
};

declare global {
  namespace Express {
    interface Request {
      checkPermission: (permission: string) => boolean;
      checkRole: (...roles: UserRole[]) => boolean;
    }
  }
}