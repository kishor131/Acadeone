import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '../../services/api';
import { toast } from 'sonner';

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
  imageUrl?: string;
  matches: IMatch[];
}

export default function MatchesPage() {
  const { itemId } = useParams<{ itemId: string }>();
  const navigate = useNavigate();
  const [item, setItem] = useState<IMatchedItem | null>(null);
  const [matchedItems, setMatchedItems] = useState<IMatchedItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchItemAndMatches();
  }, [itemId]);

  const fetchItemAndMatches = async () => {
    try {
      setLoading(true);
      // Fetch the main item
      const { data } = await api.get(`/api/items/${itemId}`);
      const mainItem = data.data as IMatchedItem;
      setItem(mainItem);

      // Fetch matched items
      if (mainItem.matches && mainItem.matches.length > 0) {
        const matchedItemsData = await Promise.all(
          mainItem.matches.map(async (match: IMatch) => {
            const { data } = await api.get(`/api/items/${match.itemId}`);
            return {
              ...data.data,
              matchScore: match.score,
            };
          })
        );
        setMatchedItems(matchedItemsData as any);
      }
    } catch (err: any) {
      console.error('Error fetching matches:', err);
      toast.error('Failed to load matches');
    } finally {
      setLoading(false);
    }
  };

  const handleStartChat = (matchedItemId: string) => {
    // Navigate to chat or claim page
    navigate(`/chat/${itemId}/${matchedItemId}`);
  };

  const handleClaim = async (matchedItemId: string) => {
    try {
      // This would trigger a claim request
      // You may need to create a claim endpoint
      toast.success('Claim request sent!');
    } catch (err: any) {
      toast.error('Failed to send claim');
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

  return (
    <div className="min-h-screen bg-gray-50 py-8 px-4">
      <div className="max-w-6xl mx-auto">
        {/* Main Item Card */}
        {item && (
          <div className="bg-white rounded-lg shadow-md p-6 mb-8">
            <div className="flex gap-6">
              {item.imageUrl && (
                <img
                  src={item.imageUrl}
                  alt={item.title}
                  className="w-48 h-48 object-cover rounded-lg"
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
                  {/* Match Score Badge */}
                  <div className="bg-gradient-to-r from-blue-500 to-blue-600 text-white p-4">
                    <div className="text-center">
                      <p className="text-sm opacity-90">Match Score</p>
                      <p className="text-3xl font-bold">
                        {Math.round(matchedItem.matchScore * 100)}%
                      </p>
                    </div>
                  </div>

                  {/* Image */}
                  {matchedItem.imageUrl && (
                    <img
                      src={matchedItem.imageUrl}
                      alt={matchedItem.title}
                      className="w-full h-48 object-cover"
                    />
                  )}

                  {/* Content */}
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

                    <p className="text-xs text-gray-500 mb-4">
                      By: <span className="font-medium">{matchedItem.reporterName}</span>
                    </p>

                    {/* Action Buttons */}
                    <div className="flex gap-2">
                      <button
                        onClick={() => handleStartChat(matchedItem._id)}
                        className="flex-1 bg-blue-500 hover:bg-blue-600 text-white font-semibold py-2 px-4 rounded-lg transition-colors text-sm"
                      >
                        Chat
                      </button>
                      <button
                        onClick={() => handleClaim(matchedItem._id)}
                        className="flex-1 bg-green-500 hover:bg-green-600 text-white font-semibold py-2 px-4 rounded-lg transition-colors text-sm"
                      >
                        Claim
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}