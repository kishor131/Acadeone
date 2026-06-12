import { Server as SocketServer } from 'socket.io';
import { Server as HttpServer } from 'http';
import Message from '../Backend/models/Message';

interface SendMessagePayload {
  _id?:       string;
  room:       string;
  senderId:   string;
  receiverId: string;
  text:       string;
  imageUrl?:  string | null;
  location?:  { latitude: number; longitude: number } | null;
  createdAt:  string;
}

interface DeleteMessagePayload {
  messageId: string;
  room:      string;
}

export const initSocket = (httpServer: HttpServer): SocketServer => {
  const io = new SocketServer(httpServer, {
    cors: {
      origin:  process.env.CLIENT_URL || 'http://localhost:5173',
      methods: ['GET', 'POST'],
    },
  });

  io.on('connection', (socket) => {
    console.log(`[Socket] Connected: ${socket.id}`);

    // ── Join a chat room ───────────────────────────────────────────────
    socket.on('join_room', ({ room }: { room: string }) => {
      socket.join(room);
      console.log(`[Socket] ${socket.id} joined room: ${room}`);
    });

    // ── Send a message ─────────────────────────────────────────────────
    socket.on('send_message', async (data: SendMessagePayload) => {
      try {
        // Persist to MongoDB
        const saved = await Message.create({
          room:       data.room,
          senderId:   data.senderId,
          receiverId: data.receiverId,
          text:       data.text       || '',
          imageUrl:   data.imageUrl   || null,
          location:   data.location   || null,
        });

        // Broadcast to everyone else in the room
        socket.to(data.room).emit('receive_message', saved.toObject());

        // Echo back to sender with the saved _id
        socket.emit('receive_message', saved.toObject());
      } catch (err) {
        console.error('[Socket] send_message error:', err);
        socket.emit('error', { message: 'Failed to send message' });
      }
    });

    // ── Delete a message ───────────────────────────────────────────────
    socket.on('delete_message', async ({ messageId, room }: DeleteMessagePayload) => {
      try {
        const message = await Message.findById(messageId);
        if (!message) return;

        message.isDeleted = true;
        message.text      = 'This message was deleted';
        message.imageUrl  = null;
        message.location  = null;
        await message.save();

        io.to(room).emit('message_deleted', { messageId });
      } catch (err) {
        console.error('[Socket] delete_message error:', err);
      }
    });

    // ── Disconnect ─────────────────────────────────────────────────────
    socket.on('disconnect', () => {
      console.log(`[Socket] Disconnected: ${socket.id}`);
    });
  });

  return io;
};