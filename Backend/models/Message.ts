import mongoose, { Document, Schema } from 'mongoose';

export interface IMessage extends Document {
  room: string;
  matchId: mongoose.Types.ObjectId;
  senderId: mongoose.Types.ObjectId;
  receiverId: mongoose.Types.ObjectId;
  text: string;
  imageUrl?: string | null;
  location?: {
    latitude: number;
    longitude: number;
  } | null;
  isDeleted: boolean;
  isRead: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const MessageSchema = new Schema<IMessage>(
  {
    room: { type: String, required: true, index: true },
    matchId: { type: Schema.Types.ObjectId, ref: 'Match', required: true },
    senderId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    receiverId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    text: { type: String, default: '' },
    imageUrl: { type: String, default: null },
    location: {
      type: {
        latitude: { type: Number },
        longitude: { type: Number },
      },
      _id: false,
      default: null,
    },
    isDeleted: { type: Boolean, default: false },
    isRead: { type: Boolean, default: false },
  },
  { timestamps: true }
);

// Compound index for efficient querying
MessageSchema.index({ room: 1, createdAt: 1 });
MessageSchema.index({ matchId: 1, createdAt: 1 });

export default mongoose.model<IMessage>('Message', MessageSchema);