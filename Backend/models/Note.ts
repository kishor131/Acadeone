// backend/models/Note.ts
import mongoose, { Document, Schema, Model } from 'mongoose';

export interface INote extends Document {
  title: string;
  description?: string;
  subject: string;           // subject name, e.g. "Data Structures"
  department: string;
  course: string;            // e.g. "BCA"
  semester: string;          // e.g. "Semester 3"
  file_name: string;
  file_path: string;         // relative path stored by multer, e.g. "uploads/notes/file.pdf"
  file_type: string;         // mimetype
  file_size: number;         // bytes
  uploaded_by: mongoose.Types.ObjectId;   // ref User (teacher)
  teacher_name: string;
  createdAt: Date;
  updatedAt: Date;
}

const NoteSchema = new Schema<INote>(
  {
    title: { type: String, required: true, trim: true },
    description: { type: String, trim: true, default: '' },
    subject: { type: String, required: true, trim: true, index: true },
    department: { type: String, required: true, trim: true, index: true },
    course: { type: String, required: true, trim: true, index: true },
    semester: { type: String, required: true, trim: true, index: true },
    file_name: { type: String, required: true },
    file_path: { type: String, required: true },
    file_type: { type: String, required: true },
    file_size: { type: Number, required: true },
    uploaded_by: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    teacher_name: { type: String, required: true },
  },
  { timestamps: true }
);

NoteSchema.index({ department: 1, course: 1, semester: 1, subject: 1 });

const Note: Model<INote> = mongoose.model<INote>('Note', NoteSchema);
export default Note;