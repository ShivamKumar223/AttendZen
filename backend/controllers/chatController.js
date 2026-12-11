import ChatGroup from "../models/ChatGroup.js";
import Message from "../models/Message.js";
import Class from "../models/Class.js";
import Notification from "../models/Notification.js";
import storageService from "../utils/storageService.js";

// Check whether user is the teacher of the class associated with a group
const getClassMembership = async (classId, userId) => {
  const classDoc = await Class.findById(classId).select("className teacher students");
  if (!classDoc) return { classDoc: null, isTeacher: false, isMember: false };

  const uid = userId.toString();
  const isTeacher = classDoc.teacher.toString() === uid;
  const isEnrolled = classDoc.students.some((s) => s.student.toString() === uid);
  return { classDoc, isTeacher, isMember: isTeacher || isEnrolled };
};

// Create chat group for a class (called when a new class is created or on demand)
export const createChatGroup = async (req, res) => {
  try {
    const { classId } = req.body;
    let group = await ChatGroup.findOne({ classId });
    if (group) return res.status(200).json({ group });

    group = new ChatGroup({ classId, blockedStudents: [] });
    await group.save();
    return res.status(201).json({ group });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to create chat group" });
  }
};

// Teacher blocks a student from sending messages in a group
export const blockStudent = async (req, res) => {
  try {
    const { groupId, studentId } = req.body;
    const group = await ChatGroup.findById(groupId);
    if (!group) return res.status(404).json({ error: "Group not found" });

    const { classDoc, isTeacher } = await getClassMembership(group.classId, req.user.id);
    if (!classDoc) return res.status(404).json({ error: "Class not found" });
    if (!isTeacher) return res.status(403).json({ error: "Only the class teacher can block students" });

    const sid = studentId.toString();
    if (!group.blockedStudents.some((id) => id.toString() === sid)) {
      group.blockedStudents.push(studentId);
      await group.save();
    }

    req.io.to(groupId.toString()).emit("group-updated", {
      groupId,
      blockedStudents: group.blockedStudents,
    });

    const msg = `You were muted in ${classDoc.className} class chat`;
    const notification = await Notification.create({ user: studentId, message: msg, type: "error" });
    req.io.to(sid).emit("chat-block-status", {
      groupId,
      classId: classDoc._id,
      blocked: true,
      message: msg,
      notification,
    });

    res.status(200).json({ blocked: group.blockedStudents });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Block operation failed" });
  }
};

// Teacher unblocks a student in a group
export const unblockStudent = async (req, res) => {
  try {
    const { groupId, studentId } = req.body;
    const group = await ChatGroup.findById(groupId);
    if (!group) return res.status(404).json({ error: "Group not found" });

    const { classDoc, isTeacher } = await getClassMembership(group.classId, req.user.id);
    if (!classDoc) return res.status(404).json({ error: "Class not found" });
    if (!isTeacher) return res.status(403).json({ error: "Only the class teacher can unblock students" });

    const sid = studentId.toString();
    group.blockedStudents = group.blockedStudents.filter((id) => id.toString() !== sid);
    await group.save();

    req.io.to(groupId.toString()).emit("group-updated", {
      groupId,
      blockedStudents: group.blockedStudents,
    });

    const msg = `You were unmuted in ${classDoc.className} class chat`;
    const notification = await Notification.create({ user: studentId, message: msg, type: "success" });
    req.io.to(sid).emit("chat-block-status", {
      groupId,
      classId: classDoc._id,
      blocked: false,
      message: msg,
      notification,
    });

    res.status(200).json({ blocked: group.blockedStudents });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Unblock operation failed" });
  }
};

// Send a message (text or media)
export const sendMessage = async (req, res) => {
  try {
    const { groupId, content = "" } = req.body;
    const senderId = req.user.id;
    const group = await ChatGroup.findById(groupId);
    if (!group) return res.status(404).json({ error: "Group not found" });

    const { classDoc, isTeacher, isMember } = await getClassMembership(group.classId, senderId);
    if (!classDoc) return res.status(404).json({ error: "Class not found" });
    if (!isMember) return res.status(403).json({ error: "You are not a member of this class" });

    if (!isTeacher && group.blockedStudents.some((id) => id.toString() === senderId.toString())) {
      return res.status(403).json({ error: "You are muted from sending messages in this group" });
    }

    if (!content.trim() && !req.file) {
      return res.status(400).json({ error: "Message text or attachment is required" });
    }

    let mediaUrl = null;
    let mediaType = null;
    let originalFileName = null;

    if (req.file) {
      mediaType = storageService.getMediaType(req.file.mimetype);
      originalFileName = req.file.originalname;
      mediaUrl = storageService.getFileUrl(req.file.filename);
    }

    const senderName = req.user.name || req.user.email || "Unknown";
    const msg = new Message({
      group: groupId,
      sender: senderId,
      senderName,
      senderRole: isTeacher ? "teacher" : "student",
      content: content.trim(),
      mediaUrl,
      mediaType,
      originalFileName,
      createdAt: new Date(),
    });

    await msg.save();

    // Emit message to everyone in the chat room
    req.io.to(groupId.toString()).emit("new-message", msg);

    // Emit lightweight real-time chat alert to class members' personal rooms
    const preview = content.trim()
      ? content.trim().slice(0, 70)
      : mediaType === "image"
        ? "Sent an image"
        : "Sent a PDF attachment";

    const recipientIds = new Set([
      classDoc.teacher.toString(),
      ...classDoc.students.map((s) => s.student.toString()),
    ]);
    recipientIds.delete(senderId.toString());

    for (const recipientId of recipientIds) {
      req.io.to(recipientId).emit("chat-notification", {
        classId: classDoc._id.toString(),
        className: classDoc.className,
        groupId: groupId.toString(),
        senderId: senderId.toString(),
        senderName,
        preview,
        createdAt: msg.createdAt,
      });
    }

    res.status(201).json({ message: msg });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to send message" });
  }
};

// Delete a message – allowed within 60 seconds by author, or anytime by class teacher
export const deleteMessage = async (req, res) => {
  try {
    const { groupId, messageId } = req.params;
    const userId = req.user.id;
    const msg = await Message.findById(messageId);
    if (!msg) return res.status(404).json({ error: "Message not found" });

    const group = await ChatGroup.findById(groupId);
    if (!group) return res.status(404).json({ error: "Group not found" });

    const { isTeacher } = await getClassMembership(group.classId, userId);
    const isAuthor = msg.sender.toString() === userId.toString();

    if (!isAuthor && !isTeacher) {
      return res.status(403).json({ error: "Only the author or class teacher can delete this message" });
    }

    if (isAuthor && !isTeacher) {
      const diffSec = (new Date() - msg.createdAt) / 1000;
      if (diffSec > 60) {
        return res.status(403).json({ error: "Deletion window (60s) has passed" });
      }
    }

    await Message.findByIdAndDelete(messageId);
    req.io.to(groupId.toString()).emit("delete-message", messageId);
    res.status(200).json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to delete message" });
  }
};

export default {
  createChatGroup,
  blockStudent,
  unblockStudent,
  sendMessage,
  deleteMessage,
};
