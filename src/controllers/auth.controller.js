import { prisma } from '../lib/prisma.js';
export const getCurrentUser = async (req, res) => {
    const user = await prisma.user.findUniqueOrThrow({
        where: { id: req.user.id },
        include: { doctorProfile: true },
    });
    res.json(user);
};
//# sourceMappingURL=auth.controller.js.map