import mongoose, {
    Document,
    Schema,
    Model,
    Types
} from 'mongoose';

// ─────────────────────────────────────────
// Exam Performance Interface
// ─────────────────────────────────────────
export interface IExamPerformance {
    exam_id?: Types.ObjectId;
    exam_title?: string;

    marks_obtained?: number;
    total_marks?: number;

    percentage?: number;

    date?: Date;
}

// ─────────────────────────────────────────
// Assignment Performance Interface
// ─────────────────────────────────────────
export interface IAssignmentPerformance {
    assignment_id?: Types.ObjectId;
    assignment_title?: string;

    marks_obtained?: number;
    total_marks?: number;

    submitted_on_time?: boolean;

    date?: Date;
}

// ─────────────────────────────────────────
// Attendance Summary Interface
// ─────────────────────────────────────────
export interface IAttendanceSummary {
    total_classes: number;
    attended: number;
    percentage: number;
}

// ─────────────────────────────────────────
// Performance Interface
// ─────────────────────────────────────────
export interface IPerformance extends Document {
    student_id: Types.ObjectId;

    subject?: string;

    exam_performance: IExamPerformance[];

    assignment_performance:
        IAssignmentPerformance[];

    attendance_summary:
        IAttendanceSummary;

    overall_percentage: number;

    createdAt: Date;
    updatedAt: Date;
}

// ─────────────────────────────────────────
// Performance Schema
// ─────────────────────────────────────────
const performanceSchema =
    new Schema<IPerformance>(
        {
            student_id: {
                type: Schema.Types.ObjectId,
                ref: 'User',
                required: true
            },

            subject: {
                type: String
            },

            exam_performance: [
                {
                    exam_id: {
                        type: Schema.Types.ObjectId,
                        ref: 'Exam'
                    },

                    exam_title: {
                        type: String
                    },

                    marks_obtained: {
                        type: Number
                    },

                    total_marks: {
                        type: Number
                    },

                    percentage: {
                        type: Number
                    },

                    date: {
                        type: Date
                    }
                }
            ],

            assignment_performance: [
                {
                    assignment_id: {
                        type: Schema.Types.ObjectId,
                        ref: 'Assignment'
                    },

                    assignment_title: {
                        type: String
                    },

                    marks_obtained: {
                        type: Number
                    },

                    total_marks: {
                        type: Number
                    },

                    submitted_on_time: {
                        type: Boolean
                    },

                    date: {
                        type: Date
                    }
                }
            ],

            attendance_summary: {
                total_classes: {
                    type: Number,
                    default: 0
                },

                attended: {
                    type: Number,
                    default: 0
                },

                percentage: {
                    type: Number,
                    default: 0
                }
            },

            overall_percentage: {
                type: Number,
                default: 0
            }
        },
        {
            timestamps: true
        }
    );

// ─────────────────────────────────────────
// Model
// ─────────────────────────────────────────
const Performance: Model<IPerformance> =
    mongoose.model<IPerformance>(
        'Performance',
        performanceSchema
    );

export default Performance;