import { Request, Response } from 'express';
import ExamResult from '../models/ExamResult';
import Exam from '../models/Exam';

// ─────────────────────────────────────────
// Start Exam (Student)
// ─────────────────────────────────────────
export const startExam = async (
    req: Request,
    res: Response
): Promise<void> => {
    try {
        const { exam_id, student_id } = req.body;

        const exam = await Exam.findById(exam_id);

        if (!exam) {
            res.status(404).json({
                success: false,
                message: 'Exam not found'
            });
            return;
        }

        // Check if already started
        const existing = await ExamResult.findOne({
            exam_id,
            student_id
        });

        if (existing) {
            res.status(400).json({
                success: false,
                message: 'Exam already started'
            });
            return;
        }

        const result = new ExamResult({
            exam_id,
            student_id,
            total_marks: exam.total_marks,
            started_at: new Date()
        });

        await result.save();

        res.status(201).json({
            success: true,
            message: 'Exam started!',
            data: result
        });

    } catch (error: any) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
};


// ─────────────────────────────────────────
// Submit Exam (Student)
// ─────────────────────────────────────────
export const submitExam = async (
    req: Request,
    res: Response
): Promise<void> => {
    try {
        const {
            exam_id,
            student_id,
            answers,
            is_auto_submitted
        } = req.body;

        const exam = await Exam.findById(exam_id);

        if (!exam) {
            res.status(404).json({
                success: false,
                message: 'Exam not found'
            });
            return;
        }
        // In submitExam, after fetching the exam, add this:
const existingResult = await ExamResult.findOne({ exam_id, student_id });

if (!existingResult) {
    res.status(400).json({
        success: false,
        message: 'Exam not started yet'
    });
    return;
}

// Also block re-submission
if (existingResult.submitted_at) {
    res.status(400).json({
        success: false,
        message: 'Exam already submitted'
    });
    return;
}

        // Calculate marks
        let total_marks_obtained = 0;

        const processedAnswers = answers.map(
            (answer: any) => {
                const question = exam.questions.id(
                    answer.question_id
                );

                if (!question) {
                    return answer;
                }

                const is_correct =
                    question.correct_answer ===
                    answer.selected_option;

                const marks_obtained = is_correct
                    ? question.marks
                    : 0;

                total_marks_obtained +=
                    marks_obtained;

                return {
                    ...answer,
                    is_correct,
                    marks_obtained
                };
            }
        );

        const percentage =
            (total_marks_obtained /
                exam.total_marks) *
            100;

        const status =
            percentage >= 40
                ? 'pass'
                : 'fail';

        const result =
            await ExamResult.findOneAndUpdate(
                {
                    exam_id,
                    student_id
                },
                {
                    answers: processedAnswers,
                    total_marks_obtained,
                    total_marks: exam.total_marks,
                    percentage,
                    status,
                    submitted_at: new Date(),
                    is_auto_submitted:
                        is_auto_submitted || false
                },
                { new: true }
            );

        res.status(200).json({
            success: true,
            message: 'Exam submitted!',
            data: result
        });

    } catch (error: any) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
};

// ─────────────────────────────────────────
// Save Proctoring Report
// ─────────────────────────────────────────
export const saveProctoringReport = async (
    req: Request,
    res: Response
): Promise<void> => {
    try {
        const {
            exam_id,
            student_id,
            total_strikes,
            total_warnings,
            is_reported,
            events
        } = req.body;

        const result =
            await ExamResult.findOneAndUpdate(
                {
                    exam_id,
                    student_id
                },
                {
                    proctoring_report: {
                        total_strikes,
                        total_warnings,
                        is_reported,
                        events
                    }
                },
                { new: true }
            );

        res.status(200).json({
            success: true,
            message:
                'Proctoring report saved!',
            data: result
        });

    } catch (error: any) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
};

// ─────────────────────────────────────────
// Get Results by Exam (Teacher)
// ─────────────────────────────────────────
export const getResultsByExam = async (
    req: Request,
    res: Response
): Promise<void> => {
    try {
        const results =
            await ExamResult.find({
                exam_id: req.params.examId
            });

        res.status(200).json({
            success: true,
            data: results
        });

    } catch (error: any) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
};

// ─────────────────────────────────────────
// Get Results by Student
// ─────────────────────────────────────────
export const getResultsByStudent = async (
    req: Request,
    res: Response
): Promise<void> => {
    try {
        const results =
            await ExamResult.find({
                student_id:
                    req.params.studentId
            });

        res.status(200).json({
            success: true,
            data: results
        });

    } catch (error: any) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
};

// ─────────────────────────────────────────
// Get Proctoring Reports
// ─────────────────────────────────────────
export const getProctoringReports = async (
    req: Request,
    res: Response
): Promise<void> => {
    try {
        const results =
            await ExamResult.find({
                exam_id: req.params.examId
            }).select(
                'proctoring_report student_id exam_id started_at submitted_at'
            );

        res.status(200).json({
            success: true,
            data: results
        });

    } catch (error: any) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
};