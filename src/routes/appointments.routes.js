import { Router } from 'express';
import { requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { createAppointmentSchema } from '../schemas/appointment.schema.js';
import { bookAppointment, cancelAppointment, confirmAppointment, listAppointments, } from '../controllers/appointments.controller.js';
export const appointmentsRouter = Router();
/**
 * @openapi
 * /appointments:
 *   get:
 *     tags: [Appointments]
 *     summary: List appointments for the logged-in user
 *     description: Patients see their own bookings; doctors see appointments assigned to them.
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
 */
appointmentsRouter.get('/', requireRole('PATIENT', 'DOCTOR'), listAppointments);
/**
 * @openapi
 * /appointments:
 *   post:
 *     tags: [Appointments]
 *     summary: Book an appointment with a doctor
 *     description: Only patients can book. Fails if the doctor is not yet verified, or if the doctor already has an appointment at that time.
 *     security: [{ bearerAuth: [] }]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/CreateAppointmentRequest'
 *     responses:
 *       201:
 *         description: Booked
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Appointment'
 *       400:
 *         description: Doctor not yet verified, or validation error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       401:
 *         $ref: '#/components/responses/Unauthorized'
 *       403:
 *         $ref: '#/components/responses/Forbidden'
 *       404:
 *         $ref: '#/components/responses/NotFound'
 *       409:
 *         description: Doctor already booked at that time
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
appointmentsRouter.post('/', requireRole('PATIENT'), validate(createAppointmentSchema), bookAppointment);
/**
 * @openapi
 * /appointments/{id}/confirm:
 *   patch:
 *     tags: [Appointments]
 *     summary: Confirm an appointment
 *     description: Only the assigned doctor can confirm.
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string, format: uuid }
 *     responses:
 *       200:
 *         description: Confirmed
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Appointment'
 *       401:
 *         $ref: '#/components/responses/Unauthorized'
 *       403:
 *         $ref: '#/components/responses/Forbidden'
 *       404:
 *         $ref: '#/components/responses/NotFound'
 */
appointmentsRouter.patch('/:id/confirm', requireRole('DOCTOR'), confirmAppointment);
/**
 * @openapi
 * /appointments/{id}/cancel:
 *   patch:
 *     tags: [Appointments]
 *     summary: Cancel an appointment
 *     description: The patient or the assigned doctor can cancel.
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string, format: uuid }
 *     responses:
 *       200:
 *         description: Cancelled
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Appointment'
 *       401:
 *         $ref: '#/components/responses/Unauthorized'
 *       403:
 *         $ref: '#/components/responses/Forbidden'
 *       404:
 *         $ref: '#/components/responses/NotFound'
 */
appointmentsRouter.patch('/:id/cancel', requireRole('PATIENT', 'DOCTOR'), cancelAppointment);
//# sourceMappingURL=appointments.routes.js.map