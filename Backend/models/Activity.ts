import mongoose, { Document, Schema, Model, Types } from 'mongoose';

// ─────────────────────────────────────────
// Activity Types
// ─────────────────────────────────────────
export type ActivityAction = 
  | 'CREATED_EXAM'
  | 'UPDATED_EXAM'
  | 'DELETED_EXAM'
  | 'CREATED_ASSIGNMENT'
  | 'UPDATED_ASSIGNMENT'
  | 'DELETED_ASSIGNMENT'
  | 'GRADED_SUBMISSION'
  | 'ATTENDED_CLASS'
  | 'SUBMITTED_ASSIGNMENT'
  | 'TOOK_EXAM'
  | 'CREATED_USER'
  | 'APPROVED_USER'
  | 'REJECTED_USER'
  | 'ALLOCATED_SUBJECT';

// ─────────────────────────────────────────
// Activity Interface
// ─────────────────────────────────────────
export interface IActivity extends Document {
  userId: Types.ObjectId;
  userRole: 'student' | 'teacher' | 'admin';
  action: ActivityAction;
  description: string;
  relatedId?: Types.ObjectId; // ID of exam/assignment/etc
  relatedType?: 'exam' | 'assignment' | 'class' | 'user' | 'subject';
  metadata?: Record<string, any>;
  createdAt: Date;
  updatedAt: Date;
}

// ─────────────────────────────────────────
// Activity Schema
// ─────────────────────────────────────────
const activitySchema = new Schema<IActivity>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true
    },
    userRole: {
      type: String,
      enum: ['student', 'teacher', 'admin'],
      required: true
    },
    action: {
      type: String,
      required: true,
      index: true
    },
    description: {
      type: String,
      required: true
    },
    relatedId: {
      type: Schema.Types.ObjectId,
      default: null
    },
    relatedType: {
      type: String,
      enum: ['exam', 'assignment', 'class', 'user', 'subject'],
      default: null
    },
    metadata: {
      type: Schema.Types.Mixed,
      default: {}
    }
  },
  {
    timestamps: true
  }
);

// ─────────────────────────────────────────
// Indexes for Performance
// ─────────────────────────────────────────
activitySchema.index({ userId: 1, createdAt: -1 }); // For fetching user activities
activitySchema.index({ userRole: 1, createdAt: -1 }); // For analytics
activitySchema.index({ createdAt: -1 }); // For global activity feed

// ─────────────────────────────────────────
// Model
// ─────────────────────────────────────────
const Activity: Model<IActivity> = mongoose.model<IActivity>(
  'Activity',
  activitySchema
);

export default Activity;