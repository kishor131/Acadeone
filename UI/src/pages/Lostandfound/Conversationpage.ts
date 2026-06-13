import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import api from '../../services/api';
import { motion, AnimatePresence } from 'framer-motion';
import { toast } from 'sonner';
import {
  MessageCircle,
  Trash2,
  Search,
  ArrowRight,
  Clock,
  Mail,
} from 'lucide-react';

interface Conversation {
  _id: string;
  matchId: {
    _id: string;
    title: string;
    imageUrl?: string;
  };
  otherUser: {
    _id: string;
    name: string;
    email: string;
  };
  unreadCount: number;
  lastMessage?: {
    senderId: string;
    text: string;
    timestamp: string;
  };
  lastReadAt?: string;
  createdAt: string;
  updatedAt: string;
}

const ConversationsPage: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [filter, setFilter] = useState<'all' | 'unread'>('all');

  useEffect(() => {
    if (!user?._id) {
      navigate('/login');
      return;
    }

    fetchConversations();
  }, [user?._id, navigate]);

  const fetchConversations = async () => {
    try {
      setLoading(true);
      const res = await api.get('/conversations');
      setConversations(res.data.data || []);
    } catch (err) {
      console.error('Failed to fetch conversations:', err);
      toast.error('Failed to load conversations');
    } finally {
      setLoading(false);
    }
  };

  const markAsRead = async (conversationId: string) => {
    try {
      await api.put(`/conversations/${conversationId}/mark-as-read`);

      setConversations((prev) =>
        prev.map((conv) =>
          conv._id === conversationId
            ? { ...conv, unreadCount: 0, lastReadAt: new Date().toISOString() }
            : conv
        )
      );
    } catch (err) {
      console.error('Failed to mark as read:', err);
    }
  };

  const deleteConversation = async (conversationId: string) => {
    if (!window.confirm('Delete this conversation?')) return;

    try {
      await api.delete(`/conversations/${conversationId}`);
      setConversations((prev) =>
        prev.filter((conv) => conv._id !== conversationId)
      );
      toast.success('Conversation deleted');
    } catch (err) {
      console.error('Failed to delete conversation:', err);
      toast.error('Failed to delete conversation');
    }
  };

  const handleOpenChat = async (conversation: Conversation) => {
    if (conversation.unreadCount > 0) {
      await markAsRead(conversation._id);
    }

    const roomId = `match_${conversation.matchId._id}`;
    const chatParams = new URLSearchParams({
      room: roomId,
      matchId: conversation.matchId._id,
      receiverId: conversation.otherUser._id,
      receiverName: conversation.otherUser.name,
    });

    navigate(`/lost-and-found/chat?${chatParams.toString()}`);
  };

  const filteredConversations = conversations
    .filter((conv) => {
      if (filter === 'unread') return conv.unreadCount > 0;
      return true;
    })
    .filter((conv) =>
      conv.otherUser.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      conv.matchId.title.toLowerCase().includes(searchTerm.toLowerCase())
    );

  const formatTime = (iso: string) => {
    const date = new Date(iso);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMins < 1) return 'Now';
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    if (diffDays < 7) return `${diffDays}d ago`;
    return date.toLocaleDateString();
  };

  const totalUnread = conversations.reduce((sum, conv) => sum + conv.unreadCount, 0);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500 mx-auto mb-4" />
          <p className="text-gray-600">Loading conversations...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 py-8 px-4">
      <div className="max-w-4xl mx-auto">
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-8"
        >
          <div className="flex items-center justify-between mb-6">
            <div>
              <h1 className="text-3xl font-bold text-gray-900 flex items-center gap-2">
                <MessageCircle className="w-8 h-8 text-blue-600" />
                Messages
              </h1>
              <p className="text-gray-600 text-sm mt-1">
                {totalUnread > 0 ? (
                  <>
                    <span className="font-semibold text-blue-600">{totalUnread}</span> unread
                  </>
                ) : (
                  'No unread messages'
                )}
              </p>
            </div>
            <button
              onClick={() => navigate('/lost-and-found/matches')}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-medium transition-colors flex items-center gap-2"
            >
              <ArrowRight className="w-4 h-4" />
              Back to Matches
            </button>
          </div>

          <div className="flex gap-3">
            <div className="flex-1 relative">
              <Search className="absolute left-3 top-3 w-5 h-5 text-gray-400" />
              <input
                type="text"
                placeholder="Search conversations..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <select
              value={filter}
              onChange={(e) => setFilter(e.target.value as 'all' | 'unread')}
              className="px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="all">All</option>
              <option value="unread">Unread</option>
            </select>
          </div>
        </motion.div>

        {filteredConversations.length === 0 ? (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="bg-white rounded-lg shadow p-8 text-center"
          >
            <Mail className="w-12 h-12 text-gray-300 mx-auto mb-4" />
            <p className="text-gray-600 text-lg">
              {conversations.length === 0
                ? 'No conversations yet. Start by matching items!'
                : 'No conversations match your search.'}
            </p>
          </motion.div>
        ) : (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="space-y-3"
          >
            <AnimatePresence>
              {filteredConversations.map((conversation) => (
                <motion.div
                  key={conversation._id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  className={`bg-white rounded-lg shadow hover:shadow-md transition-shadow cursor-pointer overflow-hidden ${
                    conversation.unreadCount > 0 ? 'border-l-4 border-blue-500' : ''
                  }`}
                >
                  <div
                    onClick={() => handleOpenChat(conversation)}
                    className="p-4 flex items-center gap-4"
                  >
                    <div className="flex-shrink-0">
                      <div className="w-14 h-14 rounded-full bg-gradient-to-br from-blue-500 to-blue-600 flex items-center justify-center text-white font-semibold text-sm shadow">
                        {conversation.otherUser.name
                          .split(' ')
                          .map((n) => n[0])
                          .join('')
                          .toUpperCase()
                          .slice(0, 2)}
                      </div>
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-baseline justify-between mb-1">
                        <h3 className="font-semibold text-gray-900 truncate">
                          {conversation.otherUser.name}
                        </h3>
                        <span className="text-xs text-gray-500 ml-2 flex-shrink-0 flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          {formatTime(conversation.updatedAt)}
                        </span>
                      </div>
                      <p className="text-xs text-gray-500 mb-2">
                        Item: {conversation.matchId.title}
                      </p>
                      <p className="text-sm text-gray-600 truncate">
                        {conversation.lastMessage?.text || 'No messages yet'}
                      </p>
                    </div>

                    {conversation.unreadCount > 0 && (
                      <div className="flex-shrink-0">
                        <div className="w-7 h-7 rounded-full bg-blue-500 text-white flex items-center justify-center text-xs font-semibold">
                          {conversation.unreadCount > 99 ? '99+' : conversation.unreadCount}
                        </div>
                      </div>
                    )}
                  </div>

                  <div
                    className="px-4 py-3 bg-gray-50 border-t border-gray-100 flex justify-end gap-2"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      onClick={() => deleteConversation(conversation._id)}
                      className="p-2 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                      title="Delete conversation"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>
          </motion.div>
        )}
      </div>
    </div>
  );
};

export default ConversationsPage;