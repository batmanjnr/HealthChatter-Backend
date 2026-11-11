import { Router } from 'express';
import { getCurrentUser } from '../controllers/auth.controller.js';
export const authRouter = Router();
/**
 * @openapi
 * /auth/me:
 *   get:
 *     tags: [Auth]
 *     summary: Get the logged-in user's profile
 *     description: Registration and login happen through Supabase Auth directly on the client. This endpoint provisions (on first call) and returns the matching local user record.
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
 *         description: Token is valid but has no PATIENT/DOCTOR role in user_metadata
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
authRouter.get('/me', getCurrentUser);
//# sourceMappingURL=auth.routes.js.map