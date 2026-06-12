import express, {
    Request,
    Response,
    NextFunction
} from 'express';

import multer, {
    FileFilterCallback
} from 'multer';

import path from 'path';

import {
    createAssignment,
    getAllAssignments,
    getAssignmentById,
    updateAssignment,
    deleteAssignment,
    submitAssignment,
    getSubmissions,
    reviewSubmission,
    getMySubmissions,
    getCompletedAssignmentsForStudents,
    getActiveAssignmentsForStudents
} from '../controllers/assignmentController';

import { authenticateToken } from '../middleware/authMiddleware'; // ✅ Your auth middleware

const router = express.Router();

// ─────────────────────────────────────────
// Multer Setup
// ─────────────────────────────────────────
const storage = multer.diskStorage({
    destination: (
        req: Request,
        file: Express.Multer.File,
        cb
    ) => {
        cb(null, 'uploads/');
    },

    filename: (
        req: Request,
        file: Express.Multer.File,
        cb
    ) => {
        cb(
            null,
            `${Date.now()}-${file.originalname}`
        );
    }
});

// ─────────────────────────────────────────
// File Filter
// ─────────────────────────────────────────
const fileFilter = (
    req: Request,
    file: Express.Multer.File,
    cb: FileFilterCallback
): void => {
    const allowedTypes = [
        '.pdf',
        '.doc',
        '.docx'
    ];

    const ext = path
        .extname(file.originalname)
        .toLowerCase();

    if (allowedTypes.includes(ext)) {
        cb(null, true);
    } else {
        cb(
            new Error(
                'Only PDF and Word documents are allowed!'
            )
        );
    }
};

// ─────────────────────────────────────────
// Upload Middleware
// ─────────────────────────────────────────
const upload = multer({
    storage,
    fileFilter
});

// ─────────────────────────────────────────
// STUDENT ROUTES (MUST COME FIRST - before /:id)
// ─────────────────────────────────────────

// ✅ Get active assignments for student (filtered by department/course/semester)
router.get(
    '/student/active',
    authenticateToken,
    getActiveAssignmentsForStudents
);

// ✅ Get completed assignments for student (filtered by department/course/semester)
router.get(
    '/student/completed',
    authenticateToken,
    getCompletedAssignmentsForStudents
);

// ✅ Submit assignment (student)
router.post(
    '/submit',
    authenticateToken,
    upload.single('file'),
    submitAssignment
);

// ─────────────────────────────────────────
// TEACHER ROUTES
// ─────────────────────────────────────────

// Create assignment (teacher)
router.post(
    '/create',
    authenticateToken,
    createAssignment
);

// Get all assignments (teacher dashboard)
router.get(
    '/',
    authenticateToken,
    getAllAssignments
);

// Get my submissions (student - by student ID)
router.get(
    '/my-submissions/:studentId',
    authenticateToken,
    getMySubmissions
);

// Get submissions for an assignment (teacher)
router.get(
    '/submissions/:id',
    authenticateToken,
    getSubmissions
);

// Get single assignment
router.get(
    '/:id',
    authenticateToken,
    getAssignmentById
);

// Review/grade submission (teacher)
router.put(
    '/review/:id',
    authenticateToken,
    reviewSubmission
);
// Update assignment (teacher)
router.put(
    '/:id',
    authenticateToken,
    updateAssignment
);



// Delete assignment (teacher)
router.delete(
    '/:id',
    authenticateToken,
    deleteAssignment
);

export default router;