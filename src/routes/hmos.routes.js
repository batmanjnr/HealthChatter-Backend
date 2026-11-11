import { Router } from 'express';
import { listHmos } from '../controllers/hmos.controller.js';
export const hmosRouter = Router();
/**
 * @openapi
 * /hmos:
 *   get:
 *     tags: [Hmos]
 *     summary: Search the list of HMOs patients can pick as their coverage type
 *     description: Backs the coverage-type search on the patient coverage screen. New HMOs are added by inserting rows, no client changes needed.
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - in: query
 *         name: search
 *         schema: { type: string }
 *         description: Case-insensitive substring match on the HMO name. Omit to get the full list (up to 20 results).
 *     responses:
 *       200:
 *         description: OK
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items: { $ref: '#/components/schemas/Hmo' }
 *       401:
 *         $ref: '#/components/responses/Unauthorized'
 */
hmosRouter.get('/', listHmos);
//# sourceMappingURL=hmos.routes.js.map