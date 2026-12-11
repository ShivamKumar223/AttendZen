import React, { useContext, useEffect, useRef, useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { AuthContext } from "../context/AuthContext";
import { NotificationContext } from "../context/NotificationContext";
import { SocketContext } from "../context/SocketContext";
import {
  FiLogOut,
  FiBell,
  FiTrash2,
  FiCheckCircle,
  FiXCircle,
  FiInfo,
  FiGrid,
  FiUser,
  FiCheck,
} from "react-icons/fi";

const getInitials = (name = "") =>
  name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase() || "?";

const notifIcon = (type) => {
  if (type === "success") return <FiCheckCircle size={15} style={{ color: "var(--success)" }} />;
  if (type === "error") return <FiXCircle size={15} style={{ color: "var(--danger)" }} />;
  return <FiInfo size={15} style={{ color: "var(--primary)" }} />;
};

const timeLabel = (date) => {
  const diff = Math.max(0, Math.floor((Date.now() - new Date(date)) / 1000));
  if (diff < 60) return "just now";
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return new Date(date).toLocaleDateString("en-IN", { day: "2-digit", month: "short" });
};

const Navbar = () => {
  const { user, logout } = useContext(AuthContext);
  const {
    notifications,
    unreadCount,
    markAllRead,
    clearAll,
    deleteNotification,
  } = useContext(NotificationContext);
  const { isConnected } = useContext(SocketContext);

  const navigate = useNavigate();
  const [showDropdown, setShowDropdown] = useState(false);
  const dropdownRef = useRef(null);

  useEffect(() => {
    const onClickOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setShowDropdown(false);
      }
    };
    document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, []);

  const handleBellClick = () => {
    const nextOpen = !showDropdown;
    setShowDropdown(nextOpen);
    if (nextOpen && unreadCount > 0) {
      markAllRead();
    }
  };

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  return (
    <>
      <nav className="glass-nav">
        <div className="container navbar-inner">
          <div className="flex items-center gap-4">
            <Link to="/dashboard" className="nav-brand">
              <img src="/logo.png" alt="AttendZen logo" className="nav-brand-logo" />
              <span className="nav-brand-text">
                Attend<span className="brand-accent">Zen</span>
              </span>
            </Link>

            <div className="nav-links">
              <NavLink
                to="/dashboard"
                className={({ isActive }) => `nav-link ${isActive ? "active" : ""}`}
              >
                <FiGrid size={15} /> Dashboard
              </NavLink>
              <NavLink
                to="/profile"
                className={({ isActive }) => `nav-link ${isActive ? "active" : ""}`}
              >
                <FiUser size={15} /> Profile
              </NavLink>
            </div>
          </div>

        <div className="flex items-center gap-3">
          {/* Live Socket.IO connection indicator */}
          <div
            className="socket-pill"
            title={isConnected ? "Real-time updates active" : "Reconnecting to real-time server"}
          >
            <span className={`socket-dot ${isConnected ? "online" : "offline"}`} />
            <span className="socket-pill-label">{isConnected ? "Live" : "Reconnecting"}</span>
          </div>

          {/* Notification Bell */}
          <div ref={dropdownRef} style={{ position: "relative" }}>
            <button
              className="btn btn-ghost"
              style={{
                borderRadius: "50%",
                width: "40px",
                height: "40px",
                padding: 0,
                position: "relative",
              }}
              onClick={handleBellClick}
              aria-label="Notifications"
            >
              <FiBell
                size={19}
                className={unreadCount > 0 ? "bell-pulse" : ""}
                style={{ color: unreadCount > 0 ? "var(--primary)" : "var(--text-muted)" }}
              />
              {unreadCount > 0 && (
                <span
                  style={{
                    position: "absolute",
                    top: "2px",
                    right: "2px",
                    background: "var(--danger)",
                    color: "#fff",
                    fontSize: "0.62rem",
                    fontWeight: 800,
                    minWidth: "17px",
                    height: "17px",
                    padding: "0 4px",
                    borderRadius: "999px",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    border: "2px solid var(--bg-darker)",
                  }}
                >
                  {unreadCount > 9 ? "9+" : unreadCount}
                </span>
              )}
            </button>

            {showDropdown && (
              <div className="notif-dropdown">
                <div className="notif-header">
                  <span>Notifications</span>
                  <div className="flex items-center gap-2">
                    {unreadCount > 0 && (
                      <button
                        className="btn btn-ghost"
                        style={{ padding: "0.25rem 0.5rem", fontSize: "0.74rem", border: "none" }}
                        onClick={markAllRead}
                      >
                        <FiCheck size={12} /> Read
                      </button>
                    )}
                    {notifications.length > 0 && (
                      <button
                        className="btn btn-ghost"
                        style={{
                          padding: "0.25rem 0.5rem",
                          fontSize: "0.74rem",
                          border: "none",
                          color: "#f87171",
                        }}
                        onClick={clearAll}
                      >
                        <FiTrash2 size={12} /> Clear
                      </button>
                    )}
                  </div>
                </div>

                <div className="notif-list">
                  {notifications.length === 0 ? (
                    <div className="notif-empty">
                      <FiBell size={22} style={{ opacity: 0.4, marginBottom: "0.5rem" }} />
                      <div>You're all caught up</div>
                    </div>
                  ) : (
                    notifications.slice(0, 25).map((n) => (
                      <div key={n._id} className={`notif-item ${!n.isRead ? "unread" : ""}`}>
                        <div style={{ marginTop: "2px", flexShrink: 0 }}>{notifIcon(n.type)}</div>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ color: "var(--text-main)", wordBreak: "break-word" }}>
                            {n.message}
                          </div>
                          <div
                            style={{
                              fontSize: "0.72rem",
                              color: "var(--text-muted)",
                              marginTop: "0.22rem",
                            }}
                          >
                            {timeLabel(n.createdAt)}
                          </div>
                        </div>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            deleteNotification(n._id);
                          }}
                          className="toast-close"
                          title="Delete notification"
                        >
                          <FiTrash2 size={13} />
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>

          {/* User Profile Link */}
          <Link
            to="/profile"
            className="flex items-center gap-2"
            style={{
              textDecoration: "none",
              padding: "0.25rem 0.65rem 0.25rem 0.25rem",
              borderRadius: "999px",
              border: "1px solid var(--border-color)",
              background: "rgba(255,255,255,0.03)",
            }}
          >
            <div className="avatar" style={{ width: "32px", height: "32px", fontSize: "0.75rem" }}>
              {getInitials(user?.name)}
            </div>
            <span
              className="nav-user-name"
              style={{ fontWeight: 600, fontSize: "0.86rem", color: "var(--text-main)" }}
            >
              {user?.name?.split(" ")[0]}
            </span>
          </Link>

          {/* Logout */}
          <button
            className="btn btn-ghost"
            onClick={handleLogout}
            style={{
              borderRadius: "50%",
              width: "38px",
              height: "38px",
              padding: 0,
              color: "#f87171",
            }}
            title="Logout"
            aria-label="Logout"
          >
            <FiLogOut size={16} />
          </button>
        </div>
      </div>
    </nav>

    {/* Mobile-first bottom navigation */}
    <div className="mobile-bottom-nav">
      <NavLink
        to="/dashboard"
        className={({ isActive }) => `mobile-bottom-link ${isActive ? "active" : ""}`}
      >
        <FiGrid size={18} />
        <span>Dashboard</span>
      </NavLink>
      <NavLink
        to="/profile"
        className={({ isActive }) => `mobile-bottom-link ${isActive ? "active" : ""}`}
      >
        <FiUser size={18} />
        <span>Profile</span>
      </NavLink>
    </div>
  </>
  );
};

export default Navbar;
