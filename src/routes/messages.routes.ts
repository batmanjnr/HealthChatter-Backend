import { Router } from 'express';
import { requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { sendMessageSchema } from '../schemas/message.schema.js';
import { getThread, markThreadRead, sendMessage } from '../controllers/messages.controller.js';

export const messagesRouter = Router();

messagesRouter.use(requireRole('PATIENT', 'DOCTOR'));

/**
 * @openapi
 * /messages:
 *   post:
 *     tags: [Messages]
 *     summary: Send a message
 *     security: [{ bearerAuth: [] }]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/SendMessageRequest'
 *     responses:
 *       201:
 *         description: Sent
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Message'
 *       400:
 *         $ref: '#/components/responses/ValidationError'
 *       401:
 *         $ref: '#/components/responses/Unauthorized'
 *       404:
 *         $ref: '#/components/responses/NotFound'
 */
messagesRouter.post('/', validate(sendMessageSchema), sendMessage);

/**
 * @openapi
 * /messages/{userId}:
 *   get:
 *     tags: [Messages]
 *     summary: Get the conversation thread with another user
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - in: path
 *         name: userId
 *         required: true
 *         schema: { type: string, format: uuid }
 *     responses:
 *       200:
 *         description: OK
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items: { $ref: '#/components/schemas/Message' }
 *       401:
 *         $ref: '#/components/responses/Unauthorized'
 */
messagesRouter.get('/:userId', getThread);

/**
 * @openapi
 * /messages/{userId}/read:
 *   patch:
 *     tags: [Messages]
 *     summary: Mark every message from this user as read
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - in: path
 *         name: userId
 *         required: true
 *         schema: { type: string, format: uuid }
 *     responses:
 *       204:
 *         description: Marked as read
 *       401:
 *         $ref: '#/components/responses/Unauthorized'
 */
messagesRouter.patch('/:userId/read', markThreadRead);
