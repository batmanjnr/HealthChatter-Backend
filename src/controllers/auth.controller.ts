import type { Request, Response } from 'express';
import { prisma } from '../lib/prisma.js';

export const getCurrentUser = async (req: Request, res: Response) => {
  const user = await prisma.user.findUniqueOrThrow({
    where: { id: req.user!.id },
    include: { doctorProfile: true },
  });
  res.json(user);
};
