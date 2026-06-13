import { Response } from 'express';
import { AuthRequest } from '../middleware/authMiddleware';
import Conversation from '../models/Conversation';
import Message from '../models/Message';

// ── GET /api/conversations ─────────────────────────────────────────────
// Get all conversations for the authenticated user, sorted by most recent
export const getConversations = async (
  req: AuthRequest,
  res: Response
): Promise<void> => {
  try {
    const userId = req.user!._id;

    const conversations = await Conversation.find({
      'participants.userId': userId,
    })
      .populate('matchId', 'title imageUrl')
      .populate('participants.userId', 'name email')
      .populate('lastMessage.senderId', 'name')
      .sort({ updatedAt: -1 });

    // Format response to include receiver info and unread count for this user
    const formattedConversations = conversations.map((conv) => {
      const userParticipant = conv.participants.find(
        (p) => p.userId._id.toString() === userId.toString()
      );

      const otherParticipant = conv.participants.find(
        (p) => p.userId._id.toString() !== userId.toString()
      );

      return {
        _id: conv._id,
        matchId: conv.matchId,
        otherUser: otherParticipant?.userId || null,
        unreadCount: userParticipant?.unreadCount || 0,
        lastMessage: conv.lastMessage,
        lastReadAt: userParticipant?.lastReadAt,
        createdAt: conv.createdAt,
        updatedAt: conv.updatedAt,
      };
    });

    res.json({ success: true, data: formattedConversations });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// ── GET /api/conversations/:conversationId ─────────────────────────────
// Get a single conversation with full details
export const getConversation = async (
  req: AuthRequest,
  res: Response
): Promise<void> => {
  try {
    const { conversationId } = req.params;
    const userId = req.user!._id;

    const conversation = await Conversation.findById(conversationId)
      .populate('matchId')
      .populate('participants.userId', 'name email')
      .populate('lastMessage.senderId', 'name');

    if (!conversation) {
      res.status(404).json({ success: false, message: 'Conversation not found' });
      return;
    }

    // Verify user is a participant
    const isParticipant = conversation.participants.some(
      (p) => p.userId._id.toString() === userId.toString()
    );

    if (!isParticipant) {
      res
        .status(403)
        .json({ success: false, message: 'Not authorized to view this conversation' });
      return;
    }

    const userParticipant = conversation.participants.find(
      (p) => p.userId._id.toString() === userId.toString()
    );

    const otherParticipant = conversation.participants.find(
      (p) => p.userId._id.toString() !== userId.toString()
    );

    res.json({
      success: true,
      data: {
        _id: conversation._id,
        matchId: conversation.matchId,
        otherUser: otherParticipant?.userId || null,
        unreadCount: userParticipant?.unreadCount || 0,
        lastReadAt: userParticipant?.lastReadAt,
        lastMessage: conversation.lastMessage,
        createdAt: conversation.createdAt,
        updatedAt: conversation.updatedAt,
      },
    });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// ── PUT /api/conversations/:conversationId/mark-as-read ────────────────
// Mark all unread messages in a conversation as read
export const markAsRead = async (
  req: AuthRequest,
  res: Response
): Promise<void> => {
  try {
    const { conversationId } = req.params;
    const userId = req.user!._id;

    const conversation = await Conversation.findById(conversationId);

    if (!conversation) {
      res.status(404).json({ success: false, message: 'Conversation not found' });
      return;
    }

    // Find user's participant record
    const userParticipant = conversation.participants.find(
      (p) => p.userId.toString() === userId.toString()
    );

    if (!userParticipant) {
      res.status(403).json({ success: false, message: 'Not a participant' });
      return;
    }

    // Reset unread count and set lastReadAt
    userParticipant.unreadCount = 0;
    userParticipant.lastReadAt = new Date();

    await conversation.save();

    res.json({ success: true, data: { unreadCount: 0 } });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// ── DELETE /api/conversations/:conversationId ──────────────────────────
// Delete a conversation (or just for the user if you prefer soft delete)
export const deleteConversation = async (
  req: AuthRequest,
  res: Response
): Promise<void> => {
  try {
    const { conversationId } = req.params;
    const userId = req.user!._id;

    const conversation = await Conversation.findById(conversationId);

    if (!conversation) {
      res.status(404).json({ success: false, message: 'Conversation not found' });
      return;
    }

    // Verify user is a participant
    const isParticipant = conversation.participants.some(
      (p) => p.userId.toString() === userId.toString()
    );

    if (!isParticipant) {
      res.status(403).json({ success: false, message: 'Not authorized' });
      return;
    }

    // Option 1: Delete conversation entirely (if only 2 participants, safe to delete)
    // Option 2: Remove user from participants array (soft delete for that user)
    // Using Option 2 for better data retention:

    conversation.participants = conversation.participants.filter(
      (p) => p.userId.toString() !== userId.toString()
    );

    // If no participants left, delete conversation
    if (conversation.participants.length === 0) {
      await Conversation.findByIdAndDelete(conversationId);
    } else {
      await conversation.save();
    }

    res.json({ success: true, message: 'Conversation deleted' });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// ── POST /api/conversations ────────────────────────────────────────────
// Create a new conversation (called when first message is sent)
export const createConversation = async (
  req: AuthRequest,
  res: Response
): Promise<void> => {
  try {
    const { matchId, senderId, receiverId } = req.body;

    if (!matchId || !senderId || !receiverId) {
      res.status(400).json({
        success: false,
        message: 'matchId, senderId, and receiverId are required',
      });
      return;
    }

    // Check if conversation already exists
    let conversation = await Conversation.findOne({ matchId });

    if (conversation) {
      // Reset unread counts if conversation already exists
      conversation.participants = conversation.participants.map((p) => ({
        ...p,
        unreadCount: 0,
      }));
      await conversation.save();
      res.status(201).json({ success: true, data: conversation });
      return;
    }

    // Create new conversation
    conversation = await Conversation.create({
      matchId,
      participants: [
        { userId: senderId, unreadCount: 0 },
        { userId: receiverId, unreadCount: 0 },
      ],
    });

    await conversation.populate('participants.userId', 'name email');

    res.status(201).json({ success: true, data: conversation });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
};