import type { NextFunction, Request, Response } from 'express';
export declare const notFoundHandler: (req: Request, res: Response) => void;
export declare const errorHandler: (err: unknown, _req: Request, res: Response, _next: NextFunction) => Response<any, Record<string, any>> | undefined;
//# sourceMappingURL=errorHandler.d.ts.map