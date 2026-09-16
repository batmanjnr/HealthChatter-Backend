import { Router } from 'express';
import { requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { createDoctorProfileSchema, updateDoctorSchema } from '../schemas/doctor.schema.js';
import {
  createProfile,
  getMe,
  getMyAppointments,
  getVerificationStatus,
  updateMe,
} from '../controllers/doctors.controller.js';

export const doctorsRouter = Router();

doctorsRouter.use(requireRole('DOCTOR'));

/**
 * @openapi
 * /doctors/me:
 *   get:
 *     tags: [Doctors]
 *     summary: Get the logged-in doctor's profile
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
doctorsRouter.get('/me', getMe);

/**
 * @openapi
 * /doctors/me/profile:
 *   post:
 *     tags: [Doctors]
 *     summary: Create the doctor profile (specialty, license number)
 *     description: One-time step after a doctor's first login via Supabase Auth. Creates the DoctorProfile with verificationStatus PENDING; the doctor cannot accept appointments until manually verified.
 *     security: [{ bearerAuth: [] }]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/CreateDoctorProfileRequest'
 *     responses:
 *       201:
 *         description: Created
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/DoctorProfile'
 *       400:
 *         $ref: '#/components/responses/ValidationError'
 *       401:
 *         $ref: '#/components/responses/Unauthorized'
 *       403:
 *         $ref: '#/components/responses/Forbidden'
 *       409:
 *         description: Doctor profile already exists
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
doctorsRouter.post('/me/profile', validate(createDoctorProfileSchema), createProfile);

/**
 * @openapi
 * /doctors/me:
 *   patch:
 *     tags: [Doctors]
 *     summary: Update the logged-in doctor's profile
 *     description: licenseNumber and verificationStatus cannot be self-updated. Updating specialty requires a doctor profile to already exist (see POST /doctors/me/profile).
 *     security: [{ bearerAuth: [] }]
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/UpdateDoctorRequest'
 *     responses:
 *       200:
 *         description: Updated
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/User'
 *       400:
 *         description: Tried to update specialty before creating a doctor profile
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       401:
 *         $ref: '#/components/responses/Unauthorized'
 *       403:
 *         $ref: '#/components/responses/Forbidden'
 */
doctorsRouter.patch('/me', validate(updateDoctorSchema), updateMe);

/**
 * @openapi
 * /doctors/me/appointments:
 *   get:
 *     tags: [Doctors]
 *     summary: List the logged-in doctor's appointments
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
doctorsRouter.get('/me/appointments', getMyAppointments);

/**
 * @openapi
 * /doctors/me/verification-status:
 *   get:
 *     tags: [Doctors]
 *     summary: Get the logged-in doctor's verification status
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       200:
 *         description: OK
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 verificationStatus:
 *                   $ref: '#/components/schemas/VerificationStatus'
 *       401:
 *         $ref: '#/components/responses/Unauthorized'
 *       403:
 *         $ref: '#/components/responses/Forbidden'
 */
doctorsRouter.get('/me/verification-status', getVerificationStatus);
