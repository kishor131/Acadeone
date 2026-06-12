import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '../../services/api';
import { toast } from 'sonner';
import { motion, AnimatePresence } from 'framer-motion';
import { X, MessageCircle, Trash2, CheckCircle, XCircle } from 'lucide-react';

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
  email: string;
  role: 'Student' | 'Teacher';
  studentId?: string;
  department?: string;
  course?: string;
  semester?: string;
  teacherId?: string;
  designation?: string;
}

export default function MatchesPage() {
  const { itemId } = useParams<{ itemId: string }>();
  const navigate = useNavigate();
  const [item, setItem] = useState<IMatchedItem | null>(null);
  const [matchedItems, setMatchedItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedMatch, setSelectedMatch] = useState<any | null>(null);
  const [selectedUser, setSelectedUser] = useState<UserDetails | null>(null);
  const [userDetailsLoading, setUserDetailsLoading] = useState(false);

  useEffect(() => {
    if (!itemId) {
      setError('No item ID provided');
      setLoading(false);
      return;
    }
    fetchItemAndMatches();
  }, [itemId]);

const fetchItemAndMatches = async () => {
  try {
    setLoading(true);
    setError(null);
    
    console.log('📥 Fetching item with ID:', itemId);
    
    const { data } = await api.get(`/api/items/${itemId}`);
    console.log('✅ Item fetched:', data);
    
    const mainItem = data.data;
    setItem(mainItem);

    // ✅ Now matches.itemId should be full objects!
    if (mainItem.matches && mainItem.matches.length > 0) {
      console.log('📦 Matches found:', mainItem.matches.length);
      
      const matchedItemsData = mainItem.matches.map((match: any) => ({
        ...match.itemId,
        matchScore: match.score,
      }));
      
      console.log('✅ Processed matches:', matchedItemsData);
      setMatchedItems(matchedItemsData);
    } else {
      console.log('⚠️ No matches for this item');
      setMatchedItems([]);
    }
  } catch (err: any) {
    console.error('❌ Error fetching matches:', err);
    const errorMsg = err.response?.data?.message || err.message || 'Failed to load matches';
    setError(errorMsg);
    toast.error(errorMsg);
  } finally {
    setLoading(false);
  }
};

  const fetchUserDetails = async (userId: string) => {
    try {
      setUserDetailsLoading(true);
      const { data } = await api.get(`/auth/user-details/${userId}`);
      setSelectedUser(data.data as UserDetails);
    } catch (err: any) {
      console.error('Error fetching user details:', err);
      toast.error('Failed to load user details');
    } finally {
      setUserDetailsLoading(false);
    }
  };

  const handleViewDetails = async (matchedItem: any) => {
    setSelectedMatch(matchedItem);
    await fetchUserDetails(matchedItem.reporterId);
  };

  const handleStartChat = (matchedItemId: string) => {
    navigate(`/lost-and-found/chat/${itemId}/${matchedItemId}`);
  };

  const handleReceived = async () => {
    try {
      await api.post(`/api/items/${itemId}/mark-received`, {
        matchedItemId: selectedMatch?._id,
      });
      toast.success('Item marked as received!');
      setSelectedMatch(null);
      fetchItemAndMatches();
    } catch (err: any) {
      toast.error('Failed to mark as received');
    }
  };

  const handleNotMine = async () => {
    try {
      await api.post(`/api/items/${itemId}/remove-match`, {
        matchedItemId: selectedMatch?._id,
      });
      toast.success('Match removed');
      setSelectedMatch(null);
      fetchItemAndMatches();
    } catch (err: any) {
      toast.error('Failed to remove match');
    }
  };

  const handleRemoveMatch = async (matchedItemId: string) => {
    try {
      await api.post(`/api/items/${itemId}/remove-match`, {
        matchedItemId,
      });
      toast.success('Match removed');
      setMatchedItems(matchedItems.filter(m => m._id !== matchedItemId));
    } catch (err: any) {
      toast.error('Failed to remove match');
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500 mx-auto mb-4"></div>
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
            <button
              onClick={() => fetchItemAndMatches()}
              className="mt-3 px-4 py-2 bg-red-600 text-white rounded hover:bg-red-700"
            >
              Retry
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 py-8 px-4">
      <div className="max-w-6xl mx-auto">
        {/* Main Item Card */}
        {item && (
          <div className="bg-white rounded-lg shadow-md p-6 mb-8">
            <div className="flex gap-6 flex-col lg:flex-row">
              {item.imageUrl && (
                <img
                  src={item.imageUrl}
                  alt={item.title}
                  className="w-48 h-48 object-cover rounded-lg flex-shrink-0"
                />
              )}
              <div className="flex-1">
                <h1 className="text-3xl font-bold mb-2">{item.title}</h1>
                <p className="text-gray-600 mb-4">{item.description}</p>
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <p className="text-gray-500 font-medium">Type</p>
                    <p className={`font-semibold ${item.type === 'Lost' ? 'text-red-600' : 'text-green-600'}`}>
                      {item.type}
                    </p>
                  </div>
                  <div>
                    <p className="text-gray-500 font-medium">Category</p>
                    <p className="font-semibold">{item.category}</p>
                  </div>
                  <div>
                    <p className="text-gray-500 font-medium">Date</p>
                    <p className="font-semibold">{item.date}</p>
                  </div>
                  <div>
                    <p className="text-gray-500 font-medium">Location</p>
                    <p className="font-semibold">{item.location}</p>
                  </div>
                </div>
                <p className="text-sm text-gray-500 mt-4">
                  Reported by: <span className="font-medium">{item.reporterName}</span>
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Matches Section */}
        <div>
          <h2 className="text-2xl font-bold mb-6">
            Possible Matches ({matchedItems.length})
          </h2>

          {matchedItems.length === 0 ? (
            <div className="bg-white rounded-lg shadow-md p-8 text-center">
              <p className="text-gray-600 text-lg">
                No matches found yet. Check back later!
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {matchedItems.map((matchedItem: any) => (
                <div
                  key={matchedItem._id}
                  className="bg-white rounded-lg shadow-md overflow-hidden hover:shadow-lg transition-shadow"
                >
                  <div className="bg-gradient-to-r from-blue-500 to-blue-600 text-white p-4">
                    <div className="text-center">
                      <p className="text-sm opacity-90">Match Score</p>
                      <p className="text-3xl font-bold">
                        {Math.round((matchedItem.matchScore || 0) * 100)}%
                      </p>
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
                    <p className="text-gray-600 text-sm mb-3 line-clamp-2">
                      {matchedItem.description}
                    </p>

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

                    <p className="text-xs text-gray-500 mb-4 cursor-pointer hover:text-blue-600"
                       onClick={() => handleViewDetails(matchedItem)}>
                      By: <span className="font-medium underline">{matchedItem.reporterName}</span>
                    </p>

                    <div className="flex flex-col gap-2">
                      <button
                        onClick={() => handleStartChat(matchedItem._id)}
                        className="flex items-center justify-center gap-2 bg-blue-500 hover:bg-blue-600 text-white font-semibold py-2 px-4 rounded-lg transition-colors text-sm"
                      >
                        <MessageCircle className="w-4 h-4" />
                        Chat
                      </button>
                      {item?.type === 'Found' && (
                        <button
                          onClick={() => handleRemoveMatch(matchedItem._id)}
                          className="flex items-center justify-center gap-2 bg-red-500 hover:bg-red-600 text-white font-semibold py-2 px-4 rounded-lg transition-colors text-sm"
                        >
                          <Trash2 className="w-4 h-4" />
                          Remove
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* User Details Modal */}
      <AnimatePresence>
        {selectedMatch && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4"
            onClick={() => setSelectedMatch(null)}
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="bg-white rounded-lg max-w-2xl w-full max-h-[90vh] overflow-y-auto"
            >
              <div className="sticky top-0 flex justify-between items-center p-6 border-b bg-white">
                <h2 className="text-2xl font-bold">Item Details & User Information</h2>
                <button
                  onClick={() => setSelectedMatch(null)}
                  className="p-1 hover:bg-gray-100 rounded-lg transition"
                >
                  <X className="w-6 h-6" />
                </button>
              </div>

              <div className="p-6 space-y-6">
                {selectedMatch.imageUrl && (
                  <div className="flex justify-center">
                    <img
                      src={selectedMatch.imageUrl}
                      alt={selectedMatch.title}
                      className="max-w-md w-full h-auto rounded-lg shadow-lg"
                    />
                  </div>
                )}

                <div className="bg-gray-50 rounded-lg p-4">
                  <h3 className="font-bold text-xl mb-4">{selectedMatch.title}</h3>
                  <p className="text-gray-700 mb-4">{selectedMatch.description}</p>
                  
                  <div className="grid grid-cols-2 gap-4 text-sm">
                    <div>
                      <p className="text-gray-500 font-medium">Type</p>
                      <p className={`font-semibold ${selectedMatch.type === 'Lost' ? 'text-red-600' : 'text-green-600'}`}>
                        {selectedMatch.type}
                      </p>
                    </div>
                    <div>
                      <p className="text-gray-500 font-medium">Category</p>
                      <p className="font-semibold">{selectedMatch.category}</p>
                    </div>
                    <div>
                      <p className="text-gray-500 font-medium">Date</p>
                      <p className="font-semibold">{selectedMatch.date}</p>
                    </div>
                    <div>
                      <p className="text-gray-500 font-medium">Location</p>
                      <p className="font-semibold">{selectedMatch.location}</p>
                    </div>
                  </div>
                </div>

                {userDetailsLoading ? (
                  <div className="flex justify-center py-6">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500"></div>
                  </div>
                ) : selectedUser ? (
                  <div className="bg-gradient-to-br from-blue-50 to-indigo-50 rounded-lg p-4">
                    <h3 className="font-bold text-lg mb-4 text-gray-800">Reporter Information</h3>
                    
                    <div className="space-y-3 text-sm">
                      <div className="bg-white rounded p-3">
                        <p className="text-gray-500">Name</p>
                        <p className="font-semibold text-gray-800">{selectedUser.name}</p>
                      </div>

                      <div className="bg-white rounded p-3">
                        <p className="text-gray-500">Email</p>
                        <p className="font-semibold text-gray-800">{selectedUser.email}</p>
                      </div>

                      {selectedUser.role === 'Student' && (
                        <>
                          <div className="bg-white rounded p-3">
                            <p className="text-gray-500">Student ID</p>
                            <p className="font-semibold text-gray-800">{selectedUser.studentId || 'N/A'}</p>
                          </div>

                          <div className="bg-white rounded p-3">
                            <p className="text-gray-500">Department</p>
                            <p className="font-semibold text-gray-800">{selectedUser.department || 'N/A'}</p>
                          </div>

                          <div className="bg-white rounded p-3">
                            <p className="text-gray-500">Course</p>
                            <p className="font-semibold text-gray-800">{selectedUser.course || 'N/A'}</p>
                          </div>

                          <div className="bg-white rounded p-3">
                            <p className="text-gray-500">Semester</p>
                            <p className="font-semibold text-gray-800">{selectedUser.semester || 'N/A'}</p>
                          </div>
                        </>
                      )}

                      {selectedUser.role === 'Teacher' && (
                        <>
                          <div className="bg-white rounded p-3">
                            <p className="text-gray-500">Teacher ID</p>
                            <p className="font-semibold text-gray-800">{selectedUser.teacherId || 'N/A'}</p>
                          </div>

                          <div className="bg-white rounded p-3">
                            <p className="text-gray-500">Designation</p>
                            <p className="font-semibold text-gray-800">{selectedUser.designation || 'N/A'}</p>
                          </div>
                        </>
                      )}
                    </div>
                  </div>
                ) : null}

                <div className="flex flex-col gap-3 pt-4 border-t">
                  <button
                    onClick={() => {
                      handleStartChat(selectedMatch._id);
                      setSelectedMatch(null);
                    }}
                    className="flex items-center justify-center gap-2 bg-blue-500 hover:bg-blue-600 text-white font-semibold py-3 px-4 rounded-lg transition-colors"
                  >
                    <MessageCircle className="w-5 h-5" />
                    Chat with User
                  </button>

                  {item?.type === 'Lost' && (
                    <>
                      <button
                        onClick={handleReceived}
                        className="flex items-center justify-center gap-2 bg-green-500 hover:bg-green-600 text-white font-semibold py-3 px-4 rounded-lg transition-colors"
                      >
                        <CheckCircle className="w-5 h-5" />
                        Received
                      </button>

                      <button
                        onClick={handleNotMine}
                        className="flex items-center justify-center gap-2 bg-red-500 hover:bg-red-600 text-white font-semibold py-3 px-4 rounded-lg transition-colors"
                      >
                        <XCircle className="w-5 h-5" />
                        Not Mine
                      </button>
                    </>
                  )}

                  {item?.type === 'Found' && (
                    <button
                      onClick={() => {
                        handleRemoveMatch(selectedMatch._id);
                        setSelectedMatch(null);
                      }}
                      className="flex items-center justify-center gap-2 bg-red-500 hover:bg-red-600 text-white font-semibold py-3 px-4 rounded-lg transition-colors"
                    >
                      <Trash2 className="w-5 h-5" />
                      Remove Match
                    </button>
                  )}
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}