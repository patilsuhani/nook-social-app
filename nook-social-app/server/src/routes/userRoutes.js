import { Router } from "express";
import {
  followUser,
  unfollowUser,
  acceptFollowRequest,
  rejectFollowRequest,
  getFollowRequests,
  updateProfile,
  changePassword,
  deleteAccount,
} from "../controllers/userController.js";

import { requireAuth } from "../middleware/auth.js";

const router = Router();

// Update account profile
router.put("/profile", requireAuth, updateProfile);

// Change account password
router.put("/change-password", requireAuth, changePassword);

// Delete account
router.delete("/account", requireAuth, deleteAccount);

// Follow and unfollow
router.post("/:id/follow", requireAuth, followUser);
router.delete("/:id/follow", requireAuth, unfollowUser);

// Follow requests
router.get("/requests", requireAuth, getFollowRequests);
router.post("/requests/:id/accept", requireAuth, acceptFollowRequest);
router.post("/requests/:id/reject", requireAuth, rejectFollowRequest);

export default router;
