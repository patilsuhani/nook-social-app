import { Router } from "express";
import {
  getFeed,
  getSavedPosts,
  getHiddenPosts,
  restoreHiddenPost,
  createPost,
  deletePost,
  toggleLike,
  addComment,
  deleteComment,
  toggleSavePost,
  hidePost,
  reportPost,
} from "../controllers/postController.js";

import { requireAuth, optionalAuth } from "../middleware/auth.js";
import { upload } from "../middleware/upload.js";

const router = Router();

// Public feed
router.get("/", optionalAuth, getFeed);

// Saved and hidden posts
router.get("/saved", requireAuth, getSavedPosts);
router.get("/hidden", requireAuth, getHiddenPosts);

// Restore a hidden post
router.post("/:id/restore", requireAuth, restoreHiddenPost);

// Create a post
router.post("/", requireAuth, upload.single("image"), createPost);

// Delete your own post
router.delete("/:id", requireAuth, deletePost);

// Like and comment
router.post("/:id/like", requireAuth, toggleLike);
router.post("/:id/comments", requireAuth, addComment);

// Delete a comment
router.delete("/:id/comments/:commentId", requireAuth, deleteComment);

// Post options
router.post("/:id/save", requireAuth, toggleSavePost);
router.post("/:id/hide", requireAuth, hidePost);
router.post("/:id/report", requireAuth, reportPost);

export default router;
