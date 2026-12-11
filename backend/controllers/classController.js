import Class from "../models/Class.js";
import Attendance from "../models/Attendance.js";
import JoinRequest from "../models/JoinRequest.js";
import ChatGroup from "../models/ChatGroup.js";
import Message from "../models/Message.js";
import Notification from "../models/Notification.js";
import crypto from "crypto";

// @desc    Create a new class
// @route   POST /api/classes
// @access  Private
export const createClass = async (req, res) => {
  try {
    const { className, subject } = req.body;

    // Generate a unique short code
    const classCode = crypto.randomBytes(3).toString("hex").toUpperCase();

    const newClass = await Class.create({
      className,
      subject,
      classCode,
      teacher: req.user.id,
    });

    res.status(201).json(newClass);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get user's classes (Teaching and Enrolled)
// @route   GET /api/classes
// @access  Private
export const getUserClasses = async (req, res) => {
  try {
    const teachingClasses = await Class.find({ teacher: req.user.id })
      .populate("teacher", "name email")
      .populate("students.student", "name email");

    const enrolledClasses = await Class.find({ "students.student": req.user.id })
      .populate("teacher", "name email")
      .populate("students.student", "name email");

    res.json({ teaching: teachingClasses, enrolled: enrolledClasses });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Remove a student from a class
// @route   DELETE /api/classes/:classId/students/:studentId
// @access  Private
export const removeStudent = async (req, res) => {
  try {
    const { classId, studentId } = req.params;
    const classDoc = await Class.findById(classId);

    if (!classDoc) return res.status(404).json({ message: "Class not found" });

    // Only the teacher can remove students
    if (classDoc.teacher.toString() !== req.user.id) {
      return res.status(401).json({ message: "Not authorized to remove students" });
    }

    classDoc.students = classDoc.students.filter(s => s.student.toString() !== studentId);
    await classDoc.save();

    const message = `You were removed from ${classDoc.className}`;
    const notification = await Notification.create({ user: studentId, message, type: "error" });
    req.io.to(studentId.toString()).emit("student-removed", {
      message,
      notification,
      classId,
    });
    req.io.to(studentId.toString()).emit("class-updated", { classId });

    res.json({ message: "Student removed from class" });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Search for a class by code
// @route   GET /api/classes/search?code=XYZ
// @access  Private
export const searchClass = async (req, res) => {
  try {
    const { code } = req.query;
    const foundClass = await Class.findOne({ classCode: code }).populate("teacher", "name email");

    if (!foundClass) {
      return res.status(404).json({ message: "Class not found" });
    }

    res.json(foundClass);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Delete a class and all associated data
// @route   DELETE /api/classes/:classId
// @access  Private
export const deleteClass = async (req, res) => {
  try {
    const { classId } = req.params;
    const classDoc = await Class.findById(classId);

    if (!classDoc) {
      return res.status(404).json({ message: "Class not found" });
    }

    // Only the teacher can delete the class
    if (classDoc.teacher.toString() !== req.user.id) {
      return res.status(401).json({ message: "Not authorized to delete this class" });
    }

    // Cascading delete to maintain database efficiency
    const chatGroup = await ChatGroup.findOne({ classId });
    if (chatGroup) {
      await Message.deleteMany({ group: chatGroup._id });
      await ChatGroup.findByIdAndDelete(chatGroup._id);
    }
    await Class.findByIdAndDelete(classId);
    await Attendance.deleteMany({ class: classId });
    await JoinRequest.deleteMany({ class: classId });

    req.io.to(classId.toString()).emit("class-deleted", { classId, className: classDoc.className });

    res.json({ message: "Class and all associated records deleted successfully" });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
