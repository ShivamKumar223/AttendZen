import express from "express";
import { getNotifications, deleteNotification, markAllRead, clearAllNotifications } from "../controllers/notificationController.js";
import { protect } from "../middleware/auth.js";

const router = express.Router();

router.get("/", protect, getNotifications);
router.put("/read", protect, markAllRead);
router.delete("/", protect, clearAllNotifications);
router.delete("/:id", protect, deleteNotification);

export default router;
