import { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import config from "../config";
import db from "../db";
import { findActiveSessionById, touchAuthSession } from "../services/sessions";
import { AppError, catchAsync } from "../utils/error-handler";

export interface AuthUser {
  id: string;
  email: string;
  role:
    | "provider"
    | "admin"
    | "teacher"
    | "student"
    | "parent"
    | "staff"
    | "individual";
  school_id: string | null;
  individual_account_id: string | null;
  name: string;
  is_super_admin: number;
}

export interface AuthRequest extends Request {
  user: AuthUser;
  sessionId?: string;
}

interface JwtPayload {
  id: string;
  sid?: string;
  iat: number;
  exp: number;
}

interface UserRow {
  id: string;
  email: string;
  role: string;
  school_id: string | null;
  individual_account_id: string | null;
  name: string;
  is_super_admin: number;
}

export const protect = catchAsync(
  async (req: Request, res: Response, next: NextFunction) => {
    let token: string | undefined;
    if (
      req.headers.authorization &&
      req.headers.authorization.startsWith("Bearer")
    ) {
      token = req.headers.authorization.split(" ")[1];
    }

    if (!token) {
      return next(
        new AppError(
          "You are not logged in! Please log in to get access.",
          401,
        ),
      );
    }

    try {
      const decoded = jwt.verify(token, config.jwtSecret) as JwtPayload;

      if (decoded.sid) {
        const session = findActiveSessionById(decoded.sid);
        if (!session) {
          return next(new AppError("Session has expired or was revoked.", 401));
        }
        touchAuthSession(decoded.sid);
        (req as AuthRequest).sessionId = decoded.sid;
      }

      const user = db
        .prepare(
          "SELECT id, email, role, school_id, individual_account_id, name, COALESCE(is_super_admin, 0) AS is_super_admin FROM users WHERE id = ?",
        )
        .get(decoded.id) as UserRow | undefined;
      if (!user) {
        return next(
          new AppError(
            "The user belonging to this token no longer exists.",
            401,
          ),
        );
      }

      const normalizedUser =
        user.role === "individual"
          ? {
              ...user,
              school_id: null,
            }
          : user;

      if (
        normalizedUser.role === "individual" &&
        !normalizedUser.individual_account_id
      ) {
        return next(
          new AppError(
            "Authenticated individual user is missing an account id.",
            401,
          ),
        );
      }

      (req as AuthRequest).user = normalizedUser as AuthUser;
      next();
    } catch (err) {
      return next(new AppError("Invalid token. Please log in again.", 401));
    }
  },
);

export const restrictTo = (...roles: string[]) => {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!roles.includes((req as AuthRequest).user.role)) {
      return next(
        new AppError("You do not have permission to perform this action", 403),
      );
    }
    next();
  };
};

export const restrictToSuperAdmin = (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const user = (req as AuthRequest).user;
  if (!user || user.role !== "provider" || !user.is_super_admin) {
    return next(new AppError("Provider access required.", 403));
  }
  next();
};

export const restrictToProvider = (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const user = (req as AuthRequest).user;
  if (!user || user.role !== "provider") {
    return next(new AppError("Provider access required.", 403));
  }
  next();
};
