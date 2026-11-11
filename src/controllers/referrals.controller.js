import { prisma } from '../lib/prisma.js';
import { ApiError } from '../utils/ApiError.js';
const userSelect = { id: true, name: true };
export const createReferral = async (req, res) => {
    const { patientId, toDoctorId, toSpecialty, toFacility, reason } = req.body;
    const patient = await prisma.user.findUnique({ where: { id: patientId } });
    if (!patient || patient.role !== 'PATIENT') {
        throw new ApiError(404, 'Patient not found');
    }
    const referral = await prisma.referral.create({
        data: {
            patientId,
            fromDoctorId: req.user.id,
            toDoctorId: toDoctorId ?? null,
            toSpecialty,
            toFacility,
            reason,
        },
    });
    res.status(201).json(referral);
};
// Patients see referrals concerning them; doctors see what they sent and
// what was sent to them within the platform.
export const listReferrals = async (req, res) => {
    const { id, role } = req.user;
    const referrals = await prisma.referral.findMany({
        where: role === 'PATIENT'
            ? { patientId: id }
            : { OR: [{ fromDoctorId: id }, { toDoctorId: id }] },
        orderBy: { createdAt: 'desc' },
        include: {
            patient: { select: userSelect },
            fromDoctor: { select: userSelect },
            toDoctor: { select: userSelect },
        },
    });
    res.json(referrals);
};
//# sourceMappingURL=referrals.controller.js.map