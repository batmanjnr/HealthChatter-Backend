import { prisma } from '../lib/prisma.js';
import { ApiError } from '../utils/ApiError.js';
export const createPrescription = async (req, res) => {
    const { patientId, medication, dosage, instructions } = req.body;
    const patient = await prisma.user.findUnique({ where: { id: patientId } });
    if (!patient || patient.role !== 'PATIENT') {
        throw new ApiError(404, 'Patient not found');
    }
    const prescription = await prisma.prescription.create({
        data: {
            patientId,
            doctorId: req.user.id,
            medication,
            dosage,
            instructions,
        },
    });
    res.status(201).json(prescription);
};
export const listPrescriptions = async (req, res) => {
    const { id, role } = req.user;
    const prescriptions = await prisma.prescription.findMany({
        where: role === 'PATIENT' ? { patientId: id } : { doctorId: id },
        orderBy: { issuedAt: 'desc' },
        include: {
            patient: { select: { id: true, name: true } },
            doctor: { select: { id: true, name: true, doctorProfile: { select: { specialty: true } } } },
        },
    });
    res.json(prescriptions);
};
//# sourceMappingURL=prescriptions.controller.js.map