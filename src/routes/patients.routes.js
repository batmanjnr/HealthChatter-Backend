import { Router } from 'express';
import { requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { updatePatientSchema } from '../schemas/patient.schema.js';
import { upsertHealthProfileSchema } from '../schemas/healthProfile.schema.js';
import { getMe, getMyAppointments, getMyDashboard, getMyHealthProfile, getMyMessages, getMyPrescriptions, updateMe, upsertMyHealthProfile, } from '../controllers/patients.controller.js';
export const patientsRouter = Router();
patientsRouter.use(requireRole('PATIENT'));
/**
 * @openapi
 * /patients/me:
 *   get:
 *     tags: [Patients]
 *     summary: Get the logged-in patient's profile
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       200:
 *         description: OK
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/User'
 *       401:
 *         $ref: '#/components/responses/Unauthorized'
 *       403:
 *         $ref: '#/components/responses/Forbidden'
 */
patientsRouter.get('/me', getMe);
/**
 * @openapi
 * /patients/me:
 *   patch:
 *     tags: [Patients]
 *     summary: Update the logged-in patient's profile
 *     security: [{ bearerAuth: [] }]
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/UpdatePatientRequest'
 *     responses:
 *       200:
 *         description: Updated
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/User'
 *       401:
 *         $ref: '#/components/responses/Unauthorized'
 *       403:
 *         $ref: '#/components/responses/Forbidden'
 */
patientsRouter.patch('/me', validate(updatePatientSchema), updateMe);
/**
 * @openapi
 * /patients/me/health-profile:
 *   get:
 *     tags: [Patients]
 *     summary: Get the logged-in patient's health profile
 *     description: Returns null if the patient hasn't completed onboarding yet.
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       200:
 *         description: OK
 *         content:
 *           application/json:
 *             schema:
 *               allOf: [{ $ref: '#/components/schemas/HealthProfile' }]
 *               nullable: true
 *       401:
 *         $ref: '#/components/responses/Unauthorized'
 *       403:
 *         $ref: '#/components/responses/Forbidden'
 */
patientsRouter.get('/me/health-profile', getMyHealthProfile);
/**
 * @openapi
 * /patients/me/health-profile:
 *   put:
 *     tags: [Patients]
 *     summary: Create or update the logged-in patient's health profile
 *     description: Saves the onboarding data collected across the personal/details/coverage screens. Safe to call multiple times as the patient moves through the flow — each call merges into the existing profile.
 *     security: [{ bearerAuth: [] }]
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/UpsertHealthProfileRequest'
 *     responses:
 *       200:
 *         description: Saved
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/HealthProfile'
 *       400:
 *         $ref: '#/components/responses/ValidationError'
 *       401:
 *         $ref: '#/components/responses/Unauthorized'
 *       403:
 *         $ref: '#/components/responses/Forbidden'
 */
patientsRouter.put('/me/health-profile', validate(upsertHealthProfileSchema), upsertMyHealthProfile);
/**
 * @openapi
 * /patients/me/appointments:
 *   get:
 *     tags: [Patients]
 *     summary: List the logged-in patient's appointments
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       200:
 *         description: OK
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items: { $ref: '#/components/schemas/Appointment' }
 *       401:
 *         $ref: '#/components/responses/Unauthorized'
 *       403:
 *         $ref: '#/components/responses/Forbidden'
 */
patientsRouter.get('/me/appointments', getMyAppointments);
/**
 * @openapi
 * /patients/me/prescriptions:
 *   get:
 *     tags: [Patients]
 *     summary: List the logged-in patient's prescriptions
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
 *       403:
 *         $ref: '#/components/responses/Forbidden'
 */
patientsRouter.get('/me/prescriptions', getMyPrescriptions);
/**
 * @openapi
 * /patients/me/messages:
 *   get:
 *     tags: [Patients]
 *     summary: List all messages involving the logged-in patient
 *     security: [{ bearerAuth: [] }]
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
 *       403:
 *         $ref: '#/components/responses/Forbidden'
 */
patientsRouter.get('/me/messages', getMyMessages);
/**
 * @openapi
 * /patients/me/dashboard:
 *   get:
 *     tags: [Patients]
 *     summary: Get the data needed for the patient home screen
 *     description: Returns the next upcoming appointment (if any), the count of unread messages, and the patient's coverage info from their health profile.
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       200:
 *         description: OK
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/PatientDashboard'
 *       401:
 *         $ref: '#/components/responses/Unauthorized'
 *       403:
 *         $ref: '#/components/responses/Forbidden'
 */
patientsRouter.get('/me/dashboard', getMyDashboard);
//# sourceMappingURL=patients.routes.js.map