import { Router } from 'express';
import { requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { createLabTestSchema } from '../schemas/labtest.schema.js';
import { listLabTests, orderLabTest } from '../controllers/labtests.controller.js';
export const labTestsRouter = Router();
/**
 * @openapi
 * /lab-tests:
 *   get:
 *     tags: [Lab Tests]
 *     summary: List lab tests for the logged-in user
 *     description: Read-only. Results come from the separate Core EHR system, not written here.
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       200:
 *         description: OK
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items: { $ref: '#/components/schemas/LabTest' }
 *       401:
 *         $ref: '#/components/responses/Unauthorized'
 */
labTestsRouter.get('/', requireRole('PATIENT', 'DOCTOR'), listLabTests);
/**
 * @openapi
 * /lab-tests:
 *   post:
 *     tags: [Lab Tests]
 *     summary: Order a lab test for a patient
 *     description: Only doctors can order. resultUrl is populated later by the Core EHR system.
 *     security: [{ bearerAuth: [] }]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/CreateLabTestRequest'
 *     responses:
 *       201:
 *         description: Ordered
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/LabTest'
 *       400:
 *         $ref: '#/components/responses/ValidationError'
 *       401:
 *         $ref: '#/components/responses/Unauthorized'
 *       403:
 *         $ref: '#/components/responses/Forbidden'
 *       404:
 *         $ref: '#/components/responses/NotFound'
 */
labTestsRouter.post('/', requireRole('DOCTOR'), validate(createLabTestSchema), orderLabTest);
//# sourceMappingURL=labtests.routes.js.map