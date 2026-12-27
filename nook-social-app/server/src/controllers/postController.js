import mongoose from "mongoose";
import Post from "../models/Post.js";
import User from "../models/User.js";
import { asyncHandler } from "../utils/asyncHandler.js";

const postView = (
  post,
  currentUserId,
  followingIds = new Set(),
  requestedIds = new Set(),
  savedIds = new Set(),
) => ({
  id: post._id,
  username: post.username,
  authorId: post.author,
  isFollowing: followingIds.has(String(post.author)),
  isRequested: requestedIds.has(String(post.author)),
  isSaved: savedIds.has(String(post._id)),
  text: post.text,
  image: post.image,
  likesCount: post.likes.length,
  likedByMe: post.likes.some(
    (like) => String(like.user) === String(currentUserId || ""),
  ),
  comments: post.comments.map((comment) => ({
    id: comment._id,
    userId: comment.user,
    username: comment.username,
    text: comment.text,
    createdAt: comment.createdAt,
  })),
  createdAt: post.createdAt,
});

// Get public feed with the current user's follow status
export const getFeed = asyncHandler(async (req, res) => {
  const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 8, 1), 20);

  const currentUser = req.user?.id
    ? await User.findById(req.user.id).select(
        "following followRequestsSent savedPosts hiddenPosts",
      )
    : null;

  const followingIds = new Set(
    (currentUser?.following || []).map((id) => String(id)),
  );

  const requestedIds = new Set(
    (currentUser?.followRequestsSent || []).map((id) => String(id)),
  );

  const savedIds = new Set(
    (currentUser?.savedPosts || []).map((id) => String(id)),
  );

  const hiddenIds = currentUser?.hiddenPosts || [];
  const filter = hiddenIds.length ? { _id: { $nin: hiddenIds } } : {};

  const posts = await Post.find(filter)
    .sort({ createdAt: -1 })
    .skip((page - 1) * limit)
    .limit(limit);

  const total = await Post.countDocuments(filter);

  res.json({
    posts: posts.map((post) =>
      postView(post, req.user?.id, followingIds, requestedIds, savedIds),
    ),
    page,
    pages: Math.ceil(total / limit),
    total,
  });
});

// Get saved posts
export const getSavedPosts = asyncHandler(async (req, res) => {
  const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 8, 1), 20);

  const user = await User.findById(req.user.id).select(
    "savedPosts following followRequestsSent",
  );

  if (!user) {
    return res.status(404).json({
      message: "User not found.",
    });
  }

  const savedIds = new Set(user.savedPosts.map((id) => String(id)));
  const followingIds = new Set(user.following.map((id) => String(id)));
  const requestedIds = new Set(user.followRequestsSent.map((id) => String(id)));

  const filter = {
    _id: { $in: user.savedPosts },
  };

  const posts = await Post.find(filter)
    .sort({ createdAt: -1 })
    .skip((page - 1) * limit)
    .limit(limit);

  const total = await Post.countDocuments(filter);

  res.json({
    posts: posts.map((post) =>
      postView(post, req.user.id, followingIds, requestedIds, savedIds),
    ),
    page,
    pages: Math.ceil(total / limit),
    total,
  });
});

// Get hidden posts
export const getHiddenPosts = asyncHandler(async (req, res) => {
  const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 8, 1), 20);

  const user = await User.findById(req.user.id).select(
    "hiddenPosts savedPosts following followRequestsSent",
  );

  if (!user) {
    return res.status(404).json({
      message: "User not found.",
    });
  }

  const savedIds = new Set(user.savedPosts.map((id) => String(id)));
  const followingIds = new Set(user.following.map((id) => String(id)));
  const requestedIds = new Set(user.followRequestsSent.map((id) => String(id)));

  const filter = {
    _id: { $in: user.hiddenPosts },
  };

  const posts = await Post.find(filter)
    .sort({ createdAt: -1 })
    .skip((page - 1) * limit)
    .limit(limit);

  const total = await Post.countDocuments(filter);

  res.json({
    posts: posts.map((post) =>
      postView(post, req.user.id, followingIds, requestedIds, savedIds),
    ),
    page,
    pages: Math.ceil(total / limit),
    total,
  });
});

// Create a post
export const createPost = asyncHandler(async (req, res) => {
  const text = (req.body.text || "").trim();
  const image = req.file ? req.file.path : "";

  if (!text && !image) {
    return res.status(400).json({
      message: "Write something or choose an image.",
    });
  }

  const post = await Post.create({
    author: req.user.id,
    username: req.user.username,
    text,
    image,
  });

  res.status(201).json({
    post: postView(post, req.user.id),
  });
});

// Delete your own post
export const deletePost = asyncHandler(async (req, res) => {
  const postId = req.params.id;

  if (!mongoose.isValidObjectId(postId)) {
    return res.status(400).json({
      message: "Invalid post ID.",
    });
  }

  const post = await Post.findById(postId);

  if (!post) {
    return res.status(404).json({
      message: "Post not found.",
    });
  }

  // Only the post owner can delete it
  if (String(post.author) !== String(req.user.id)) {
    return res.status(403).json({
      message: "You can only delete your own posts.",
    });
  }

  await Post.findByIdAndDelete(postId);

  // Remove deleted post references from saved and hidden lists
  await User.updateMany(
    {
      $or: [{ savedPosts: post._id }, { hiddenPosts: post._id }],
    },
    {
      $pull: {
        savedPosts: post._id,
        hiddenPosts: post._id,
      },
    },
  );

  res.json({
    success: true,
    message: "Post deleted successfully.",
    postId,
  });
});

// Like or unlike a post
export const toggleLike = asyncHandler(async (req, res) => {
  const post = await Post.findById(req.params.id);

  if (!post) {
    return res.status(404).json({
      message: "Post not found.",
    });
  }

  const index = post.likes.findIndex(
    (like) => String(like.user) === String(req.user.id),
  );

  if (index >= 0) {
    post.likes.splice(index, 1);
  } else {
    post.likes.push({
      user: req.user.id,
      username: req.user.username,
    });
  }

  await post.save();

  res.json({
    likesCount: post.likes.length,
    likedByMe: index < 0,
  });
});

// Add a comment
export const addComment = asyncHandler(async (req, res) => {
  const text = (req.body.text || "").trim();

  if (!text) {
    return res.status(400).json({
      message: "Comment cannot be empty.",
    });
  }

  if (text.length > 500) {
    return res.status(400).json({
      message: "Comment must be 500 characters or fewer.",
    });
  }

  const post = await Post.findById(req.params.id);

  if (!post) {
    return res.status(404).json({
      message: "Post not found.",
    });
  }

  post.comments.push({
    user: req.user.id,
    username: req.user.username,
    text,
  });

  await post.save();

  const comment = post.comments[post.comments.length - 1];

  res.status(201).json({
    comment: {
      id: comment._id,
      userId: comment.user,
      username: comment.username,
      text: comment.text,
      createdAt: comment.createdAt,
    },
    commentsCount: post.comments.length,
  });
});

// Delete your own comment
export const deleteComment = asyncHandler(async (req, res) => {
  const { id: postId, commentId } = req.params;

  if (
    !mongoose.isValidObjectId(postId) ||
    !mongoose.isValidObjectId(commentId)
  ) {
    return res.status(400).json({
      message: "Invalid post or comment ID.",
    });
  }

  const post = await Post.findById(postId);

  if (!post) {
    return res.status(404).json({
      message: "Post not found.",
    });
  }

  const comment = post.comments.id(commentId);

  if (!comment) {
    return res.status(404).json({
      message: "Comment not found.",
    });
  }

  // Only the comment's author can delete it
  if (String(comment.user) !== String(req.user.id)) {
    return res.status(403).json({
      message: "You can only delete your own comments.",
    });
  }

  post.comments.pull(commentId);
  await post.save();

  res.json({
    success: true,
    commentId,
    message: "Comment deleted successfully.",
    commentsCount: post.comments.length,
  });
});

// Save or unsave a post
export const toggleSavePost = asyncHandler(async (req, res) => {
  const postId = req.params.id;

  if (!mongoose.isValidObjectId(postId)) {
    return res.status(400).json({
      message: "Invalid post ID.",
    });
  }

  const [user, post] = await Promise.all([
    User.findById(req.user.id),
    Post.findById(postId),
  ]);

  if (!user) {
    return res.status(404).json({
      message: "User not found.",
    });
  }

  if (!post) {
    return res.status(404).json({
      message: "Post not found.",
    });
  }

  const alreadySaved = user.savedPosts.some(
    (id) => String(id) === String(postId),
  );

  if (alreadySaved) {
    user.savedPosts.pull(postId);
  } else {
    user.savedPosts.addToSet(postId);
  }

  await user.save();

  res.json({
    success: true,
    isSaved: !alreadySaved,
    message: alreadySaved
      ? "Post removed from saved posts."
      : "Post saved successfully.",
  });
});

// Hide a post from the current user's feed
export const hidePost = asyncHandler(async (req, res) => {
  const postId = req.params.id;

  if (!mongoose.isValidObjectId(postId)) {
    return res.status(400).json({
      message: "Invalid post ID.",
    });
  }

  const [user, post] = await Promise.all([
    User.findById(req.user.id),
    Post.findById(postId),
  ]);

  if (!user) {
    return res.status(404).json({
      message: "User not found.",
    });
  }

  if (!post) {
    return res.status(404).json({
      message: "Post not found.",
    });
  }

  user.hiddenPosts.addToSet(postId);
  await user.save();

  res.json({
    success: true,
    message: "Post hidden from your feed.",
  });
});

// Restore a hidden post
export const restoreHiddenPost = asyncHandler(async (req, res) => {
  const postId = req.params.id;

  if (!mongoose.isValidObjectId(postId)) {
    return res.status(400).json({
      message: "Invalid post ID.",
    });
  }

  const user = await User.findById(req.user.id);

  if (!user) {
    return res.status(404).json({
      message: "User not found.",
    });
  }

  const isHidden = user.hiddenPosts.some((id) => String(id) === String(postId));

  if (!isHidden) {
    return res.status(404).json({
      message: "This post is not in your hidden posts.",
    });
  }

  user.hiddenPosts.pull(postId);
  await user.save();

  res.json({
    success: true,
    message: "Post restored to your feed.",
  });
});

// Report a post
export const reportPost = asyncHandler(async (req, res) => {
  const postId = req.params.id;
  const reason = (req.body.reason || "").trim();

  if (!mongoose.isValidObjectId(postId)) {
    return res.status(400).json({
      message: "Invalid post ID.",
    });
  }

  if (!reason) {
    return res.status(400).json({
      message: "Please select a reason for reporting this post.",
    });
  }

  if (reason.length > 500) {
    return res.status(400).json({
      message: "Report reason must be 500 characters or fewer.",
    });
  }

  const post = await Post.findById(postId);

  if (!post) {
    return res.status(404).json({
      message: "Post not found.",
    });
  }

  if (String(post.author) === String(req.user.id)) {
    return res.status(400).json({
      message: "You cannot report your own post.",
    });
  }

  const alreadyReported = post.reports.some(
    (report) => String(report.user) === String(req.user.id),
  );

  if (alreadyReported) {
    return res.status(409).json({
      message: "You have already reported this post.",
    });
  }

  post.reports.push({
    user: req.user.id,
    username: req.user.username,
    reason,
  });

  await post.save();

  res.status(201).json({
    success: true,
    message: "Post reported successfully.",
  });
});
