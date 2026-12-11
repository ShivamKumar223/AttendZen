import React, { useState, useEffect, useContext } from "react";
import { useNavigate, Link } from "react-router-dom";
import { AuthContext } from "../context/AuthContext";
import { NotificationContext } from "../context/NotificationContext";
import {
  FiLock,
  FiMail,
  FiRefreshCw,
  FiArrowLeft,
  FiShield,
  FiEye,
  FiEyeOff,
  FiAlertCircle,
  FiCheckCircle,
} from "react-icons/fi";

const ForgotPassword = () => {
  const [step, setStep] = useState(1);
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPw, setShowPw] = useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);

  const [timer, setTimer] = useState(60);
  const canResend = timer <= 0;

  const { forgotPassword, resetPassword } = useContext(AuthContext);
  const { addNotification } = useContext(NotificationContext);
  const navigate = useNavigate();

  useEffect(() => {
    if (step !== 2 || timer <= 0) return;
    const interval = setInterval(() => {
      setTimer((prev) => prev - 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [timer, step]);

  const handleSendOtp = async (e) => {
    e.preventDefault();
    if (!email) {
      setError("Please enter your email address.");
      return;
    }

    setError("");
    setSuccess("");
    setLoading(true);
    const res = await forgotPassword(email);
    setLoading(false);

    if (res.success) {
      setSuccess("Reset OTP sent to your email.");
      addNotification("Password reset OTP sent to your email.", "success");
      setStep(2);
      setTimer(60);
    } else {
      setError(res.message);
      addNotification(res.message, "error");
    }
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    if (otp.length !== 6 || isNaN(otp)) {
      setError("Please enter a valid 6-digit OTP.");
      return;
    }
    if (newPassword.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setError("");
    setSuccess("");
    setLoading(true);
    const res = await resetPassword(email, otp, newPassword);
    setLoading(false);

    if (res.success) {
      setSuccess("Password reset successfully! Redirecting to login…");
      addNotification("Password reset successfully!", "success");
      setTimeout(() => navigate("/login"), 1600);
    } else {
      setError(res.message);
      addNotification(res.message, "error");
    }
  };

  const handleResendOtp = async () => {
    if (!canResend) return;
    setError("");
    setSuccess("");
    setResending(true);

    const res = await forgotPassword(email);
    setResending(false);

    if (res.success) {
      setSuccess("A new password reset OTP has been sent.");
      addNotification("New password reset OTP sent.", "success");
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
            {step === 1 ? <FiLock size={26} /> : <FiShield size={26} />}
          </div>
          <h2 style={{ fontSize: "1.6rem" }}>
            {step === 1 ? "Reset your password" : "Create new password"}
          </h2>
          <p style={{ fontSize: "0.88rem", marginTop: "0.45rem", wordBreak: "break-word" }}>
            {step === 1 ? (
              "Enter your registered email and we will send a 6-digit recovery OTP."
            ) : (
              <>
                Recovery OTP sent to <strong style={{ color: "var(--text-main)" }}>{email}</strong>
              </>
            )}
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

        {step === 1 ? (
          <form onSubmit={handleSendOtp}>
            <div className="form-group">
              <label className="form-label" htmlFor="fp-email">
                Email Address
              </label>
              <div className="input-wrapper">
                <span className="input-icon-left">
                  <FiMail size={16} />
                </span>
                <input
                  id="fp-email"
                  type="email"
                  className="form-control has-left-icon"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  disabled={loading}
                  placeholder="name@example.com"
                />
              </div>
            </div>

            <button type="submit" className="btn btn-primary w-full" disabled={loading}>
              {loading ? "Sending OTP…" : "Send Recovery OTP"}
            </button>
          </form>
        ) : (
          <>
            <form onSubmit={handleResetPassword}>
              <div className="form-group">
                <label className="form-label text-center" htmlFor="fp-otp">
                  Recovery OTP
                </label>
                <input
                  id="fp-otp"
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
                    fontSize: "1.55rem",
                    letterSpacing: "0.45rem",
                    fontWeight: 800,
                    fontFamily: "monospace",
                  }}
                />
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="fp-new-pw">
                  New Password
                </label>
                <div className="input-wrapper">
                  <span className="input-icon-left">
                    <FiLock size={16} />
                  </span>
                  <input
                    id="fp-new-pw"
                    type={showPw ? "text" : "password"}
                    className="form-control has-left-icon has-right-icon"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    required
                    disabled={loading}
                    placeholder="At least 6 characters"
                  />
                  <button
                    type="button"
                    className="input-icon-right"
                    onClick={() => setShowPw((v) => !v)}
                    aria-label="Toggle password visibility"
                  >
                    {showPw ? <FiEyeOff size={16} /> : <FiEye size={16} />}
                  </button>
                </div>
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="fp-confirm-pw">
                  Confirm New Password
                </label>
                <input
                  id="fp-confirm-pw"
                  type={showPw ? "text" : "password"}
                  className="form-control"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                  disabled={loading}
                  placeholder="Repeat new password"
                />
              </div>

              <button type="submit" className="btn btn-primary w-full" disabled={loading}>
                {loading ? "Resetting…" : "Reset Password"}
              </button>
            </form>

            <div className="flex justify-center mt-4">
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                style={{ border: "none" }}
                onClick={handleResendOtp}
                disabled={!canResend || resending}
              >
                <FiRefreshCw className={resending ? "bell-pulse" : ""} size={13} />
                {resending ? "Resending…" : canResend ? "Resend OTP" : `Resend in ${timer}s`}
              </button>
            </div>
          </>
        )}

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

export default ForgotPassword;
