import swaggerJsdoc from 'swagger-jsdoc';
const options = {
    definition: {
        openapi: '3.0.3',
        info: {
            title: 'HealthChatter Connect API',
            version: '1.0.0',
            description: 'MVP API for HealthChatter Connect — Patient and Doctor/Provider roles only. Registration and login happen through Supabase Auth on the client; every route below expects a Supabase access token as a Bearer JWT. Lab test results are read-only here; they are written by the separate Core EHR system.',
        },
        servers: [{ url: '/', description: 'Current server' }],
        tags: [
            { name: 'Auth' },
            { name: 'Patients' },
            { name: 'Doctors' },
            { name: 'Appointments' },
            { name: 'Messages' },
            { name: 'Prescriptions' },
            { name: 'Lab Tests' },
            { name: 'Hmos' },
        ],
        components: {
            securitySchemes: {
                bearerAuth: {
                    type: 'http',
                    scheme: 'bearer',
                    bearerFormat: 'JWT',
                },
            },
            schemas: {
                Error: {
                    type: 'object',
                    properties: { error: { type: 'string' } },
                },
                Role: { type: 'string', enum: ['PATIENT', 'DOCTOR'] },
                VerificationStatus: { type: 'string', enum: ['PENDING', 'VERIFIED', 'REJECTED'] },
                AppointmentStatus: {
                    type: 'string',
                    enum: ['PENDING', 'CONFIRMED', 'COMPLETED', 'CANCELLED'],
                },
                AppointmentType: { type: 'string', enum: ['IN_PERSON', 'TELEMEDICINE'] },
                LabTestStatus: { type: 'string', enum: ['ORDERED', 'IN_PROGRESS', 'COMPLETED'] },
                DoctorProfile: {
                    type: 'object',
                    properties: {
                        id: { type: 'string', format: 'uuid' },
                        userId: { type: 'string', format: 'uuid' },
                        specialty: { type: 'string' },
                        licenseNumber: { type: 'string' },
                        verificationStatus: { $ref: '#/components/schemas/VerificationStatus' },
                    },
                },
                User: {
                    type: 'object',
                    description: 'Never includes passwordHash.',
                    properties: {
                        id: { type: 'string', format: 'uuid' },
                        email: { type: 'string', format: 'email' },
                        role: { $ref: '#/components/schemas/Role' },
                        name: { type: 'string' },
                        phone: { type: 'string', nullable: true },
                        createdAt: { type: 'string', format: 'date-time' },
                        doctorProfile: {
                            allOf: [{ $ref: '#/components/schemas/DoctorProfile' }],
                            nullable: true,
                        },
                    },
                },
                CreateDoctorProfileRequest: {
                    type: 'object',
                    required: ['specialty', 'licenseNumber'],
                    properties: {
                        specialty: { type: 'string' },
                        licenseNumber: { type: 'string' },
                    },
                },
                UpdatePatientRequest: {
                    type: 'object',
                    properties: {
                        name: { type: 'string' },
                        phone: { type: 'string' },
                    },
                },
                HealthProfile: {
                    type: 'object',
                    properties: {
                        id: { type: 'string', format: 'uuid' },
                        userId: { type: 'string', format: 'uuid' },
                        dateOfBirth: { type: 'string', format: 'date', nullable: true },
                        gender: { type: 'string', enum: ['Female', 'Male', 'Prefer not to say'], nullable: true },
                        state: { type: 'string', nullable: true },
                        city: { type: 'string', nullable: true },
                        age: { type: 'integer', nullable: true },
                        genotype: { type: 'string', enum: ['AA', 'AS', 'SS', 'AC'], nullable: true },
                        bloodGroup: { type: 'string', enum: ['O+', 'A+', 'B+', 'AB+'], nullable: true },
                        conditions: { type: 'string', nullable: true },
                        coverageType: {
                            type: 'string',
                            description: "An HMO name from GET /hmos, or the literal 'Self-pay'.",
                            nullable: true,
                        },
                        policyId: { type: 'string', nullable: true },
                        updatedAt: { type: 'string', format: 'date-time' },
                    },
                },
                UpsertHealthProfileRequest: {
                    type: 'object',
                    properties: {
                        dateOfBirth: { type: 'string', format: 'date' },
                        gender: { type: 'string', enum: ['Female', 'Male', 'Prefer not to say'] },
                        state: { type: 'string' },
                        city: { type: 'string' },
                        age: { type: 'integer' },
                        genotype: { type: 'string', enum: ['AA', 'AS', 'SS', 'AC'] },
                        bloodGroup: { type: 'string', enum: ['O+', 'A+', 'B+', 'AB+'] },
                        conditions: { type: 'string' },
                        coverageType: {
                            type: 'string',
                            description: "An HMO name from GET /hmos, or the literal 'Self-pay'.",
                        },
                        policyId: { type: 'string' },
                    },
                },
                Hmo: {
                    type: 'object',
                    properties: {
                        id: { type: 'string', format: 'uuid' },
                        name: { type: 'string' },
                        createdAt: { type: 'string', format: 'date-time' },
                    },
                },
                UpdateDoctorRequest: {
                    type: 'object',
                    properties: {
                        name: { type: 'string' },
                        phone: { type: 'string' },
                        specialty: { type: 'string' },
                    },
                },
                Appointment: {
                    type: 'object',
                    properties: {
                        id: { type: 'string', format: 'uuid' },
                        patientId: { type: 'string', format: 'uuid' },
                        doctorId: { type: 'string', format: 'uuid' },
                        scheduledAt: { type: 'string', format: 'date-time' },
                        status: { $ref: '#/components/schemas/AppointmentStatus' },
                        type: { $ref: '#/components/schemas/AppointmentType' },
                        createdAt: { type: 'string', format: 'date-time' },
                    },
                },
                CreateAppointmentRequest: {
                    type: 'object',
                    required: ['doctorId', 'scheduledAt', 'type'],
                    properties: {
                        doctorId: { type: 'string', format: 'uuid' },
                        scheduledAt: { type: 'string', format: 'date-time' },
                        type: { $ref: '#/components/schemas/AppointmentType' },
                    },
                },
                Message: {
                    type: 'object',
                    properties: {
                        id: { type: 'string', format: 'uuid' },
                        senderId: { type: 'string', format: 'uuid' },
                        receiverId: { type: 'string', format: 'uuid' },
                        content: { type: 'string' },
                        sentAt: { type: 'string', format: 'date-time' },
                        readAt: { type: 'string', format: 'date-time', nullable: true },
                    },
                },
                SendMessageRequest: {
                    type: 'object',
                    required: ['receiverId', 'content'],
                    properties: {
                        receiverId: { type: 'string', format: 'uuid' },
                        content: { type: 'string', maxLength: 5000 },
                    },
                },
                Prescription: {
                    type: 'object',
                    properties: {
                        id: { type: 'string', format: 'uuid' },
                        patientId: { type: 'string', format: 'uuid' },
                        doctorId: { type: 'string', format: 'uuid' },
                        medication: { type: 'string' },
                        dosage: { type: 'string' },
                        instructions: { type: 'string' },
                        issuedAt: { type: 'string', format: 'date-time' },
                    },
                },
                CreatePrescriptionRequest: {
                    type: 'object',
                    required: ['patientId', 'medication', 'dosage', 'instructions'],
                    properties: {
                        patientId: { type: 'string', format: 'uuid' },
                        medication: { type: 'string' },
                        dosage: { type: 'string' },
                        instructions: { type: 'string' },
                    },
                },
                LabTest: {
                    type: 'object',
                    properties: {
                        id: { type: 'string', format: 'uuid' },
                        patientId: { type: 'string', format: 'uuid' },
                        doctorId: { type: 'string', format: 'uuid' },
                        testType: { type: 'string' },
                        status: { $ref: '#/components/schemas/LabTestStatus' },
                        resultUrl: { type: 'string', nullable: true },
                        createdAt: { type: 'string', format: 'date-time' },
                    },
                },
                CreateLabTestRequest: {
                    type: 'object',
                    required: ['patientId', 'testType'],
                    properties: {
                        patientId: { type: 'string', format: 'uuid' },
                        testType: { type: 'string' },
                    },
                },
                PatientDashboard: {
                    type: 'object',
                    properties: {
                        nextAppointment: {
                            nullable: true,
                            allOf: [
                                {
                                    type: 'object',
                                    properties: {
                                        id: { type: 'string', format: 'uuid' },
                                        scheduledAt: { type: 'string', format: 'date-time' },
                                        status: { $ref: '#/components/schemas/AppointmentStatus' },
                                        type: { $ref: '#/components/schemas/AppointmentType' },
                                        doctor: {
                                            type: 'object',
                                            properties: {
                                                id: { type: 'string', format: 'uuid' },
                                                name: { type: 'string' },
                                                doctorProfile: {
                                                    type: 'object',
                                                    nullable: true,
                                                    properties: { specialty: { type: 'string' } },
                                                },
                                            },
                                        },
                                    },
                                },
                            ],
                        },
                        upcomingAppointmentCount: { type: 'integer' },
                        unreadMessageCount: { type: 'integer' },
                        coverage: {
                            type: 'object',
                            nullable: true,
                            properties: {
                                coverageType: { type: 'string', nullable: true },
                                policyId: { type: 'string', nullable: true },
                            },
                        },
                    },
                },
            },
            responses: {
                Unauthorized: {
                    description: 'Missing, malformed, or expired token',
                    content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } },
                },
                Forbidden: {
                    description: 'Authenticated but not allowed to perform this action',
                    content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } },
                },
                NotFound: {
                    description: 'Resource not found',
                    content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } },
                },
                ValidationError: {
                    description: 'Request body failed validation',
                    content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } },
                },
            },
        },
    },
    apis: ['./src/routes/*.ts', './dist/routes/*.js'],
};
export const swaggerSpec = swaggerJsdoc(options);
//# sourceMappingURL=swagger.js.map