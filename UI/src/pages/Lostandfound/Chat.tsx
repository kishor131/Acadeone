import React, { useEffect, useState, useRef, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../context/useAuth";
import { getMessages, deleteMessage, uploadChatImage } from "../../services/api";
import { io, Socket } from "socket.io-client";
import { motion, AnimatePresence } from "framer-motion";
import { toast } from "sonner";
import {
  Send,
  ImageIcon,
  MapPin,
  Trash2,
  MessageCircle,
  ArrowLeft,
  Paperclip,
  CheckCheck,
  Loader2,
} from "lucide-react";

interface MessageLocation {
  latitude: number;
  longitude: number;
}

interface Message {
  _id?: string;
  room: string;
  matchId: string;
  senderId: string;
  receiverId: string;
  text: string;
  imageUrl?: string | null;
  location?: MessageLocation | null;
  createdAt: string;
  isDeleted?: boolean;
}

interface Receiver {
  id: string;
  name: string;
}

// Single socket instance shared for the session
let socketInstance: Socket | null = null;

const getSocket = (token: string): Socket => {
  if (!socketInstance) {
    socketInstance = io("http://localhost:5000", {
      transports: ["websocket"],
      auth: {
        token: token,
      },
    });

    socketInstance.on("connect_error", (error) => {
      console.error("[Socket] Connection error:", error);
      toast.error("Connection error. Please refresh the page.");
    });

    socketInstance.on("error", (error) => {
      console.error("[Socket] Socket error:", error);
      toast.error(error?.message || "An error occurred");
    });
  }
  return socketInstance;
};

const Chat: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [message, setMessage] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [room, setRoom] = useState("");
  const [matchId, setMatchId] = useState("");
  const [receiver, setReceiver] = useState<Receiver | null>(null);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [loading, setLoading] = useState(true);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  // ── Initial Setup: Extract params, fetch history, join room ──────────
  useEffect(() => {
    // Guard: user not authenticated
    if (!user?._id) {
      navigate("/login");
      return;
    }

    const params = new URLSearchParams(window.location.search);
    const roomId = params.get("room") || "";
    const receiverId = params.get("receiverId") || "";
    const receiverName = params.get("receiverName") || "User";
    const matchIdParam = params.get("matchId") || "";

    // Guard: missing required params
    if (!roomId || !receiverId || !matchIdParam) {
      toast.error("Invalid chat parameters. Redirecting...");
      navigate("/lost-and-found/matches");
      return;
    }

    setRoom(roomId);
    setMatchId(matchIdParam);
    setReceiver({ id: receiverId, name: decodeURIComponent(receiverName) });

    // Get token from localStorage (adjust if using AuthContext differently)
    const token = localStorage.getItem("authToken");
    if (!token) {
      toast.error("Authentication required");
      navigate("/login");
      return;
    }

    const socket = getSocket(token);
    socket.emit("join_room", { room: roomId });

    // Fetch existing messages
    getMessages(roomId)
      .then((res) => {
        setMessages(res.data.data || []);
      })
      .catch((err) => {
        console.error("Failed to fetch messages", err);
        toast.error("Failed to load chat history");
      })
      .finally(() => {
        setLoading(false);
      });

    // Real-time message listener
    socket.on("receive_message", (data: Message) => {
      setMessages((prev) => {
        // Avoid duplicates (in case sender's echo is already local)
        if (prev.some((m) => m._id === data._id)) return prev;
        return [...prev, data];
      });
    });

    // Real-time deletion listener
    socket.on("message_deleted", ({ messageId }: { messageId: string }) => {
      setMessages((prev) =>
        prev.map((msg) =>
          msg._id === messageId
            ? {
                ...msg,
                isDeleted: true,
                text: "This message was deleted",
                imageUrl: null,
                location: null,
              }
            : msg
        )
      );
    });

    return () => {
      socket.off("receive_message");
      socket.off("message_deleted");
    };
  }, [user?._id, navigate]);

  // ── Auto-scroll to latest message ──────────────────────────────────
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // ── Send Message ───────────────────────────────────────────────────
  const sendMessage = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!user?._id || !room || !matchId || (!message.trim() && !imageFile))
      return;

    let imageUrl: string | null = null;

    // Upload image if attached
    if (imageFile) {
      setIsUploading(true);
      try {
        const res = await uploadChatImage(imageFile);
        imageUrl = res.data.imageUrl;
      } catch (err) {
        console.error("Image upload failed:", err);
        toast.error("Failed to upload image");
        setIsUploading(false);
        return;
      }
      setIsUploading(false);
    }

    const messageData: Message = {
      room,
      matchId,
      senderId: user._id,
      receiverId: receiver?.id || "",
      text: message.trim(),
      imageUrl,
      createdAt: new Date().toISOString(),
    };

    // Emit via Socket.io — backend saves & broadcasts
    getSocket(localStorage.getItem("authToken") || "").emit(
      "send_message",
      messageData
    );

    // Optimistic local add (will be replaced by server echo with _id)
    setMessages((prev) => [
      ...prev,
      { ...messageData, _id: `local-${Date.now()}` },
    ]);
    setMessage("");
    setImageFile(null);
  };

  // ── Delete Message ─────────────────────────────────────────────────
  const handleDeleteMessage = async (messageId: string) => {
    if (!user?._id || !window.confirm("Delete this message?")) return;

    try {
      await deleteMessage(messageId, user._id);

      // Update local state immediately
      setMessages((prev) =>
        prev.map((msg) =>
          msg._id === messageId
            ? {
                ...msg,
                isDeleted: true,
                text: "This message was deleted",
                imageUrl: null,
                location: null,
              }
            : msg
        )
      );

      // Notify other user via Socket.io
      getSocket(localStorage.getItem("authToken") || "").emit(
        "delete_message",
        { messageId, room }
      );

      toast.success("Message deleted");
    } catch (err) {
      console.error("Failed to delete message:", err);
      toast.error("Could not delete message");
    }
  };

  // ── Share Location ─────────────────────────────────────────────────
  const shareLocation = () => {
    if (!user?._id || !navigator.geolocation) {
      toast.error("Geolocation not supported");
      return;
    }

    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        const messageData: Message = {
          room,
          matchId,
          senderId: user._id,
          receiverId: receiver?.id || "",
          text: "Shared a location",
          location: { latitude: coords.latitude, longitude: coords.longitude },
          createdAt: new Date().toISOString(),
        };

        getSocket(localStorage.getItem("authToken") || "").emit(
          "send_message",
          messageData
        );

        setMessages((prev) => [
          ...prev,
          { ...messageData, _id: `local-${Date.now()}` },
        ]);
        toast.success("Location shared");
      },
      (error) => {
        console.error("Geolocation error:", error);
        toast.error("Could not access location. Please check permissions.");
      }
    );
  };

  // ── Compute receiver initials ──────────────────────────────────────
  const initials = useMemo(() => {
    const name = receiver?.name || "?";
    return name
      .split(" ")
      .map((n) => n[0])
      .slice(0, 2)
      .join("")
      .toUpperCase();
  }, [receiver]);

  // ── Format message timestamp ───────────────────────────────────────
  const formatTime = (iso: string) =>
    new Date(iso).toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    });

  return (
    <div className="flex h-[calc(100vh-8rem)] flex-col gap-4">
      {/* ── HEADER ──────────────────────────────────────────────────── */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex items-center justify-between rounded-3xl border border-border bg-gradient-to-br from-brand/10 via-card/60 to-accent-violet/10 p-4 backdrop-blur"
      >
        <div className="flex items-center gap-3">
          <button
            onClick={() => navigate("/lost-and-found/matches")}
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-border bg-input/40 text-muted-foreground transition hover:border-brand/40 hover:text-brand"
            aria-label="Back"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div className="relative">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-brand to-accent-violet text-sm font-semibold text-white shadow-md">
              {initials}
            </div>
            <span className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-card bg-emerald-500" />
          </div>
          <div>
            <div className="font-serif text-base font-semibold text-slate-700">
              {receiver?.name || "Unknown"}
            </div>
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <span className="inline-block h-1.5 w-1.5 rounded-full bg-emerald-500" />
              Online · Match {matchId.slice(0, 8)}...
            </div>
          </div>
        </div>
        <div className="hidden items-center gap-2 rounded-full border border-brand/20 bg-brand/10 px-3 py-1 text-xs font-medium text-brand sm:inline-flex">
          <MessageCircle className="h-3.5 w-3.5" /> Lost &amp; Found Chat
        </div>
      </motion.div>

      {/* ── MESSAGES CONTAINER ──────────────────────────────────────── */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.08 }}
        className="flex-1 overflow-hidden rounded-3xl border border-border/60 bg-card/60 shadow-2xl shadow-brand/5 backdrop-blur-xl"
      >
        <div className="flex h-full flex-col">
          {/* ── Messages List ──────────────────────────────────────── */}
          <div className="flex-1 space-y-3 overflow-y-auto px-6 py-6">
            {loading ? (
              <div className="flex h-full items-center justify-center gap-3 text-muted-foreground">
                <Loader2 className="h-5 w-5 animate-spin text-brand" />
                Loading messages...
              </div>
            ) : messages.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center gap-3 text-center">
                <MessageCircle className="h-12 w-12 text-muted-foreground/40" />
                <div>
                  <h3 className="font-serif text-lg font-semibold text-foreground">
                    No messages yet
                  </h3>
                  <p className="text-sm text-muted-foreground">
                    Say hi to start the conversation!
                  </p>
                </div>
              </div>
            ) : (
              <AnimatePresence initial={false}>
                {messages.map((msg, i) => {
                  const mine = msg.senderId === user?._id;
                  return (
                    <motion.div
                      key={msg._id || i}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0 }}
                      className={`flex ${mine ? "justify-end" : "justify-start"}`}
                    >
                      <div
                        className={`group flex max-w-[75%] items-end gap-2 ${
                          mine ? "flex-row-reverse" : ""
                        }`}
                      >
                        {!mine && (
                          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-brand to-accent-violet text-[10px] font-semibold text-white">
                            {initials}
                          </div>
                        )}
                        <div
                          className={`relative rounded-2xl px-4 py-2.5 text-sm shadow-sm ${
                            mine
                              ? "rounded-br-sm bg-gradient-to-br from-brand to-accent-violet text-white shadow-brand/20"
                              : "rounded-bl-sm border border-border bg-input/40 text-foreground"
                          } ${msg.isDeleted ? "italic opacity-70" : ""}`}
                        >
                          {msg.imageUrl && (
                            <img
                              src={msg.imageUrl}
                              alt="attachment"
                              className="mb-2 max-h-60 rounded-xl"
                            />
                          )}
                          {msg.location && (
                            <a
                              href={`https://www.google.com/maps?q=${msg.location.latitude},${msg.location.longitude}`}
                              target="_blank"
                              rel="noreferrer"
                              className={`mb-2 flex items-center gap-2 rounded-xl px-2 py-1.5 text-xs ${
                                mine
                                  ? "bg-white/15"
                                  : "bg-brand/10 text-brand"
                              }`}
                            >
                              <MapPin className="h-3.5 w-3.5" /> View location
                            </a>
                          )}
                          <p className="whitespace-pre-wrap break-words">
                            {msg.text}
                          </p>
                          <div
                            className={`mt-1 flex items-center gap-1 text-[10px] ${
                              mine
                                ? "text-white/70"
                                : "text-muted-foreground"
                            }`}
                          >
                            {formatTime(msg.createdAt)}
                            {mine && !msg.isDeleted && (
                              <CheckCheck className="h-3 w-3" />
                            )}
                          </div>
                        </div>
                        {mine &&
                          !msg.isDeleted &&
                          msg._id &&
                          !msg._id.startsWith("local-") && (
                            <button
                              onClick={() => handleDeleteMessage(msg._id!)}
                              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-border bg-input/40 text-muted-foreground opacity-0 transition group-hover:opacity-100 hover:border-destructive/40 hover:text-destructive"
                              aria-label="Delete message"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                      </div>
                    </motion.div>
                  );
                })}
              </AnimatePresence>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* ── Message Composer ────────────────────────────────────── */}
          <form
            onSubmit={sendMessage}
            className="border-t border-border/60 bg-gradient-to-r from-brand/5 to-accent-violet/5 p-4"
          >
            {imageFile && (
              <div className="mb-3 flex items-center gap-2 rounded-xl border border-border bg-input/40 px-3 py-2 text-xs text-muted-foreground">
                <ImageIcon className="h-3.5 w-3.5 text-brand" />
                <span className="truncate">{imageFile.name}</span>
                <button
                  type="button"
                  onClick={() => setImageFile(null)}
                  className="ml-auto hover:text-destructive"
                >
                  Remove
                </button>
              </div>
            )}
            <div className="flex items-center gap-2">
              <label className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-2xl border border-border bg-input/40 text-muted-foreground transition hover:border-brand/40 hover:text-brand">
                <Paperclip className="h-4 w-4" />
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => setImageFile(e.target.files?.[0] || null)}
                />
              </label>
              <button
                type="button"
                onClick={shareLocation}
                className="flex h-11 w-11 items-center justify-center rounded-2xl border border-border bg-input/40 text-muted-foreground transition hover:border-brand/40 hover:text-brand"
                aria-label="Share location"
              >
                <MapPin className="h-4 w-4" />
              </button>
              <input
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Type a message..."
                className="flex-1 rounded-2xl border border-border bg-input/40 px-4 py-3 text-sm outline-none transition focus:border-brand focus:ring-4 focus:ring-brand/20"
              />
              <button
                type="submit"
                disabled={isUploading || (!message.trim() && !imageFile)}
                className="inline-flex h-11 items-center gap-2 rounded-2xl bg-gradient-to-r from-brand to-accent-violet px-5 text-sm font-medium text-white shadow-lg shadow-brand/30 transition hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Send className="h-4 w-4" />
                {isUploading ? "Uploading..." : "Send"}
              </button>
            </div>
          </form>
        </div>
      </motion.div>
    </div>
  );
};

export default Chat;