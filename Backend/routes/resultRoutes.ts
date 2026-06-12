import express, {
    Request,
    Response
} from 'express';

import ExamResult from '../models/ExamResult';

import {
    startExam,
    submitExam,
    saveProctoringReport,
    getResultsByExam,
    getResultsByStudent,
    getProctoringReports
} from '../controllers/resultController';

const router = express.Router();

// ─────────────────────────────────────────
// Result Routes
// ─────────────────────────────────────────
router.post(
    '/start',
    startExam
);

router.post(
    '/submit',
    submitExam
);

router.post(
    '/proctoring',
    saveProctoringReport
);

router.get(
    '/exam/:examId',
    getResultsByExam
);

router.get(
    '/student/:studentId',
    getResultsByStudent
);

router.get(
    '/proctoring/:examId',
    getProctoringReports
);

// ─────────────────────────────────────────
// GET /api/results/exam/:examId
// All results for an exam
// ─────────────────────────────────────────
router.get(
    '/exam/:examId',
    async (
        req: Request,
        res: Response
    ): Promise<void> => {
        try {
            const results =
                await ExamResult.find({
                    exam_id:
                        req.params.examId
                })
                    .populate(
                        'student_id',
                        'name email'
                    )
                    .lean();

            res.status(200).json({
                data: results
            });

        } catch (err) {
            res.status(500).json({
                message:
                    'Failed to fetch results'
            });
        }
    }
);

export default router;