import React, { useState, useEffect, useContext } from "react";
import { useNavigate, useSearchParams, Link } from "react-router-dom";
import { AuthContext } from "../context/AuthContext";
import { NotificationContext } from "../context/NotificationContext";
import { FiShield, FiRefreshCw, FiArrowLeft, FiAlertCircle, FiCheckCircle } from "react-icons/fi";

const VerifyEmail = () => {
  const [searchParams] = useSearchParams();
  const email = searchParams.get("email") || "";

  const [otp, setOtp] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [timer, setTimer] = useState(60);
  const canResend = timer <= 0;

  const { verifyOtp, resendOtp } = useContext(AuthContext);
  const { addNotification } = useContext(NotificationContext);
  const navigate = useNavigate();

  useEffect(() => {
    if (!email) {
      addNotification("Invalid email parameter.", "error");
      navigate("/login");
    }
  }, [email, navigate, addNotification]);

  useEffect(() => {
    if (timer <= 0) return;
    const interval = setInterval(() => {
      setTimer((prev) => prev - 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [timer]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (otp.length !== 6 || isNaN(otp)) {
      setError("Please enter a valid 6-digit OTP.");
      return;
    }

    setError("");
    setSuccess("");
    setLoading(true);

    const res = await verifyOtp(email, otp);
    setLoading(false);

    if (res.success) {
      setSuccess("Email verified! Redirecting to dashboard…");
      addNotification("Email verified! Welcome to AttendZen.", "success");
      setTimeout(() => navigate("/dashboard"), 1200);
    } else {
      setError(res.message);
      addNotification(res.message, "error");
    }
  };

  const handleResend = async () => {
    if (!canResend) return;
    setError("");
    setSuccess("");
    setResending(true);

    const res = await resendOtp(email);
    setResending(false);

    if (res.success) {
      setSuccess("A new verification OTP has been sent.");
      addNotification("A new OTP has been sent to your email.", "success");
      setTimer(60);
    } else {
      setError(res.message);
      addNotification(res.message, "error");
    }
  };

  return (
    <div className="auth-page fade-in-up">
      <div className="glass-panel card" style={{ maxWidth: "440px", width: "100%", padding: "2.25rem 2rem" }}>
        <div className="text-center" style={{ marginBottom: "1.5rem" }}>
          <div
            style={{
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              width: "58px",
              height: "58px",
              borderRadius: "16px",
              background: "var(--primary-soft)",
              border: "1px solid rgba(99, 102, 241, 0.3)",
              marginBottom: "1rem",
              color: "#a5b4fc",
            }}
          >
            <FiShield size={26} />
          </div>
          <h2 style={{ fontSize: "1.6rem" }}>
            Verify your email
          </h2>
          <p style={{ fontSize: "0.88rem", marginTop: "0.45rem", wordBreak: "break-word" }}>
            Enter the 6-digit verification code sent to{" "}
            <strong style={{ color: "var(--text-main)" }}>{email}</strong>
          </p>
        </div>

        {error && (
          <div className="auth-alert error">
            <FiAlertCircle size={16} style={{ flexShrink: 0 }} />
            <span>{error}</span>
          </div>
        )}
        {success && (
          <div className="auth-alert success">
            <FiCheckCircle size={16} style={{ flexShrink: 0 }} />
            <span>{success}</span>
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label className="form-label text-center" htmlFor="verify-otp">
              6-Digit OTP Code
            </label>
            <input
              id="verify-otp"
              type="text"
              maxLength={6}
              className="form-control"
              value={otp}
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
              required
              disabled={loading}
              placeholder="000000"
              style={{
                textAlign: "center",
                fontSize: "1.7rem",
                letterSpacing: "0.55rem",
                fontWeight: 800,
                padding: "0.75rem",
                fontFamily: "monospace",
              }}
            />
          </div>

          <button type="submit" className="btn btn-primary w-full" disabled={loading}>
            {loading ? "Verifying…" : "Verify & Continue"}
          </button>
        </form>

        <div className="flex justify-center mt-4">
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            style={{ border: "none" }}
            onClick={handleResend}
            disabled={!canResend || resending}
          >
            <FiRefreshCw className={resending ? "bell-pulse" : ""} size={13} />
            {resending ? "Resending…" : canResend ? "Resend OTP" : `Resend in ${timer}s`}
          </button>
        </div>

        <div className="divider" />

        <div className="text-center">
          <Link
            to="/login"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "0.4rem",
              fontSize: "0.85rem",
              color: "var(--text-muted)",
              textDecoration: "none",
            }}
          >
            <FiArrowLeft size={14} /> Back to Sign In
          </Link>
        </div>
      </div>
    </div>
  );
};

export default VerifyEmail;
