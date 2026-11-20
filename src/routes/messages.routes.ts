import { Router } from 'express';
import { requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { sendMessageSchema } from '../schemas/message.schema.js';
import { getThread, markThreadRead, sendMessage } from '../controllers/messages.controller.js';

export const messagesRouter = Router();

// Every signed-in role can message (website staff too); patients and doctors
// use the same endpoints from the mobile app.
messagesRouter.use(
  requireRole(
    'PATIENT', 'DOCTOR', 'NURSE', 'CHW', 'RECEPTIONIST', 'PHARMACIST', 'LAB_SCIENTIST',
    'BILLING_OFFICER', 'FACILITY_ADMIN', 'CLAIMS_OFFICER', 'MODERATOR', 'COMPLIANCE_OFFICER', 'SUPER_ADMIN',
  ),
);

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
