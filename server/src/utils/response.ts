import { Response } from 'express';

export class AppError extends Error {
  statusCode: number;
  code: string;
  details: unknown[];

  constructor(message: string, statusCode = 400, code = 'BAD_REQUEST', details: unknown[] = []) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

export const sendSuccess = (res: Response, message: string, data: unknown = {}, statusCode = 200) => {
  return res.status(statusCode).json({
    success: true,
    message,
    data,
    error: null
  });
};

export const sendError = (res: Response, message: string, statusCode = 400, code = 'ERROR', details: unknown[] = []) => {
  return res.status(statusCode).json({
    success: false,
    message,
    data: null,
    error: {
      code,
      details
    }
  });
};
