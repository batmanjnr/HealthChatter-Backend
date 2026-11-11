import 'dotenv/config';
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
app.use(cors());
app.use(express.json());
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
//# sourceMappingURL=index.js.map