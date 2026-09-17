import { Router } from 'express';
import { requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { createDoctorProfileSchema, updateDoctorSchema } from '../schemas/doctor.schema.js';
import { createAvailabilitySlotSchema } from '../schemas/availability.schema.js';
import { createEncounterSchema } from '../schemas/encounter.schema.js';
import {
  addAvailabilitySlot,
  addPatientEncounter,
  clearAvailabilityDay,
  createProfile,
  deleteAvailabilitySlot,
  getDoctorById,
  getMe,
  getMyAppointments,
  getMyMessages,
  getMyPatientById,
  getMyPatients,
  getVerificationStatus,
  listDoctors,
  listMyAvailability,
  listPatientEncounters,
  listPatientProblems,
  updateMe,
} from '../controllers/doctors.controller.js';

export const doctorsRouter = Router();

/**
 * @openapi
 * /doctors:
 *   get:
 *     tags: [Doctors]
 *     summary: Search the directory of verified doctors
 *     description: Backs the patient-side "find a doctor" screen. Only doctors with verificationStatus VERIFIED are returned.
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - in: query
 *         name: search
 *         schema: { type: string }
 *         description: Case-insensitive substring match on the doctor's name or specialty.
 *     responses:
 *       200:
 *         description: OK
 *       401:
 *         $ref: '#/components/responses/Unauthorized'
 */
doctorsRouter.get('/', requireRole('PATIENT', 'DOCTOR'), listDoctors);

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
doctorsRouter.get('/me', requireRole('DOCTOR'), getMe);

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
doctorsRouter.post('/me/profile', requireRole('DOCTOR'), validate(createDoctorProfileSchema), createProfile);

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
doctorsRouter.patch('/me', requireRole('DOCTOR'), validate(updateDoctorSchema), updateMe);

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
doctorsRouter.get('/me/appointments', requireRole('DOCTOR'), getMyAppointments);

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
doctorsRouter.get('/me/verification-status', requireRole('DOCTOR'), getVerificationStatus);

/**
 * @openapi
 * /doctors/me/messages:
 *   get:
 *     tags: [Doctors]
 *     summary: List all messages involving the logged-in doctor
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
doctorsRouter.get('/me/messages', requireRole('DOCTOR'), getMyMessages);

/**
 * @openapi
 * /doctors/me/patients/{patientId}:
 *   get:
 *     tags: [Doctors]
 *     summary: Get a patient's basic identity, if the doctor has a relationship with them
 *     description: Only works if the doctor already has an appointment, message, prescription, or lab test with this patient — not a general patient directory.
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - in: path
 *         name: patientId
 *         required: true
 *         schema: { type: string, format: uuid }
 *     responses:
 *       200:
 *         description: OK
 *       401:
 *         $ref: '#/components/responses/Unauthorized'
 *       403:
 *         $ref: '#/components/responses/Forbidden'
 *       404:
 *         $ref: '#/components/responses/NotFound'
 */
doctorsRouter.get('/me/patients/:patientId', requireRole('DOCTOR'), getMyPatientById);

/**
 * @openapi
 * /doctors/me/patients:
 *   get:
 *     tags: [Doctors]
 *     summary: List patients the logged-in doctor has an existing relationship with
 *     description: Derived from appointments, messages, prescriptions, and lab tests — not a general patient directory.
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       200:
 *         description: OK
 *       401:
 *         $ref: '#/components/responses/Unauthorized'
 *       403:
 *         $ref: '#/components/responses/Forbidden'
 */
doctorsRouter.get('/me/patients', requireRole('DOCTOR'), getMyPatients);

/**
 * @openapi
 * /doctors/me/availability:
 *   get:
 *     tags: [Doctors]
 *     summary: List the logged-in doctor's open availability slots
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       200:
 *         description: OK
 *       401:
 *         $ref: '#/components/responses/Unauthorized'
 *   post:
 *     tags: [Doctors]
 *     summary: Add an availability slot
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       201:
 *         description: Created
 *       400:
 *         $ref: '#/components/responses/ValidationError'
 *       401:
 *         $ref: '#/components/responses/Unauthorized'
 */
doctorsRouter.get('/me/availability', requireRole('DOCTOR'), listMyAvailability);
doctorsRouter.post(
  '/me/availability',
  requireRole('DOCTOR'),
  validate(createAvailabilitySlotSchema),
  addAvailabilitySlot,
);

/**
 * @openapi
 * /doctors/me/availability/day/{day}:
 *   delete:
 *     tags: [Doctors]
 *     summary: Clear every availability slot for a given day
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - in: path
 *         name: day
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       204:
 *         description: Cleared
 *       401:
 *         $ref: '#/components/responses/Unauthorized'
 */
doctorsRouter.delete('/me/availability/day/:day', requireRole('DOCTOR'), clearAvailabilityDay);

/**
 * @openapi
 * /doctors/me/availability/{slotId}:
 *   delete:
 *     tags: [Doctors]
 *     summary: Remove a single availability slot
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - in: path
 *         name: slotId
 *         required: true
 *         schema: { type: string, format: uuid }
 *     responses:
 *       204:
 *         description: Removed
 *       401:
 *         $ref: '#/components/responses/Unauthorized'
 *       404:
 *         $ref: '#/components/responses/NotFound'
 */
doctorsRouter.delete('/me/availability/:slotId', requireRole('DOCTOR'), deleteAvailabilitySlot);

/**
 * @openapi
 * /doctors/me/patients/{patientId}/encounters:
 *   get:
 *     tags: [Doctors]
 *     summary: List this doctor's documented encounters with a patient
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - in: path
 *         name: patientId
 *         required: true
 *         schema: { type: string, format: uuid }
 *     responses:
 *       200:
 *         description: OK
 *       401:
 *         $ref: '#/components/responses/Unauthorized'
 *   post:
 *     tags: [Doctors]
 *     summary: Document a visit, optionally adding a problem-list item
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - in: path
 *         name: patientId
 *         required: true
 *         schema: { type: string, format: uuid }
 *     responses:
 *       201:
 *         description: Created
 *       400:
 *         $ref: '#/components/responses/ValidationError'
 *       401:
 *         $ref: '#/components/responses/Unauthorized'
 *       404:
 *         $ref: '#/components/responses/NotFound'
 */
doctorsRouter.get(
  '/me/patients/:patientId/encounters',
  requireRole('DOCTOR'),
  listPatientEncounters,
);
doctorsRouter.post(
  '/me/patients/:patientId/encounters',
  requireRole('DOCTOR'),
  validate(createEncounterSchema),
  addPatientEncounter,
);

/**
 * @openapi
 * /doctors/me/patients/{patientId}/problems:
 *   get:
 *     tags: [Doctors]
 *     summary: List a patient's problem list
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - in: path
 *         name: patientId
 *         required: true
 *         schema: { type: string, format: uuid }
 *     responses:
 *       200:
 *         description: OK
 *       401:
 *         $ref: '#/components/responses/Unauthorized'
 */
doctorsRouter.get('/me/patients/:patientId/problems', requireRole('DOCTOR'), listPatientProblems);

/**
 * @openapi
 * /doctors/{id}:
 *   get:
 *     tags: [Doctors]
 *     summary: Get a single verified doctor's public profile
 *     description: Placed after the /me/* routes above so "me" is never matched as an :id.
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string, format: uuid }
 *     responses:
 *       200:
 *         description: OK
 *       401:
 *         $ref: '#/components/responses/Unauthorized'
 *       404:
 *         $ref: '#/components/responses/NotFound'
 */
doctorsRouter.get('/:id', requireRole('PATIENT', 'DOCTOR'), getDoctorById);
