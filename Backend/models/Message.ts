import mongoose, { Document, Schema } from 'mongoose';

export interface IMessage extends Document {
  room: string;
  senderId: string;
  receiverId: string;
  text: string;
  imageUrl?: string | null;
  location?: { latitude: number; longitude: number } | null;
  isDeleted: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const MessageSchema = new Schema<IMessage>(
  {
    room:       { type: String, required: true, index: true },
    senderId:   { type: String, required: true },
    receiverId: { type: String, required: true },
    text:       { type: String, default: '' },
    imageUrl:   { type: String, default: null },
    location: {
      type: {
        latitude:  { type: Number },
        longitude: { type: Number },
      },
      default: null,
    },
    isDeleted: { type: Boolean, default: false },
  },
  { timestamps: true }
);

MessageSchema.index({ room: 1, createdAt: 1 });

export default mongoose.model<IMessage>('Message', MessageSchema);