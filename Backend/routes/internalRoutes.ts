import express, {
    Request,
    Response
} from 'express';

import mongoose, {
    Schema,
    Document,
    Model
} from 'mongoose';

import User from '../models/User';

const router = express.Router();

// ─────────────────────────────────────────
// Warning Interface
// ─────────────────────────────────────────
interface IWarning extends Document {
    studentId: string;
    examId: string;
    sessionId: string;

    type: string;

    severity: 'low' | 'medium' | 'high';

    detail: string;
    snapshot: string;

    trustScore: number | null;

    action: 'warning' | 'penalty';

    timestamp: number;

    createdAt: Date;
}

// ─────────────────────────────────────────
// Warning Schema
// ─────────────────────────────────────────
const warningSchema =
    new Schema<IWarning>({
        studentId: {
            type: String,
            required: true,
            index: true
        },

        examId: {
            type: String,
            required: true,
            index: true
        },

        sessionId: {
            type: String,
            required: true
        },

        type: {
            type: String,
            required: true
        },

        severity: {
            type: String,
            enum: ['low', 'medium', 'high'],
            default: 'medium'
        },

        detail: {
            type: String,
            default: ''
        },

        snapshot: {
            type: String,
            default: ''
        },

        trustScore: {
            type: Number,
            default: null
        },

        action: {
            type: String,
            enum: ['warning', 'penalty'],
            default: 'warning'
        },

        timestamp: {
            type: Number,
            required: true
        },

        createdAt: {
            type: Date,
            default: Date.now
        }
    });

// ─────────────────────────────────────────
// Warning Model
// ─────────────────────────────────────────
const Warning: Model<IWarning> =
    mongoose.models.Warning ||
    mongoose.model<IWarning>(
        'Warning',
        warningSchema
    );

// ─────────────────────────────────────────
// Exam Session Interface
// ─────────────────────────────────────────
interface IExamSession
    extends Document {
    studentId: string;
    examId: string;

    trustScore: number;

    status:
        | 'active'
        | 'force_submitted'
        | 'disqualified'
        | 'submitted';

    updatedAt: Date;
}

// ─────────────────────────────────────────
// Exam Session Schema
// ─────────────────────────────────────────
const examSessionSchema =
    new Schema<IExamSession>({
        studentId: {
            type: String,
            required: true,
            index: true
        },

        examId: {
            type: String,
            required: true,
            index: true
        },

        trustScore: {
            type: Number,
            default: 100
        },

        status: {
            type: String,
            enum: [
                'active',
                'force_submitted',
                'disqualified',
                'submitted'
            ],
            default: 'active'
        },

        updatedAt: {
            type: Date,
            default: Date.now
        }
    });

// ─────────────────────────────────────────
// Exam Session Model
// ─────────────────────────────────────────
const ExamSession:
    Model<IExamSession> =
    mongoose.models.ExamSession ||
    mongoose.model<IExamSession>(
        'ExamSession',
        examSessionSchema
    );

// ─────────────────────────────────────────
// POST /internal/flag-event
// ─────────────────────────────────────────
router.post(
    '/flag-event',
    async (
        req: Request,
        res: Response
    ): Promise<void> => {
        try {
            const {
                studentId,
                examId,
                sessionId,
                type,
                severity,
                detail,
                snapshot,
                trustScore,
                timestamp
            } = req.body;

            if (
                !studentId ||
                !examId ||
                !type
            ) {
                res.status(400).json({
                    error:
                        'Missing required fields'
                });
                return;
            }

            const PENALTY_TYPES = [
                'object_phone',
                'object_notebook',
                'object_smartwatch',
                'head_large_turn',
                'multiple_faces',
                'extra_person_detected',
                'conversation_detected',
                'face_absent',
                'no_face_detected',
                'head_frequent',
                'eye_frequent',
                'suspicious_eye_movement',
                'tab_violation',
                'fullscreen_exit'
            ];

            const WARNING_TYPES = [
                'sustained_speech',
                'head_slight_turn',
                'head_up',
                'head_down'
            ];

            const action =
                WARNING_TYPES.includes(type)
                    ? 'warning'
                    : 'penalty';

            const warning =
                await Warning.create({
                    studentId,
                    examId,
                    sessionId,

                    type,

                    severity:
                        severity || 'medium',

                    detail:
                        detail || '',

                    snapshot:
                        snapshot || '',

                    trustScore:
                        trustScore ?? null,

                    action,

                    timestamp:
                        timestamp ||
                        Date.now() / 1000
                });

            if (trustScore !== null) {
                await ExamSession.findOneAndUpdate(
                    {
                        studentId,
                        examId
                    },
                    {
                        trustScore,
                        updatedAt: new Date()
                    },
                    {
                        upsert: true,
                        new: true
                    }
                );
            }

            console.log(
                `[Flag] ${action.toUpperCase()} | ${type} | score=${trustScore} | student=${studentId}`
            );

            res.status(201).json({
                saved: true,
                warningId: warning._id
            });

        } catch (err) {
            console.error(
                '[/internal/flag-event]',
                err
            );

            res.status(500).json({
                error:
                    'Failed to save warning'
            });
        }
    }
);

// ─────────────────────────────────────────
// GET /internal/warnings/:examId
// ─────────────────────────────────────────
router.get(
    '/warnings/:examId',
    async (
        req: Request,
        res: Response
    ): Promise<void> => {
        try {
            const warnings =
                await Warning.find(
                    {
                        examId:
                            req.params.examId
                    },
                    {
                        snapshot: 0
                    }
                ).sort({
                    timestamp: 1
                });

            res.status(200).json(
                warnings
            );

        } catch (err) {
            res.status(500).json({
                error:
                    'Failed to fetch warnings'
            });
        }
    }
);

// ─────────────────────────────────────────
// GET /internal/warnings/:examId/:studentId
// ─────────────────────────────────────────
router.get(
    '/warnings/:examId/:studentId',
    async (
        req: Request,
        res: Response
    ): Promise<void> => {
        try {
            const warnings =
                await Warning.find({
                    examId:
                        req.params.examId,

                    studentId:
                        req.params.studentId
                }).sort({
                    timestamp: 1
                });

            res.status(200).json(
                warnings
            );

        } catch (err) {
            res.status(500).json({
                error:
                    'Failed to fetch warnings'
            });
        }
    }
);

// ─────────────────────────────────────────
// GET /internal/session/:examId/:studentId
// ─────────────────────────────────────────
router.get(
    '/session/:examId/:studentId',
    async (
        req: Request,
        res: Response
    ): Promise<void> => {
        try {
            const session =
                await ExamSession.findOne({
                    examId:
                        req.params.examId,

                    studentId:
                        req.params.studentId
                });

            res.status(200).json({
                trustScore:
                    session?.trustScore ??
                    100
            });

        } catch (err) {
            res.status(500).json({
                error:
                    'Failed to fetch session'
            });
        }
    }
);

// ─────────────────────────────────────────
// GET /internal/report/:examId
// ─────────────────────────────────────────
router.get(
    '/report/:examId',
    async (
        req: Request,
        res: Response
    ): Promise<void> => {
        try {
            const { examId } =
                req.params;

            const studentIds =
                await Warning.distinct(
                    'studentId',
                    { examId }
                );

            const report =
                await Promise.all(
                    studentIds.map(
                        async (
                            studentId
                        ) => {
                            const User =
                                await user.findById(
                                    studentId
                                )
                                    .select(
                                        'name email'
                                    )
                                    .lean();

                            const warnings =
                                await Warning.find(
                                    {
                                        examId,
                                        studentId
                                    },
                                    {
                                        snapshot: 0
                                    }
                                )
                                    .sort({
                                        timestamp: 1
                                    })
                                    .lean();

                            const session =
                                await ExamSession.findOne(
                                    {
                                        examId,
                                        studentId
                                    }
                                ).lean();

                            return {
                                studentId,

                                name:
                                    User?.name ||
                                    'Unknown',

                                email:
                                    User?.email ||
                                    'Unknown',

                                trustScore:
                                    session?.trustScore ??
                                    100,

                                violationCount:
                                    warnings.length,

                                violations:
                                    warnings
                            };
                        }
                    )
                );

            report.sort(
                (a, b) =>
                    a.trustScore -
                    b.trustScore
            );

            res.status(200).json(
                report
            );

        } catch (err) {
            console.error(
                '[/internal/report]',
                err
            );

            res.status(500).json({
                error:
                    'Failed to fetch report'
            });
        }
    }
);

// ─────────────────────────────────────────
// GET Snapshots
// ─────────────────────────────────────────
router.get(
    '/report/:examId/:studentId/snapshots',
    async (
        req: Request,
        res: Response
    ): Promise<void> => {
        try {
            const warnings =
                await Warning.find(
                    {
                        examId:
                            req.params.examId,

                        studentId:
                            req.params.studentId,

                        snapshot: {
                            $ne: ''
                        }
                    },
                    {
                        snapshot: 1,
                        type: 1,
                        timestamp: 1,
                        trustScore: 1
                    }
                )
                    .sort({
                        timestamp: 1
                    })
                    .lean();

            res.status(200).json(
                warnings
            );

        } catch (err) {
            res.status(500).json({
                error:
                    'Failed to fetch snapshots'
            });
        }
    }
);

// ─────────────────────────────────────────
// GET Live Students
// ─────────────────────────────────────────
router.get(
    '/live-students/:examId',
    async (
        req: Request,
        res: Response
    ): Promise<void> => {
        try {
            const { examId } =
                req.params;

            const sessions =
                await ExamSession.find({
                    examId
                }).lean();

            if (!sessions.length) {
                res.status(200).json([]);
                return;
            }

            const students =
                await Promise.all(
                    sessions.map(
                        async (
                            session
                        ) => {
                            const User =
                                await user.findById(
                                    session.studentId
                                )
                                    .select(
                                        'name email'
                                    )
                                    .lean();

                            const violationCount =
                                await Warning.countDocuments(
                                    {
                                        examId,
                                        studentId:
                                            session.studentId,

                                        action:
                                            'penalty'
                                    }
                                );

                            const latestViolation =
                                await Warning.findOne(
                                    {
                                        examId,
                                        studentId:
                                            session.studentId,

                                        action:
                                            'penalty'
                                    },
                                    {
                                        type: 1,
                                        detail: 1,
                                        timestamp: 1,
                                        snapshot: 1,
                                        trustScore: 1
                                    }
                                )
                                    .sort({
                                        timestamp:
                                            -1
                                    })
                                    .lean();

                            return {
                                studentId:
                                    session.studentId,

                                name:
                                    User?.name ||
                                    'Unknown',

                                email:
                                    User?.email ||
                                    'Unknown',

                                trustScore:
                                    session.trustScore ??
                                    100,

                                status:
                                    session.status ||
                                    'active',

                                violationCount,

                                latestViolation:
                                    latestViolation ||
                                    null
                            };
                        }
                    )
                );

            students.sort(
                (a, b) =>
                    a.trustScore -
                    b.trustScore
            );

            res.status(200).json(
                students
            );

        } catch (err) {
            console.error(
                '[/internal/live-students]',
                err
            );

            res.status(500).json({
                error:
                    'Failed to fetch live students'
            });
        }
    }
);

// ─────────────────────────────────────────
// POST Force Submit
// ─────────────────────────────────────────
router.post(
    '/force-submit/:examId/:studentId',
    async (
        req: Request,
        res: Response
    ): Promise<void> => {
        try {
            const {
                examId,
                studentId
            } = req.params;

            await ExamSession.findOneAndUpdate(
                {
                    examId,
                    studentId
                },
                {
                    status:
                        'force_submitted',

                    updatedAt:
                        new Date()
                },
                {
                    upsert: true,
                    new: true
                }
            );

            const io =
                req.app.get('io');

            const studentSockets =
                req.app.get(
                    'studentSockets'
                );

            if (
                io &&
                studentSockets
            ) {
                const socketId =
                    studentSockets.get(
                        studentId
                    );

                if (socketId) {
                    io.to(socketId).emit(
                        'exam_terminated',
                        {
                            reason:
                                'force_submit',

                            message:
                                'Your exam has been submitted by the invigilator.'
                        }
                    );

                    console.log(
                        `[Force Submit] Emitted to student=${studentId} socket=${socketId}`
                    );

                } else {
                    console.warn(
                        `[Force Submit] No socket found for student=${studentId}`
                    );
                }
            }

            res.status(200).json({
                success: true,
                action:
                    'force_submit'
            });

        } catch (err) {
            console.error(
                '[/internal/force-submit]',
                err
            );

            res.status(500).json({
                error:
                    'Failed to force submit'
            });
        }
    }
);

// ─────────────────────────────────────────
// POST Disqualify
// ─────────────────────────────────────────
router.post(
    '/disqualify/:examId/:studentId',
    async (
        req: Request,
        res: Response
    ): Promise<void> => {
        try {
            const {
                examId,
                studentId
            } = req.params;

            await ExamSession.findOneAndUpdate(
                {
                    examId,
                    studentId
                },
                {
                    status:
                        'disqualified',

                    updatedAt:
                        new Date()
                },
                {
                    upsert: true,
                    new: true
                }
            );

            const io =
                req.app.get('io');

            const studentSockets =
                req.app.get(
                    'studentSockets'
                );

            if (
                io &&
                studentSockets
            ) {
                const socketId =
                    studentSockets.get(
                        studentId
                    );

                if (socketId) {
                    io.to(socketId).emit(
                        'exam_terminated',
                        {
                            reason:
                                'disqualified',

                            message:
                                'You have been disqualified from this exam by the invigilator.'
                        }
                    );

                    console.log(
                        `[Disqualify] Emitted to student=${studentId} socket=${socketId}`
                    );

                } else {
                    console.warn(
                        `[Disqualify] No socket found for student=${studentId}`
                    );
                }
            }

            res.status(200).json({
                success: true,
                action:
                    'disqualified'
            });

        } catch (err) {
            console.error(
                '[/internal/disqualify]',
                err
            );

            res.status(500).json({
                error:
                    'Failed to disqualify student'
            });
        }
    }
);

export {
    router,
    Warning,
    ExamSession
};