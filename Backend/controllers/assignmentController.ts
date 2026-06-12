import { Request, Response } from 'express';
import Assignment from '../models/Assignment';
import Submission from '../models/Submission';
import User from '../models/User';

// ─────────────────────────────────────────
// Create Assignment (Teacher) - FIXED
// ─────────────────────────────────────────
export const createAssignment = async (
    req: Request,
    res: Response
): Promise<void> => {
    try {
        const {
            title,
            subject,
            description,
            created_by,
            deadline,
            total_marks,
            target_department,  // ✅ ADD THIS
            target_course,      // ✅ ADD THIS
            target_semester     // ✅ ADD THIS
        } = req.body;

        const assignment = new Assignment({
            title,
            subject,
            description,
            created_by,
            deadline,
            total_marks,
            target_department,  // ✅ ADD THIS
            target_course,      // ✅ ADD THIS
            target_semester     // ✅ ADD THIS
        });

        await assignment.save();

        res.status(201).json({
            success: true,
            message: 'Assignment created!',
            data: assignment
        });

    } catch (error: any) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
};

// ─────────────────────────────────────────
// Get All Assignments (For Teacher's Dashboard)
// ─────────────────────────────────────────
export const getAllAssignments = async (
    req: Request,
    res: Response
): Promise<void> => {
    try {
        const assignments = await Assignment.find();

        res.status(200).json({
            success: true,
            data: assignments
        });

    } catch (error: any) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
};

// ─────────────────────────────────────────
// Get Single Assignment
// ─────────────────────────────────────────
export const getAssignmentById = async (
    req: Request,
    res: Response
): Promise<void> => {
    try {
        const assignment = await Assignment.findById(req.params.id);

        if (!assignment) {
            res.status(404).json({
                success: false,
                message: 'Assignment not found'
            });
            return;
        }

        res.status(200).json({
            success: true,
            data: assignment
        });

    } catch (error: any) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
};

// ─────────────────────────────────────────
// Active Assignments (Student View) - NEW
// ─────────────────────────────────────────
export const getActiveAssignmentsForStudents = async (req: any, res: Response): Promise<void> => {
    try {
        const now = new Date();
        const user = await User.findById(req.user?.id);
        if (!user) { 
            res.status(404).json({ message: 'User not found' }); 
            return; 
        }

        const assignments = await Assignment.find({
            deadline: { $gte: now },
            target_department: user.department,
            target_course: user.course,
            target_semester: user.semester,
        });

        res.status(200).json({ success: true, data: assignments });
    } catch (error: any) {
        res.status(500).json({ success: false, message: error.message });
    }
};

// ─────────────────────────────────────────
// Completed Assignments (Student View) - NEW
// ─────────────────────────────────────────
export const getCompletedAssignmentsForStudents = async (req: any, res: Response): Promise<void> => {
    try {
        const now = new Date();
        const user = await User.findById(req.user?.id);
        if (!user) { 
            res.status(404).json({ message: 'User not found' }); 
            return; 
        }

        const assignments = await Assignment.find({
            deadline: { $lt: now },
            target_department: user.department,
            target_course: user.course,
            target_semester: user.semester,
        });

        res.status(200).json({ success: true, data: assignments });
    } catch (error: any) {
        res.status(500).json({ success: false, message: error.message });
    }
};

// ─────────────────────────────────────────
// Update Assignment (Teacher)
// ─────────────────────────────────────────
export const updateAssignment = async (
    req: Request,
    res: Response
): Promise<void> => {
    try {
        const assignment = await Assignment.findByIdAndUpdate(
            req.params.id,
            req.body,
            { new: true }
        );

        if (!assignment) {
            res.status(404).json({
                success: false,
                message: 'Assignment not found'
            });
            return;
        }

        res.status(200).json({
            success: true,
            message: 'Assignment updated!',
            data: assignment
        });

    } catch (error: any) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
};

// ─────────────────────────────────────────
// Delete Assignment (Teacher)
// ─────────────────────────────────────────
export const deleteAssignment = async (
    req: Request,
    res: Response
): Promise<void> => {
    try {
        const assignment = await Assignment.findByIdAndDelete(req.params.id);

        if (!assignment) {
            res.status(404).json({
                success: false,
                message: 'Assignment not found'
            });
            return;
        }

        res.status(200).json({
            success: true,
            message: 'Assignment deleted!'
        });

    } catch (error: any) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
};

// ─────────────────────────────────────────
// Submit Assignment (Student)
// ─────────────────────────────────────────
export const submitAssignment = async (
    req: Request,
    res: Response
): Promise<void> => {
    try {
        const { assignment_id, student_id } = req.body;

        const assignment = await Assignment.findById(assignment_id);

        if (!assignment) {
            res.status(404).json({
                success: false,
                message: 'Assignment not found'
            });
            return;
        }

        // Check if already submitted
        const existing = await Submission.findOne({
            assignment_id,
            student_id
        });

        if (existing) {
            res.status(400).json({
                success: false,
                message: 'Already submitted'
            });
            return;
        }

        // Check if late
        const now = new Date();
        const is_late = now > assignment.deadline;

        const file = req.file as Express.Multer.File;

        const submission = new Submission({
            assignment_id,
            student_id,
            file_path: file.path,
            file_name: file.originalname,
            submitted_at: now,
            is_late
        });

        await submission.save();

        res.status(201).json({
            success: true,
            message: is_late
                ? 'Assignment submitted late!'
                : 'Assignment submitted!',
            data: submission
        });

    } catch (error: any) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
};

// ─────────────────────────────────────────
// Get All Submissions (Teacher)
// ─────────────────────────────────────────
export const getSubmissions = async (
    req: Request,
    res: Response
): Promise<void> => {
    try {
        const submissions = await Submission.find({
            assignment_id: req.params.id
        }).populate('student_id', 'name email');

        res.status(200).json({
            success: true,
            data: submissions
        });

    } catch (error: any) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
};

// ─────────────────────────────────────────
// Get Submissions by Student
// ─────────────────────────────────────────
export const getMySubmissions = async (req: Request, res: Response): Promise<void> => {
    try {
        // 🔍 Step 1: See what ID is coming in
        console.log('Querying submissions for assignment_id:', req.params.id);
        console.log('Type:', typeof req.params.id);

        const submissions = await Submission.find({
            assignment_id: req.params.id
        }).populate('student_id', 'name email');

        // 🔍 Step 2: See what came back
        console.log('Submissions found:', submissions.length);

        // 🔍 Step 3: Dump ALL submissions in DB regardless of filter
        const all = await Submission.find({});
        console.log('ALL submissions in DB:', JSON.stringify(all, null, 2));

        res.status(200).json({ success: true, data: submissions });

    } catch (error: any) {
        res.status(500).json({ success: false, message: error.message });
    }
};

// ─────────────────────────────────────────
// Review Submission (Teacher)
// ─────────────────────────────────────────
export const reviewSubmission = async (
    req: Request,
    res: Response
): Promise<void> => {
    try {
        const {
            status,
            marks_obtained,
            feedback
        } = req.body;

        const submission = await Submission.findByIdAndUpdate(
            req.params.id,
            {
                status,
                marks_obtained,
                feedback,
                reviewed_at: new Date()
            },
            { new: true }
        );

        if (!submission) {
            res.status(404).json({
                success: false,
                message: 'Submission not found'
            });
            return;
        }

        res.status(200).json({
            success: true,
            message: 'Submission reviewed!',
            data: submission
        });

    } catch (error: any) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
};