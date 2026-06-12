import mongoose, {
    Document,
    Schema,
    Model,
    Types
} from 'mongoose';

// ─────────────────────────────────────────
// Submission Interface
// ─────────────────────────────────────────
export interface ISubmission extends Document {
    assignment_id: Types.ObjectId;
    student_id: Types.ObjectId;

    file_path: string;
    file_name: string;

    submitted_at: Date;

    is_late: boolean;

    status:
        | 'pending'
        | 'accepted'
        | 'rejected';

    marks_obtained?: number;

    feedback?: string;

    reviewed_at?: Date;

    createdAt: Date;
    updatedAt: Date;
}

// ─────────────────────────────────────────
// Submission Schema
// ─────────────────────────────────────────
const submissionSchema =
    new Schema<ISubmission>(
        {
            assignment_id: {
                type: Schema.Types.ObjectId,
                ref: 'Assignment',
                required: true
            },

            student_id: {
                type: Schema.Types.ObjectId,
                ref: 'User',
                required: true
            },

            file_path: {
                type: String,
                required: true
            },

            file_name: {
                type: String,
                required: true
            },

            submitted_at: {
                type: Date,
                default: Date.now
            },

            is_late: {
                type: Boolean,
                default: false
            },

            status: {
                type: String,
                enum: [
                    'pending',
                    'accepted',
                    'rejected'
                ],
                default: 'pending'
            },

            marks_obtained: {
                type: Number
            },

            feedback: {
                type: String
            },

            reviewed_at: {
                type: Date
            }
        },
        {
            timestamps: true
        }
    );

// ─────────────────────────────────────────
// Model
// ─────────────────────────────────────────
const Submission: Model<ISubmission> =
    mongoose.model<ISubmission>(
        'Submission',
        submissionSchema
    );

export default Submission;