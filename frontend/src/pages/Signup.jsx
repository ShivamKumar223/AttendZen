import React, { useState, useContext } from "react";
import { useNavigate, Link } from "react-router-dom";
import { AuthContext } from "../context/AuthContext";
import AuthShell from "../components/AuthShell";
import {
  FiUser,
  FiMail,
  FiPhone,
  FiLock,
  FiEye,
  FiEyeOff,
  FiAlertCircle,
  FiArrowRight,
} from "react-icons/fi";

const Signup = () => {
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    mobile: "",
    password: "",
  });
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const { register } = useContext(AuthContext);
  const navigate = useNavigate();

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    const res = await register(formData.name, formData.email, formData.mobile, formData.password);
    setLoading(false);

    if (res.success) {
      if (res.needsVerification) {
        navigate(`/verify-email?email=${encodeURIComponent(res.email)}`);
      } else {
        navigate("/dashboard");
      }
    } else {
      setError(res.message);
    }
  };

  return (
    <AuthShell
      title="Create your account"
      subtitle="Join classes as a student or create your own classroom as a teacher."
    >
      {error && (
        <div className="auth-alert error">
          <FiAlertCircle size={16} style={{ flexShrink: 0 }} />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit}>
        <div className="form-group">
          <label className="form-label" htmlFor="signup-name">
            Full Name
          </label>
          <div className="input-wrapper">
            <span className="input-icon-left">
              <FiUser size={16} />
            </span>
            <input
              id="signup-name"
              type="text"
              name="name"
              className="form-control has-left-icon"
              value={formData.name}
              onChange={handleChange}
              required
              disabled={loading}
              placeholder="Aarav Sharma"
            />
          </div>
        </div>

        <div className="form-group">
          <label className="form-label" htmlFor="signup-email">
            Email Address
          </label>
          <div className="input-wrapper">
            <span className="input-icon-left">
              <FiMail size={16} />
            </span>
            <input
              id="signup-email"
              type="email"
              name="email"
              className="form-control has-left-icon"
              value={formData.email}
              onChange={handleChange}
              required
              disabled={loading}
              placeholder="aarav@example.com"
            />
          </div>
        </div>

        <div className="form-group">
          <label className="form-label" htmlFor="signup-mobile">
            Mobile Number
          </label>
          <div className="input-wrapper">
            <span className="input-icon-left">
              <FiPhone size={16} />
            </span>
            <input
              id="signup-mobile"
              type="tel"
              name="mobile"
              className="form-control has-left-icon"
              value={formData.mobile}
              onChange={handleChange}
              required
              disabled={loading}
              placeholder="+91 98765 43210"
            />
          </div>
        </div>

        <div className="form-group">
          <label className="form-label" htmlFor="signup-password">
            Password
          </label>
          <div className="input-wrapper">
            <span className="input-icon-left">
              <FiLock size={16} />
            </span>
            <input
              id="signup-password"
              type={showPassword ? "text" : "password"}
              name="password"
              className="form-control has-left-icon has-right-icon"
              value={formData.password}
              onChange={handleChange}
              required
              minLength={6}
              disabled={loading}
              placeholder="At least 6 characters"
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
          style={{ marginTop: "0.4rem", padding: "0.78rem" }}
          disabled={loading}
        >
          {loading ? "Creating account…" : <>Create Account <FiArrowRight size={16} /></>}
        </button>
      </form>

      <p className="text-center mt-6 text-sm">
        Already have an account?{" "}
        <Link to="/login" style={{ color: "#a5b4fc", fontWeight: 700, textDecoration: "none" }}>
          Sign in
        </Link>
      </p>
    </AuthShell>
  );
};

export default Signup;
