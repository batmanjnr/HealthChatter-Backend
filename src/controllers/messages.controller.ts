import type { Request, Response } from 'express';
import { prisma } from '../lib/prisma.js';
import { ApiError } from '../utils/ApiError.js';
import { notify } from '../lib/notify.js';
import type { SendMessageInput } from '../schemas/message.schema.js';

export const sendMessage = async (req: Request, res: Response) => {
  const { receiverId, content } = req.body as SendMessageInput;

  if (receiverId === req.user!.id) {
    throw new ApiError(400, 'Cannot send a message to yourself');
  }

  const receiver = await prisma.user.findUnique({ where: { id: receiverId } });
  if (!receiver) {
    throw new ApiError(404, 'Recipient not found');
  }

  const message = await prisma.message.create({
    data: { senderId: req.user!.id, receiverId, content },
  });
  const sender = await prisma.user.findUnique({ where: { id: req.user!.id }, select: { name: true } });
  await notify(receiverId, `New message from ${sender?.name ?? 'someone'}`, content.slice(0, 120));

  res.status(201).json(message);
};

export const getThread = async (req: Request, res: Response) => {
  const otherUserId = req.params.userId as string;
  const currentUserId = req.user!.id;

  const messages = await prisma.message.findMany({
    where: {
      OR: [
        { senderId: currentUserId, receiverId: otherUserId },
        { senderId: otherUserId, receiverId: currentUserId },
      ],
    },
    orderBy: { sentAt: 'asc' },
  });

  res.json(messages);
};

export const markThreadRead = async (req: Request, res: Response) => {
  const otherUserId = req.params.userId as string;
  const currentUserId = req.user!.id;

  await prisma.message.updateMany({
    where: { senderId: otherUserId, receiverId: currentUserId, readAt: null },
    data: { readAt: new Date() },
  });

  res.status(204).send();
};
