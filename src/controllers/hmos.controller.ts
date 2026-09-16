import type { Request, Response } from 'express';
import { prisma } from '../lib/prisma.js';

const RESULT_LIMIT = 20;

export const listHmos = async (req: Request, res: Response) => {
  const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';

  const hmos = await prisma.hmo.findMany({
    ...(search ? { where: { name: { contains: search, mode: 'insensitive' as const } } } : {}),
    orderBy: { name: 'asc' },
    take: RESULT_LIMIT,
  });

  res.json(hmos);
};
