import Activity, { ActivityAction } from '../Backend/models/Activity';
import { Types } from 'mongoose';

// ─────────────────────────────────────────
// Activity Logging Service
// ─────────────────────────────────────────
export const logActivity = async ({
  userId,
  userRole,
  action,
  description,
  relatedId,
  relatedType,
  metadata = {}
}: {
  userId: Types.ObjectId | string;
  userRole: 'student' | 'teacher' | 'admin';
  action: ActivityAction;
  description: string;
  relatedId?: Types.ObjectId | string;
  relatedType?: 'exam' | 'assignment' | 'class' | 'user' | 'subject';
  metadata?: Record<string, any>;
}) => {
  try {
    const activity = await Activity.create({
      userId: new Types.ObjectId(userId),
      userRole,
      action,
      description,
      relatedId: relatedId ? new Types.ObjectId(relatedId as string) : undefined,
      relatedType,
      metadata
    });

    console.log(`✅ Activity logged: ${action} by ${userRole}`);
    return activity;
  } catch (error) {
    console.error('❌ Error logging activity:', error);
    // Don't throw - activity logging should never break the main flow
    return null;
  }
};

// ─────────────────────────────────────────
// Fetch User Activities
// ─────────────────────────────────────────
export const getUserActivities = async (
  userId: Types.ObjectId | string,
  limit: number = 10,
  skip: number = 0
) => {
  try {
    const activities = await Activity.find({ userId })
      .sort({ createdAt: -1 })
      .limit(limit)
      .skip(skip)
      .lean();

    return activities;
  } catch (error) {
    console.error('❌ Error fetching activities:', error);
    return [];
  }
};

// ─────────────────────────────────────────
// Get Dashboard Stats (for overview page)
// ─────────────────────────────────────────
export const getTeacherDashboardStats = async (teacherId: Types.ObjectId | string) => {
  try {
    // Count active exams created by this teacher
    const Exam = require('../models/Exam').default;
    const activeExams = await Exam.countDocuments({
      created_by: teacherId,
      status: 'active'
    });

    // Count subjects this teacher teaches
    // (Assuming subjects are stored in User model as an array)
    const User = require('../models/User').default;
    const teacher = await User.findById(teacherId).select('subjects');
    const subjectCount = teacher?.subjects?.length || 0;

    return {
      activeExams,
      subjectCount
    };
  } catch (error) {
    console.error('❌ Error fetching dashboard stats:', error);
    return { activeExams: 0, subjectCount: 0 };
  }
};

// ─────────────────────────────────────────
// Get Student Dashboard Stats
// ─────────────────────────────────────────
export const getStudentDashboardStats = async (studentId: Types.ObjectId | string) => {
  try {
    const Exam = require('../models/Exam').default;
    const Assignment = require('../models/Assignment').default;

    // Count exams attended
    const examsAttended = await Activity.countDocuments({
      userId: studentId,
      action: 'TOOK_EXAM'
    });

    // Count assignments submitted
    const assignmentsSubmitted = await Activity.countDocuments({
      userId: studentId,
      action: 'SUBMITTED_ASSIGNMENT'
    });

    return {
      examsAttended,
      assignmentsSubmitted
    };
  } catch (error) {
    console.error('❌ Error fetching student stats:', error);
    return { examsAttended: 0, assignmentsSubmitted: 0 };
  }
};