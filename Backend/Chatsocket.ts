import { Server as SocketServer, Socket } from 'socket.io';
import { Server as HttpServer } from 'http';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import Message from '../Backend/models/Message';
import Conversation from '../Backend/models/Conversation';

interface SendMessagePayload {
  room: string;
  matchId: string;
  senderId: string;
  receiverId: string;
  text: string;
  imageUrl?: string | null;
  location?: { latitude: number; longitude: number } | null;
}

interface DeleteMessagePayload {
  messageId: string;
  room: string;
}

interface SocketData {
  userId?: string;
}

export const initSocket = (httpServer: HttpServer): SocketServer => {
  const io = new SocketServer(httpServer, {
    cors: {
      origin: process.env.CLIENT_URL || 'http://localhost:5173',
      methods: ['GET', 'POST'],
      credentials: true,
    },
  });

  // ── Socket Authentication Middleware ───────────────────────────────────
  io.use((socket, next) => {
    try {
      const token = socket.handshake.auth.token;
      if (!token) {
        return next(new Error('No token provided'));
      }

      const decoded = jwt.verify(token, process.env.JWT_SECRET || 'your-secret');
      socket.data.userId = (decoded as any).id;
      next();
    } catch (err) {
      console.error('[Socket Auth] Error:', err);
      next(new Error('Authentication failed'));
    }
  });

  io.on('connection', (socket: Socket) => {
    console.log(`[Socket] Connected: ${socket.id} (User: ${socket.data.userId})`);

    // ── Join a chat room ───────────────────────────────────────────────
    socket.on('join_room', ({ room }: { room: string }) => {
      socket.join(room);
      console.log(`[Socket] ${socket.id} joined room: ${room}`);
    });

    // ── Leave a chat room ──────────────────────────────────────────────
    socket.on('leave_room', ({ room }: { room: string }) => {
      socket.leave(room);
      console.log(`[Socket] ${socket.id} left room: ${room}`);
    });

    // ── Send a message ─────────────────────────────────────────────────
    socket.on('send_message', async (data: SendMessagePayload) => {
      try {
        // Validate required fields
        const { room, matchId, senderId, receiverId, text, imageUrl, location } = data;

        if (!room || !matchId || !senderId || !receiverId) {
          socket.emit('error', { message: 'Missing required fields' });
          return;
        }

        // ✅ Verify sender matches authenticated user
        if (senderId !== socket.data.userId) {
          socket.emit('error', { message: 'Unauthorized: sender mismatch' });
          console.warn(
            `[Socket] Sender mismatch: ${senderId} !== ${socket.data.userId}`
          );
          return;
        }

        // ✅ Convert to ObjectId
        let senderOid: mongoose.Types.ObjectId;
        let receiverOid: mongoose.Types.ObjectId;
        let matchOid: mongoose.Types.ObjectId;

        try {
          senderOid = new mongoose.Types.ObjectId(senderId);
          receiverOid = new mongoose.Types.ObjectId(receiverId);
          matchOid = new mongoose.Types.ObjectId(matchId);
        } catch (err) {
          socket.emit('error', { message: 'Invalid ID format' });
          return;
        }

        // ✅ Persist message to MongoDB
        const saved = await Message.create({
          room,
          matchId: matchOid,
          senderId: senderOid,
          receiverId: receiverOid,
          text: text || '',
          imageUrl: imageUrl || null,
          location: location || null,
        });

        // Populate sender/receiver for response
        await saved.populate('senderId', 'name email');
        await saved.populate('receiverId', 'name email');

        // ✅ Create or update conversation
        let conversation = await Conversation.findOne({ matchId: matchOid });

        if (!conversation) {
          // Create new conversation
          conversation = await Conversation.create({
            matchId: matchOid,
            participants: [
              { userId: senderOid, unreadCount: 0 },
              { userId: receiverOid, unreadCount: 1 }, // Receiver has 1 unread
            ],
            lastMessage: {
              senderId: senderOid,
              text: text || '[Image]',
              timestamp: new Date(),
            },
          });
        } else {
          // Update existing conversation
          const receiverParticipant = conversation.participants.find(
            (p) => p.userId.toString() === receiverOid.toString()
          );

          if (receiverParticipant) {
            // Only increment if receiver is not currently in the room
            const receiverInRoom = io.sockets.sockets.get(
              // This is a simplified check - ideally you'd track user-to-socket mapping
              `${room}:${receiverId}`
            );

            if (!receiverInRoom) {
              receiverParticipant.unreadCount += 1;
            }
          }

          conversation.lastMessage = {
            senderId: senderOid,
            text: text || '[Image]',
            timestamp: new Date(),
          };

          conversation.updatedAt = new Date();
          await conversation.save();
        }

        // ✅ Broadcast to all users in the room
        io.to(room).emit('receive_message', saved.toObject());

        // ✅ Notify receiver of new message (real-time notification)
        io.to(socket.data.userId).emit('new_message_notification', {
          conversationId: conversation._id,
          matchId: matchOid,
          senderId: senderOid,
          senderName: saved.senderId?.name || 'Unknown',
          lastMessage: text || '[Image]',
          unreadCount: conversation.participants.find(
            (p) => p.userId.toString() === receiverOid.toString()
          )?.unreadCount,
        });

        // ✅ Update unread count for receiver globally
        io.emit('unread_count_updated', {
          userId: receiverId,
          totalUnread: await getTotalUnreadCount(receiverOid),
        });

        console.log(`[Socket] Message saved to room ${room}:`, saved._id);
      } catch (err) {
        console.error('[Socket] send_message error:', err);
        socket.emit('error', { message: 'Failed to send message' });
      }
    });

    // ── Delete a message ───────────────────────────────────────────────
    socket.on('delete_message', async ({ messageId, room }: DeleteMessagePayload) => {
      try {
        // Validate messageId
        let messageOid: mongoose.Types.ObjectId;
        try {
          messageOid = new mongoose.Types.ObjectId(messageId);
        } catch (err) {
          socket.emit('error', { message: 'Invalid message ID' });
          return;
        }

        const message = await Message.findById(messageOid);
        if (!message) {
          socket.emit('error', { message: 'Message not found' });
          return;
        }

        // ✅ Verify deleter is the sender
        if (message.senderId.toString() !== socket.data.userId) {
          socket.emit('error', { message: 'You can only delete your own messages' });
          console.warn(`[Socket] Delete unauthorized: ${socket.data.userId}`);
          return;
        }

        // Soft delete
        message.isDeleted = true;
        message.text = 'This message was deleted';
        message.imageUrl = null;
        message.location = null;
        await message.save();

        // ✅ Notify all users in room
        io.to(room).emit('message_deleted', { messageId });

        console.log(`[Socket] Message deleted: ${messageId}`);
      } catch (err) {
        console.error('[Socket] delete_message error:', err);
        socket.emit('error', { message: 'Failed to delete message' });
      }
    });

    // ── User is typing (optional, for future "typing..." indicator) ──────
    socket.on('user_typing', ({ room, userName }: { room: string; userName: string }) => {
      socket.to(room).emit('user_typing', { userName });
    });

    socket.on('user_stop_typing', ({ room }: { room: string }) => {
      socket.to(room).emit('user_stop_typing');
    });

    // ── Disconnect ─────────────────────────────────────────────────────
    socket.on('disconnect', () => {
      console.log(`[Socket] Disconnected: ${socket.id}`);
    });
  });

  return io;
};

// ── Helper function to get total unread count for a user ────────────────
async function getTotalUnreadCount(userId: mongoose.Types.ObjectId): Promise<number> {
  try {
    const conversations = await Conversation.find({
      'participants.userId': userId,
    });

    return conversations.reduce((total, conv) => {
      const userParticipant = conv.participants.find(
        (p) => p.userId.toString() === userId.toString()
      );
      return total + (userParticipant?.unreadCount || 0);
    }, 0);
  } catch (err) {
    console.error('Error calculating unread count:', err);
    return 0;
  }
}