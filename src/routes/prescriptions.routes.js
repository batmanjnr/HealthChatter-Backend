import { Router } from 'express';
import { requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { createPrescriptionSchema } from '../schemas/prescription.schema.js';
import { createPrescription, listPrescriptions } from '../controllers/prescriptions.controller.js';
export const prescriptionsRouter = Router();
/**
 * @openapi
 * /prescriptions:
 *   get:
 *     tags: [Prescriptions]
 *     summary: List prescriptions for the logged-in user
 *     description: Patients see prescriptions issued to them; doctors see prescriptions they issued.
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       200:
 *         description: OK
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items: { $ref: '#/components/schemas/Prescription' }
 *       401:
 *         $ref: '#/components/responses/Unauthorized'
 */
prescriptionsRouter.get('/', requireRole('PATIENT', 'DOCTOR'), listPrescriptions);
/**
 * @openapi
 * /prescriptions:
 *   post:
 *     tags: [Prescriptions]
 *     summary: Create a prescription for a patient
 *     description: Only doctors can create prescriptions.
 *     security: [{ bearerAuth: [] }]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/CreatePrescriptionRequest'
 *     responses:
 *       201:
 *         description: Created
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Prescription'
 *       400:
 *         $ref: '#/components/responses/ValidationError'
 *       401:
 *         $ref: '#/components/responses/Unauthorized'
 *       403:
 *         $ref: '#/components/responses/Forbidden'
 *       404:
 *         $ref: '#/components/responses/NotFound'
 */
prescriptionsRouter.post('/', requireRole('DOCTOR'), validate(createPrescriptionSchema), createPrescription);
//# sourceMappingURL=prescriptions.routes.js.map