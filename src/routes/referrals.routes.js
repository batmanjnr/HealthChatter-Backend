import { Router } from 'express';
import { requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { createReferralSchema } from '../schemas/referral.schema.js';
import { createReferral, listReferrals } from '../controllers/referrals.controller.js';
export const referralsRouter = Router();
/**
 * @openapi
 * /referrals:
 *   get:
 *     tags: [Referrals]
 *     summary: List referrals for the logged-in user
 *     description: Patients see referrals concerning them; doctors see referrals they sent and (for in-platform referrals) received.
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       200:
 *         description: OK
 *       401:
 *         $ref: '#/components/responses/Unauthorized'
 */
referralsRouter.get('/', requireRole('PATIENT', 'DOCTOR'), listReferrals);
/**
 * @openapi
 * /referrals:
 *   post:
 *     tags: [Referrals]
 *     summary: Refer a patient to another specialty/facility
 *     description: Only doctors can create referrals. toDoctorId is optional — omit it for a referral to an external facility not on the platform.
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       201:
 *         description: Created
 *       400:
 *         $ref: '#/components/responses/ValidationError'
 *       401:
 *         $ref: '#/components/responses/Unauthorized'
 *       403:
 *         $ref: '#/components/responses/Forbidden'
 *       404:
 *         $ref: '#/components/responses/NotFound'
 */
referralsRouter.post('/', requireRole('DOCTOR'), validate(createReferralSchema), createReferral);
//# sourceMappingURL=referrals.routes.js.map