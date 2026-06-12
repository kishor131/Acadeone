import mongoose, {
    Document,
    Schema,
    Model,
    Types
} from 'mongoose';

// ─────────────────────────────────────────
// Answer Interface
// ─────────────────────────────────────────
export interface IAnswer {
    question_id: Types.ObjectId;
    selected_option?: string;
    is_correct?: boolean;
    marks_obtained: number;
}

// ─────────────────────────────────────────
// Event Interface
// ─────────────────────────────────────────
export interface IEvent {
    type: 'STRIKE' | 'WARNING';
    reason: string;
    timestamp: Date;
    photo_path?: string;
}

// ─────────────────────────────────────────
// Proctoring Report Interface
// ─────────────────────────────────────────
export interface IProctoringReport {
    total_strikes: number;
    total_warnings: number;
    is_reported: boolean;
    events: IEvent[];
}

// ─────────────────────────────────────────
// Exam Result Interface
// ─────────────────────────────────────────
export interface IExamResult extends Document {
    exam_id: Types.ObjectId;
    student_id: Types.ObjectId;

    answers: IAnswer[];

    total_marks_obtained: number;
    total_marks: number;
    percentage: number;

    status?: 'pass' | 'fail';

    started_at?: Date;
    submitted_at?: Date;

    is_auto_submitted: boolean;

    proctoring_report: IProctoringReport;

    createdAt: Date;
    updatedAt: Date;
}

// ─────────────────────────────────────────
// Answer Schema
// ─────────────────────────────────────────
const answerSchema = new Schema<IAnswer>({
    question_id: {
        type: Schema.Types.ObjectId,
        required: true
    },

    selected_option: {
        type: String
    },

    is_correct: {
        type: Boolean
    },

    marks_obtained: {
        type: Number,
        default: 0
    }
});

// ─────────────────────────────────────────
// Event Schema
// ─────────────────────────────────────────
const eventSchema = new Schema<IEvent>({
    type: {
        type: String,
        enum: ['STRIKE', 'WARNING'],
        required: true
    },

    reason: {
        type: String,
        required: true
    },

    timestamp: {
        type: Date,
        required: true
    },

    photo_path: {
        type: String
    }
});

// ─────────────────────────────────────────
// Exam Result Schema
// ─────────────────────────────────────────
const examResultSchema =
    new Schema<IExamResult>(
        {
            exam_id: {
                type: Schema.Types.ObjectId,
                ref: 'Exam',
                required: true
            },

            student_id: {
                type: Schema.Types.ObjectId,
                ref: 'User',
                required: true
            },

            answers: [answerSchema],

            total_marks_obtained: {
                type: Number,
                default: 0
            },

            total_marks: {
                type: Number,
                required: true
            },

            percentage: {
                type: Number,
                default: 0
            },

            status: {
                type: String,
                enum: ['pass', 'fail']
            },

            started_at: {
                type: Date
            },

            submitted_at: {
                type: Date
            },

            is_auto_submitted: {
                type: Boolean,
                default: false
            },

            proctoring_report: {
                total_strikes: {
                    type: Number,
                    default: 0
                },

                total_warnings: {
                    type: Number,
                    default: 0
                },

                is_reported: {
                    type: Boolean,
                    default: false
                },

                events: [eventSchema]
            }
        },
        {
            timestamps: true
        }
    );

// ─────────────────────────────────────────
// Model
// ─────────────────────────────────────────
const ExamResult: Model<IExamResult> =
    mongoose.model<IExamResult>(
        'ExamResult',
        examResultSchema
    );

export default ExamResult;