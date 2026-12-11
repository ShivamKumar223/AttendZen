import React, { useContext } from "react";
import { useNavigate } from "react-router-dom";
import { NotificationContext } from "../context/NotificationContext";
import { FiBell, FiCheckCircle, FiXCircle, FiMessageSquare, FiX } from "react-icons/fi";

const icons = {
  info: <FiBell size={17} />,
  success: <FiCheckCircle size={17} />,
  error: <FiXCircle size={17} />,
  chat: <FiMessageSquare size={17} />,
};

const colours = {
  info: "var(--primary)",
  success: "var(--success)",
  error: "var(--danger)",
  chat: "var(--secondary)",
};

const NotificationToast = () => {
  const { toasts, removeToast } = useContext(NotificationContext);
  const navigate = useNavigate();

  const handleToastClick = (toast) => {
    if (!toast.actionPath) return;
    removeToast(toast.id);
    navigate(toast.actionPath);
  };

  return (
    <div className="toast-container">
      {toasts.map((toast) => {
        const tone = colours[toast.type] || colours.info;
        return (
          <div
            key={toast.id}
            className={`toast-item ${toast.actionPath ? "clickable" : ""}`}
            style={{ borderLeftColor: tone }}
            onClick={() => handleToastClick(toast)}
          >
            <span className="toast-icon" style={{ color: tone }}>
              {icons[toast.type] || icons.info}
            </span>
            <div className="toast-body">
              {toast.title && <div className="toast-title">{toast.title}</div>}
              <div className="toast-message">{toast.message}</div>
            </div>
            <button
              className="toast-close"
              onClick={(e) => {
                e.stopPropagation();
                removeToast(toast.id);
              }}
              aria-label="Dismiss notification"
            >
              <FiX size={14} />
            </button>
          </div>
        );
      })}
    </div>
  );
};

export default NotificationToast;
