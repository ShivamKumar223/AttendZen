import React, { useState, useContext, useEffect } from "react";
import { Link } from "react-router-dom";
import axios from "axios";
import { AuthContext } from "../context/AuthContext";
import { NotificationContext } from "../context/NotificationContext";
import Navbar from "../components/Navbar";
import {
  FiEdit3,
  FiSave,
  FiX,
  FiArrowLeft,
  FiUser,
  FiMail,
  FiPhone,
  FiLock,
  FiShield,
  FiEye,
  FiEyeOff,
} from "react-icons/fi";

const getInitials = (name = "") =>
  name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase() || "?";

const Profile = () => {
  const { user, updateProfile } = useContext(AuthContext);
  const { addNotification } = useContext(NotificationContext);

  const [isEditing, setIsEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [showPw, setShowPw] = useState(false);
  const [classCounts, setClassCounts] = useState({ teaching: 0, enrolled: 0 });

  const [form, setForm] = useState(() => ({
    name: user?.name || "",
    email: user?.email || "",
    mobile: user?.mobile || "",
    password: "",
    confirmPassword: "",
  }));

  const [errors, setErrors] = useState({});

  const startEditing = () => {
    setForm({
      name: user?.name || "",
      email: user?.email || "",
      mobile: user?.mobile || "",
      password: "",
      confirmPassword: "",
    });
    setErrors({});
    setIsEditing(true);
  };

  useEffect(() => {
    axios
      .get("/classes")
      .then((res) => {
        setClassCounts({
          teaching: res.data.teaching?.length || 0,
          enrolled: res.data.enrolled?.length || 0,
        });
      })
      .catch(() => {});
  }, []);

  const handleChange = (e) => {
    setForm((f) => ({ ...f, [e.target.name]: e.target.value }));
    setErrors((err) => ({ ...err, [e.target.name]: "" }));
  };

  const validate = () => {
    const errs = {};
    if (!form.name.trim()) errs.name = "Name is required";
    if (!form.email.trim()) errs.email = "Email is required";
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) errs.email = "Invalid email address";
    if (form.password && form.password.length < 6)
      errs.password = "Password must be at least 6 characters";
    if (form.password && form.password !== form.confirmPassword)
      errs.confirmPassword = "Passwords do not match";
    return errs;
  };

  const handleSave = async (e) => {
    e.preventDefault();
    const errs = validate();
    if (Object.keys(errs).length) {
      setErrors(errs);
      return;
    }
    setSaving(true);
    const payload = { name: form.name, email: form.email, mobile: form.mobile };
    if (form.password) payload.password = form.password;
    const result = await updateProfile(payload);
    setSaving(false);

    if (result.success) {
      addNotification("Profile updated successfully!", "success");
      setIsEditing(false);
      setForm((f) => ({ ...f, password: "", confirmPassword: "" }));
    } else {
      addNotification(result.message || "Failed to update profile", "error");
    }
  };

  const handleCancel = () => {
    setIsEditing(false);
    setErrors({});
    setForm({
      name: user?.name || "",
      email: user?.email || "",
      mobile: user?.mobile || "",
      password: "",
      confirmPassword: "",
    });
  };

  const pwStrength = (pw) => {
    if (!pw) return null;
    let score = 0;
    if (pw.length >= 8) score++;
    if (/[A-Z]/.test(pw)) score++;
    if (/[0-9]/.test(pw)) score++;
    if (/[^A-Za-z0-9]/.test(pw)) score++;
    if (score <= 1) return { label: "Weak", color: "var(--danger)", width: "25%" };
    if (score === 2) return { label: "Fair", color: "var(--warning)", width: "50%" };
    if (score === 3) return { label: "Good", color: "#38bdf8", width: "75%" };
    return { label: "Strong", color: "var(--success)", width: "100%" };
  };

  const strength = pwStrength(form.password);

  return (
    <>
      <Navbar />
      <div className="container" style={{ maxWidth: "700px" }}>
        <div className="flex items-center gap-3 mb-4 fade-in-up">
          <Link
            to="/dashboard"
            className="btn btn-ghost"
            style={{ borderRadius: "50%", width: "38px", height: "38px", padding: 0 }}
            aria-label="Back to dashboard"
          >
            <FiArrowLeft size={18} />
          </Link>
          <div>
            <h2 style={{ fontSize: "1.45rem", margin: 0 }}>
              My Profile
            </h2>
            <p style={{ fontSize: "0.84rem" }}>Manage your personal information and security</p>
          </div>
        </div>

        {/* Profile Hero */}
        <div
          className="glass-panel fade-in-up"
          style={{
            padding: "1.6rem",
            marginBottom: "1.35rem",
            borderLeft: "4px solid var(--primary)",
            display: "flex",
            alignItems: "center",
            gap: "1.25rem",
            flexWrap: "wrap",
          }}
        >
          <div
            className="avatar"
            style={{ width: "76px", height: "76px", fontSize: "1.7rem" }}
          >
            {getInitials(user?.name)}
          </div>
          <div style={{ flex: 1, minWidth: "160px" }}>
            <h3 style={{ fontSize: "1.28rem" }}>{user?.name}</h3>
            <p style={{ fontSize: "0.86rem", marginTop: "0.2rem" }}>{user?.email}</p>
            <div className="flex flex-wrap gap-2" style={{ marginTop: "0.65rem" }}>
              <span className="badge badge-info">{classCounts.teaching} Teaching</span>
              <span className="badge badge-success">{classCounts.enrolled} Enrolled</span>
              <span className="badge badge-success">✓ Verified</span>
            </div>
          </div>

          {!isEditing && (
            <button className="btn btn-secondary" onClick={startEditing}>
              <FiEdit3 size={15} /> Edit Profile
            </button>
          )}
        </div>

        {/* Details / Form */}
        <div className="glass-panel card fade-in-up">
          <form onSubmit={handleSave}>
            <div className="section-header" style={{ marginBottom: "1.25rem" }}>
              <div className="section-header-title">
                <FiUser size={17} style={{ color: "var(--primary)" }} />
                <h3 style={{ fontSize: "1.05rem" }}>
                  {isEditing ? "Edit Account Information" : "Account Information"}
                </h3>
              </div>
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="profile-name">
                <span className="flex items-center gap-2">
                  <FiUser size={13} /> Full Name
                </span>
              </label>
              {isEditing ? (
                <>
                  <input
                    id="profile-name"
                    name="name"
                    className="form-control"
                    value={form.name}
                    onChange={handleChange}
                    placeholder="Your full name"
                    style={errors.name ? { borderColor: "var(--danger)" } : {}}
                  />
                  {errors.name && (
                    <span style={{ fontSize: "0.78rem", color: "#f87171" }}>{errors.name}</span>
                  )}
                </>
              ) : (
                <div
                  className="form-control"
                  style={{ background: "rgba(0,0,0,0.2)", borderColor: "var(--border-color)" }}
                >
                  {user?.name || "—"}
                </div>
              )}
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="profile-email">
                <span className="flex items-center gap-2">
                  <FiMail size={13} /> Email Address
                </span>
              </label>
              {isEditing ? (
                <>
                  <input
                    id="profile-email"
                    name="email"
                    type="email"
                    className="form-control"
                    value={form.email}
                    onChange={handleChange}
                    placeholder="your@email.com"
                    style={errors.email ? { borderColor: "var(--danger)" } : {}}
                  />
                  {errors.email && (
                    <span style={{ fontSize: "0.78rem", color: "#f87171" }}>{errors.email}</span>
                  )}
                </>
              ) : (
                <div
                  className="form-control"
                  style={{ background: "rgba(0,0,0,0.2)", borderColor: "var(--border-color)" }}
                >
                  {user?.email || "—"}
                </div>
              )}
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="profile-mobile">
                <span className="flex items-center gap-2">
                  <FiPhone size={13} /> Mobile Number
                </span>
              </label>
              {isEditing ? (
                <input
                  id="profile-mobile"
                  name="mobile"
                  type="tel"
                  className="form-control"
                  value={form.mobile}
                  onChange={handleChange}
                  placeholder="+91 00000 00000"
                />
              ) : (
                <div
                  className="form-control"
                  style={{ background: "rgba(0,0,0,0.2)", borderColor: "var(--border-color)" }}
                >
                  {user?.mobile || "—"}
                </div>
              )}
            </div>

            {isEditing && (
              <>
                <div className="divider" style={{ margin: "1.4rem 0 1.2rem" }} />
                <div className="flex items-center gap-2 mb-4">
                  <FiLock size={16} style={{ color: "var(--primary)" }} />
                  <h3 style={{ fontSize: "0.98rem" }}>
                    Change Password{" "}
                    <span style={{ fontWeight: 400, fontSize: "0.78rem", color: "var(--text-muted)" }}>
                      (leave blank to keep current)
                    </span>
                  </h3>
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="profile-password">
                    New Password
                  </label>
                  <div className="input-wrapper">
                    <input
                      id="profile-password"
                      name="password"
                      type={showPw ? "text" : "password"}
                      className="form-control has-right-icon"
                      value={form.password}
                      onChange={handleChange}
                      placeholder="Min. 6 characters"
                      style={errors.password ? { borderColor: "var(--danger)" } : {}}
                    />
                    <button
                      type="button"
                      className="input-icon-right"
                      onClick={() => setShowPw((v) => !v)}
                    >
                      {showPw ? <FiEyeOff size={16} /> : <FiEye size={16} />}
                    </button>
                  </div>
                  {errors.password && (
                    <span style={{ fontSize: "0.78rem", color: "#f87171" }}>{errors.password}</span>
                  )}
                  {form.password && strength && (
                    <div style={{ marginTop: "0.4rem" }}>
                      <div
                        style={{
                          height: "4px",
                          borderRadius: "999px",
                          background: "rgba(255,255,255,0.08)",
                          overflow: "hidden",
                        }}
                      >
                        <div
                          style={{
                            width: strength.width,
                            height: "100%",
                            borderRadius: "999px",
                            background: strength.color,
                            transition: "width 0.35s ease",
                          }}
                        />
                      </div>
                      <span
                        style={{
                          fontSize: "0.72rem",
                          color: strength.color,
                          fontWeight: 600,
                          marginTop: "0.2rem",
                          display: "block",
                        }}
                      >
                        {strength.label}
                      </span>
                    </div>
                  )}
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="profile-confirm-password">
                    Confirm New Password
                  </label>
                  <input
                    id="profile-confirm-password"
                    name="confirmPassword"
                    type={showPw ? "text" : "password"}
                    className="form-control"
                    value={form.confirmPassword}
                    onChange={handleChange}
                    placeholder="Re-enter new password"
                    style={errors.confirmPassword ? { borderColor: "var(--danger)" } : {}}
                  />
                  {errors.confirmPassword && (
                    <span style={{ fontSize: "0.78rem", color: "#f87171" }}>
                      {errors.confirmPassword}
                    </span>
                  )}
                </div>

                <div className="flex gap-3 mt-4" style={{ justifyContent: "flex-end", flexWrap: "wrap" }}>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={handleCancel}
                    disabled={saving}
                  >
                    <FiX size={15} /> Cancel
                  </button>
                  <button type="submit" className="btn btn-primary" disabled={saving}>
                    {saving ? "Saving…" : <><FiSave size={15} /> Save Changes</>}
                  </button>
                </div>
              </>
            )}
          </form>

          {!isEditing && (
            <>
              <div className="divider" />
              <div className="flex items-center gap-2" style={{ fontSize: "0.82rem", color: "var(--text-muted)" }}>
                <FiShield size={15} />
                <span>
                  Your password is securely hashed. Select{" "}
                  <strong style={{ color: "var(--text-main)" }}>Edit Profile</strong> to update it.
                </span>
              </div>
            </>
          )}
        </div>
      </div>
    </>
  );
};

export default Profile;
