import mongoose, { Document, Schema } from 'mongoose';

export interface IConversation extends Document {
  matchId: mongoose.Types.ObjectId;
  participants: {
    userId: mongoose.Types.ObjectId;
    unreadCount: number;
    lastReadAt?: Date;
  }[];
  lastMessage?: {
    senderId: mongoose.Types.ObjectId;
    text: string;
    timestamp: Date;
  };
  createdAt: Date;
  updatedAt: Date;
}

const ConversationSchema = new Schema<IConversation>(
  {
    matchId: {
      type: Schema.Types.ObjectId,
      ref: 'Match',
      required: true,
      unique: true,
      index: true,
    },
    participants: [
      {
        userId: {
          type: Schema.Types.ObjectId,
          ref: 'User',
          required: true,
        },
        unreadCount: {
          type: Number,
          default: 0,
        },
        lastReadAt: {
          type: Date,
          default: null,
        },
        _id: false,
      },
    ],
    lastMessage: {
      senderId: Schema.Types.ObjectId,
      text: String,
      timestamp: Date,
      _id: false,
    },
  },
  { timestamps: true }
);

// Index for efficient queries
ConversationSchema.index({ 'participants.userId': 1, updatedAt: -1 });

export default mongoose.model<IConversation>('Conversation', ConversationSchema);