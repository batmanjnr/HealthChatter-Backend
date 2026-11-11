import { prisma } from '../lib/prisma.js';
import { ApiError } from '../utils/ApiError.js';
const SELF_PAY = 'Self-pay';
export const getMe = async (req, res) => {
    const user = await prisma.user.findUniqueOrThrow({ where: { id: req.user.id } });
    res.json(user);
};
export const updateMe = async (req, res) => {
    const { name, phone } = req.body;
    const user = await prisma.user.update({
        where: { id: req.user.id },
        data: {
            ...(name !== undefined ? { name } : {}),
            ...(phone !== undefined ? { phone } : {}),
        },
    });
    res.json(user);
};
export const getMyHealthProfile = async (req, res) => {
    const profile = await prisma.healthProfile.findUnique({ where: { userId: req.user.id } });
    res.json(profile);
};
export const upsertMyHealthProfile = async (req, res) => {
    const { dateOfBirth, ...rest } = req.body;
    if (rest.coverageType !== undefined && rest.coverageType !== SELF_PAY) {
        const hmo = await prisma.hmo.findUnique({ where: { name: rest.coverageType } });
        if (!hmo) {
            throw new ApiError(400, `Unknown HMO "${rest.coverageType}". Pick one from GET /hmos or use "${SELF_PAY}".`);
        }
    }
    const data = Object.fromEntries(Object.entries({ ...rest, dateOfBirth: dateOfBirth ? new Date(dateOfBirth) : undefined }).filter(([, value]) => value !== undefined));
    const profile = await prisma.healthProfile.upsert({
        where: { userId: req.user.id },
        update: data,
        create: { userId: req.user.id, ...data },
    });
    res.json(profile);
};
export const getMyAppointments = async (req, res) => {
    const appointments = await prisma.appointment.findMany({
        where: { patientId: req.user.id },
        orderBy: { scheduledAt: 'desc' },
        include: { doctor: { select: { id: true, name: true, doctorProfile: { select: { specialty: true } } } } },
    });
    res.json(appointments);
};
export const getMyPrescriptions = async (req, res) => {
    const prescriptions = await prisma.prescription.findMany({
        where: { patientId: req.user.id },
        orderBy: { issuedAt: 'desc' },
        include: { doctor: { select: { id: true, name: true, doctorProfile: { select: { specialty: true } } } } },
    });
    res.json(prescriptions);
};
export const getMyMessages = async (req, res) => {
    const messages = await prisma.message.findMany({
        where: { OR: [{ senderId: req.user.id }, { receiverId: req.user.id }] },
        orderBy: { sentAt: 'desc' },
        include: {
            sender: { select: { id: true, name: true } },
            receiver: { select: { id: true, name: true } },
        },
    });
    res.json(messages);
};
export const getMyDashboard = async (req, res) => {
    const patientId = req.user.id;
    const upcomingWhere = {
        patientId,
        status: { in: ['PENDING', 'CONFIRMED'] },
        scheduledAt: { gte: new Date() },
    };
    const [nextAppointment, upcomingAppointmentCount, unreadMessageCount, healthProfile] = await Promise.all([
        prisma.appointment.findFirst({
            where: upcomingWhere,
            orderBy: { scheduledAt: 'asc' },
            include: {
                doctor: {
                    select: { id: true, name: true, doctorProfile: { select: { specialty: true } } },
                },
            },
        }),
        prisma.appointment.count({ where: upcomingWhere }),
        prisma.message.count({ where: { receiverId: patientId, readAt: null } }),
        prisma.healthProfile.findUnique({
            where: { userId: patientId },
            select: { coverageType: true, policyId: true },
        }),
    ]);
    res.json({
        nextAppointment,
        upcomingAppointmentCount,
        unreadMessageCount,
        coverage: healthProfile,
    });
};
//# sourceMappingURL=patients.controller.js.map