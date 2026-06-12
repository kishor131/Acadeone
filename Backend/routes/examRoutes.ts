import { Router } from 'express';
import {
    createExam,
    getAllExams,
    getExamById,
    getActiveExams,
    getUpcomingExams,
    getCompletedExams,
    updateExam,
    deleteExam,
    getActiveExamsForStudents,  
    getUpcomingExamsForStudents,
    getCompletedExamsForStudents, 
} from '../controllers/examController';
import { authenticateToken } from '../middleware/authMiddleware';

const router = Router();

// ═════════════════════════════════════════════════════════════════════
// ALL EXAM ROUTES (require authentication)
// ═════════════════════════════════════════════════════════════════════

// ── Create Exam (Teacher) ─────────────────────────────────────────────
router.post('/create', authenticateToken, createExam);

// ── Get All Exams ────────────────────────────────────────────────────
router.get('/', authenticateToken, getAllExams);

// ── Get Active Exams (Teacher) ───────────────────────────────────────
router.get('/active', authenticateToken, getActiveExams);

// ── Get Upcoming Exams (Teacher) ─────────────────────────────────────
router.get('/upcoming', authenticateToken, getUpcomingExams);

// ── Get Completed Exams (Teacher) ───────────────────────────────────
router.get('/completed', authenticateToken, getCompletedExams);

// ── Get Single Exam by ID ────────────────────────────────────────────
router.get('/:id', authenticateToken, getExamById);

// ── Update Exam (Teacher) ────────────────────────────────────────────
router.put('/:id', authenticateToken, updateExam);

// ── Delete Exam (Teacher) ────────────────────────────────────────────
router.delete('/:id', authenticateToken, deleteExam);

// ── Student Exam Routes ──────────────────────────────────────────────

// Get active exams for student
router.get('/student/active', authenticateToken, getActiveExamsForStudents);

// Get upcoming exams for student
router.get('/student/upcoming', authenticateToken, getUpcomingExamsForStudents);

// Get completed exams for student
router.get('/student/completed', authenticateToken, getCompletedExamsForStudents);

export default router;