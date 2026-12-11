import React, { useState, useEffect, useContext, useMemo, useCallback } from "react";
import { useParams, useNavigate, useSearchParams } from "react-router-dom";
import axios from "axios";
import { AuthContext } from "../context/AuthContext";
import { NotificationContext } from "../context/NotificationContext";
import { SocketContext } from "../context/SocketContext";
import Navbar from "../components/Navbar";
import ClassChat from "../components/ClassChat/ClassChat";
import {
  FiArrowLeft,
  FiCheck,
  FiX,
  FiUsers,
  FiCalendar,
  FiClock,
  FiTrash2,
  FiAlertTriangle,
  FiMail,
  FiMessageSquare,
  FiCopy,
  FiSearch,
  FiCheckSquare,
  FiChevronDown,
  FiChevronUp,
  FiUserPlus,
  FiMenu,
} from "react-icons/fi";

const getInitials = (name = "") =>
  name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase() || "?";

const TEACHER_TABS = [
  { id: "Attendance", label: "Attendance", icon: <FiCheckSquare size={15} /> },
  { id: "Chat", label: "Class Chat", icon: <FiMessageSquare size={15} /> },
  { id: "Enrolled", label: "Students", icon: <FiUsers size={15} /> },
  { id: "Requests", label: "Requests", icon: <FiUserPlus size={15} /> },
  { id: "History", label: "History", icon: <FiCalendar size={15} /> },
];

const STUDENT_TABS = [
  { id: "Attendance", label: "My Attendance", icon: <FiCheckSquare size={15} /> },
  { id: "Chat", label: "Class Chat", icon: <FiMessageSquare size={15} /> },
];

const rateColor = (rate) =>
  rate >= 75 ? "var(--success)" : rate >= 50 ? "var(--warning)" : "var(--danger)";

const todayInputValue = () => {
  const now = new Date();
  const offset = now.getTimezoneOffset() * 60000;
  return new Date(now.getTime() - offset).toISOString().slice(0, 10);
};

const ClassDetail = () => {
  const { id } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  const { user } = useContext(AuthContext);
  const { addNotification, unreadChats, setActiveChatClassId } = useContext(NotificationContext);
  const { socket } = useContext(SocketContext);

  const [classData, setClassData] = useState(null);
  const [requests, setRequests] = useState([]);
  const [attendanceRecords, setAttendanceRecords] = useState([]);
  const [studentAttendance, setStudentAttendance] = useState([]);
  const [attendanceState, setAttendanceState] = useState({});
  const [attendanceDate, setAttendanceDate] = useState(todayInputValue);
  const [isConfirming, setIsConfirming] = useState(false);

  const initialTab = searchParams.get("tab") || "Attendance";
  const [activeTab, setActiveTab] = useState(initialTab);

  const [studentSearch, setStudentSearch] = useState("");
  const [copiedCode, setCopiedCode] = useState(false);
  const [expandedSessionId, setExpandedSessionId] = useState(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [selectedStudent, setSelectedStudent] = useState(null);
  const [showRemoveConfirm, setShowRemoveConfirm] = useState(false);
  const [pendingRemoveId, setPendingRemoveId] = useState(null);
  const [pendingRemoveName, setPendingRemoveName] = useState("");
  const [isRemoving, setIsRemoving] = useState(false);

  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState("");
  const [isDeleting, setIsDeleting] = useState(false);

  // Sync URL ?tab= changes (e.g. clicking a chat toast while already on ClassDetail)
  useEffect(() => {
    const tabParam = searchParams.get("tab");
    if (tabParam) setActiveTab(tabParam);
  }, [searchParams]);

  // Tell NotificationContext when user is actively viewing this class's chat
  useEffect(() => {
    if (activeTab === "Chat") {
      setActiveChatClassId(id);
    } else {
      setActiveChatClassId(null);
    }
    return () => setActiveChatClassId(null);
  }, [activeTab, id, setActiveChatClassId]);

  const handleTabChange = (tabId) => {
    setActiveTab(tabId);
    setMobileMenuOpen(false);
    setSearchParams(tabId === "Attendance" ? {} : { tab: tabId }, { replace: true });
  };

  const fetchClassDetails = useCallback(async () => {
    try {
      const res = await axios.get("/classes");
      const all = [...(res.data.teaching || []), ...(res.data.enrolled || [])];
      const cls = all.find((c) => c._id === id);
      if (!cls) {
        addNotification("Class not found or you no longer have access.", "error");
        navigate("/dashboard");
        return;
      }
      setClassData(cls);
    } catch (err) {
      console.error(err);
    }
  }, [id, addNotification, navigate]);

  const fetchRequests = useCallback(async () => {
    try {
      const res = await axios.get(`/requests/${id}`);
      setRequests(res.data || []);
    } catch (err) {
      console.error(err);
    }
  }, [id]);

  const fetchAttendanceHistory = useCallback(async () => {
    try {
      const res = await axios.get(`/attendance/class/${id}`);
      setAttendanceRecords(res.data || []);
    } catch (err) {
      console.error(err);
    }
  }, [id]);

  const fetchStudentAttendance = useCallback(async () => {
    try {
      const res = await axios.get(`/attendance/student/${id}`);
      setStudentAttendance(res.data || []);
    } catch (err) {
      console.error(err);
    }
  }, [id]);

  useEffect(() => {
    fetchClassDetails();
  }, [fetchClassDetails]);

  useEffect(() => {
    if (!classData || !user) return;
    if (classData.teacher._id === user._id) {
      fetchRequests();
      fetchAttendanceHistory();
      setAttendanceState((prev) => {
        const next = {};
        classData.students.forEach((s) => {
          next[s.student._id] = prev[s.student._id] ?? null;
        });
        return next;
      });
    } else {
      fetchStudentAttendance();
    }
  }, [classData, user, fetchRequests, fetchAttendanceHistory, fetchStudentAttendance]);

  // Real-time Socket.IO room & event listeners for class updates
  useEffect(() => {
    if (!socket || !id || !user) return;

    const joinClass = () => socket.emit("join-class-room", id);
    joinClass();
    socket.on("connect", joinClass);

    const onNewJoinRequest = (data) => {
      if (!data?.classId || data.classId === id) {
        fetchRequests();
      }
    };

    const onAttendanceUpdated = (data) => {
      if (data?.classId === id) {
        fetchStudentAttendance();
        fetchAttendanceHistory();
      }
    };

    const onClassDeleted = (data) => {
      if (data?.classId === id) {
        addNotification(`Class "${data.className || ""}" was deleted by the teacher.`, "error");
        navigate("/dashboard");
      }
    };

    const onStudentRemoved = (data) => {
      if (data?.classId === id) {
        navigate("/dashboard");
      }
    };

    socket.on("new-join-request", onNewJoinRequest);
    socket.on("attendance-updated", onAttendanceUpdated);
    socket.on("class-deleted", onClassDeleted);
    socket.on("student-removed", onStudentRemoved);

    return () => {
      socket.emit("leave-class-room", id);
      socket.off("connect", joinClass);
      socket.off("new-join-request", onNewJoinRequest);
      socket.off("attendance-updated", onAttendanceUpdated);
      socket.off("class-deleted", onClassDeleted);
      socket.off("student-removed", onStudentRemoved);
    };
  }, [socket, id, user, fetchRequests, fetchStudentAttendance, fetchAttendanceHistory, addNotification, navigate]);

  const handleCopyCode = () => {
    if (!classData?.classCode) return;
    navigator.clipboard.writeText(classData.classCode);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  const handleRequestResponse = async (reqId, status) => {
    try {
      await axios.put(`/requests/${reqId}`, { status });
      await Promise.all([fetchRequests(), fetchClassDetails()]);
      addNotification(
        `Request ${status} successfully.`,
        status === "accepted" ? "success" : "info"
      );
    } catch {
      addNotification("Error updating request", "error");
    }
  };

  const openRemoveConfirm = (studentId, studentName) => {
    setPendingRemoveId(studentId);
    setPendingRemoveName(studentName);
    setShowRemoveConfirm(true);
  };

  const confirmRemoveStudent = async () => {
    setIsRemoving(true);
    try {
      await axios.delete(`/classes/${id}/students/${pendingRemoveId}`);
      addNotification("Student removed successfully.", "success");
      setSelectedStudent(null);
      setShowRemoveConfirm(false);
      fetchClassDetails();
    } catch {
      addNotification("Error removing student", "error");
    }
    setIsRemoving(false);
  };

  const handleAttendanceChange = (studentId, status) => {
    setAttendanceState((prev) => ({ ...prev, [studentId]: status }));
    if (isConfirming) setIsConfirming(false);
  };

  const markAllAttendance = (status) => {
    if (!classData?.students) return;
    const next = {};
    classData.students.forEach((s) => {
      next[s.student._id] = status;
    });
    setAttendanceState(next);
    setIsConfirming(false);
  };

  const handleConfirmAttendance = async () => {
    try {
      const records = Object.keys(attendanceState)
        .filter((sid) => attendanceState[sid])
        .map((studentId) => ({ studentId, status: attendanceState[studentId] }));
      await axios.post("/attendance/notify", {
        classId: id,
        date: new Date(attendanceDate),
        records,
      });
      setIsConfirming(true);
      addNotification("Live notifications sent to students! Click Submit Final to save.", "info");
    } catch {
      addNotification("Error notifying students", "error");
    }
  };

  const handleSubmitAttendance = async () => {
    try {
      const records = Object.keys(attendanceState)
        .filter((sid) => attendanceState[sid])
        .map((studentId) => ({ studentId, status: attendanceState[studentId] }));
      await axios.post("/attendance/submit", {
        classId: id,
        date: new Date(attendanceDate),
        records,
      });
      setIsConfirming(false);
      addNotification("Attendance submitted and students notified!", "success");
      fetchAttendanceHistory();
    } catch {
      addNotification("Error submitting attendance", "error");
    }
  };

  const handleDeleteClass = async () => {
    setIsDeleting(true);
    try {
      await axios.delete(`/classes/${id}`);
      addNotification("Class deleted successfully.", "success");
      navigate("/dashboard");
    } catch (err) {
      addNotification(err.response?.data?.message || "Error deleting class", "error");
      setIsDeleting(false);
    }
  };

  const filteredStudents = useMemo(() => {
    const list = classData?.students || [];
    const q = studentSearch.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (s) =>
        s.student?.name?.toLowerCase().includes(q) ||
        s.student?.email?.toLowerCase().includes(q) ||
        s.rollNo?.toLowerCase().includes(q)
    );
  }, [classData, studentSearch]);

  if (!classData) {
    return (
      <>
        <Navbar />
        <div className="container flex items-center justify-center" style={{ minHeight: "60vh" }}>
          <div className="text-center">
            <div style={{ fontSize: "2.2rem", marginBottom: "0.75rem" }}>⏳</div>
            <p>Loading class workspace…</p>
          </div>
        </div>
      </>
    );
  }

  const isTeacher = classData.teacher._id === user._id;
  const marked = Object.values(attendanceState).filter(Boolean).length;
  const total = classData.students.length;
  const chatUnreadCount = unreadChats?.[id] || 0;

  const getStudentStats = (studentId) => {
    let present = 0;
    attendanceRecords.forEach((record) => {
      const r = record.records.find((rc) => rc.student && rc.student._id === studentId);
      if (r && r.status === "present") present++;
    });
    const tot = attendanceRecords.length;
    const rate = tot ? Math.round((present / tot) * 100) : 0;
    return { present, total: tot, rate };
  };

  const tabsToRender = isTeacher ? TEACHER_TABS : STUDENT_TABS;

  return (
    <>
      <Navbar />
      <div className="container">
        <div className="class-workspace fade-in-up">
          {/* Mobile-first compact class header */}
          <div className="glass-panel class-mobile-bar">
            <div className="flex items-center gap-2" style={{ minWidth: 0 }}>
              <button
                type="button"
                className="btn btn-ghost"
                style={{ borderRadius: "50%", width: "36px", height: "36px", padding: 0 }}
                onClick={() => navigate("/dashboard")}
                aria-label="Back to dashboard"
              >
                <FiArrowLeft size={17} />
              </button>
              <div style={{ minWidth: 0 }}>
                <div
                  style={{
                    fontWeight: 700,
                    fontSize: "1rem",
                    whiteSpace: "nowrap",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                  }}
                >
                  {classData.className}
                </div>
                <div style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>
                  {classData.subject} · {classData.students.length} students
                </div>
              </div>
            </div>

            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open class menu"
            >
              <FiMenu size={16} /> Menu
            </button>
          </div>

          {/* Mobile-first 1-tap horizontal menu options */}
          <div className="class-mobile-strip" role="tablist" aria-label="Class navigation">
            {tabsToRender.map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={activeTab === tab.id}
                className={`class-mobile-pill ${activeTab === tab.id ? "active" : ""}`}
                onClick={() => handleTabChange(tab.id)}
              >
                {tab.icon}
                <span>{tab.label}</span>
                {tab.id === "Requests" && requests.length > 0 && (
                  <span className="class-menu-badge">{requests.length}</span>
                )}
                {tab.id === "Chat" && chatUnreadCount > 0 && activeTab !== "Chat" && (
                  <span className="class-menu-badge chat">{chatUnreadCount}</span>
                )}
              </button>
            ))}
          </div>

          {/* Mobile Drawer Backdrop */}
          {mobileMenuOpen && (
            <div
              className="class-sidebar-backdrop"
              onClick={() => setMobileMenuOpen(false)}
            />
          )}

          {/* Left Class Menu Sidebar (drawer on mobile, sticky left menu on desktop) */}
          <aside className={`class-sidebar ${mobileMenuOpen ? "open" : ""}`} aria-label="Class menu">
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => navigate("/dashboard")}
              >
                <FiArrowLeft size={14} /> All Classes
              </button>

              <button
                type="button"
                className="btn btn-ghost class-sidebar-close"
                style={{ borderRadius: "50%", padding: "0.35rem" }}
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close class menu"
              >
                <FiX size={16} />
              </button>
            </div>

            <div style={{ paddingTop: "0.2rem" }}>
              <h2 style={{ fontSize: "1.18rem", marginBottom: "0.4rem", wordBreak: "break-word" }}>
                {classData.className}
              </h2>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="chip">{classData.subject}</span>
                <span className={`badge ${isTeacher ? "badge-info" : "badge-success"}`}>
                  {isTeacher ? "Instructor" : "Student"}
                </span>
              </div>
              <p style={{ fontSize: "0.8rem", marginTop: "0.55rem" }}>
                {classData.students.length} student{classData.students.length !== 1 ? "s" : ""}
                {!isTeacher && ` · ${classData.teacher.name}`}
              </p>
            </div>

            <div className="divider" style={{ margin: "0.25rem 0" }} />

            <nav className="class-sidebar-nav" aria-label="Class sections">
              {tabsToRender.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  className={`class-menu-item ${activeTab === tab.id ? "active" : ""}`}
                  onClick={() => handleTabChange(tab.id)}
                >
                  <span className="class-menu-item-left">
                    {tab.icon}
                    <span>{tab.label}</span>
                  </span>
                  {tab.id === "Requests" && requests.length > 0 && (
                    <span className="class-menu-badge">{requests.length}</span>
                  )}
                  {tab.id === "Chat" && chatUnreadCount > 0 && activeTab !== "Chat" && (
                    <span className="class-menu-badge chat">{chatUnreadCount}</span>
                  )}
                </button>
              ))}
            </nav>

            <div className="class-sidebar-footer">
              {isTeacher ? (
                <>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm w-full"
                    onClick={handleCopyCode}
                    title="Copy class code"
                  >
                    {copiedCode ? (
                      <>
                        <FiCheck size={14} style={{ color: "var(--success)" }} /> Copied{" "}
                        {classData.classCode}
                      </>
                    ) : (
                      <>
                        <FiCopy size={14} /> Code: {classData.classCode}
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    className="btn btn-danger btn-sm w-full"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      setDeleteConfirmText("");
                      setShowDeleteModal(true);
                    }}
                  >
                    <FiTrash2 size={14} /> Delete Class
                  </button>
                </>
              ) : (
                <div style={{ fontSize: "0.78rem", color: "var(--text-muted)" }}>
                  Instructor:{" "}
                  <strong style={{ color: "var(--text-main)" }}>{classData.teacher.name}</strong>
                </div>
              )}
            </div>
          </aside>

          {/* Main Class Content Area */}
          <main className="class-main-pane">
            {/* Teacher KPI Row */}
            {isTeacher && activeTab !== "Chat" && (
              <div className="grid grid-cols-1 grid-cols-md-3 mb-4">
                <div className="glass-panel stat-card">
                  <div
                    className="stat-icon-box"
                    style={{ background: "var(--primary-soft)", color: "#a5b4fc" }}
                  >
                    <FiUsers />
                  </div>
                  <div>
                    <div className="stat-value">{classData.students.length}</div>
                    <div className="stat-label">Enrolled Students</div>
                  </div>
                </div>

                <div className="glass-panel stat-card">
                  <div
                    className="stat-icon-box"
                    style={{ background: "var(--warning-soft)", color: "var(--warning)" }}
                  >
                    <FiClock />
                  </div>
                  <div>
                    <div className="stat-value">{requests.length}</div>
                    <div className="stat-label">Pending Requests</div>
                  </div>
                </div>

                <div className="glass-panel stat-card">
                  <div
                    className="stat-icon-box"
                    style={{ background: "var(--success-soft)", color: "var(--success)" }}
                  >
                    <FiCalendar />
                  </div>
                  <div>
                    <div className="stat-value">{attendanceRecords.length}</div>
                    <div className="stat-label">Sessions Recorded</div>
                  </div>
                </div>
              </div>
            )}

            {/* ── TEACHER VIEWS ────────────────────────────────────────────────── */}
            {isTeacher ? (
          <>
            {activeTab === "Attendance" && (
              <div className="glass-panel card fade-in-up">
                <div className="section-header">
                  <div>
                    <h3>Mark Class Attendance</h3>
                    <p style={{ fontSize: "0.82rem", marginTop: "0.15rem" }}>
                      Step 1 notifies students via Socket.IO · Step 2 finalizes the record
                    </p>
                  </div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <input
                      type="date"
                      className="form-control"
                      style={{ width: "auto", padding: "0.42rem 0.75rem", fontSize: "0.84rem" }}
                      value={attendanceDate}
                      onChange={(e) => setAttendanceDate(e.target.value)}
                    />
                    <span className="badge badge-info">
                      {marked}/{total} marked
                    </span>
                  </div>
                </div>

                {classData.students.length === 0 ? (
                  <div className="empty-state">
                    <div className="empty-state-icon">🎒</div>
                    <p>No students enrolled yet. Share code {classData.classCode} to invite students.</p>
                  </div>
                ) : (
                  <>
                    {/* Quick Action Bar */}
                    <div className="flex items-center justify-between flex-wrap gap-3 mb-4">
                      <div className="input-wrapper" style={{ width: "min(280px, 100%)" }}>
                        <span className="input-icon-left">
                          <FiSearch size={14} />
                        </span>
                        <input
                          type="text"
                          className="form-control has-left-icon"
                          style={{ paddingTop: "0.45rem", paddingBottom: "0.45rem", fontSize: "0.84rem" }}
                          placeholder="Filter students…"
                          value={studentSearch}
                          onChange={(e) => setStudentSearch(e.target.value)}
                        />
                      </div>

                      <div className="flex gap-2 flex-wrap">
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => markAllAttendance("present")}
                        >
                          <FiCheck size={13} style={{ color: "var(--success)" }} /> All Present
                        </button>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => markAllAttendance("absent")}
                        >
                          <FiX size={13} style={{ color: "#f87171" }} /> All Absent
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={() => markAllAttendance(null)}
                        >
                          Reset
                        </button>
                      </div>
                    </div>

                    <div style={{ display: "flex", flexDirection: "column", gap: "0.6rem" }}>
                      {filteredStudents.map((s) => (
                        <div
                          key={s.student._id}
                          className="flex items-center justify-between flex-wrap gap-2"
                          style={{
                            padding: "0.8rem 1rem",
                            background: "rgba(0,0,0,0.24)",
                            borderRadius: "12px",
                            border: "1px solid var(--border-color)",
                          }}
                        >
                          <div className="flex items-center gap-3">
                            <div
                              className="avatar"
                              style={{ width: "34px", height: "34px", fontSize: "0.75rem" }}
                            >
                              {getInitials(s.student.name)}
                            </div>
                            <div>
                              <div style={{ fontWeight: 600, fontSize: "0.9rem" }}>
                                {s.student.name}
                              </div>
                              <div style={{ fontSize: "0.76rem", color: "var(--text-muted)" }}>
                                Roll #{s.rollNo || "—"}
                              </div>
                            </div>
                          </div>

                          <div className="att-toggle-group">
                            <button
                              type="button"
                              className={`att-pill present ${
                                attendanceState[s.student._id] === "present" ? "active" : ""
                              }`}
                              onClick={() => handleAttendanceChange(s.student._id, "present")}
                            >
                              ✓ Present
                            </button>
                            <button
                              type="button"
                              className={`att-pill absent ${
                                attendanceState[s.student._id] === "absent" ? "active" : ""
                              }`}
                              onClick={() => handleAttendanceChange(s.student._id, "absent")}
                            >
                              ✗ Absent
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>

                    <div
                      className="flex items-center justify-between flex-wrap gap-3 mt-4 pt-4"
                      style={{ borderTop: "1px solid var(--border-color)" }}
                    >
                      <span className="text-sm text-muted">
                        {isConfirming
                          ? "Preview notifications sent! Click Submit Final to save to records."
                          : "Mark students above, then notify and submit."}
                      </span>
                      <div className="flex gap-3 flex-wrap">
                        <button
                          type="button"
                          className="btn btn-secondary"
                          onClick={handleConfirmAttendance}
                          disabled={isConfirming || marked === 0}
                        >
                          {isConfirming ? "✓ Notified" : "1. Confirm & Notify"}
                        </button>
                        <button
                          type="button"
                          className="btn btn-primary"
                          onClick={handleSubmitAttendance}
                          disabled={!isConfirming}
                        >
                          2. Submit Final
                        </button>
                      </div>
                    </div>
                  </>
                )}
              </div>
            )}

            {activeTab === "Requests" && (
              <div className="glass-panel card fade-in-up">
                <div className="section-header">
                  <h3>Pending Join Requests</h3>
                  <span className="badge badge-info">{requests.length} pending</span>
                </div>
                {requests.length === 0 ? (
                  <div className="empty-state">
                    <div className="empty-state-icon">✅</div>
                    <p>No pending join requests right now.</p>
                  </div>
                ) : (
                  <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
                    {requests.map((req) => (
                      <div
                        key={req._id}
                        className="flex items-center justify-between flex-wrap gap-3"
                        style={{
                          padding: "0.9rem 1rem",
                          background: "rgba(0,0,0,0.24)",
                          borderRadius: "12px",
                          border: "1px solid var(--border-color)",
                        }}
                      >
                        <div className="flex items-center gap-3">
                          <div
                            className="avatar"
                            style={{ width: "36px", height: "36px", fontSize: "0.78rem" }}
                          >
                            {getInitials(req.student.name)}
                          </div>
                          <div>
                            <div style={{ fontWeight: 600, fontSize: "0.92rem" }}>
                              {req.student.name}
                            </div>
                            <div style={{ fontSize: "0.78rem", color: "var(--text-muted)" }}>
                              {req.student.email} · Roll #{req.rollNo}
                            </div>
                          </div>
                        </div>
                        <div className="flex gap-2">
                          <button
                            className="btn btn-success btn-sm"
                            onClick={() => handleRequestResponse(req._id, "accepted")}
                          >
                            <FiCheck size={13} /> Accept
                          </button>
                          <button
                            className="btn btn-danger btn-sm"
                            onClick={() => handleRequestResponse(req._id, "rejected")}
                          >
                            <FiX size={13} /> Reject
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {activeTab === "Enrolled" && (
              <div className="glass-panel card fade-in-up">
                <div className="section-header">
                  <div className="section-header-title">
                    <h3>Enrolled Students</h3>
                    <span className="badge badge-info">{classData.students.length}</span>
                  </div>

                  <div className="input-wrapper" style={{ width: "min(280px, 100%)" }}>
                    <span className="input-icon-left">
                      <FiSearch size={14} />
                    </span>
                    <input
                      type="text"
                      className="form-control has-left-icon"
                      style={{ paddingTop: "0.45rem", paddingBottom: "0.45rem", fontSize: "0.84rem" }}
                      placeholder="Search by name, email, roll…"
                      value={studentSearch}
                      onChange={(e) => setStudentSearch(e.target.value)}
                    />
                  </div>
                </div>

                {filteredStudents.length === 0 ? (
                  <div className="empty-state">
                    <div className="empty-state-icon">🎒</div>
                    <p>
                      {studentSearch ? "No matching students found." : "No students enrolled yet."}
                    </p>
                  </div>
                ) : (
                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "repeat(auto-fill, minmax(250px, 1fr))",
                      gap: "1rem",
                    }}
                  >
                    {filteredStudents.map((s) => {
                      const stats = getStudentStats(s.student._id);
                      return (
                        <div
                          key={s.student._id}
                          onClick={() =>
                            setSelectedStudent({ ...s.student, rollNo: s.rollNo, ...stats })
                          }
                          className="glass-panel class-card"
                          style={{
                            padding: "1.15rem",
                            background: "rgba(255,255,255,0.025)",
                            gap: "0.7rem",
                          }}
                        >
                          <div className="flex items-center gap-3">
                            <div
                              className="avatar"
                              style={{ width: "40px", height: "40px", fontSize: "0.86rem" }}
                            >
                              {getInitials(s.student.name)}
                            </div>
                            <div style={{ minWidth: 0 }}>
                              <div
                                style={{
                                  fontWeight: 700,
                                  fontSize: "0.92rem",
                                  whiteSpace: "nowrap",
                                  overflow: "hidden",
                                  textOverflow: "ellipsis",
                                }}
                              >
                                {s.student.name}
                              </div>
                              <div
                                style={{
                                  fontSize: "0.76rem",
                                  color: "var(--text-muted)",
                                  overflow: "hidden",
                                  textOverflow: "ellipsis",
                                  whiteSpace: "nowrap",
                                }}
                              >
                                {s.student.email}
                              </div>
                            </div>
                          </div>

                          <div>
                            <span className="chip" style={{ fontSize: "0.72rem" }}>
                              Roll #{s.rollNo || "—"}
                            </span>
                          </div>

                          <div>
                            <div className="flex items-center gap-2">
                              <div
                                style={{
                                  flex: 1,
                                  height: "6px",
                                  borderRadius: "999px",
                                  background: "rgba(255,255,255,0.08)",
                                  overflow: "hidden",
                                }}
                              >
                                <div
                                  style={{
                                    width: `${stats.rate}%`,
                                    height: "100%",
                                    borderRadius: "999px",
                                    background: rateColor(stats.rate),
                                    transition: "width 0.5s ease",
                                  }}
                                />
                              </div>
                              <span
                                style={{
                                  fontSize: "0.8rem",
                                  fontWeight: 700,
                                  color: rateColor(stats.rate),
                                }}
                              >
                                {stats.rate}%
                              </span>
                            </div>
                            <div style={{ fontSize: "0.72rem", color: "var(--text-muted)", marginTop: "0.25rem" }}>
                              {stats.present}/{stats.total} sessions attended
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {activeTab === "History" && (
              <div className="glass-panel card fade-in-up">
                <div className="section-header">
                  <h3>Attendance History</h3>
                  <span className="badge badge-info">{attendanceRecords.length} sessions</span>
                </div>
                {attendanceRecords.length === 0 ? (
                  <div className="empty-state">
                    <div className="empty-state-icon">📋</div>
                    <p>No attendance sessions recorded yet.</p>
                  </div>
                ) : (
                  <div className="table-container">
                    <table className="table">
                      <thead>
                        <tr>
                          <th>Date</th>
                          <th>Present</th>
                          <th>Absent</th>
                          <th>Attendance Rate</th>
                          <th style={{ width: "60px" }}></th>
                        </tr>
                      </thead>
                      <tbody>
                        {attendanceRecords.map((record) => {
                          const presentCount = record.records.filter((r) => r.status === "present").length;
                          const absentCount = record.records.filter((r) => r.status === "absent").length;
                          const rate = record.records.length
                            ? Math.round((presentCount / record.records.length) * 100)
                            : 0;
                          const isExpanded = expandedSessionId === record._id;

                          return (
                            <React.Fragment key={record._id}>
                              <tr
                                style={{ cursor: "pointer" }}
                                onClick={() =>
                                  setExpandedSessionId(isExpanded ? null : record._id)
                                }
                              >
                                <td style={{ fontWeight: 600 }}>
                                  {new Date(record.date).toLocaleDateString("en-IN", {
                                    weekday: "short",
                                    day: "2-digit",
                                    month: "short",
                                    year: "numeric",
                                  })}
                                </td>
                                <td>
                                  <span className="badge badge-success">{presentCount}</span>
                                </td>
                                <td>
                                  <span className="badge badge-danger">{absentCount}</span>
                                </td>
                                <td>
                                  <div className="flex items-center gap-2">
                                    <div
                                      style={{
                                        flex: 1,
                                        maxWidth: "140px",
                                        height: "6px",
                                        borderRadius: "999px",
                                        background: "rgba(255,255,255,0.08)",
                                      }}
                                    >
                                      <div
                                        style={{
                                          width: `${rate}%`,
                                          height: "100%",
                                          borderRadius: "999px",
                                          background: rateColor(rate),
                                        }}
                                      />
                                    </div>
                                    <span style={{ fontSize: "0.8rem", fontWeight: 700, color: rateColor(rate) }}>
                                      {rate}%
                                    </span>
                                  </div>
                                </td>
                                <td style={{ textAlign: "right", color: "var(--text-muted)" }}>
                                  {isExpanded ? <FiChevronUp size={16} /> : <FiChevronDown size={16} />}
                                </td>
                              </tr>
                              {isExpanded && (
                                <tr>
                                  <td colSpan={5} style={{ background: "rgba(0,0,0,0.28)", padding: "1rem" }}>
                                    <div className="flex flex-wrap gap-2">
                                      {record.records.map((rec, i) => (
                                        <span
                                          key={rec.student?._id || i}
                                          className={`badge ${
                                            rec.status === "present" ? "badge-success" : "badge-danger"
                                          }`}
                                          style={{ textTransform: "none", fontWeight: 600 }}
                                        >
                                          {rec.student?.name || "Student"} ·{" "}
                                          {rec.status === "present" ? "Present" : "Absent"}
                                        </span>
                                      ))}
                                    </div>
                                  </td>
                                </tr>
                              )}
                            </React.Fragment>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {activeTab === "Chat" && <ClassChat classId={id} classData={classData} />}
          </>
        ) : (
          /* ── STUDENT VIEWS ──────────────────────────────────────────────── */
          <>
            {activeTab === "Attendance" && (
              <div className="glass-panel card fade-in-up">
                <div className="section-header">
                  <h3>My Attendance</h3>
                  {studentAttendance.length > 0 && (
                    <span className="badge badge-info">75% target recommended</span>
                  )}
                </div>

                {studentAttendance.length === 0 ? (
                  <div className="empty-state">
                    <div className="empty-state-icon">📋</div>
                    <p>No attendance sessions recorded yet for this class.</p>
                  </div>
                ) : (
                  <>
                    {(() => {
                      const present = studentAttendance.filter((r) => r.status === "present").length;
                      const tot = studentAttendance.length;
                      const pct = tot ? Math.round((present / tot) * 100) : 0;
                      return (
                        <>
                          <div className="grid grid-cols-1 grid-cols-sm-2 grid-cols-md-4 mb-4">
                            {[
                              { label: "Total Sessions", val: tot, color: "#a5b4fc" },
                              { label: "Present", val: present, color: "var(--success)" },
                              { label: "Absent", val: tot - present, color: "#f87171" },
                              { label: "Attendance Rate", val: `${pct}%`, color: rateColor(pct) },
                            ].map((s) => (
                              <div
                                key={s.label}
                                className="glass-panel"
                                style={{
                                  padding: "0.95rem 1.1rem",
                                  textAlign: "center",
                                  background: "rgba(0,0,0,0.22)",
                                }}
                              >
                                <div style={{ fontSize: "1.5rem", fontWeight: 800, color: s.color }}>
                                  {s.val}
                                </div>
                                <div className="stat-label">{s.label}</div>
                              </div>
                            ))}
                          </div>

                          <div style={{ marginBottom: "1.25rem" }}>
                            <div
                              className="flex justify-between"
                              style={{ fontSize: "0.78rem", color: "var(--text-muted)", marginBottom: "0.35rem" }}
                            >
                              <span>Overall Attendance Progress</span>
                              <span style={{ color: rateColor(pct), fontWeight: 700 }}>{pct}%</span>
                            </div>
                            <div
                              style={{
                                height: "8px",
                                borderRadius: "999px",
                                background: "rgba(255,255,255,0.08)",
                                overflow: "hidden",
                              }}
                            >
                              <div
                                style={{
                                  width: `${pct}%`,
                                  height: "100%",
                                  borderRadius: "999px",
                                  background: rateColor(pct),
                                  transition: "width 0.6s ease",
                                }}
                              />
                            </div>
                          </div>
                        </>
                      );
                    })()}

                    <div className="table-container">
                      <table className="table">
                        <thead>
                          <tr>
                            <th>Date</th>
                            <th>Status</th>
                          </tr>
                        </thead>
                        <tbody>
                          {studentAttendance.map((record, index) => (
                            <tr key={index}>
                              <td>
                                {new Date(record.date).toLocaleDateString("en-IN", {
                                  weekday: "short",
                                  day: "2-digit",
                                  month: "short",
                                  year: "numeric",
                                })}
                              </td>
                              <td>
                                <span
                                  className={`badge badge-${
                                    record.status === "present"
                                      ? "success"
                                      : record.status === "absent"
                                        ? "danger"
                                        : "pending"
                                  }`}
                                >
                                  {record.status}
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </>
                )}
              </div>
            )}

            {activeTab === "Chat" && <ClassChat classId={id} classData={classData} />}
          </>
        )}
          </main>
        </div>
      </div>

      {/* Student Detail Modal */}
      {selectedStudent && (
        <div className="modal-overlay" onClick={() => setSelectedStudent(null)}>
          <div
            className="glass-panel card modal-box"
            style={{ maxWidth: "600px", maxHeight: "88vh", overflowY: "auto" }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-3">
                <div className="avatar" style={{ width: "46px", height: "46px", fontSize: "1.05rem" }}>
                  {getInitials(selectedStudent.name)}
                </div>
                <div>
                  <h3 style={{ fontSize: "1.1rem" }}>{selectedStudent.name}</h3>
                  <div className="flex items-center gap-2 flex-wrap" style={{ marginTop: "0.25rem" }}>
                    <span className="chip" style={{ fontSize: "0.7rem" }}>
                      Roll #{selectedStudent.rollNo || "—"}
                    </span>
                    <span
                      style={{
                        fontSize: "0.78rem",
                        color: "var(--text-muted)",
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "0.25rem",
                      }}
                    >
                      <FiMail size={11} /> {selectedStudent.email}
                    </span>
                  </div>
                </div>
              </div>
              <button
                className="btn btn-ghost"
                style={{ borderRadius: "50%", padding: "0.45rem" }}
                onClick={() => setSelectedStudent(null)}
              >
                <FiX size={18} />
              </button>
            </div>

            <div className="grid grid-cols-1 grid-cols-sm-2 grid-cols-md-4 mb-4" style={{ gap: "0.65rem" }}>
              {[
                { label: "Sessions", val: selectedStudent.total, color: "#a5b4fc" },
                { label: "Present", val: selectedStudent.present, color: "var(--success)" },
                {
                  label: "Absent",
                  val: selectedStudent.total - selectedStudent.present,
                  color: "#f87171",
                },
                {
                  label: "Rate",
                  val: `${selectedStudent.rate}%`,
                  color: rateColor(selectedStudent.rate),
                },
              ].map((s) => (
                <div
                  key={s.label}
                  style={{
                    background: "rgba(0,0,0,0.24)",
                    border: "1px solid var(--border-color)",
                    borderRadius: "10px",
                    padding: "0.7rem",
                    textAlign: "center",
                  }}
                >
                  <div style={{ fontSize: "1.3rem", fontWeight: 800, color: s.color }}>{s.val}</div>
                  <div className="stat-label">{s.label}</div>
                </div>
              ))}
            </div>

            <h4
              style={{
                fontSize: "0.78rem",
                color: "var(--text-muted)",
                textTransform: "uppercase",
                letterSpacing: "0.06em",
                marginBottom: "0.65rem",
              }}
            >
              Session History
            </h4>
            {attendanceRecords.length === 0 ? (
              <div className="empty-state" style={{ padding: "1.5rem" }}>
                <p>No attendance sessions recorded yet.</p>
              </div>
            ) : (
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: "0.45rem",
                  maxHeight: "240px",
                  overflowY: "auto",
                }}
              >
                {attendanceRecords.map((att, idx) => {
                  const rec = att.records.find(
                    (r) => r.student && r.student._id === selectedStudent._id
                  );
                  const status = rec ? rec.status : null;
                  return (
                    <div
                      key={idx}
                      className="flex items-center justify-between"
                      style={{
                        padding: "0.55rem 0.85rem",
                        background: "rgba(0,0,0,0.2)",
                        borderRadius: "8px",
                        border: "1px solid var(--border-color)",
                      }}
                    >
                      <span style={{ fontSize: "0.84rem" }}>
                        {new Date(att.date).toLocaleDateString("en-IN", {
                          weekday: "short",
                          day: "2-digit",
                          month: "short",
                          year: "numeric",
                        })}
                      </span>
                      {status ? (
                        <span className={`badge badge-${status === "present" ? "success" : "danger"}`}>
                          {status === "present" ? "✓ Present" : "✗ Absent"}
                        </span>
                      ) : (
                        <span className="badge badge-pending">Not recorded</span>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            <div className="mt-4 pt-4" style={{ borderTop: "1px solid var(--border-color)" }}>
              <button
                className="btn btn-danger w-full"
                onClick={() => openRemoveConfirm(selectedStudent._id, selectedStudent.name)}
              >
                <FiTrash2 size={15} /> Remove Student from Class
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Remove Student Confirmation Modal */}
      {showRemoveConfirm && (
        <div className="modal-overlay" style={{ zIndex: 1100 }}>
          <div className="glass-panel card modal-box" onClick={(e) => e.stopPropagation()}>
            <div className="text-center mb-4">
              <div
                style={{
                  width: "52px",
                  height: "52px",
                  borderRadius: "50%",
                  background: "var(--danger-soft)",
                  border: "1px solid rgba(239,68,68,0.3)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  margin: "0 auto 0.85rem",
                  color: "#f87171",
                }}
              >
                <FiAlertTriangle size={22} />
              </div>
              <h3 style={{ marginBottom: "0.4rem" }}>Remove Student?</h3>
              <p style={{ fontSize: "0.88rem" }}>
                Remove <strong style={{ color: "var(--text-main)" }}>{pendingRemoveName}</strong> from
                this class? They will be notified immediately.
              </p>
            </div>
            <div className="flex gap-3">
              <button
                className="btn btn-secondary w-full"
                disabled={isRemoving}
                onClick={() => setShowRemoveConfirm(false)}
              >
                Cancel
              </button>
              <button
                className="btn btn-danger w-full"
                disabled={isRemoving}
                onClick={confirmRemoveStudent}
              >
                {isRemoving ? "Removing…" : "Yes, Remove"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Class Modal */}
      {showDeleteModal && (
        <div
          className="modal-overlay"
          style={{ zIndex: 1100 }}
          onClick={() => !isDeleting && setShowDeleteModal(false)}
        >
          <div
            className="glass-panel card modal-box"
            style={{ maxWidth: "460px" }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="text-center mb-4">
              <div
                style={{
                  width: "54px",
                  height: "54px",
                  borderRadius: "50%",
                  background: "var(--danger-soft)",
                  border: "1px solid rgba(239,68,68,0.3)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  margin: "0 auto 0.9rem",
                  color: "#f87171",
                }}
              >
                <FiTrash2 size={22} />
              </div>
              <h3 style={{ marginBottom: "0.45rem" }}>Delete This Class?</h3>
              <p style={{ fontSize: "0.88rem", lineHeight: 1.55 }}>
                This permanently deletes{" "}
                <strong style={{ color: "var(--text-main)" }}>{classData.className}</strong>, all
                attendance records, join requests, and class chat history.
              </p>
            </div>

            <div className="form-group">
              <label className="form-label">
                Type{" "}
                <strong style={{ color: "var(--text-main)", fontFamily: "monospace" }}>
                  {classData.className}
                </strong>{" "}
                to confirm
              </label>
              <input
                className="form-control"
                value={deleteConfirmText}
                onChange={(e) => setDeleteConfirmText(e.target.value)}
                placeholder={classData.className}
                disabled={isDeleting}
              />
            </div>

            <div className="flex gap-3">
              <button
                className="btn btn-secondary w-full"
                disabled={isDeleting}
                onClick={() => setShowDeleteModal(false)}
              >
                Cancel
              </button>
              <button
                className="btn btn-danger w-full"
                disabled={isDeleting || deleteConfirmText !== classData.className}
                onClick={handleDeleteClass}
              >
                {isDeleting ? "Deleting…" : "Delete Class"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default ClassDetail;
