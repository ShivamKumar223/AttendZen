import React, { useEffect, useMemo, useRef, useState, useContext, useCallback } from "react";
import axios from "axios";
import { AuthContext } from "../../context/AuthContext";
import { NotificationContext } from "../../context/NotificationContext";
import { SocketContext } from "../../context/SocketContext";
import { resolveMediaUrl } from "../../config/api";
import "./chat.css";
import {
  FiMessageSquare,
  FiPaperclip,
  FiSend,
  FiTrash2,
  FiSearch,
  FiShield,
  FiX,
  FiFileText,
  FiSlash,
  FiCheckCircle,
  FiExternalLink,
} from "react-icons/fi";

const getInitials = (name = "") =>
  name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase() || "?";

const formatClock = (date) =>
  new Date(date).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" });

const formatDateGroup = (date) => {
  const d = new Date(date);
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);

  if (d.toDateString() === today.toDateString()) return "Today";
  if (d.toDateString() === yesterday.toDateString()) return "Yesterday";
  return d.toLocaleDateString("en-IN", { weekday: "short", day: "2-digit", month: "short", year: "numeric" });
};

const isWithinDeleteWindow = (createdAt) => {
  if (!createdAt) return false;
  return (Date.now() - new Date(createdAt).getTime()) / 1000 <= 60;
};

const ClassChat = ({ classId, classData }) => {
  const { user } = useContext(AuthContext);
  const { addNotification } = useContext(NotificationContext);
  const { socket } = useContext(SocketContext);

  const [group, setGroup] = useState(null);
  const groupId = group?._id;

  const [messages, setMessages] = useState([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [sending, setSending] = useState(false);

  const [text, setText] = useState("");
  const [file, setFile] = useState(null);
  const [filePreviewUrl, setFilePreviewUrl] = useState(null);
  const [lightboxUrl, setLightboxUrl] = useState(null);

  const [onlineUsers, setOnlineUsers] = useState([]);
  const [typingUsers, setTypingUsers] = useState({});
  const [showSearch, setShowSearch] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [showModeration, setShowModeration] = useState(false);
  const [modLoadingId, setModLoadingId] = useState(null);

  const [blockedSet, setBlockedSet] = useState(() => new Set());
  const listRef = useRef(null);
  const fileInputRef = useRef(null);
  const typingTimeoutRef = useRef(null);
  const isTypingRef = useRef(false);

  const isTeacher = useMemo(() => {
    if (classData?.teacher?._id && user?._id) {
      return classData.teacher._id.toString() === user._id.toString();
    }
    return false;
  }, [classData, user]);

  const isBlocked = !isTeacher && blockedSet.has(user?._id?.toString());

  // Initialize chat group
  useEffect(() => {
    if (!classId) return;
    let active = true;
    axios
      .get(`/chat/groups/${classId}`)
      .then((res) => {
        if (!active) return;
        const g = res.data.group || res.data;
        setGroup(g);
      })
      .catch((e) => {
        console.error(e);
        addNotification("Failed to initialize class chat", "error");
      });

    return () => {
      active = false;
    };
  }, [classId, addNotification]);

  // Keep blockedSet synced
  useEffect(() => {
    if (!group) return;
    setBlockedSet(new Set((group.blockedStudents || []).map((id) => id.toString())));
  }, [group]);

  // Fetch initial messages
  useEffect(() => {
    if (!groupId) return;
    let active = true;
    setLoading(true);
    axios
      .get(`/chat/groups/${groupId}/messages?page=1&limit=50`)
      .then((res) => {
        if (!active) return;
        const sorted = (res.data.messages || [])
          .slice()
          .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
        setMessages(sorted);
        setPage(1);
        setHasMore(Boolean(res.data.hasMore));
      })
      .catch((e) => {
        console.error(e);
        addNotification("Failed to load messages", "error");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [groupId, addNotification]);

  const loadOlderMessages = async () => {
    if (!groupId || loadingMore || !hasMore) return;
    setLoadingMore(true);
    const nextPage = page + 1;
    try {
      const res = await axios.get(`/chat/groups/${groupId}/messages?page=${nextPage}&limit=50`);
      const older = res.data.messages || [];
      setMessages((prev) => {
        const merged = [...older, ...prev];
        const byId = new Map(merged.map((m) => [m._id, m]));
        return Array.from(byId.values()).sort(
          (a, b) => new Date(a.createdAt) - new Date(b.createdAt)
        );
      });
      setPage(nextPage);
      setHasMore(Boolean(res.data.hasMore));
    } catch {
      addNotification("Could not load older messages", "error");
    } finally {
      setLoadingMore(false);
    }
  };

  // Real-time Socket.IO room, presence, typing, messages & moderation
  useEffect(() => {
    if (!socket || !groupId || !user?._id) return;

    const joinPayload = {
      classId,
      groupId,
      user: { _id: user._id, name: user.name },
    };

    const joinRooms = () => socket.emit("join-class-room", joinPayload);
    joinRooms();
    socket.on("connect", joinRooms);

    const onNewMessage = (msg) => {
      if (!msg?._id) return;
      setMessages((prev) => {
        if (prev.some((m) => m._id === msg._id)) return prev;
        return [...prev, msg].sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
      });
    };

    const onDeleteMessage = (payload) => {
      const targetId = typeof payload === "string" ? payload : payload?.messageId;
      if (!targetId) return;
      setMessages((prev) => prev.filter((m) => m._id !== targetId));
    };

    const onGroupUpdated = (data) => {
      if (data?.groupId === groupId && Array.isArray(data.blockedStudents)) {
        setBlockedSet(new Set(data.blockedStudents.map((id) => id.toString())));
      }
    };

    const onRoomPresence = (data) => {
      if (data?.roomId === groupId && Array.isArray(data.onlineUsers)) {
        setOnlineUsers(data.onlineUsers);
      }
    };

    const onUserTyping = (data) => {
      if (data?.groupId === groupId && data.userId !== user._id) {
        setTypingUsers((prev) => ({ ...prev, [data.userId]: data.userName || "Someone" }));
      }
    };

    const onUserStopTyping = (data) => {
      if (data?.groupId === groupId) {
        setTypingUsers((prev) => {
          if (!prev[data.userId]) return prev;
          const next = { ...prev };
          delete next[data.userId];
          return next;
        });
      }
    };

    socket.on("new-message", onNewMessage);
    socket.on("delete-message", onDeleteMessage);
    socket.on("group-updated", onGroupUpdated);
    socket.on("room-presence", onRoomPresence);
    socket.on("user-typing", onUserTyping);
    socket.on("user-stop-typing", onUserStopTyping);

    return () => {
      socket.emit("stop-typing", { groupId, userId: user._id });
      socket.emit("leave-class-room", { groupId });
      socket.off("connect", joinRooms);
      socket.off("new-message", onNewMessage);
      socket.off("delete-message", onDeleteMessage);
      socket.off("group-updated", onGroupUpdated);
      socket.off("room-presence", onRoomPresence);
      socket.off("user-typing", onUserTyping);
      socket.off("user-stop-typing", onUserStopTyping);
    };
  }, [socket, groupId, classId, user]);

  // Auto-scroll to bottom on new messages
  useEffect(() => {
    if (!listRef.current || loadingMore) return;
    listRef.current.scrollTop = listRef.current.scrollHeight;
  }, [messages.length, loadingMore]);

  // Clean up object URL on unmount or file clear
  useEffect(() => {
    return () => {
      if (filePreviewUrl) URL.revokeObjectURL(filePreviewUrl);
    };
  }, [filePreviewUrl]);

  const emitStopTyping = useCallback(() => {
    if (socket && groupId && user?._id && isTypingRef.current) {
      isTypingRef.current = false;
      socket.emit("stop-typing", { groupId, userId: user._id });
    }
  }, [socket, groupId, user?._id]);

  const handleTextChange = (val) => {
    setText(val);
    if (!socket || !groupId || !user?._id || isBlocked) return;

    if (val.trim()) {
      if (!isTypingRef.current) {
        isTypingRef.current = true;
        socket.emit("typing", { groupId, userId: user._id, userName: user.name });
      }
      clearTimeout(typingTimeoutRef.current);
      typingTimeoutRef.current = setTimeout(emitStopTyping, 1800);
    } else {
      emitStopTyping();
    }
  };

  const clearSelectedFile = () => {
    if (filePreviewUrl) URL.revokeObjectURL(filePreviewUrl);
    setFile(null);
    setFilePreviewUrl(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const onPickFile = (picked) => {
    if (!picked) {
      clearSelectedFile();
      return;
    }
    if (picked.size > 10 * 1024 * 1024) {
      addNotification("File size must be under 10 MB.", "error");
      return;
    }
    if (filePreviewUrl) URL.revokeObjectURL(filePreviewUrl);
    setFile(picked);
    setFilePreviewUrl(URL.createObjectURL(picked));
  };

  const handleSend = async () => {
    if (!groupId || sending) return;
    const hasText = text.trim().length > 0;
    if (!hasText && !file) return;

    if (isBlocked) {
      addNotification("You are muted from sending messages in this class chat.", "error");
      return;
    }

    emitStopTyping();
    setSending(true);
    try {
      const form = new FormData();
      form.append("content", text.trim());
      if (file) form.append("file", file);

      const res = await axios.post(`/chat/groups/${groupId}/messages`, form, {
        headers: { "Content-Type": "multipart/form-data" },
      });

      const msg = res.data.message;
      setMessages((prev) => {
        if (prev.some((m) => m._id === msg._id)) return prev;
        return [...prev, msg].sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
      });

      setText("");
      clearSelectedFile();
    } catch (e) {
      addNotification(e.response?.data?.error || "Failed to send message", "error");
    } finally {
      setSending(false);
    }
  };

  const handleDeleteMessage = async (messageId) => {
    if (!groupId) return;
    try {
      await axios.delete(`/chat/groups/${groupId}/messages/${messageId}`);
      setMessages((prev) => prev.filter((m) => m._id !== messageId));
    } catch (e) {
      addNotification(e.response?.data?.error || "Failed to delete message", "error");
    }
  };

  const handleToggleBlockStudent = async (studentId, currentlyBlocked) => {
    if (!isTeacher || !groupId) return;
    setModLoadingId(studentId);
    try {
      const endpoint = currentlyBlocked
        ? `/chat/groups/${groupId}/unblock`
        : `/chat/groups/${groupId}/block`;
      const res = await axios.post(endpoint, { studentId });
      setBlockedSet(new Set((res.data.blocked || []).map((id) => id.toString())));
      addNotification(
        currentlyBlocked ? "Student unmuted in class chat." : "Student muted in class chat.",
        "success"
      );
    } catch (e) {
      addNotification(e.response?.data?.error || "Moderation update failed", "error");
    } finally {
      setModLoadingId(null);
    }
  };

  const visibleMessages = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return messages;
    return messages.filter(
      (m) =>
        m.content?.toLowerCase().includes(q) ||
        m.senderName?.toLowerCase().includes(q) ||
        m.originalFileName?.toLowerCase().includes(q)
    );
  }, [messages, searchQuery]);

  const typingList = Object.values(typingUsers);
  const typingText =
    typingList.length === 1
      ? `${typingList[0]} is typing…`
      : typingList.length === 2
        ? `${typingList[0]} and ${typingList[1]} are typing…`
        : typingList.length > 2
          ? `${typingList.length} members are typing…`
          : "";

  const enrolledStudents = classData?.students || [];

  return (
    <>
      <div className="glass-panel chat-shell fade-in-up">
        {/* Header */}
        <div className="chat-header">
          <div className="chat-header-meta">
            <div className="chat-header-icon">
              <FiMessageSquare size={19} />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 style={{ fontSize: "1.02rem", margin: 0 }}>
                  {classData?.className || "Class"} Chat
                </h3>
                <span className="chat-online-pill" title={onlineUsers.map((u) => u.name).join(", ")}>
                  <span className="socket-dot online" />
                  {Math.max(onlineUsers.length, 1)} online
                </span>
              </div>
              <p style={{ fontSize: "0.77rem", marginTop: "0.1rem" }}>
                {loading ? "Loading conversation…" : `${messages.length} messages`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              className={`btn btn-sm ${showSearch ? "btn-primary" : "btn-secondary"}`}
              onClick={() => {
                setShowSearch((v) => !v);
                if (showSearch) setSearchQuery("");
              }}
              title="Search messages"
            >
              <FiSearch size={14} /> Search
            </button>

            {isTeacher && (
              <button
                type="button"
                className={`btn btn-sm ${showModeration ? "btn-primary" : "btn-secondary"}`}
                onClick={() => setShowModeration((v) => !v)}
              >
                <FiShield size={14} /> Moderation
                {blockedSet.size > 0 && (
                  <span
                    style={{
                      background: "var(--danger)",
                      color: "#fff",
                      fontSize: "0.66rem",
                      padding: "0 5px",
                      borderRadius: "999px",
                      fontWeight: 800,
                    }}
                  >
                    {blockedSet.size}
                  </span>
                )}
              </button>
            )}
          </div>
        </div>

        {/* Search Bar */}
        {showSearch && (
          <div className="chat-search-bar">
            <FiSearch size={14} style={{ color: "var(--text-muted)" }} />
            <input
              type="text"
              className="form-control"
              style={{ padding: "0.38rem 0.7rem", fontSize: "0.84rem" }}
              placeholder="Search messages, sender name, or file…"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              autoFocus
            />
            {searchQuery && (
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setSearchQuery("")}
              >
                <FiX size={14} />
              </button>
            )}
          </div>
        )}

        {/* Teacher Moderation Panel */}
        {isTeacher && showModeration && (
          <div className="chat-moderation-panel">
            <div className="flex items-center justify-between">
              <strong style={{ fontSize: "0.84rem", color: "var(--text-main)" }}>
                Chat Permissions ({enrolledStudents.length} students)
              </strong>
              <span style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>
                Muted students can read chat but cannot send messages
              </span>
            </div>

            {enrolledStudents.length === 0 ? (
              <p style={{ fontSize: "0.8rem", marginTop: "0.5rem" }}>No students enrolled yet.</p>
            ) : (
              <div className="chat-moderation-grid">
                {enrolledStudents.map((s) => {
                  const sid = s.student?._id?.toString();
                  const isMuted = blockedSet.has(sid);
                  return (
                    <div key={sid} className="chat-mod-item">
                      <div className="flex items-center gap-2" style={{ minWidth: 0 }}>
                        <div
                          className="avatar"
                          style={{ width: "28px", height: "28px", fontSize: "0.68rem" }}
                        >
                          {getInitials(s.student?.name)}
                        </div>
                        <div style={{ minWidth: 0 }}>
                          <div
                            style={{
                              fontSize: "0.82rem",
                              fontWeight: 600,
                              whiteSpace: "nowrap",
                              overflow: "hidden",
                              textOverflow: "ellipsis",
                            }}
                          >
                            {s.student?.name}
                          </div>
                          <div style={{ fontSize: "0.7rem", color: "var(--text-muted)" }}>
                            Roll #{s.rollNo || "—"}
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        disabled={modLoadingId === sid}
                        className={`btn btn-sm ${isMuted ? "btn-success" : "btn-danger"}`}
                        style={{ padding: "0.28rem 0.6rem", fontSize: "0.74rem" }}
                        onClick={() => handleToggleBlockStudent(sid, isMuted)}
                      >
                        {isMuted ? (
                          <>
                            <FiCheckCircle size={12} /> Unmute
                          </>
                        ) : (
                          <>
                            <FiSlash size={12} /> Mute
                          </>
                        )}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Messages Stream */}
        <div ref={listRef} className="chat-messages">
          {hasMore && !searchQuery && (
            <div className="text-center" style={{ marginBottom: "0.5rem" }}>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={loadOlderMessages}
                disabled={loadingMore}
              >
                {loadingMore ? "Loading older…" : "Load earlier messages"}
              </button>
            </div>
          )}

          {loading ? (
            <div className="empty-state" style={{ border: "none", margin: "auto" }}>
              <p>Loading chat history…</p>
            </div>
          ) : visibleMessages.length === 0 ? (
            <div className="empty-state" style={{ border: "none", margin: "auto" }}>
              <div className="empty-state-icon">💬</div>
              <p>
                {searchQuery
                  ? "No messages match your search."
                  : "No messages yet. Start the class conversation!"}
              </p>
            </div>
          ) : (
            visibleMessages.map((m, idx) => {
              const mine = m.sender?.toString() === user?._id?.toString();
              const senderIsTeacher =
                m.senderRole === "teacher" ||
                (classData?.teacher?._id && m.sender?.toString() === classData.teacher._id.toString());

              const prevMsg = visibleMessages[idx - 1];
              const currentDay = formatDateGroup(m.createdAt);
              const prevDay = prevMsg ? formatDateGroup(prevMsg.createdAt) : null;
              const showDateDivider = currentDay !== prevDay;

              const canDelete = (mine && isWithinDeleteWindow(m.createdAt)) || isTeacher;
              const fullMediaUrl = resolveMediaUrl(m.mediaUrl);

              return (
                <React.Fragment key={m._id}>
                  {showDateDivider && (
                    <div className="chat-date-divider">
                      <span>{currentDay}</span>
                    </div>
                  )}

                  <div className={`chat-row ${mine ? "mine" : "theirs"}`}>
                    {!mine && (
                      <div
                        className="avatar"
                        style={{ width: "30px", height: "30px", fontSize: "0.7rem" }}
                      >
                        {getInitials(m.senderName)}
                      </div>
                    )}

                    <div className="chat-bubble">
                      <div className="chat-bubble-header">
                        <span className="chat-sender-name">
                          {mine ? "You" : m.senderName || "Member"}
                          {senderIsTeacher && <span className="chat-teacher-tag">Teacher</span>}
                        </span>

                        <div className="flex items-center gap-2">
                          <span className="chat-time">{formatClock(m.createdAt)}</span>
                          {canDelete && (
                            <button
                              type="button"
                              className="chat-delete-btn"
                              onClick={() => handleDeleteMessage(m._id)}
                              title="Delete message"
                            >
                              <FiTrash2 size={12} />
                            </button>
                          )}
                        </div>
                      </div>

                      {m.content && <div className="chat-text">{m.content}</div>}

                      {m.mediaUrl && (
                        <div>
                          {m.mediaType === "image" && (
                            <img
                              src={fullMediaUrl}
                              alt={m.originalFileName || "attachment"}
                              className="chat-media-image"
                              onClick={() => setLightboxUrl(fullMediaUrl)}
                            />
                          )}
                          {m.mediaType === "pdf" && (
                            <a
                              href={fullMediaUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="chat-media-pdf"
                            >
                              <FiFileText size={16} style={{ color: "#a5b4fc", flexShrink: 0 }} />
                              <span style={{ fontWeight: 600 }}>
                                {m.originalFileName || "Document.pdf"}
                              </span>
                              <FiExternalLink size={13} style={{ color: "var(--text-muted)" }} />
                            </a>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </React.Fragment>
              );
            })
          )}
        </div>

        {/* Typing Indicator */}
        {typingText && (
          <div className="chat-typing-bar">
            <div className="typing-dots">
              <span />
              <span />
              <span />
            </div>
            <span>{typingText}</span>
          </div>
        )}

        {/* Composer */}
        <div className="chat-composer">
          {isBlocked ? (
            <div className="chat-blocked-banner">
              <FiSlash size={16} />
              <span>You have been muted by the instructor in this class chat.</span>
            </div>
          ) : (
            <>
              {file && (
                <div className="chat-file-chip">
                  {file.type.startsWith("image/") && filePreviewUrl ? (
                    <img src={filePreviewUrl} alt="preview" className="chat-file-thumb" />
                  ) : (
                    <FiFileText size={18} style={{ color: "#a5b4fc" }} />
                  )}
                  <span style={{ maxWidth: "220px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    {file.name}
                  </span>
                  <button
                    type="button"
                    className="toast-close"
                    onClick={clearSelectedFile}
                    title="Remove attachment"
                  >
                    <FiX size={14} />
                  </button>
                </div>
              )}

              <div className="chat-composer-row">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*,application/pdf"
                  className="chat-file-input"
                  onChange={(e) => onPickFile(e.target.files?.[0])}
                />

                <button
                  type="button"
                  className="btn btn-secondary"
                  style={{ padding: "0.62rem 0.78rem" }}
                  onClick={() => fileInputRef.current?.click()}
                  disabled={!groupId || sending}
                  title="Attach image or PDF (max 10MB)"
                >
                  <FiPaperclip size={17} />
                </button>

                <textarea
                  className="form-control chat-textarea"
                  placeholder="Write a message… (Enter to send, Shift+Enter for new line)"
                  value={text}
                  onChange={(e) => handleTextChange(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      handleSend();
                    }
                  }}
                  disabled={!groupId || sending}
                  rows={1}
                />

                <button
                  type="button"
                  className="btn btn-primary"
                  style={{ padding: "0.62rem 1.05rem" }}
                  onClick={handleSend}
                  disabled={sending || !groupId || (!text.trim() && !file)}
                >
                  <FiSend size={16} />
                  <span className="nav-user-name">{sending ? "Sending" : "Send"}</span>
                </button>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Image Lightbox */}
      {lightboxUrl && (
        <div className="modal-overlay" style={{ zIndex: 1200 }} onClick={() => setLightboxUrl(null)}>
          <div style={{ position: "relative", maxWidth: "90vw", maxHeight: "90vh" }}>
            <button
              type="button"
              className="btn btn-secondary"
              style={{
                position: "absolute",
                top: "-14px",
                right: "-14px",
                borderRadius: "50%",
                padding: "0.45rem",
              }}
              onClick={() => setLightboxUrl(null)}
            >
              <FiX size={16} />
            </button>
            <img
              src={lightboxUrl}
              alt="Full preview"
              style={{
                maxWidth: "90vw",
                maxHeight: "85vh",
                borderRadius: "14px",
                border: "1px solid var(--border-strong)",
                boxShadow: "var(--shadow-lg)",
              }}
            />
          </div>
        </div>
      )}
    </>
  );
};

export default ClassChat;
