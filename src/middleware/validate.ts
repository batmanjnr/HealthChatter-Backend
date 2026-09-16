import type { NextFunction, Request, Response } from 'express';
import type { ZodType } from 'zod';
import { ApiError } from '../utils/ApiError.js';

type ValidationTarget = 'body' | 'query' | 'params';

export const validate = (schema: ZodType, target: ValidationTarget = 'body') => {
  return (req: Request, _res: Response, next: NextFunction) => {
    const result = schema.safeParse(req[target]);
    if (!result.success) {
      return next(new ApiError(400, result.error.issues.map((i) => i.message).join(', ')));
    }
    req[target] = result.data;
    next();
  };
};
