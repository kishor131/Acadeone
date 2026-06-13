import React, { useState, useEffect } from 'react';
import api from '../../services/api';
import { toast } from 'sonner';
import { motion, AnimatePresence } from 'framer-motion';
import { X, MessageCircle, Trash2, CheckCircle, XCircle } from 'lucide-react';
import { useAuth } from "../../context/useAuth";
import { getItems } from "../../services/api";
import { useNavigate } from 'react-router-dom';

interface IMatch {
  itemId: string;
  score: number;
  _id?: string;
}

interface IMatchedItem {
  _id: string;
  title: string;
  category: string;
  description: string;
  date: string;
  location: string;
  type: 'Lost' | 'Found';
  status: string;
  reporterName: string;
  reporterId: string;
  imageUrl?: string;
  matches: IMatch[];
}

interface UserDetails {
  _id: string;
  name: string;
  role: 'student' | 'teacher';
}

// ── Utility: Generate consistent room ID from match data ────────────────
const generateRoomId = (userId: string, matchId: string): string => {
  // Create a consistent room ID by sorting user IDs
  // Format: "match_{matchId}" for simplicity
  return `match_${matchId}`;
};

export default function MatchesPage() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [matchedItems, setMatchedItems] = useState<Array<any>>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filterType, setFilterType] = useState<'all' | 'lost' | 'found'>('all');

  const [selectedMatch, setSelectedMatch] = useState<any | null>(null);
  const [selectedUser, setSelectedUser] = useState<UserDetails | null>(null);

  useEffect(() => {
    if (!user?._id) return;

    const fetchMatches = async () => {
      try {
        setLoading(true);
        setError(null);

        const res = await getItems(user._id);
        const userItems = res.data.data || [];

        const allMatches: Array<any> = [];

        userItems.forEach((item: any) => {
          if (item.matches && item.matches.length > 0) {
            item.matches.forEach((match: any) => {
              if (match.itemId) {
                allMatches.push({
                  ...match.itemId,
                  matchScore: match.score,
                  sourceItem: {
                    _id: item._id,
                    title: item.title,
                    type: item.type,
                  },
                });
              }
            });
          }
        });

        setMatchedItems(allMatches);
      } catch (err: any) {
        console.error(err);
        setError("Failed to load matches");
      } finally {
        setLoading(false);
      }
    };

    fetchMatches();
  }, [user?._id]);

  const handleViewDetails = (matchedItem: any) => {
    setSelectedMatch(matchedItem);
    
    const userDetails: UserDetails = {
      _id: matchedItem.reporterId,
      name: matchedItem.reporterName || 'Unknown',
      role: matchedItem.reporterRole || 'student',
    };
    
    setSelectedUser(userDetails);
  };

  // ── Start Chat with proper room ID, matchId, and receiver info ────────
  const handleStartChat = (matchedItem: any) => {
    if (!user?._id || !matchedItem?._id || !matchedItem?.reporterId) {
      toast.error('Missing information to start chat');
      return;
    }

    // Generate room ID
    const roomId = generateRoomId(user._id, matchedItem._id);

    // Navigate with all required params
    const chatParams = new URLSearchParams({
      room: roomId,
      matchId: matchedItem._id,
      receiverId: matchedItem.reporterId,
      receiverName: matchedItem.reporterName || 'Unknown',
    });

    navigate(`/lost-and-found/chat?${chatParams.toString()}`);
  };

  const handleReceived = async (matchedItem: any) => {
    if (!matchedItem?._id || !user?._id || !matchedItem?.sourceItem?._id) return;
    
    try {
      await api.post('/claims', {
        itemId: matchedItem._id,
        claimerId: user._id,
        claimerName: user.name,
        claimerRole: user.role,
        message: `Claimed item: ${matchedItem.title}`,
      });

      toast.success('Item claimed! Admin has been notified.');
      setSelectedMatch(null);

      const res = await getItems(user._id);
      const userItems = res.data.data || [];

      const allMatches: Array<any> = [];
      userItems.forEach((item: any) => {
        if (item.matches && item.matches.length > 0) {
          item.matches.forEach((match: any) => {
            if (match.itemId) {
              allMatches.push({
                ...match.itemId,
                matchScore: match.score,
                sourceItem: {
                  _id: item._id,
                  title: item.title,
                  type: item.type,
                },
              });
            }
          });
        }
      });

      setMatchedItems(allMatches);
    } catch (err) {
      console.error(err);
      toast.error('Failed to claim item');
    }
  };

  const handleNotMine = async (matchedItem: any) => {
    if (!matchedItem?._id || !matchedItem?.sourceItem?._id) return;

    try {
      await api.put(`/items/${matchedItem.sourceItem._id}`, {
        status: 'Approved',
      });

      toast.success('Match removed from your list');
      setSelectedMatch(null);
      setMatchedItems(matchedItems.filter((m) => m._id !== matchedItem._id));
    } catch (err) {
      console.error(err);
      toast.error('Failed to remove match');
    }
  };

  const handleRemoveMatch = async (matchedItemId: string) => {
    try {
      await api.put(`/items/${matchedItemId}`, {
        status: 'Approved',
      });

      toast.success('Match removed from your list');
      setMatchedItems(matchedItems.filter((m) => m._id !== matchedItemId));
    } catch (err) {
      console.error(err);
      toast.error('Failed to remove match');
    }
  };

  const filteredMatches = matchedItems.filter(item => {
    if (filterType === 'lost') return item.sourceItem?.type === 'Lost';
    if (filterType === 'found') return item.sourceItem?.type === 'Found';
    return true;
  });

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500 mx-auto mb-4" />
          <p className="text-gray-600">Loading matches...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gray-50 py-8 px-4">
        <div className="max-w-6xl mx-auto">
          <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded-lg">
            <h3 className="font-bold">Error Loading Matches</h3>
            <p>{error}</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 py-8 px-4">
      <div className="max-w-6xl mx-auto">
        <div className="mb-6 flex gap-3 flex-wrap">
          <button
            onClick={() => setFilterType('all')}
            className={`px-4 py-2 rounded-lg font-medium transition-colors ${
              filterType === 'all' 
                ? 'bg-blue-500 text-white' 
                : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
            }`}
          >
            All Matches ({matchedItems.length})
          </button>
          <button
            onClick={() => setFilterType('lost')}
            className={`px-4 py-2 rounded-lg font-medium transition-colors ${
              filterType === 'lost' 
                ? 'bg-red-500 text-white' 
                : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
            }`}
          >
            My Lost Items ({matchedItems.filter(m => m.sourceItem?.type === 'Lost').length})
          </button>
          <button
            onClick={() => setFilterType('found')}
            className={`px-4 py-2 rounded-lg font-medium transition-colors ${
              filterType === 'found' 
                ? 'bg-green-500 text-white' 
                : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
            }`}
          >
            My Found Items ({matchedItems.filter(m => m.sourceItem?.type === 'Found').length})
          </button>
        </div>

        <div>
          <h2 className="text-2xl font-bold mb-6">
            {filterType === 'all' && 'All Matches'}
            {filterType === 'lost' && 'My Lost Items - Matches'}
            {filterType === 'found' && 'My Found Items - Matches'}
          </h2>

          {filteredMatches.length === 0 ? (
            <div className="bg-white rounded-lg shadow-md p-8 text-center">
              <p className="text-gray-600 text-lg">No matches in this category yet. Check back later!</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredMatches.map((matchedItem: any) => (
                <div
                  key={matchedItem._id}
                  className="bg-white rounded-lg shadow-md overflow-hidden hover:shadow-lg transition-shadow"
                >
                  <div className="bg-gradient-to-r from-blue-500 to-blue-600 text-white p-4">
                    <div className="text-center">
                      <p className="text-sm opacity-90">Match Score</p>
                      <p className="text-3xl font-bold">{Math.round((matchedItem.matchScore || 0) * 100)}%</p>
                    </div>
                  </div>

                  {matchedItem.imageUrl && (
                    <div 
                      onClick={() => handleViewDetails(matchedItem)} 
                      className="cursor-pointer overflow-hidden group"
                    >
                      <img
                        src={matchedItem.imageUrl}
                        alt={matchedItem.title}
                        className="w-full h-48 object-cover group-hover:scale-105 transition-transform"
                      />
                    </div>
                  )}

                  <div className="p-4">
                    <h3 className="font-bold text-lg mb-2">{matchedItem.title}</h3>
                    <p className="text-gray-600 text-sm mb-3 line-clamp-2">{matchedItem.description}</p>

                    <div className="grid grid-cols-2 gap-2 text-xs mb-4">
                      <div>
                        <p className="text-gray-500">Type</p>
                        <p className={`font-semibold ${matchedItem.type === 'Lost' ? 'text-red-600' : 'text-green-600'}`}>
                          {matchedItem.type}
                        </p>
                      </div>
                      <div>
                        <p className="text-gray-500">Category</p>
                        <p className="font-semibold">{matchedItem.category}</p>
                      </div>
                    </div>

                    <p
                      className="text-xs text-gray-500 mb-4 cursor-pointer hover:text-blue-600"
                      onClick={() => handleViewDetails(matchedItem)}
                    >
                      By: <span className="font-medium underline">{matchedItem.reporterName}</span>
                    </p>

                    <div className="flex flex-col gap-2">
                      <button
                        onClick={() => handleStartChat(matchedItem)}
                        className="flex items-center justify-center gap-2 bg-blue-500 hover:bg-blue-600 text-white font-semibold py-2 px-4 rounded-lg transition-colors text-sm"
                      >
                        <MessageCircle className="w-4 h-4" />
                        Chat
                      </button>

                      {matchedItem.sourceItem?.type === 'Lost' && (
                        <>
                          <button
                            onClick={() => handleReceived(matchedItem)}
                            className="flex items-center justify-center gap-2 bg-green-500 hover:bg-green-600 text-white font-semibold py-2 px-4 rounded-lg transition-colors text-sm"
                          >
                            <CheckCircle className="w-4 h-4" />
                            Received
                          </button>
                          <button
                            onClick={() => handleNotMine(matchedItem)}
                            className="flex items-center justify-center gap-2 bg-red-500 hover:bg-red-600 text-white font-semibold py-2 px-4 rounded-lg transition-colors text-sm"
                          >
                            <XCircle className="w-4 h-4" />
                            Not Mine
                          </button>
                        </>
                      )}

                      {matchedItem.sourceItem?.type === 'Found' && (
                        <button
                          onClick={() => handleRemoveMatch(matchedItem._id)}
                          className="flex items-center justify-center gap-2 bg-red-500 hover:bg-red-600 text-white font-semibold py-2 px-4 rounded-lg transition-colors text-sm"
                        >
                          <Trash2 className="w-4 h-4" />
                          Remove Match
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* ── Details Modal ──────────────────────────────────────────── */}
        <AnimatePresence>
          {selectedMatch && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4"
              onClick={() => setSelectedMatch(null)}
            >
              <motion.div
                initial={{ scale: 0.95, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.95, opacity: 0 }}
                className="bg-white rounded-xl shadow-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="p-4 border-b flex items-center justify-between sticky top-0 bg-white">
                  <div>
                    <h3 className="font-bold text-lg">Match Details</h3>
                    <p className="text-sm text-gray-600">Score: {Math.round((selectedMatch?.matchScore || 0) * 100)}%</p>
                  </div>
                  <button
                    onClick={() => setSelectedMatch(null)}
                    className="p-2 rounded-lg hover:bg-gray-100"
                    aria-label="Close"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div className="p-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {selectedMatch?.imageUrl && (
                      <img
                        src={selectedMatch.imageUrl}
                        alt={selectedMatch?.title}
                        className="w-full h-56 object-cover rounded-lg"
                      />
                    )}

                    <div>
                      <p className="text-gray-500 text-sm">Title</p>
                      <p className="font-semibold">{selectedMatch?.title}</p>

                      <p className="text-gray-500 text-sm mt-3">Description</p>
                      <p className="text-sm text-gray-700">{selectedMatch?.description}</p>

                      <div className="mt-3 grid grid-cols-2 gap-3">
                        <div>
                          <p className="text-gray-500 text-sm">Type</p>
                          <p className={`font-semibold ${selectedMatch?.type === 'Lost' ? 'text-red-600' : 'text-green-600'}`}>
                            {selectedMatch?.type}
                          </p>
                        </div>
                        <div>
                          <p className="text-gray-500 text-sm">Category</p>
                          <p className="font-semibold">{selectedMatch?.category}</p>
                        </div>
                        <div>
                          <p className="text-gray-500 text-sm">Date</p>
                          <p className="font-semibold">{selectedMatch?.date}</p>
                        </div>
                        <div>
                          <p className="text-gray-500 text-sm">Location</p>
                          <p className="font-semibold">{selectedMatch?.location}</p>
                        </div>
                      </div>
                    </div>
                  </div>

                  {selectedUser && (
                    <div className="mt-4 pt-4 border-t">
                      <h4 className="font-bold text-sm mb-3">Reporter</h4>
                      <div className="bg-gray-50 rounded-lg p-3 space-y-2">
                        <p className="font-semibold text-sm">{selectedUser.name}</p>
                        <p className="text-sm text-gray-600">Role: {selectedUser.role === 'teacher' ? 'Teacher' : 'Student'}</p>
                      </div>
                    </div>
                  )}

                  <div className="mt-5 flex flex-col sm:flex-row gap-3 justify-end">
                    <button
                      onClick={() => {
                        handleStartChat(selectedMatch);
                        setSelectedMatch(null);
                      }}
                      className="px-4 py-2 bg-blue-500 hover:bg-blue-600 text-white rounded-lg font-semibold flex items-center justify-center gap-2"
                    >
                      <MessageCircle className="w-4 h-4" />
                      Chat
                    </button>

                    {selectedMatch?.sourceItem?.type === 'Lost' && (
                      <>
                        <button
                          onClick={() => {
                            handleReceived(selectedMatch);
                            setSelectedMatch(null);
                          }}
                          className="px-4 py-2 bg-green-500 hover:bg-green-600 text-white rounded-lg font-semibold flex items-center justify-center gap-2"
                        >
                          <CheckCircle className="w-4 h-4" />
                          Received
                        </button>
                        <button
                          onClick={() => {
                            handleNotMine(selectedMatch);
                            setSelectedMatch(null);
                          }}
                          className="px-4 py-2 bg-red-500 hover:bg-red-600 text-white rounded-lg font-semibold flex items-center justify-center gap-2"
                        >
                          <XCircle className="w-4 h-4" />
                          Not Mine
                        </button>
                      </>
                    )}

                    {selectedMatch?.sourceItem?.type === 'Found' && (
                      <button
                        onClick={() => {
                          handleRemoveMatch(selectedMatch?._id);
                          setSelectedMatch(null);
                        }}
                        className="px-4 py-2 bg-red-500 hover:bg-red-600 text-white rounded-lg font-semibold flex items-center justify-center gap-2"
                      >
                        <Trash2 className="w-4 h-4" />
                        Remove Match
                      </button>
                    )}

                    <button
                      onClick={() => setSelectedMatch(null)}
                      className="px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-900 rounded-lg font-semibold"
                    >
                      Close
                    </button>
                  </div>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}