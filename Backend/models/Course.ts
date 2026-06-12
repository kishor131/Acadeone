import mongoose, { Document, Schema, Model } from 'mongoose';

export interface ISubject {
  _id: mongoose.Types.ObjectId;  // Unique MongoDB ID
  name: string;                  // e.g. "Data Structures"
  code: string;                  // e.g. "DS101" (auto-generated: prefix + semester + counter)
  semester: number;              // NEW: Which semester (1-8) this subject belongs to
}

export interface ISubjectAssignment {
  subjectCode: string;           // e.g. "DS101"
  subjectName: string;           // e.g. "Data Structures"
  semester: number;              // e.g. 1 (which semester)
}

export interface IAssignedTeacher {
  teacherId: mongoose.Types.ObjectId;
  teacherName: string;
  subjectAssignments: ISubjectAssignment[];  // UPDATED: Full subject details with semester
}

export interface ICourse extends Document {
  name: string;                 // e.g. "BCA"
  code: string;                 // e.g. "BCA2026"
  department: string;           // e.g. "Computer Application"
  totalSemesters: number;       // NEW: How many semesters in this course (e.g., 4)
  subjects: ISubject[];         // Subjects with semester assignments
  assignedTeachers: IAssignedTeacher[];
  totalStudents: number;
  createdAt: Date;
  updatedAt: Date;
}

const SubjectSchema = new Schema<ISubject>(
  {
    name: { 
      type: String, 
      required: true, 
      trim: true 
    },
    code: { 
      type: String, 
      required: true, 
      trim: true, 
      uppercase: true,
      index: true 
    },
    semester: {  // NEW FIELD
      type: Number,
      required: true,
      min: 1,
      max: 8,
    },
  },
  { _id: true }  // Keep MongoDB _id for each subject
);

const SubjectAssignmentSchema = new Schema<ISubjectAssignment>(
  {
    subjectCode: { 
      type: String, 
      required: true,
      uppercase: true,
    },
    subjectName: { 
      type: String, 
      required: true,
    },
    semester: {
      type: Number,
      required: true,
      min: 1,
      max: 8,
    },
  },
  { _id: false }
);

const AssignedTeacherSchema = new Schema<IAssignedTeacher>(
  {
    teacherId: { 
      type: Schema.Types.ObjectId, 
      ref: 'User', 
      required: true 
    },
    teacherName: { 
      type: String, 
      required: true 
    },
    subjectAssignments: [SubjectAssignmentSchema],  // UPDATED: Full assignment details
  },
  { _id: false }
);

const CourseSchema = new Schema<ICourse>(
  {
    name: { 
      type: String, 
      required: true, 
      trim: true 
    },
    code: { 
      type: String, 
      required: true, 
      trim: true, 
      unique: true,
      uppercase: true,
    },
    department: { 
      type: String, 
      required: true, 
      trim: true, 
      index: true 
    },
    totalSemesters: {  // NEW FIELD
      type: Number,
      required: true,
      min: 1,
      max: 8,
      default: 4,
    },
    subjects: { 
      type: [SubjectSchema], 
      default: [] 
    },
    assignedTeachers: { 
      type: [AssignedTeacherSchema], 
      default: [] 
    },
    totalStudents: { 
      type: Number, 
      default: 0 
    },
  },
  { timestamps: true }
);

CourseSchema.index({ department: 1 });
CourseSchema.index({ code: 1 });

const Course: Model<ICourse> = mongoose.model<ICourse>('Course', CourseSchema);
export default Course;