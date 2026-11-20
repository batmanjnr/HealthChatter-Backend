import { Router } from 'express';
import {
  addToCollection,
  getMe,
  listCollection,
  removeFromCollection,
  updateInCollection,
  updateMe,
} from '../controllers/web.controller.js';
import { mySessions, platformStats, systemStats } from '../controllers/stats.controller.js';
import { downloadFile, listContacts, listConversations, uploadFile } from '../controllers/webExtras.controller.js';

export const webRouter = Router();

/**
 * @openapi
 * /web/me:
 *   get:
 *     tags: [Web]
 *     summary: The signed-in account, as the website uses it (any role)
 *     security: [{ bearerAuth: [] }]
 */
webRouter.get('/me', getMe);
webRouter.patch('/me', updateMe);
webRouter.get('/me/sessions', mySessions);

// Dashboard figures computed from the live database / this server.
webRouter.get('/stats/platform', platformStats);
webRouter.get('/stats/system', systemStats);

// Uploads (licences, IDs) and messaging on the shared Message table.
webRouter.post('/files', uploadFile);
webRouter.get('/files/:id', downloadFile);
webRouter.get('/conversations', listConversations);
webRouter.get('/contacts', listContacts);

/**
 * @openapi
 * /web/collections/{name}:
 *   get:
 *     tags: [Web]
 *     summary: List a website data collection (role-filtered; patients see only their own rows)
 *     security: [{ bearerAuth: [] }]
 */
webRouter.get('/collections/:name', listCollection);
webRouter.post('/collections/:name', addToCollection);
webRouter.patch('/collections/:name/:id', updateInCollection);
webRouter.delete('/collections/:name/:id', removeFromCollection);
