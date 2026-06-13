import mongoose, { Document, Schema } from 'mongoose';

export interface IMatch {
  itemId: mongoose.Types.ObjectId;
  score: number;
}

export interface IItem extends Document {
  title: string;
  category: string;
  description: string;
  date: string;
  location: string;
  type: 'Lost' | 'Found';
  status: 'Pending' | 'Approved' | 'Rejected' | 'Matched' | 'Claimed' | 'Resolved' | 'Disputed';
  reporterId: string;
  reporterName: string;
  reporterRole: string;
  imageUrl?: string;
  imagePublicId?: string;
   imageFilename?: string; 
  embedding?: number[]; 
  matches: IMatch[];
  createdAt: Date;
  updatedAt: Date;
}

const MatchSchema = new Schema<IMatch>({
  itemId: { type: Schema.Types.ObjectId, ref: 'Item', required: true },
  score:  { type: Number, required: true },
  reporterEmail: { type: String, default: null },
reporterStudentId: { type: String, default: null },
reporterTeacherId: { type: String, default: null },
reporterDepartment: { type: String, default: null },
reporterCourse: { type: String, default: null },
reporterSemester: { type: Number, default: null },
reporterDesignation: { type: String, default: null },
});

const ItemSchema = new Schema<IItem>(
  {
    title:        { type: String, required: true, trim: true },
    category:     { type: String, required: true, trim: true },
    description:  { type: String, default: '', trim: true },
    date:         { type: String, required: true },
    location:     { type: String, required: true, trim: true },
    type:         { type: String, enum: ['Lost', 'Found'], required: true },
    status:       {
      type:    String,
      enum:    ['Pending', 'Approved', 'Rejected', 'Matched', 'Claimed', 'Resolved', 'Disputed'],
      default: 'Pending',
    },
    reporterId:   { type: String, required: true },
    reporterName: { type: String, required: true },
    reporterRole: { type: String, required: true },
    imageUrl:     { type: String, default: null },
    imagePublicId:{ type: String, default: null },
    imageFilename:{ type: String, default: null }, 
    embedding:    { type: [Number], default: [] },
    matches:      { type: [MatchSchema], default: [] },
  },
  { timestamps: true }
);

// Index for fast reporter lookups
ItemSchema.index({ reporterId: 1 });
ItemSchema.index({ type: 1, status: 1 });

export default mongoose.model<IItem>('Item', ItemSchema);