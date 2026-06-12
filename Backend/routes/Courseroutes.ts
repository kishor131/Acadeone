import { Router } from 'express';
import { authenticateToken } from '../middleware/authMiddleware';
import {
  getCourses,
  getDepartments,
  getCourseById,
  createCourse,
  updateCourse,
  deleteCourse,
  assignTeacher,
  removeTeacher,
} from '../controllers/Coursecontroller';

const router = Router();

// ── Public (used by registration page) ────────────────────────────────────
router.get('/',             getCourses);
router.get('/departments',  getDepartments);
router.get('/:id',          getCourseById);
// GET /courses/public — no auth needed, used on registration page

// ── Admin only ─────────────────────────────────────────────────────────────
router.post('/',                                    authenticateToken, createCourse);
router.put('/:id',                                  authenticateToken, updateCourse);
router.delete('/:id',                               authenticateToken, deleteCourse);
router.post('/:id/assign-teacher',                  authenticateToken, assignTeacher);
router.delete('/:id/assign-teacher/:teacherId',     authenticateToken, removeTeacher);

export default router;