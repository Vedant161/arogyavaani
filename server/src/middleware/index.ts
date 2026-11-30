import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { ZodSchema, ZodError } from 'zod';
import { env } from '../config/env.js';
import { db, supabaseAdmin } from '../config/db.js';
import { AppError, sendError } from '../utils/response.js';
import { Profile, UserRole, Vendor } from '../types/index.js';

declare global {
  namespace Express {
    interface Request {
      requestId?: string;
      user?: Profile;
      vendor?: Vendor;
    }
  }
}

export const attachRequestId = (req: Request, res: Response, next: NextFunction) => {
  const id = (req.headers['x-request-id'] as string) || crypto.randomUUID();
  req.requestId = id;
  res.setHeader('X-Request-Id', id);
  next();
};

export const authenticateUser = async (req: Request, _res: Response, next: NextFunction) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new AppError('Authentication token is required', 401, 'UNAUTHORIZED');
    }
    const token = authHeader.slice(7).trim();

    let userId: string | undefined;

    if (supabaseAdmin) {
      const { data, error } = await supabaseAdmin.auth.getUser(token);
      if (!error && data.user) {
        userId = data.user.id;
      }
    }

    if (!userId) {
      try {
        const decoded = jwt.verify(token, env.JWT_SECRET) as { sub: string };
        userId = decoded.sub;
      } catch {
        throw new AppError('Invalid or expired authentication token', 401, 'INVALID_TOKEN');
      }
    }

    let profile = db.profiles.find((p) => p.id === userId);
    if (!profile && userId && supabaseAdmin && env.NODE_ENV !== 'test') {
      try {
        const { data: remoteProfile } = await supabaseAdmin
          .from('profiles')
          .select('*')
          .eq('id', userId)
          .maybeSingle();
        if (remoteProfile) {
          profile = remoteProfile as Profile;
          db.profiles.push(profile);
        }
      } catch {
        // ignore
      }
    }
    if (!profile) {
      throw new AppError('Authenticated user profile not found', 401, 'PROFILE_NOT_FOUND');
    }

    if (profile.is_suspended) {
      throw new AppError('Your account has been suspended by an administrator', 403, 'ACCOUNT_SUSPENDED');
    }

    req.user = profile;
    if (profile.role === 'VENDOR') {
      req.vendor = db.vendors.find((v) => v.user_id === profile.id);
    }
    next();
  } catch (err) {
    next(err);
  }
};

export const requireRole = (...allowedRoles: UserRole[]) => {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) {
      return next(new AppError('Authentication required', 401, 'UNAUTHORIZED'));
    }
    if (!allowedRoles.includes(req.user.role)) {
      return next(
        new AppError(
          `Access denied. Required role: ${allowedRoles.join(' or ')}`,
          403,
          'FORBIDDEN_ROLE'
        )
      );
    }
    next();
  };
};

export const requireVerifiedVendor = (req: Request, _res: Response, next: NextFunction) => {
  if (!req.user || req.user.role !== 'VENDOR') {
    return next(new AppError('Vendor role required', 403, 'FORBIDDEN_ROLE'));
  }
  const vendor = db.vendors.find((v) => v.user_id === req.user!.id);
  if (!vendor) {
    return next(new AppError('Vendor business profile not registered', 403, 'VENDOR_NOT_REGISTERED'));
  }
  if (vendor.verification_status !== 'VERIFIED') {
    return next(
      new AppError(
        `Vendor account is not verified (current status: ${vendor.verification_status})`,
        403,
        'VENDOR_NOT_VERIFIED'
      )
    );
  }
  req.vendor = vendor;
  next();
};

export const requireResourceOwnership = (resolveOwnerId: (req: Request) => string | undefined) => {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) {
      return next(new AppError('Authentication required', 401, 'UNAUTHORIZED'));
    }
    if (req.user.role === 'ADMIN') {
      return next();
    }
    const ownerId = resolveOwnerId(req);
    if (!ownerId) {
      return next(new AppError('Resource not found', 404, 'NOT_FOUND'));
    }
    if (ownerId !== req.user.id) {
      return next(new AppError('You do not have permission to access this resource', 403, 'FORBIDDEN_OWNERSHIP'));
    }
    next();
  };
};

export const validateRequest = (schema: ZodSchema, source: 'body' | 'query' | 'params' = 'body') => {
  return (req: Request, _res: Response, next: NextFunction) => {
    try {
      const parsed = schema.parse(req[source]);
      req[source] = parsed;
      next();
    } catch (err) {
      if (err instanceof ZodError) {
        return next(
          new AppError(
            'Validation failed',
            400,
            'VALIDATION_ERROR',
            err.errors.map((e) => ({ path: e.path.join('.'), message: e.message }))
          )
        );
      }
      next(err);
    }
  };
};

export const errorHandler = (err: unknown, req: Request, res: Response, _next: NextFunction) => {
  if (err instanceof AppError) {
    return sendError(res, err.message, err.statusCode, err.code, err.details);
  }
  if (err instanceof ZodError) {
    return sendError(
      res,
      'Validation error',
      400,
      'VALIDATION_ERROR',
      err.errors.map((e) => ({ path: e.path.join('.'), message: e.message }))
    );
  }

  // Redact sensitive fields in logs
  const safePath = req.originalUrl;
  console.error(`[ERROR] [ReqID:${req.requestId || 'unknown'}] ${req.method} ${safePath}:`, err instanceof Error ? err.message : 'Unknown error');

  return sendError(res, 'An unexpected server error occurred', 500, 'INTERNAL_SERVER_ERROR');
};
