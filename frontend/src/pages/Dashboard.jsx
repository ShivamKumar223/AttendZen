import React, { useState, useEffect, useContext, useMemo, useCallback } from "react";
import axios from "axios";
import { AuthContext } from "../context/AuthContext";
import { NotificationContext } from "../context/NotificationContext";
import { SocketContext } from "../context/SocketContext";
import Navbar from "../components/Navbar";
import ClassCard from "../components/ClassCard";
import {
  FiPlus,
  FiLogIn,
  FiSearch,
  FiBookOpen,
  FiUsers,
  FiLayers,
  FiX,
} from "react-icons/fi";

const Dashboard = () => {
  const { user } = useContext(AuthContext);
  const { addNotification } = useContext(NotificationContext);
  const { socket } = useContext(SocketContext);

  const [teachingClasses, setTeachingClasses] = useState([]);
  const [enrolledClasses, setEnrolledClasses] = useState([]);
  const [fetching, setFetching] = useState(true);

  const [showCreateClass, setShowCreateClass] = useState(false);
  const [showJoinClass, setShowJoinClass] = useState(false);

  const [activeSection, setActiveSection] = useState("teaching");
  const [searchQuery, setSearchQuery] = useState("");

  const [className, setClassName] = useState("");
  const [subject, setSubject] = useState("");
  const [joinCode, setJoinCode] = useState("");
  const [rollNo, setRollNo] = useState("");
  const [loading, setLoading] = useState(false);

  const fetchClasses = useCallback(async () => {
    try {
      const res = await axios.get("/classes");
      setTeachingClasses(res.data.teaching || []);
      setEnrolledClasses(res.data.enrolled || []);
    } catch (error) {
      console.error(error);
    } finally {
      setFetching(false);
    }
  }, []);

  useEffect(() => {
    fetchClasses();
  }, [fetchClasses]);

  // Real-time Socket.IO sync when classes/enrollment change
  useEffect(() => {
    if (!socket) return;
    const onRefresh = () => fetchClasses();

    socket.on("request-response", onRefresh);
    socket.on("class-updated", onRefresh);
    socket.on("student-removed", onRefresh);
    socket.on("class-deleted", onRefresh);

    return () => {
      socket.off("request-response", onRefresh);
      socket.off("class-updated", onRefresh);
      socket.off("student-removed", onRefresh);
      socket.off("class-deleted", onRefresh);
    };
  }, [socket, fetchClasses]);

  // Close modals on Escape
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === "Escape") {
        setShowCreateClass(false);
        setShowJoinClass(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const handleCreateClass = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await axios.post("/classes", { className, subject });
      setShowCreateClass(false);
      setClassName("");
      setSubject("");
      setActiveSection("teaching");
      await fetchClasses();
      addNotification(`Class "${className}" created successfully!`, "success");
    } catch (error) {
      addNotification(error.response?.data?.message || "Error creating class", "error");
    } finally {
      setLoading(false);
    }
  };

  const handleJoinClass = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await axios.post("/requests", { classId: joinCode.trim(), rollNo: rollNo.trim() });
      setShowJoinClass(false);
      setJoinCode("");
      setRollNo("");
      addNotification("Join request sent! You'll be notified when accepted.", "success");
    } catch (error) {
      addNotification(error.response?.data?.message || "Error joining class", "error");
    } finally {
      setLoading(false);
    }
  };

  const totalStudentsTaught = useMemo(
    () => teachingClasses.reduce((sum, c) => sum + (c.students?.length || 0), 0),
    [teachingClasses]
  );

  const filterList = useCallback(
    (list) => {
      const q = searchQuery.trim().toLowerCase();
      if (!q) return list;
      return list.filter(
        (c) =>
          c.className?.toLowerCase().includes(q) ||
          c.subject?.toLowerCase().includes(q) ||
          c.classCode?.toLowerCase().includes(q) ||
          c.teacher?.name?.toLowerCase().includes(q)
      );
    },
    [searchQuery]
  );

  const filteredTeaching = filterList(teachingClasses);
  const filteredEnrolled = filterList(enrolledClasses);

  const firstName = user?.name?.split(" ")[0] || "there";
  const greetHour = new Date().getHours();
  const greeting =
    greetHour < 12 ? "Good morning" : greetHour < 17 ? "Good afternoon" : "Good evening";

  return (
    <>
      <Navbar />
      <div className="container">
        {/* Hero Banner */}
        <div className="hero-banner fade-in-up">
          <div className="flex items-center justify-between flex-wrap gap-4">
            <div>
              <h2 style={{ fontSize: "1.5rem" }}>
                {greeting}, <span className="brand-accent">{firstName}</span>
              </h2>
              <p style={{ marginTop: "0.3rem", fontSize: "0.92rem" }}>
                Manage your classrooms, track live attendance, and collaborate in class chat.
              </p>
            </div>

            <div className="flex gap-3 flex-res">
              <button className="btn btn-secondary" onClick={() => setShowJoinClass(true)}>
                <FiLogIn size={15} /> Join Class
              </button>
              <button className="btn btn-primary" onClick={() => setShowCreateClass(true)}>
                <FiPlus size={15} /> Create Class
              </button>
            </div>
          </div>
        </div>

        {/* Summary KPI Cards */}
        <div className="grid grid-cols-1 grid-cols-md-3 mb-4 fade-in-up">
          <div className="glass-panel stat-card">
            <div
              className="stat-icon-box"
              style={{ background: "var(--primary-soft)", color: "#a5b4fc" }}
            >
              <FiLayers />
            </div>
            <div>
              <div className="stat-value">{teachingClasses.length}</div>
              <div className="stat-label">Classes Teaching</div>
            </div>
          </div>

          <div className="glass-panel stat-card">
            <div
              className="stat-icon-box"
              style={{ background: "rgba(6, 182, 212, 0.14)", color: "#67e8f9" }}
            >
              <FiBookOpen />
            </div>
            <div>
              <div className="stat-value">{enrolledClasses.length}</div>
              <div className="stat-label">Enrolled Classes</div>
            </div>
          </div>

          <div className="glass-panel stat-card">
            <div
              className="stat-icon-box"
              style={{ background: "var(--success-soft)", color: "var(--success)" }}
            >
              <FiUsers />
            </div>
            <div>
              <div className="stat-value">{totalStudentsTaught}</div>
              <div className="stat-label">Total Students</div>
            </div>
          </div>
        </div>

        {/* Toolbar: Segmented tabs + Search */}
        <div className="dashboard-toolbar fade-in-up">
          <div className="segmented-control" role="tablist">
            <button
              role="tab"
              aria-selected={activeSection === "teaching"}
              className={`segmented-btn ${activeSection === "teaching" ? "active" : ""}`}
              onClick={() => setActiveSection("teaching")}
            >
              Classes I Teach
              <span
                style={{
                  fontSize: "0.72rem",
                  padding: "0.08rem 0.45rem",
                  borderRadius: "999px",
                  background:
                    activeSection === "teaching"
                      ? "rgba(255,255,255,0.2)"
                      : "rgba(255,255,255,0.08)",
                }}
              >
                {teachingClasses.length}
              </span>
            </button>

            <button
              role="tab"
              aria-selected={activeSection === "enrolled"}
              className={`segmented-btn ${activeSection === "enrolled" ? "active" : ""}`}
              onClick={() => setActiveSection("enrolled")}
            >
              Enrolled Classes
              <span
                style={{
                  fontSize: "0.72rem",
                  padding: "0.08rem 0.45rem",
                  borderRadius: "999px",
                  background:
                    activeSection === "enrolled"
                      ? "rgba(255,255,255,0.2)"
                      : "rgba(255,255,255,0.08)",
                }}
              >
                {enrolledClasses.length}
              </span>
            </button>
          </div>

          <div className="input-wrapper" style={{ width: "min(320px, 100%)" }}>
            <span className="input-icon-left">
              <FiSearch size={15} />
            </span>
            <input
              type="text"
              className="form-control has-left-icon"
              placeholder="Search class, subject, or code…"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
        </div>

        {/* Teaching Section */}
        {activeSection === "teaching" && (
          <div>
            {fetching ? (
              <div className="empty-state">
                <p>Loading your classes…</p>
              </div>
            ) : filteredTeaching.length === 0 ? (
              <div className="empty-state fade-in-up">
                <div className="empty-state-icon">🏫</div>
                <p>
                  {searchQuery
                    ? "No teaching classes match your search."
                    : "You haven't created any classes yet."}
                </p>
                {!searchQuery && (
                  <button className="btn btn-primary" onClick={() => setShowCreateClass(true)}>
                    <FiPlus size={14} /> Create your first class
                  </button>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 grid-cols-sm-2 grid-cols-md-3">
                {filteredTeaching.map((cls, i) => (
                  <ClassCard key={cls._id} classData={cls} isTeacher={true} index={i} />
                ))}
              </div>
            )}
          </div>
        )}

        {/* Enrolled Section */}
        {activeSection === "enrolled" && (
          <div>
            {fetching ? (
              <div className="empty-state">
                <p>Loading enrolled classes…</p>
              </div>
            ) : filteredEnrolled.length === 0 ? (
              <div className="empty-state fade-in-up">
                <div className="empty-state-icon">🎒</div>
                <p>
                  {searchQuery
                    ? "No enrolled classes match your search."
                    : "You are not enrolled in any classes yet."}
                </p>
                {!searchQuery && (
                  <button className="btn btn-secondary" onClick={() => setShowJoinClass(true)}>
                    <FiLogIn size={14} /> Join a class
                  </button>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 grid-cols-sm-2 grid-cols-md-3">
                {filteredEnrolled.map((cls, i) => (
                  <ClassCard key={cls._id} classData={cls} isTeacher={false} index={i} />
                ))}
              </div>
            )}
          </div>
        )}

        {/* Create Class Modal */}
        {showCreateClass && (
          <div className="modal-overlay" onClick={() => setShowCreateClass(false)}>
            <div
              className="glass-panel card modal-box"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between mb-4">
                <h3>Create New Class</h3>
                <button
                  type="button"
                  className="btn btn-ghost"
                  style={{ borderRadius: "50%", padding: "0.4rem" }}
                  onClick={() => setShowCreateClass(false)}
                >
                  <FiX size={16} />
                </button>
              </div>

              <form onSubmit={handleCreateClass}>
                <div className="form-group">
                  <label className="form-label" htmlFor="create-class-name">
                    Class Name
                  </label>
                  <input
                    id="create-class-name"
                    className="form-control"
                    type="text"
                    placeholder="e.g. CS-301 Computer Networks"
                    value={className}
                    onChange={(e) => setClassName(e.target.value)}
                    required
                  />
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="create-class-subject">
                    Subject
                  </label>
                  <input
                    id="create-class-subject"
                    className="form-control"
                    type="text"
                    placeholder="e.g. Computer Science"
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    required
                  />
                </div>

                <div className="flex gap-3 mt-4">
                  <button
                    type="button"
                    className="btn btn-secondary w-full"
                    onClick={() => setShowCreateClass(false)}
                  >
                    Cancel
                  </button>
                  <button type="submit" className="btn btn-primary w-full" disabled={loading}>
                    {loading ? "Creating…" : "Create Class"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Join Class Modal */}
        {showJoinClass && (
          <div className="modal-overlay" onClick={() => setShowJoinClass(false)}>
            <div
              className="glass-panel card modal-box"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between mb-4">
                <h3>Join a Class</h3>
                <button
                  type="button"
                  className="btn btn-ghost"
                  style={{ borderRadius: "50%", padding: "0.4rem" }}
                  onClick={() => setShowJoinClass(false)}
                >
                  <FiX size={16} />
                </button>
              </div>

              <form onSubmit={handleJoinClass}>
                <div className="form-group">
                  <label className="form-label" htmlFor="join-code">
                    Class Code
                  </label>
                  <input
                    id="join-code"
                    className="form-control"
                    type="text"
                    placeholder="e.g. A1B2C3"
                    value={joinCode}
                    onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                    required
                    style={{ letterSpacing: "0.14em", fontWeight: 700, fontFamily: "monospace" }}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="join-roll">
                    Roll Number
                  </label>
                  <input
                    id="join-roll"
                    className="form-control"
                    type="text"
                    placeholder="e.g. 2026-101"
                    value={rollNo}
                    onChange={(e) => setRollNo(e.target.value)}
                    required
                  />
                </div>

                <div className="flex gap-3 mt-4">
                  <button
                    type="button"
                    className="btn btn-secondary w-full"
                    onClick={() => setShowJoinClass(false)}
                  >
                    Cancel
                  </button>
                  <button type="submit" className="btn btn-primary w-full" disabled={loading}>
                    {loading ? "Sending…" : "Send Join Request"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </>
  );
};

export default Dashboard;
