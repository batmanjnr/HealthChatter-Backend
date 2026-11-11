import { prisma } from '../lib/prisma.js';
import { ApiError } from '../utils/ApiError.js';
export const sendMessage = async (req, res) => {
    const { receiverId, content } = req.body;
    if (receiverId === req.user.id) {
        throw new ApiError(400, 'Cannot send a message to yourself');
    }
    const receiver = await prisma.user.findUnique({ where: { id: receiverId } });
    if (!receiver) {
        throw new ApiError(404, 'Recipient not found');
    }
    const message = await prisma.message.create({
        data: { senderId: req.user.id, receiverId, content },
    });
    res.status(201).json(message);
};
export const getThread = async (req, res) => {
    const otherUserId = req.params.userId;
    const currentUserId = req.user.id;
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
//# sourceMappingURL=messages.controller.js.map