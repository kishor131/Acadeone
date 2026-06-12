import express from 'express';

import {
    getStudentPerformance
} from '../controllers/performanceController';

const router = express.Router();

// ─────────────────────────────────────────
// Performance Routes
// ─────────────────────────────────────────
router.get(
    '/:studentId',
    getStudentPerformance
);

export default router;