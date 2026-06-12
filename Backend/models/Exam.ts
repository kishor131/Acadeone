import mongoose, {
    Document,
    Schema,
    Model,
    Types
} from 'mongoose';

// ─────────────────────────────────────────
// Option Interface
// ─────────────────────────────────────────
export interface IOption {
    option_id: string;
    option_text: string;
}

// ─────────────────────────────────────────
// Question Interface
// ─────────────────────────────────────────
export interface IQuestion extends Document {
    question_text: string;
    options: IOption[];
    correct_answer: string;
    marks: number;
}

// ─────────────────────────────────────────
// Exam Interface
// ─────────────────────────────────────────
export interface IExam extends Document {
    title: string;
    subject: string;
    created_by: Types.ObjectId;

    duration: number;
    total_marks: number;

    start_time: Date;
    end_time: Date;

    status: 'upcoming' | 'active' | 'completed';

    questions: Types.DocumentArray<IQuestion>;

    createdAt: Date;
    updatedAt: Date;
    target_department?: string;
    target_course?: string;
    target_semester?: string;
}

// ─────────────────────────────────────────
// Option Schema
// ─────────────────────────────────────────
const optionSchema = new Schema<IOption>({
    option_id: {
        type: String,
        required: true
    },

    option_text: {
        type: String,
        required: true
    }
});

// ─────────────────────────────────────────
// Question Schema
// ─────────────────────────────────────────
const questionSchema = new Schema<IQuestion>({
    question_text: {
        type: String,
        required: true
    },

    options: [optionSchema],

    correct_answer: {
        type: String,
        required: true
    },

    marks: {
        type: Number,
        required: true
    }
});

// ─────────────────────────────────────────
// Exam Schema
// ─────────────────────────────────────────
const examSchema = new Schema<IExam>(
    {
        title: {
            type: String,
            required: true
        },

        subject: {
            type: String,
            required: true
        },

        created_by: {
            type: Schema.Types.ObjectId,
            ref: 'User',
            required: true
        },

        duration: {
            type: Number,
            required: true
        },

        total_marks: {
            type: Number,
            required: true
        },

        start_time: {
            type: Date,
            required: true
        },

        end_time: {
            type: Date,
            required: true
        },
        // In examSchema, add:
        target_department: { type: String, default: '' },
        target_course:     { type: String, default: '' },
        target_semester:   { type: String, default: '' },

        status: {
            type: String,
            enum: [
                'upcoming',
                'active',
                'completed'
            ],
            default: 'upcoming'
        },

        questions: [questionSchema]
    },
    {
        timestamps: true
    }
);

// ─────────────────────────────────────────
// Model
// ─────────────────────────────────────────
const Exam: Model<IExam> =
    mongoose.model<IExam>(
        'Exam',
        examSchema
    );

export default Exam;