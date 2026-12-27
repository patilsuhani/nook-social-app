import mongoose from "mongoose";
import bcrypt from "bcrypt";
import User from "../models/User.js";
import Post from "../models/Post.js";
import { asyncHandler } from "../utils/asyncHandler.js";

// Send a follow request
export const followUser = asyncHandler(async (req, res) => {
  const targetUserId = req.params.id;
  const currentUserId = req.user.id;

  if (!mongoose.isValidObjectId(targetUserId)) {
    return res.status(400).json({ message: "Invalid user ID." });
  }

  if (String(targetUserId) === String(currentUserId)) {
    return res.status(400).json({
      message: "You cannot follow yourself.",
    });
  }

  const [sender, receiver] = await Promise.all([
    User.findById(currentUserId),
    User.findById(targetUserId),
  ]);

  if (!sender) {
    return res.status(404).json({
      message: "Your user account was not found.",
    });
  }

  if (!receiver) {
    return res.status(404).json({
      message: "User not found.",
    });
  }

  if (sender.following.some((id) => String(id) === String(targetUserId))) {
    return res.json({
      success: true,
      following: true,
      message: "You are already following this user.",
    });
  }

  if (
    sender.followRequestsSent.some((id) => String(id) === String(targetUserId))
  ) {
    return res.json({
      success: true,
      requested: true,
      message: "Follow request already sent.",
    });
  }

  sender.followRequestsSent.addToSet(targetUserId);
  receiver.followRequestsReceived.addToSet(currentUserId);

  await Promise.all([sender.save(), receiver.save()]);

  const io = req.app.get("io");

  io.to(`user:${receiver._id}`).emit("follow-request", {
    request: {
      id: String(sender._id),
      username: sender.username,
    },
  });

  res.json({
    success: true,
    requested: true,
    message: `Follow request sent to ${receiver.username}.`,
  });
});

// Accept a follow request and create a mutual relationship
export const acceptFollowRequest = asyncHandler(async (req, res) => {
  const requesterId = req.params.id;
  const receiverId = req.user.id;

  if (!mongoose.isValidObjectId(requesterId)) {
    return res.status(400).json({ message: "Invalid user ID." });
  }

  if (String(requesterId) === String(receiverId)) {
    return res.status(400).json({
      message: "You cannot accept your own follow request.",
    });
  }

  const [receiver, requester] = await Promise.all([
    User.findById(receiverId),
    User.findById(requesterId),
  ]);

  if (!receiver) {
    return res.status(404).json({
      message: "Your user account was not found.",
    });
  }

  if (!requester) {
    return res.status(404).json({
      message: "Requesting user not found.",
    });
  }

  const hasRequest = receiver.followRequestsReceived.some(
    (id) => String(id) === String(requesterId),
  );

  if (!hasRequest) {
    return res.status(404).json({
      message: "Follow request not found.",
    });
  }

  receiver.followRequestsReceived.pull(requesterId);
  requester.followRequestsSent.pull(receiverId);

  receiver.following.addToSet(requesterId);
  requester.following.addToSet(receiverId);

  await Promise.all([receiver.save(), requester.save()]);

  const io = req.app.get("io");

  io.to(`user:${receiverId}`).emit("follow-accepted", {
    userId: String(requesterId),
  });

  io.to(`user:${requesterId}`).emit("follow-accepted", {
    userId: String(receiverId),
  });

  res.json({
    success: true,
    following: true,
    mutual: true,
    message: `You and ${requester.username} are now following each other.`,
  });
});

// Reject a follow request
export const rejectFollowRequest = asyncHandler(async (req, res) => {
  const requesterId = req.params.id;
  const receiverId = req.user.id;

  if (!mongoose.isValidObjectId(requesterId)) {
    return res.status(400).json({ message: "Invalid user ID." });
  }

  const [receiver, requester] = await Promise.all([
    User.findById(receiverId),
    User.findById(requesterId),
  ]);

  if (!receiver) {
    return res.status(404).json({
      message: "Your user account was not found.",
    });
  }

  if (!requester) {
    return res.status(404).json({
      message: "Requesting user not found.",
    });
  }

  const hasRequest = receiver.followRequestsReceived.some(
    (id) => String(id) === String(requesterId),
  );

  if (!hasRequest) {
    return res.status(404).json({
      message: "Follow request not found.",
    });
  }

  receiver.followRequestsReceived.pull(requesterId);
  requester.followRequestsSent.pull(receiverId);

  await Promise.all([receiver.save(), requester.save()]);

  const io = req.app.get("io");

  io.to(`user:${requesterId}`).emit("follow-request-rejected", {
    userId: String(receiverId),
  });

  res.json({
    success: true,
    message: "Follow request rejected.",
  });
});

// Unfollow a user
export const unfollowUser = asyncHandler(async (req, res) => {
  const targetUserId = req.params.id;

  if (!mongoose.isValidObjectId(targetUserId)) {
    return res.status(400).json({ message: "Invalid user ID." });
  }

  const targetUser = await User.findById(targetUserId);

  if (!targetUser) {
    return res.status(404).json({ message: "User not found." });
  }

  await User.findByIdAndUpdate(req.user.id, {
    $pull: { following: targetUserId },
  });

  res.json({
    success: true,
    following: false,
    message: "User unfollowed successfully.",
  });
});

// Get received follow requests
export const getFollowRequests = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user.id)
    .select("followRequestsReceived")
    .populate("followRequestsReceived", "username");

  if (!user) {
    return res.status(404).json({ message: "User not found." });
  }

  res.json({
    requests: user.followRequestsReceived.map((requester) => ({
      id: requester._id,
      username: requester.username,
    })),
  });
});

// Update account username everywhere
export const updateProfile = asyncHandler(async (req, res) => {
  const username = req.body.username?.trim();

  if (!username || username.length < 2 || username.length > 30) {
    return res.status(400).json({
      message: "Username must be between 2 and 30 characters.",
    });
  }

  const existingUser = await User.findOne({
    username,
    _id: { $ne: req.user.id },
  });

  if (existingUser) {
    return res.status(409).json({
      message: "This username is already taken.",
    });
  }

  const user = await User.findById(req.user.id);

  if (!user) {
    return res.status(404).json({
      message: "User account not found.",
    });
  }

  user.username = username;
  await user.save();

  // Update all existing posts created by this user.
  await Post.updateMany({ author: user._id }, { $set: { username } });

  // Update all existing comments written by this user.
  await Post.updateMany(
    { "comments.user": user._id },
    {
      $set: {
        "comments.$[comment].username": username,
      },
    },
    {
      arrayFilters: [{ "comment.user": user._id }],
    },
  );

  // Update stored like usernames.
  await Post.updateMany(
    { "likes.user": user._id },
    {
      $set: {
        "likes.$[like].username": username,
      },
    },
    {
      arrayFilters: [{ "like.user": user._id }],
    },
  );

  // Update stored report usernames.
  await Post.updateMany(
    { "reports.user": user._id },
    {
      $set: {
        "reports.$[report].username": username,
      },
    },
    {
      arrayFilters: [{ "report.user": user._id }],
    },
  );

  // Notify all connected users about the username change.
  const io = req.app.get("io");

  if (io) {
    io.emit("username-updated", {
      userId: String(user._id),
      username: user.username,
    });
  }

  res.json({
    success: true,
    message: "Username updated successfully everywhere.",
    user: {
      id: user._id,
      username: user.username,
      email: user.email,
    },
  });
});

// Change account password
export const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;

  if (!currentPassword || !newPassword) {
    return res.status(400).json({
      message: "Please enter your current and new password.",
    });
  }

  if (newPassword.length < 6) {
    return res.status(400).json({
      message: "New password must be at least 6 characters long.",
    });
  }

  if (newPassword.length > 128) {
    return res.status(400).json({
      message: "New password is too long.",
    });
  }

  const user = await User.findById(req.user.id);

  if (!user) {
    return res.status(404).json({
      message: "User account not found.",
    });
  }

  const isPasswordCorrect = await bcrypt.compare(
    currentPassword,
    user.password,
  );

  if (!isPasswordCorrect) {
    return res.status(400).json({
      message: "Your current password is incorrect.",
    });
  }

  const isSamePassword = await bcrypt.compare(newPassword, user.password);

  if (isSamePassword) {
    return res.status(400).json({
      message: "New password must be different from your current password.",
    });
  }

  user.password = await bcrypt.hash(newPassword, 12);
  await user.save();

  res.json({
    success: true,
    message: "Password changed successfully.",
  });
});

// Delete account and clean up related data
export const deleteAccount = asyncHandler(async (req, res) => {
  const userId = req.user.id;

  const user = await User.findById(userId);

  if (!user) {
    return res.status(404).json({
      message: "User account not found.",
    });
  }

  // Get IDs of all posts created by this user.
  const userPostIds = await Post.find({ author: user._id }).distinct("_id");

  // Delete all posts created by this user.
  await Post.deleteMany({ author: user._id });

  // Remove this user's comments, likes, and reports from other posts.
  await Post.updateMany(
    {},
    {
      $pull: {
        comments: { user: user._id },
        likes: { user: user._id },
        reports: { user: user._id },
      },
    },
  );

  // Remove this user and their deleted posts from other users' records.
  await User.updateMany(
    { _id: { $ne: user._id } },
    {
      $pull: {
        following: user._id,
        followRequestsSent: user._id,
        followRequestsReceived: user._id,
        savedPosts: { $in: userPostIds },
        hiddenPosts: { $in: userPostIds },
      },
    },
  );

  // Delete the account itself.
  await User.findByIdAndDelete(user._id);

  res.json({
    success: true,
    message: "Your account has been deleted successfully.",
  });
});
