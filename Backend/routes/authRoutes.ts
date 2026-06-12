import express from 'express';
import {
    sendOTPEmail,
    verifyOTPAndRegister,
    loginUser,
    approveTeacher,
    rejectTeacher,
    getPendingTeachers,
    getUserProfile,
    updateUserProfile,
    setupFirstAdmin,
    // ── NEW ──
    getAllUsers,
    adminUpdateUser,
    adminDeleteUser,
} from '../controllers/authController';
import { authenticateToken } from '../middleware/authMiddleware';
import { getUserDetails } from '../controllers/authController';
const router = express.Router();

// ─────────────────────────────────────────
// Public Auth Routes
// ─────────────────────────────────────────
router.post('/send-otp',            sendOTPEmail);
router.post('/verify-otp-register', verifyOTPAndRegister);
router.post('/login',               loginUser);
router.post('/setup-admin',         setupFirstAdmin);

// ─────────────────────────────────────────
// Authenticated User Routes
// ─────────────────────────────────────────
router.get('/profile',  authenticateToken, getUserProfile);
router.put('/profile',  authenticateToken, updateUserProfile);

// ─────────────────────────────────────────
// Admin: Teacher Approval
// ─────────────────────────────────────────
router.get('/pending-teachers',              authenticateToken, getPendingTeachers);
router.put('/approve-teacher/:teacherId',    authenticateToken, approveTeacher);
router.put('/reject-teacher/:teacherId',     authenticateToken, rejectTeacher);

// ─────────────────────────────────────────
// Admin: User Management
// ─────────────────────────────────────────
router.get('/users',              authenticateToken, getAllUsers);
router.put('/users/:userId',      authenticateToken, adminUpdateUser);
router.delete('/users/:userId',   authenticateToken, adminDeleteUser);
router.get('/user-details/:id', authenticateToken, getUserDetails);
export default router;