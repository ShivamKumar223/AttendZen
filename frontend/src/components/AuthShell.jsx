import React from "react";
import { FiBell, FiCheckCircle, FiMessageSquare } from "react-icons/fi";

const HIGHLIGHTS = [
  {
    icon: <FiCheckCircle size={17} />,
    title: "Instant Attendance Tracking",
    desc: "Mark, notify, and finalize class attendance with real-time student analytics.",
  },
  {
    icon: <FiBell size={17} />,
    title: "Live Socket.IO Notifications",
    desc: "Real-time alerts for join requests, approvals, and attendance status updates.",
  },
  {
    icon: <FiMessageSquare size={17} />,
    title: "Integrated Class Group Chat",
    desc: "Collaborate with classmates and teachers with media sharing and moderation.",
  },
];

const AuthShell = ({ title, subtitle, children }) => {
  return (
    <div className="auth-page fade-in-up">
      <div className="glass-panel auth-shell">
        <div className="auth-showcase">
          <div>
            <div className="flex items-center gap-3" style={{ marginBottom: "1.5rem" }}>
              <img
                src="/logo.png"
                alt="AttendZen logo"
                style={{ width: "44px", height: "44px", objectFit: "contain", borderRadius: "10px" }}
              />
              <div>
                <div style={{ fontSize: "1.4rem", fontWeight: 800, color: "var(--text-main)" }}>
                  Attend<span className="brand-accent">Zen</span>
                </div>
                <div style={{ fontSize: "0.78rem", color: "var(--text-muted)" }}>
                  Smart Classroom Workspace
                </div>
              </div>
            </div>

            <h1 style={{ fontSize: "1.75rem", lineHeight: 1.25, marginBottom: "0.75rem" }}>
              Attendance & classroom communication,{" "}
              <span className="brand-accent">synchronized.</span>
            </h1>
            <p style={{ fontSize: "0.92rem", lineHeight: 1.6 }}>
              Built for modern educators and students with real-time notifications, clean analytics,
              and seamless class chat.
            </p>
          </div>

          <div className="auth-feature-list">
            {HIGHLIGHTS.map((item) => (
              <div key={item.title} className="auth-feature-item">
                <div className="auth-feature-icon">{item.icon}</div>
                <div>
                  <div style={{ fontSize: "0.86rem", fontWeight: 700, color: "var(--text-main)" }}>
                    {item.title}
                  </div>
                  <div style={{ fontSize: "0.78rem", color: "var(--text-muted)", marginTop: "0.15rem" }}>
                    {item.desc}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="auth-form-panel">
          <div style={{ marginBottom: "1.5rem" }}>
            <h2 style={{ fontSize: "1.6rem", marginBottom: "0.35rem" }}>
              {title}
            </h2>
            <p style={{ fontSize: "0.88rem" }}>{subtitle}</p>
          </div>
          {children}
        </div>
      </div>
    </div>
  );
};

export default AuthShell;
