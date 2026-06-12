import { Request, Response } from 'express';
import Performance from '../models/Performance';
import ExamResult from '../models/ExamResult';
import Submission from '../models/Submission';

// ─────────────────────────────────────────
// Types
// ─────────────────────────────────────────
interface GroupedData {
    [key: string]: {
        total: number;
        count: number;
        name?: string;
    };
}

// ─────────────────────────────────────────
// Helper — Group by Week
// ─────────────────────────────────────────
const groupByWeek = (results: any[]) => {
    const weeks: GroupedData = {};

    results.forEach((result) => {
        const date = new Date(
            result.submitted_at || result.createdAt
        );

        const weekStart = new Date(date);

        weekStart.setDate(
            date.getDate() - date.getDay()
        );

        const weekKey = weekStart
            .toISOString()
            .split('T')[0];

        if (!weeks[weekKey]) {
            weeks[weekKey] = {
                total: 0,
                count: 0
            };
        }

        weeks[weekKey].total += result.percentage;
        weeks[weekKey].count += 1;
    });

    return Object.entries(weeks)
        .map(([week, data]) => ({
            period: `Week of ${week}`,
            avg_percentage: parseFloat(
                (data.total / data.count).toFixed(2)
            ),
            count: data.count
        }))
        .slice(-7);
};

// ─────────────────────────────────────────
// Helper — Group by Month
// ─────────────────────────────────────────
const groupByMonth = (results: any[]) => {
    const months: GroupedData = {};

    const monthNames = [
        'January',
        'February',
        'March',
        'April',
        'May',
        'June',
        'July',
        'August',
        'September',
        'October',
        'November',
        'December'
    ];

    results.forEach((result) => {
        const date = new Date(
            result.submitted_at || result.createdAt
        );

        const monthKey = `${date.getFullYear()}-${date.getMonth()}`;

        if (!months[monthKey]) {
            months[monthKey] = {
                total: 0,
                count: 0,
                name: `${monthNames[date.getMonth()]} ${date.getFullYear()}`
            };
        }

        months[monthKey].total += result.percentage;
        months[monthKey].count += 1;
    });

    return Object.entries(months)
        .map(([key, data]) => ({
            period: data.name,
            avg_percentage: parseFloat(
                (data.total / data.count).toFixed(2)
            ),
            count: data.count
        }))
        .slice(-12);
};

// ─────────────────────────────────────────
// Helper — Group by Year
// ─────────────────────────────────────────
const groupByYear = (results: any[]) => {
    const years: GroupedData = {};

    results.forEach((result) => {
        const date = new Date(
            result.submitted_at || result.createdAt
        );

        const yearKey = date
            .getFullYear()
            .toString();

        if (!years[yearKey]) {
            years[yearKey] = {
                total: 0,
                count: 0
            };
        }

        years[yearKey].total += result.percentage;
        years[yearKey].count += 1;
    });

    return Object.entries(years).map(
        ([year, data]) => ({
            period: year,
            avg_percentage: parseFloat(
                (data.total / data.count).toFixed(2)
            ),
            count: data.count
        })
    );
};

// ─────────────────────────────────────────
// Helper — Group by Subject
// ─────────────────────────────────────────
const groupBySubject = (results: any[]) => {
    const subjects: GroupedData = {};

    results.forEach((result) => {
        const subject =
            result.exam_id?.subject || 'Unknown';

        if (!subjects[subject]) {
            subjects[subject] = {
                total: 0,
                count: 0
            };
        }

        subjects[subject].total += result.percentage;
        subjects[subject].count += 1;
    });

    return Object.entries(subjects).map(
        ([subject, data]) => ({
            subject,
            avg_percentage: parseFloat(
                (data.total / data.count).toFixed(2)
            ),
            count: data.count
        })
    );
};

// ─────────────────────────────────────────
// Get Student Performance
// ─────────────────────────────────────────
export const getStudentPerformance = async (
    req: Request,
    res: Response
): Promise<void> => {
    try {
        const { studentId } = req.params;

        const { view } = req.query;

        // Get exam results
        const examResults = await ExamResult.find({
            student_id: studentId,
            submitted_at: { $exists: true }
        }).populate(
            'exam_id',
            'title subject total_marks'
        );

        // Get assignment submissions
        const submissions = await Submission.find({
            student_id: studentId,
            status: 'accepted'
        }).populate(
            'assignment_id',
            'title subject total_marks deadline'
        );

        // Build exam performance list
        const exam_performance = examResults.map(
            (result: any) => ({
                exam_id: result.exam_id?._id,
                exam_title: result.exam_id?.title,
                subject: result.exam_id?.subject,
                marks_obtained:
                    result.total_marks_obtained,
                total_marks: result.total_marks,
                percentage: result.percentage,
                status: result.status,
                date: result.submitted_at
            })
        );

        // Build assignment performance list
        const assignment_performance = submissions.map(
            (sub: any) => ({
                assignment_id:
                    sub.assignment_id?._id,

                assignment_title:
                    sub.assignment_id?.title,

                subject:
                    sub.assignment_id?.subject,

                marks_obtained:
                    sub.marks_obtained,

                total_marks:
                    sub.assignment_id?.total_marks,

                submitted_on_time:
                    !sub.is_late,

                date: sub.submitted_at
            })
        );

        // Calculate overall percentage
        const allPercentages = examResults.map(
            (e: any) => e.percentage
        );

        const overall_percentage =
            allPercentages.length > 0
                ? allPercentages.reduce(
                      (a: number, b: number) => a + b,
                      0
                  ) / allPercentages.length
                : 0;

        // ─── Graph Data ───
        let graph_data: any = {};

        if (!view || view === 'weekly') {
            graph_data.weekly =
                groupByWeek(examResults);
        }

        if (!view || view === 'monthly') {
            graph_data.monthly =
                groupByMonth(examResults);
        }

        if (!view || view === 'yearly') {
            graph_data.yearly =
                groupByYear(examResults);
        }

        // Subject wise performance
        graph_data.by_subject =
            groupBySubject(examResults);

        // ─── Summary Stats ───
        const summary = {
            total_exams: examResults.length,

            passed_exams:
                examResults.filter(
                    (r: any) => r.status === 'pass'
                ).length,

            failed_exams:
                examResults.filter(
                    (r: any) => r.status === 'fail'
                ).length,

            total_assignments:
                submissions.length,

            on_time_submissions:
                submissions.filter(
                    (s: any) => !s.is_late
                ).length,

            late_submissions:
                submissions.filter(
                    (s: any) => s.is_late
                ).length,

            overall_percentage: parseFloat(
                overall_percentage.toFixed(2)
            )
        };

        res.status(200).json({
            success: true,
            data: {
                student_id: studentId,
                summary,
                exam_performance,
                assignment_performance,
                graph_data,

                // attendance will be fetched later
                attendance_summary: null
            }
        });

    } catch (error: any) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
};