import React, { useState, useContext } from "react";
import { useNavigate, Link } from "react-router-dom";
import { AuthContext } from "../context/AuthContext";
import AuthShell from "../components/AuthShell";
import { FiMail, FiLock, FiEye, FiEyeOff, FiAlertCircle, FiArrowRight } from "react-icons/fi";

const Login = () => {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const { login } = useContext(AuthContext);
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    const res = await login(email, password);
    setLoading(false);

    if (res.success) {
      navigate("/dashboard");
    } else if (res.emailNotVerified) {
      navigate(`/verify-email?email=${encodeURIComponent(res.email)}&fromLogin=true`);
    } else {
      setError(res.message);
    }
  };

  return (
    <AuthShell
      title="Welcome back"
      subtitle="Sign in to manage your classes, attendance, and live chat."
    >
      {error && (
        <div className="auth-alert error">
          <FiAlertCircle size={16} style={{ flexShrink: 0 }} />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit}>
        <div className="form-group">
          <label className="form-label" htmlFor="login-email">
            Email Address
          </label>
          <div className="input-wrapper">
            <span className="input-icon-left">
              <FiMail size={16} />
            </span>
            <input
              id="login-email"
              type="email"
              className="form-control has-left-icon"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              disabled={loading}
              placeholder="name@institution.edu"
            />
          </div>
        </div>

        <div className="form-group">
          <div className="flex justify-between items-center">
            <label className="form-label" htmlFor="login-password">
              Password
            </label>
            <Link
              to="/forgot-password"
              style={{ fontSize: "0.8rem", color: "#a5b4fc", textDecoration: "none", fontWeight: 600 }}
            >
              Forgot password?
            </Link>
          </div>
          <div className="input-wrapper">
            <span className="input-icon-left">
              <FiLock size={16} />
            </span>
            <input
              id="login-password"
              type={showPassword ? "text" : "password"}
              className="form-control has-left-icon has-right-icon"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              disabled={loading}
              placeholder="Enter your password"
            />
            <button
              type="button"
              className="input-icon-right"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? "Hide password" : "Show password"}
            >
              {showPassword ? <FiEyeOff size={16} /> : <FiEye size={16} />}
            </button>
          </div>
        </div>

        <button
          type="submit"
          className="btn btn-primary w-full"
          style={{ marginTop: "0.5rem", padding: "0.78rem" }}
          disabled={loading}
        >
          {loading ? "Signing in…" : <>Sign In <FiArrowRight size={16} /></>}
        </button>
      </form>

      <p className="text-center mt-6 text-sm">
        New to AttendZen?{" "}
        <Link to="/signup" style={{ color: "#a5b4fc", fontWeight: 700, textDecoration: "none" }}>
          Create an account
        </Link>
      </p>
    </AuthShell>
  );
};

export default Login;
