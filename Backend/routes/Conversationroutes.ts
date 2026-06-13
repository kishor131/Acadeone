import { Router } from 'express';
import { authenticateToken } from '../middleware/authMiddleware';
import {
  getConversations,
  getConversation,
  markAsRead,
  deleteConversation,
  createConversation,
} from '../controllers/Conversationcontroller';

const router = Router();

// All routes require authentication
router.use(authenticateToken);

// ── GET all conversations for the user ──────────────────────────────────
router.get('/', getConversations);

// ── GET a specific conversation ─────────────────────────────────────────
router.get('/:conversationId', getConversation);

// ── POST create a new conversation ──────────────────────────────────────
router.post('/', createConversation);

// ── PUT mark conversation as read ───────────────────────────────────────
router.put('/:conversationId/mark-as-read', markAsRead);

// ── DELETE a conversation ──────────────────────────────────────────────
router.delete('/:conversationId', deleteConversation);

export default router;