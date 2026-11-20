import 'dotenv/config';
import compression from 'compression';
import cors from 'cors';
import express from 'express';
import swaggerUi from 'swagger-ui-express';
import { swaggerSpec } from './lib/swagger.js';
import { authenticate } from './middleware/auth.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { authRouter } from './routes/auth.routes.js';
import { patientsRouter } from './routes/patients.routes.js';
import { doctorsRouter } from './routes/doctors.routes.js';
import { appointmentsRouter } from './routes/appointments.routes.js';
import { messagesRouter } from './routes/messages.routes.js';
import { prescriptionsRouter } from './routes/prescriptions.routes.js';
import { labTestsRouter } from './routes/labtests.routes.js';
import { hmosRouter } from './routes/hmos.routes.js';
import { referralsRouter } from './routes/referrals.routes.js';

const app = express();

// Express auto-generates an ETag per response body and returns 304 when a
// client's If-None-Match matches it. fetch() treats 304 as a failed
// response (response.ok is false, body is empty) — apiFetch() on the
// client was throwing on every one of these, silently falling back to
// stale cached data instead of the real, fresh response. The app already
// does its own offline caching (see cachedGet in lib/api.js), so we don't
// want HTTP-level caching fighting it.
app.set('etag', false);

app.use(cors());
app.use(express.json());
app.use((_req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});
// Gzip every response — JSON compresses ~70-85%, which matters far more
// than server-side query time for a client on a slow connection (e.g.
// 200kbps): a 20KB response is a full second of transfer time at that
// speed before compression, ~150-200ms after.
app.use(compression());

// TEMP: request timing log — remove once we're done diagnosing latency.
app.use((req, res, next) => {
  const start = process.hrtime.bigint();
  res.on('finish', () => {
    const ms = Number(process.hrtime.bigint() - start) / 1e6;
    console.log(`[TIMING] ${req.method} ${req.originalUrl} -> ${res.statusCode} in ${ms.toFixed(1)}ms`);
  });
  next();
});

app.get('/health', (_req, res) => {
  res.json({ status: 'ok' });
});

app.get('/docs.json', (_req, res) => {
  res.json(swaggerSpec);
});
app.use('/docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));

// Every route below requires a valid Supabase-issued JWT. An audit-log
// middleware (who accessed what, when) can be inserted here once
// req.user is populated.
app.use(authenticate);

app.use('/auth', authRouter);
app.use('/patients', patientsRouter);
app.use('/doctors', doctorsRouter);
app.use('/appointments', appointmentsRouter);
app.use('/messages', messagesRouter);
app.use('/prescriptions', prescriptionsRouter);
app.use('/lab-tests', labTestsRouter);
app.use('/hmos', hmosRouter);
app.use('/referrals', referralsRouter);

app.use(notFoundHandler);
app.use(errorHandler);

const PORT = process.env.PORT ?? 4000;

app.listen(PORT, () => {
  console.log(`HealthChatter Connect API listening on port ${PORT}`);
});
