import mongoose, { Document, Schema } from 'mongoose';

export interface IClaim extends Document {
  itemId: mongoose.Types.ObjectId;
  claimerId: string;
  claimerName: string;
  claimerRole: string;
  message: string;
  status: 'Pending' | 'Approved' | 'Rejected' | 'Resolved';
  createdAt: Date;
  updatedAt: Date;
}

const ClaimSchema = new Schema<IClaim>(
  {
    itemId:      { type: Schema.Types.ObjectId, ref: 'Item', required: true },
    claimerId:   { type: String, required: true },
    claimerName: { type: String, required: true },
    claimerRole: { type: String, required: true },
    message:     { type: String, required: true, trim: true },
    status:      {
      type:    String,
      enum:    ['Pending', 'Approved', 'Rejected', 'Resolved'],
      default: 'Pending',
    },
  },
  { timestamps: true }
);

ClaimSchema.index({ claimerId: 1 });
ClaimSchema.index({ itemId: 1 });
ClaimSchema.index({ status: 1 });

export default mongoose.model<IClaim>('Claim', ClaimSchema);