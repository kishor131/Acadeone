import { Request, Response } from 'express';
import Exam from '../models/Exam';
import User from '../models/User';
// ─────────────────────────────────────────
// Create Exam
// ─────────────────────────────────────────
export const createExam = async (
    req: any,
    res: Response
): Promise<void> => {
    try {
        const teacherId = req.user?.id;
        const {
            title,
            subject,
            duration,
            total_marks,
            start_time,
            end_time,
            questions,
            target_department,  // ✅ ADD THIS
            target_course,      // ✅ ADD THIS
            target_semester
        } = req.body;

        const exam = new Exam({
            title,
            subject,
            created_by: teacherId,  // ← From authenticated user
            duration,
            total_marks,
            start_time,
            end_time,
            questions,
            target_department,  // ✅ ADD THIS
            target_course,      // ✅ ADD THIS
            target_semester
        });

        await exam.save();

        res.status(201).json({
            success: true,
            message: 'Exam created!',
            data: exam
        });

    } catch (error: any) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
};
// ── Active Exams (Teacher's own) ──────────────────────────────────────────────
export const getActiveExams = async (req: any, res: Response): Promise<void> => {
    try {
        const teacherId = req.user?.id;
        const now = new Date();
        const exams = await Exam.find({
            created_by: teacherId,
            start_time: { $lte: now },
            end_time: { $gte: now }
        });
        res.status(200).json({ success: true, data: exams });
    } catch (error: any) {
        res.status(500).json({ success: false, message: error.message });
    }
};

// ── Upcoming Exams (Teacher's own) ────────────────────────────────────────────
export const getUpcomingExams = async (req: any, res: Response): Promise<void> => {
    try {
        const teacherId = req.user?.id;
        const now = new Date();
        const exams = await Exam.find({
            created_by: teacherId,
            start_time: { $gt: now }
        });
        res.status(200).json({ success: true, data: exams });
    } catch (error: any) {
        res.status(500).json({ success: false, message: error.message });
    }
};

// ── Completed Exams (Teacher's own) ──────────────────────────────────────────
export const getCompletedExams = async (req: any, res: Response): Promise<void> => {
    try {
        const teacherId = req.user?.id;
        const now = new Date();
        const exams = await Exam.find({
            created_by: teacherId,
            end_time: { $lt: now }
        });
        res.status(200).json({ success: true, data: exams });
    } catch (error: any) {
        res.status(500).json({ success: false, message: error.message });
    }
};

// ─────────────────────────────────────────
// Get Teacher's Exams
// ─────────────────────────────────────────
export const getAllExams = async (
    req: any,
    res: Response
): Promise<void> => {
    try {
        const teacherId = req.user?.id;
        const exams = await Exam.find({ created_by: teacherId });

        res.status(200).json({
            success: true,
            data: exams
        });

    } catch (error: any) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
};

// ─────────────────────────────────────────
// Get Single Exam
// ─────────────────────────────────────────
export const getExamById = async (req: any, res: Response): Promise<void> => {
    try {
        const exam = await Exam.findById(req.params.id);

        if (!exam) {
            res.status(404).json({ success: false, message: 'Exam not found' });
            return;
        }

        const userRole = req.user?.role;
        const userId   = req.user?.id;

        // Teachers can only view their own exams
        if (userRole === 'teacher') {
            if (exam.created_by.toString() !== userId) {
                res.status(403).json({ success: false, message: 'Not authorized to view this exam' });
                return;
            }
        }

        // Students can only view exams targeted at their dept/course/semester
        if (userRole === 'student') {
            const user = await User.findById(userId);
            if (!user) {
                res.status(404).json({ success: false, message: 'User not found' });
                return;
            }
            if (
                exam.target_department !== user.department ||
                exam.target_course     !== user.course     ||
                exam.target_semester   !== user.semester
            ) {
                res.status(403).json({ success: false, message: 'Not authorized to view this exam' });
                return;
            }
        }

        res.status(200).json({ success: true, data: exam });

    } catch (error: any) {
        res.status(500).json({ success: false, message: error.message });
    }
};

// ─────────────────────────────────────────
// Active Exams (Teacher's only)
// ─────────────────────────────────────────
export const getActiveExamsForStudents = async (req: any, res: Response): Promise<void> => {
    try {
        const now = new Date();
        const user = await User.findById(req.user?.id);
        if (!user) { res.status(404).json({ message: 'User not found' }); return; }

        const exams = await Exam.find({
            start_time: { $lte: now },
            end_time:   { $gte: now },
            target_department: user.department,
            target_course:     user.course,
            target_semester:   user.semester,
        });

        res.status(200).json({ success: true, data: exams });
    } catch (error: any) {
        res.status(500).json({ success: false, message: error.message });
    }
};

export const getUpcomingExamsForStudents = async (req: any, res: Response): Promise<void> => {
    try {
        const now = new Date();
        const user = await User.findById(req.user?.id);
        if (!user) { res.status(404).json({ message: 'User not found' }); return; }

        const exams = await Exam.find({
            start_time: { $gt: now },
            target_department: user.department,
            target_course:     user.course,
            target_semester:   user.semester,
        });

        res.status(200).json({ success: true, data: exams });
    } catch (error: any) {
        res.status(500).json({ success: false, message: error.message });
    }
};

export const getCompletedExamsForStudents = async (req: any, res: Response): Promise<void> => {
    try {
        const now = new Date();
        const user = await User.findById(req.user?.id);
        if (!user) { res.status(404).json({ message: 'User not found' }); return; }

        const exams = await Exam.find({
            end_time: { $lt: now },
            target_department: user.department,
            target_course:     user.course,
            target_semester:   user.semester,
        });

        res.status(200).json({ success: true, data: exams });
    } catch (error: any) {
        res.status(500).json({ success: false, message: error.message });
    }
};

// ─────────────────────────────────────────
// Update Exam
// ─────────────────────────────────────────
export const updateExam = async (
    req: any,
    res: Response
): Promise<void> => {
    try {
        const exam = await Exam.findById(req.params.id);

        if (!exam) {
            res.status(404).json({
                success: false,
                message: 'Exam not found'
            });
            return;
        }

        // Check ownership
        if (exam.created_by.toString() !== req.user?.id) {
            res.status(403).json({
                success: false,
                message: 'Not authorized to update this exam'
            });
            return;
        }

        const updated = await Exam.findByIdAndUpdate(
            req.params.id,
            req.body,
            { new: true }
        );

        res.status(200).json({
            success: true,
            message: 'Exam updated!',
            data: updated
        });

    } catch (error: any) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
};

// ─────────────────────────────────────────
// Delete Exam
// ─────────────────────────────────────────
export const deleteExam = async (
    req: any,
    res: Response
): Promise<void> => {
    try {
        const exam = await Exam.findById(req.params.id);

        if (!exam) {
            res.status(404).json({
                success: false,
                message: 'Exam not found'
            });
            return;
        }

        // Check ownership
        if (exam.created_by.toString() !== req.user?.id) {
            res.status(403).json({
                success: false,
                message: 'Not authorized to delete this exam'
            });
            return;
        }

        await Exam.findByIdAndDelete(req.params.id);

        res.status(200).json({
            success: true,
            message: 'Exam deleted!'
        });

    } catch (error: any) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
};