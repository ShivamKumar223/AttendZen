/* eslint-disable react-refresh/only-export-components */
import React, { createContext, useContext, useEffect, useState, useCallback, useRef } from "react";
import axios from "axios";
import { AuthContext } from "./AuthContext";
import { SocketContext } from "./SocketContext";

export const NotificationContext = createContext();

// Web Audio notification chime
function playTone(type = "info") {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.connect(gain);
    gain.connect(ctx.destination);

    if (type === "success") {
      osc.frequency.setValueAtTime(523, ctx.currentTime);
      osc.frequency.setValueAtTime(659, ctx.currentTime + 0.08);
      osc.frequency.setValueAtTime(784, ctx.currentTime + 0.16);
    } else if (type === "error") {
      osc.frequency.setValueAtTime(320, ctx.currentTime);
      osc.frequency.setValueAtTime(220, ctx.currentTime + 0.16);
    } else if (type === "chat") {
      osc.frequency.setValueAtTime(660, ctx.currentTime);
      osc.frequency.setValueAtTime(880, ctx.currentTime + 0.08);
    } else {
      osc.frequency.setValueAtTime(784, ctx.currentTime);
      osc.frequency.setValueAtTime(659, ctx.currentTime + 0.12);
    }

    osc.type = "sine";
    gain.gain.setValueAtTime(0.18, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.42);

    osc.start(ctx.currentTime);
    osc.stop(ctx.currentTime + 0.42);
  } catch {
    // Audio blocked or unavailable
  }
}

export const NotificationProvider = ({ children }) => {
  const { user } = useContext(AuthContext);
  const { socket } = useContext(SocketContext);

  const [notifications, setNotifications] = useState([]);
  const [toasts, setToasts] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [unreadChats, setUnreadChats] = useState({});
  const [activeChatClassId, setActiveChatClassId] = useState(null);
  const idRef = useRef(0);

  const fetchNotifications = useCallback(async () => {
    if (!user) return;
    try {
      const res = await axios.get("/notifications");
      const list = Array.isArray(res.data) ? res.data : [];
      setNotifications(list);
      setUnreadCount(list.filter((n) => !n.isRead).length);
    } catch (error) {
      console.error(error);
    }
  }, [user]);

  useEffect(() => {
    if (!user) return;
    let active = true;
    axios
      .get("/notifications")
      .then((res) => {
        if (!active) return;
        const list = Array.isArray(res.data) ? res.data : [];
        setNotifications(list);
        setUnreadCount(list.filter((n) => !n.isRead).length);
      })
      .catch((error) => console.error(error));
    return () => {
      active = false;
    };
  }, [user]);

  const removeToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const addToast = useCallback((message, type = "info", options = {}) => {
    const id = ++idRef.current;
    const toast = {
      id,
      message,
      type,
      title: options.title || null,
      actionPath: options.actionPath || null,
    };

    setToasts((prev) => [toast, ...prev].slice(0, 5));
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, options.duration || 4500);

    if (!options.silent) {
      playTone(type);
    }
  }, []);

  // Public helper for UI actions & socket notifications
  const addNotification = useCallback(
    (message, type = "info", options = {}) => {
      addToast(message, type, options);
    },
    [addToast]
  );

  const prependSocketNotification = useCallback(
    (notif, fallbackMessage, fallbackType = "info", options = {}) => {
      if (notif && notif._id) {
        setNotifications((prev) => {
          if (prev.some((n) => n._id === notif._id)) return prev;
          return [notif, ...prev];
        });
        if (!notif.isRead) {
          setUnreadCount((c) => c + 1);
        }
      } else {
        fetchNotifications();
      }
      addToast(notif?.message || fallbackMessage, notif?.type || fallbackType, options);
    },
    [addToast, fetchNotifications]
  );

  const markAllRead = useCallback(async () => {
    try {
      await axios.put("/notifications/read");
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
    } catch (error) {
      console.error(error);
    }
  }, []);

  const deleteNotification = useCallback(async (id) => {
    try {
      await axios.delete(`/notifications/${id}`);
      setNotifications((prev) => {
        const target = prev.find((n) => n._id === id);
        if (target && !target.isRead) {
          setUnreadCount((c) => Math.max(0, c - 1));
        }
        return prev.filter((n) => n._id !== id);
      });
    } catch (error) {
      console.error(error);
    }
  }, []);

  const clearAll = useCallback(async () => {
    try {
      await axios.delete("/notifications");
      setNotifications([]);
      setUnreadCount(0);
    } catch (error) {
      console.error(error);
    }
  }, []);

  const clearChatUnread = useCallback((classId) => {
    if (!classId) return;
    setUnreadChats((prev) => {
      if (!prev[classId]) return prev;
      const next = { ...prev };
      delete next[classId];
      return next;
    });
  }, []);

  const updateActiveChatClassId = useCallback(
    (classId) => {
      setActiveChatClassId(classId);
      if (classId) {
        clearChatUnread(classId);
      }
    },
    [clearChatUnread]
  );

  // Real-time Socket.IO notification listeners
  useEffect(() => {
    if (!socket) return;

    const onJoinRequest = (data) => {
      prependSocketNotification(data?.notification, data?.message, "info", {
        title: "New Join Request",
        actionPath: data?.classId ? `/class/${data.classId}` : null,
      });
    };

    const onResponse = (data) => {
      const type = data?.status === "accepted" ? "success" : "error";
      prependSocketNotification(data?.notification, data?.message, type, {
        title: data?.status === "accepted" ? "Request Accepted" : "Request Declined",
        actionPath: data?.status === "accepted" && data?.classId ? `/class/${data.classId}` : null,
      });
    };

    const onAttendance = (data) => {
      prependSocketNotification(data?.notification, data?.message, data?.type || "info", {
        title: "Attendance Update",
        actionPath: data?.classId ? `/class/${data.classId}` : null,
      });
    };

    const onStudentRemoved = (data) => {
      prependSocketNotification(data?.notification, data?.message, "error", {
        title: "Class Enrollment Update",
      });
    };

    const onChatBlockStatus = (data) => {
      prependSocketNotification(
        data?.notification,
        data?.message,
        data?.blocked ? "error" : "success",
        {
          title: data?.blocked ? "Chat Muted" : "Chat Unmuted",
          actionPath: data?.classId ? `/class/${data.classId}` : null,
        }
      );
    };

    const onChatNotification = (data) => {
      if (!data?.classId) return;
      // Suppress toast & badge if user is currently viewing this class's chat
      if (activeChatClassId && activeChatClassId === data.classId) return;

      setUnreadChats((prev) => ({
        ...prev,
        [data.classId]: (prev[data.classId] || 0) + 1,
      }));

      addToast(`${data.senderName}: ${data.preview}`, "chat", {
        title: `${data.className} · Class Chat`,
        actionPath: `/class/${data.classId}?tab=Chat`,
        duration: 4000,
      });
    };

    socket.on("new-join-request", onJoinRequest);
    socket.on("request-response", onResponse);
    socket.on("attendance-notification", onAttendance);
    socket.on("student-removed", onStudentRemoved);
    socket.on("chat-block-status", onChatBlockStatus);
    socket.on("chat-notification", onChatNotification);

    return () => {
      socket.off("new-join-request", onJoinRequest);
      socket.off("request-response", onResponse);
      socket.off("attendance-notification", onAttendance);
      socket.off("student-removed", onStudentRemoved);
      socket.off("chat-block-status", onChatBlockStatus);
      socket.off("chat-notification", onChatNotification);
    };
  }, [socket, activeChatClassId, prependSocketNotification, addToast]);

  const visibleNotifications = user ? notifications : [];
  const visibleUnreadCount = user ? unreadCount : 0;
  const visibleUnreadChats = user ? unreadChats : {};

  return (
    <NotificationContext.Provider
      value={{
        notifications: visibleNotifications,
        toasts,
        unreadCount: visibleUnreadCount,
        unreadChats: visibleUnreadChats,
        activeChatClassId,
        setActiveChatClassId: updateActiveChatClassId,
        clearChatUnread,
        addNotification,
        removeToast,
        markAllRead,
        clearAll,
        deleteNotification,
        fetchNotifications,
      }}
    >
      {children}
    </NotificationContext.Provider>
  );
};
