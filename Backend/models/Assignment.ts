import mongoose, {
    Document,
    Schema,
    Model,
    Types
} from 'mongoose';

// ─────────────────────────────────────────
// Interface
// ─────────────────────────────────────────
export interface IAssignment extends Document {
    title: string;
    subject: string;
    description: string;
    created_by: Types.ObjectId;
    deadline: Date;
    total_marks: number;
    target_department?: string;
    target_course?: string;
    target_semester?: string;

    createdAt: Date;
    updatedAt: Date;
}

// ─────────────────────────────────────────
// Schema
// ─────────────────────────────────────────
const assignmentSchema = new Schema<IAssignment>(
    {
        title: {
            type: String,
            required: true
        },

        subject: {
            type: String,
            required: true
        },

        description: {
            type: String,
            required: true
        },

        created_by: {
            type: Schema.Types.ObjectId,
            ref: 'User',
            required: true
        },

        deadline: {
            type: Date,
            required: true
        },

        total_marks: {
            type: Number,
            required: true
        },

        // ✅ ADD THESE TARGET FIELDS
        target_department: { 
            type: String, 
            default: '' 
        },
        
        target_course: { 
            type: String, 
            default: '' 
        },
        
        target_semester: { 
            type: String, 
            default: '' 
        }
    },
    {
        timestamps: true
    }
);

// ─────────────────────────────────────────
// Model
// ─────────────────────────────────────────
const Assignment: Model<IAssignment> =
    mongoose.model<IAssignment>(
        'Assignment',
        assignmentSchema
    );

export default Assignment;