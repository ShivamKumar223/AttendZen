import React, { useState, useContext } from "react";
import { FiUsers, FiCopy, FiCheck, FiBook, FiMessageSquare, FiArrowRight } from "react-icons/fi";
import { useNavigate } from "react-router-dom";
import { NotificationContext } from "../context/NotificationContext";

const ACCENTS = [
  "#6366f1",
  "#0ea5e9",
  "#10b981",
  "#f59e0b",
  "#ec4899",
];

const getInitials = (name = "") =>
  name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase() || "?";

const ClassCard = ({ classData, isTeacher, index = 0 }) => {
  const navigate = useNavigate();
  const { unreadChats } = useContext(NotificationContext);
  const [copied, setCopied] = useState(false);

  const accent = ACCENTS[index % ACCENTS.length];
  const unreadChatCount = unreadChats?.[classData._id] || 0;

  const handleCopyCode = (e) => {
    e.stopPropagation();
    navigator.clipboard.writeText(classData.classCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div
      className="glass-panel class-card fade-in-up"
      onClick={() => navigate(`/class/${classData._id}`)}
      style={{ animationDelay: `${Math.min(index, 8) * 0.05}s` }}
    >
      <div className="card-accent-strip" style={{ background: accent }} />

      <div className="flex items-start justify-between gap-2">
        <div style={{ flex: 1, minWidth: 0 }}>
          <h3
            style={{
              fontSize: "1.06rem",
              fontWeight: 700,
              marginBottom: "0.4rem",
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
            }}
          >
            {classData.className}
          </h3>
          <div className="flex items-center gap-2 flex-wrap">
            <span className="chip">
              <FiBook size={11} /> {classData.subject}
            </span>
            <span className={`badge ${isTeacher ? "badge-info" : "badge-success"}`}>
              {isTeacher ? "Teacher" : "Enrolled"}
            </span>
          </div>
        </div>

        {unreadChatCount > 0 && (
          <button
            type="button"
            className="chip"
            style={{
              background: "rgba(6, 182, 212, 0.16)",
              borderColor: "rgba(6, 182, 212, 0.4)",
              color: "#67e8f9",
              cursor: "pointer",
            }}
            onClick={(e) => {
              e.stopPropagation();
              navigate(`/class/${classData._id}?tab=Chat`);
            }}
            title="Open unread class chat"
          >
            <FiMessageSquare size={11} /> {unreadChatCount}
          </button>
        )}
      </div>

      <div className="flex items-center gap-2" style={{ marginTop: "0.2rem" }}>
        <div className="avatar" style={{ width: "30px", height: "30px", fontSize: "0.72rem" }}>
          {getInitials(classData.teacher?.name)}
        </div>
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: "0.82rem", color: "var(--text-secondary)", fontWeight: 500 }}>
            {isTeacher ? "You (Instructor)" : classData.teacher?.name}
          </div>
        </div>
      </div>

      <div
        className="flex items-center justify-between"
        style={{
          marginTop: "auto",
          paddingTop: "0.85rem",
          borderTop: "1px solid var(--border-color)",
        }}
      >
        <div className="flex items-center gap-2" style={{ color: "var(--text-muted)", fontSize: "0.82rem" }}>
          <FiUsers size={14} />
          <span>
            {classData.students?.length || 0} student{classData.students?.length !== 1 ? "s" : ""}
          </span>
        </div>

        {isTeacher ? (
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={handleCopyCode}
            title="Copy class join code"
          >
            {copied ? (
              <>
                <FiCheck size={13} style={{ color: "var(--success)" }} /> Copied
              </>
            ) : (
              <>
                <FiCopy size={13} /> {classData.classCode}
              </>
            )}
          </button>
        ) : (
          <span
            className="flex items-center gap-1"
            style={{ fontSize: "0.8rem", fontWeight: 600, color: "#a5b4fc" }}
          >
            Open <FiArrowRight size={13} />
          </span>
        )}
      </div>
    </div>
  );
};

export default ClassCard;
