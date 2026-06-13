import { Response } from 'express';
import { AuthRequest } from '../middleware/authMiddleware';
import Message from '../models/Message';
import { uploadToCloudinary } from '../Cloudinary';

// ── GET /api/messages/:roomId ──────────────────────────────────────────────
export const getMessages = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { roomId } = req.params;
    const messages = await Message.find({ room: roomId })
      .populate('senderId', 'name email')
      .populate('receiverId', 'name email')
      .sort({ createdAt: 1 });
    
    res.json({ success: true, data: messages });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// ── POST /api/messages ─────────────────────────────────────────────────────
// Body: { room, matchId, senderId, receiverId, text, location? }
// File: image (optional, multipart)
export const sendMessage = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { room, matchId, senderId, receiverId, text, location } = req.body;

    if (!room || !matchId || !senderId || !receiverId) {
      res.status(400).json({
        success: false,
        message: 'room, matchId, senderId, and receiverId are required',
      });
      return;
    }

    let imageUrl: string | null = null;
    if (req.file) {
      const { url } = await uploadToCloudinary(req.file.buffer, 'lost-and-found/chat');
      imageUrl = url;
    }

    // Parse location if it's a string
    const parsedLocation =
      typeof location === 'string' ? JSON.parse(location) : location || null;

    const message = await Message.create({
      room,
      matchId,
      senderId,
      receiverId,
      text: text || '',
      imageUrl,
      location: parsedLocation,
    });

    // Populate sender/receiver for response
    await message.populate('senderId', 'name email');
    await message.populate('receiverId', 'name email');

    res.status(201).json({ success: true, data: message });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// ── PUT /api/messages/:id/delete ───────────────────────────────────────────
// Soft delete — sets isDeleted flag, clears content
export const softDeleteMessage = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const messageId = req.params.id;
    const userId = req.user!._id; // Use authenticated user

    const message = await Message.findById(messageId);

    if (!message) {
      res.status(404).json({ success: false, message: 'Message not found' });
      return;
    }

    // Only the sender can delete their own message
    if (message.senderId.toString() !== userId.toString()) {
      res.status(403).json({
        success: false,
        message: 'You can only delete your own messages',
      });
      return;
    }

    message.isDeleted = true;
    message.text = 'This message was deleted';
    message.imageUrl = null;
    message.location = null;

    await message.save();

    res.json({ success: true, data: message });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// ── POST /api/upload ───────────────────────────────────────────────────────
// Generic image upload — returns { imageUrl }
export const uploadImage = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.file) {
      res.status(400).json({ success: false, message: 'No image file provided' });
      return;
    }

    const { url } = await uploadToCloudinary(req.file.buffer, 'lost-and-found/chat');
    res.json({ success: true, imageUrl: url });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
};