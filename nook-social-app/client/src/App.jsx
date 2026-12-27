import { useEffect, useState } from "react";
import {
  Heart,
  MessageCircle,
  ImagePlus,
  Send,
  LogOut,
  Plus,
  X,
  LoaderCircle,
  Bell,
  UserPlus,
  UserCheck,
  MoreHorizontal,
  Bookmark,
  BookmarkCheck,
  Copy,
  EyeOff,
  Eye,
  Flag,
  ChevronDown,
  Settings,
  Lock,
  Trash2,
} from "lucide-react";
import { io } from "socket.io-client";
import { api, imageUrl } from "./api";

const SOCKET_URL =
  import.meta.env.VITE_SOCKET_URL || "http://localhost:5000";

const initials = (name = "Nook user") =>
  name
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

const timeAgo = (date) => {
  const seconds = Math.max(
    1,
    Math.floor((Date.now() - new Date(date).getTime()) / 1000)
  );

  if (seconds < 60) return `${seconds}s ago`;
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
  return `${Math.floor(seconds / 86400)}d ago`;
};

function App() {
  const [user, setUser] = useState(() =>
    JSON.parse(localStorage.getItem("nook_user") || "null")
  );

  const [authMode, setAuthMode] = useState("login");
  const [auth, setAuth] = useState({
    username: "",
    email: "",
    password: "",
  });

  const [posts, setPosts] = useState([]);
  const [currentView, setCurrentView] = useState("feed");
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [postText, setPostText] = useState("");
  const [postImage, setPostImage] = useState(null);
  const [posting, setPosting] = useState(false);

  const [commentDrafts, setCommentDrafts] = useState({});
  const [busyId, setBusyId] = useState("");

  // Follow request states
  const [followRequests, setFollowRequests] = useState([]);
  const [requestsLoading, setRequestsLoading] = useState(false);
  const [showRequests, setShowRequests] = useState(false);

  // Post menu state
  const [openMenuId, setOpenMenuId] = useState(null);

  // Profile dropdown state
  const [showProfileMenu, setShowProfileMenu] = useState(false);

  // Account settings states
  const [showAccountSettings, setShowAccountSettings] = useState(false);
  const [usernameDraft, setUsernameDraft] = useState("");
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileMessage, setProfileMessage] = useState("");

  // Change password states
  const [showChangePassword, setShowChangePassword] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [passwordMessage, setPasswordMessage] = useState("");
  const [showAuthPassword, setShowAuthPassword] = useState(false);
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmNewPassword, setShowConfirmNewPassword] = useState(false);

  // Delete account states
  const [showDeleteConfirmation, setShowDeleteConfirmation] = useState(false);
  const [deleteConfirmationText, setDeleteConfirmationText] = useState("");
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [deleteAccountMessage, setDeleteAccountMessage] = useState("");

  // Load main feed
  async function loadFeed(nextPage = 1, append = false) {
    setLoading(true);
    setError("");

    try {
      const data = await api.feed(nextPage);
      setPosts((old) =>
        append ? [...old, ...data.posts] : data.posts
      );
      setPage(data.page);
      setPages(data.pages);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  // Load saved posts
  async function loadSavedPosts(nextPage = 1, append = false) {
    setLoading(true);
    setError("");

    try {
      const data = await api.savedPosts(nextPage);
      setPosts((old) =>
        append ? [...old, ...data.posts] : data.posts
      );
      setPage(data.page);
      setPages(data.pages);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  // Load hidden posts
  async function loadHiddenPosts(nextPage = 1, append = false) {
    setLoading(true);
    setError("");

    try {
      const data = await api.hiddenPosts(nextPage);
      setPosts((old) =>
        append ? [...old, ...data.posts] : data.posts
      );
      setPage(data.page);
      setPages(data.pages);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  // Load the selected page
  async function loadCurrentView(nextPage = 1, append = false) {
    if (currentView === "saved") {
      await loadSavedPosts(nextPage, append);
    } else if (currentView === "hidden") {
      await loadHiddenPosts(nextPage, append);
    } else {
      await loadFeed(nextPage, append);
    }
  }

  // Open saved posts
  function openSavedPosts() {
    setCurrentView("saved");
    setShowProfileMenu(false);
    setShowRequests(false);
    setOpenMenuId(null);
    setPosts([]);
    loadSavedPosts(1);
  }

  // Open hidden posts
  function openHiddenPosts() {
    setCurrentView("hidden");
    setShowProfileMenu(false);
    setShowRequests(false);
    setOpenMenuId(null);
    setPosts([]);
    loadHiddenPosts(1);
  }

  // Return to main feed
  function backToFeed() {
    setCurrentView("feed");
    setShowProfileMenu(false);
    setOpenMenuId(null);
    setPosts([]);
    loadFeed(1);
  }

  // Load received follow requests
  async function loadFollowRequests() {
    if (!user) return;
    setRequestsLoading(true);

    try {
      const data = await api.followRequests();
      setFollowRequests(data.requests);
    } catch (err) {
      setError(err.message);
    } finally {
      setRequestsLoading(false);
    }
  }

  // Real-time Socket.IO connection
  useEffect(() => {
    if (!user) return;

    const token = localStorage.getItem("nook_token");
    if (!token) return;

    const socket = io(SOCKET_URL, {
      auth: { token },
      reconnection: true,
    });

    // Update usernames in real time across connected users.
    socket.on("username-updated", ({ userId, username }) => {
      if (!userId || !username) return;

      // Update usernames in posts and comments.
      setPosts((old) =>
        old.map((post) => ({
          ...post,
          ...(String(post.authorId) === String(userId)
            ? { username }
            : {}),
          comments: (post.comments || []).map((comment) =>
            String(comment.userId) === String(userId)
              ? { ...comment, username }
              : comment
          ),
        }))
      );

      // Update the logged-in user if their own username changed.
      setUser((old) => {
        if (!old || String(old.id) !== String(userId)) return old;

        const updatedUser = { ...old, username };
        localStorage.setItem("nook_user", JSON.stringify(updatedUser));

        return updatedUser;
      });

      // Update names in pending follow requests.
      setFollowRequests((old) =>
        old.map((request) =>
          String(request.id) === String(userId)
            ? { ...request, username }
            : request
        )
      );
    });

    socket.on("connect", async () => {
      try {
        const data = await api.followRequests();
        setFollowRequests(data.requests);
      } catch (err) {
        console.error(
          "Could not synchronize follow requests:",
          err.message
        );
      }
    });

    socket.on("follow-request", ({ request }) => {
      if (!request) return;

      setFollowRequests((old) => {
        const alreadyExists = old.some(
          (item) => String(item.id) === String(request.id)
        );

        if (alreadyExists) return old;
        return [...old, request];
      });
    });

    socket.on("follow-accepted", ({ userId }) => {
      if (!userId) return;

      setPosts((old) =>
        old.map((post) =>
          String(post.authorId) === String(userId)
            ? {
                ...post,
                isFollowing: true,
                isRequested: false,
              }
            : post
        )
      );

      setFollowRequests((old) =>
        old.filter(
          (request) => String(request.id) !== String(userId)
        )
      );
    });

    socket.on("follow-request-rejected", ({ userId }) => {
      if (!userId) return;

      setPosts((old) =>
        old.map((post) =>
          String(post.authorId) === String(userId)
            ? {
                ...post,
                isFollowing: false,
                isRequested: false,
              }
            : post
        )
      );
    });

    socket.on("connect_error", (err) => {
      console.error("Socket.IO connection error:", err.message);
    });

    return () => {
      socket.disconnect();
    };
  }, [user]);

  // Accept a follow request
  async function acceptRequest(requesterId) {
    setBusyId(requesterId);

    try {
      await api.acceptFollowRequest(requesterId);

      setFollowRequests((old) =>
        old.filter(
          (request) => String(request.id) !== String(requesterId)
        )
      );

      setPosts((old) =>
        old.map((post) =>
          String(post.authorId) === String(requesterId)
            ? {
                ...post,
                isFollowing: true,
                isRequested: false,
              }
            : post
        )
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId("");
    }
  }

  // Reject a follow request
  async function rejectRequest(requesterId) {
    setBusyId(requesterId);

    try {
      await api.rejectFollowRequest(requesterId);

      setFollowRequests((old) =>
        old.filter(
          (request) => String(request.id) !== String(requesterId)
        )
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId("");
    }
  }
    // Load the selected posts page after login or view change
  useEffect(() => {
    if (!user) {
      setPosts([]);
      setLoading(false);
      return;
    }

    if (currentView === "saved") {
      loadSavedPosts(1);
    } else if (currentView === "hidden") {
      loadHiddenPosts(1);
    } else {
      loadFeed(1);
    }
  }, [user, currentView]);

  // Load requests after login
  useEffect(() => {
    if (user) {
      loadFollowRequests();
    } else {
      setFollowRequests([]);
      setShowRequests(false);
    }
  }, [user]);

  // Login and signup
  async function submitAuth(event) {
    event.preventDefault();
    setError("");

    try {
      const data =
        authMode === "signup"
          ? await api.signup(auth)
          : await api.login(auth);

      localStorage.setItem("nook_token", data.token);
      localStorage.setItem("nook_user", JSON.stringify(data.user));

      setUser(data.user);
      setAuth({ username: "", email: "", password: "" });
      setCurrentView("feed");
    } catch (err) {
      setError(err.message);
    }
  }

  // Open account settings
  function openAccountSettings() {
    setUsernameDraft(user?.username || "");
    setProfileMessage("");
    setShowProfileMenu(false);
    setShowAccountSettings(true);
  }

  // Save account settings
  async function saveAccountSettings(event) {
    event.preventDefault();
    setProfileMessage("");

    const nextUsername = usernameDraft.trim();

    if (nextUsername.length < 2 || nextUsername.length > 30) {
      setProfileMessage("Username must be between 2 and 30 characters.");
      return;
    }

    if (nextUsername === user.username) {
      setShowAccountSettings(false);
      return;
    }

    setProfileSaving(true);

    try {
      const data = await api.updateProfile(nextUsername);
      const updatedUser = { ...user, ...data.user };

      setUser(updatedUser);
      localStorage.setItem("nook_user", JSON.stringify(updatedUser));

      setPosts((old) =>
        old.map((post) => ({
          ...post,
          ...(String(post.authorId) === String(user.id)
            ? { username: nextUsername }
            : {}),
          comments: (post.comments || []).map((comment) =>
            String(comment.userId) === String(user.id)
              ? { ...comment, username: nextUsername }
              : comment
          ),
        }))
      );

      setProfileMessage(data.message || "Username updated successfully.");
      setShowAccountSettings(false);
    } catch (err) {
      setProfileMessage(err.message || "Could not update your username.");
    } finally {
      setProfileSaving(false);
    }
  }

  // Open change password form
  function openChangePassword() {
    setCurrentPassword("");
    setNewPassword("");
    setConfirmNewPassword("");
    setPasswordMessage("");
    setShowCurrentPassword(false);
    setShowNewPassword(false);
    setShowConfirmNewPassword(false);
    setShowProfileMenu(false);
    setShowChangePassword(true);
  }

  // Change account password
  async function submitChangePassword(event) {
    event.preventDefault();
    setPasswordMessage("");

    if (!currentPassword || !newPassword || !confirmNewPassword) {
      setPasswordMessage("Please fill in all password fields.");
      return;
    }

    if (newPassword.length < 6 || newPassword.length > 128) {
      setPasswordMessage("New password must be between 6 and 128 characters.");
      return;
    }

    if (newPassword !== confirmNewPassword) {
      setPasswordMessage("New password and confirmation do not match.");
      return;
    }

    if (currentPassword === newPassword) {
      setPasswordMessage(
        "Your new password must be different from the current password."
      );
      return;
    }

    setPasswordSaving(true);

    try {
      const data = await api.changePassword(currentPassword, newPassword);

      setCurrentPassword("");
      setNewPassword("");
      setConfirmNewPassword("");
      setShowChangePassword(false);

      window.alert(data.message || "Password changed successfully.");
    } catch (err) {
      setPasswordMessage(err.message || "Could not change your password.");
    } finally {
      setPasswordSaving(false);
    }
  }

  // Open delete account confirmation
  function openDeleteAccount() {
    setDeleteConfirmationText("");
    setDeleteAccountMessage("");
    setShowProfileMenu(false);
    setShowDeleteConfirmation(true);
  }

  // Permanently delete the logged-in account
  async function confirmDeleteAccount() {
    if (deleteConfirmationText !== "DELETE") {
      setDeleteAccountMessage("Please type DELETE exactly to confirm.");
      return;
    }

    setDeletingAccount(true);
    setDeleteAccountMessage("");

    try {
      await api.deleteAccount();
      setShowDeleteConfirmation(false);
      logout();
    } catch (err) {
      setDeleteAccountMessage(
        err.message || "Could not delete your account."
      );
    } finally {
      setDeletingAccount(false);
    }
  }

  // Logout
  function logout() {
    localStorage.removeItem("nook_token");
    localStorage.removeItem("nook_user");

    setUser(null);
    setPosts([]);
    setCurrentView("feed");
    setFollowRequests([]);
    setShowRequests(false);
    setOpenMenuId(null);
    setShowProfileMenu(false);
    setShowDeleteConfirmation(false);
    setDeleteConfirmationText("");
  }

  // Create a post
  async function submitPost(event) {
    event.preventDefault();
    setError("");

    if (!postText.trim() && !postImage) {
      return setError("Add some text or choose an image first.");
    }

    const form = new FormData();
    form.append("text", postText);

    if (postImage) form.append("image", postImage);

    setPosting(true);

    try {
      const data = await api.createPost(form);

      if (currentView === "feed") {
        setPosts((old) => [data.post, ...old]);
      }

      setPostText("");
      setPostImage(null);

      const input = document.getElementById("post-image-input");
      if (input) input.value = "";
    } catch (err) {
      setError(err.message);
    } finally {
      setPosting(false);
    }
  }

  // Like a post
  async function toggleLike(postId) {
    if (!user) return setError("Log in to like a post.");
    setBusyId(postId);

    try {
      const data = await api.like(postId);

      setPosts((old) =>
        old.map((post) =>
          String(post.id) === String(postId)
            ? { ...post, ...data }
            : post
        )
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId("");
    }
  }

  // Send follow request or unfollow
  async function toggleFollow(post) {
    if (!user) {
      return setError("Log in to send a follow request.");
    }

    if (String(post.authorId) === String(user.id)) return;
    if (post.isRequested) return;

    setBusyId(post.id);

    try {
      if (post.isFollowing) {
        await api.unfollow(post.authorId);

        setPosts((old) =>
          old.map((item) =>
            String(item.authorId) === String(post.authorId)
              ? {
                  ...item,
                  isFollowing: false,
                  isRequested: false,
                }
              : item
          )
        );
      } else {
        const data = await api.follow(post.authorId);

        if (data.requested) {
          setPosts((old) =>
            old.map((item) =>
              String(item.authorId) === String(post.authorId)
                ? {
                    ...item,
                    isRequested: true,
                  }
                : item
            )
          );
        }
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId("");
    }
  }

  // Add a comment
  async function addComment(postId) {
    if (!user) return setError("Log in to comment.");

    const text = (commentDrafts[postId] || "").trim();
    if (!text) return;

    setBusyId(postId);

    try {
      const data = await api.comment(postId, text);

      setPosts((old) =>
        old.map((post) =>
          String(post.id) === String(postId)
            ? {
                ...post,
                comments: [...post.comments, data.comment],
              }
            : post
        )
      );

      setCommentDrafts((old) => ({
        ...old,
        [postId]: "",
      }));
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId("");
    }
  }

  // Delete one of the logged-in user's comments
  async function deleteComment(postId, commentId) {
    setBusyId(commentId);

    try {
      await api.deleteComment(postId, commentId);

      setPosts((old) =>
        old.map((post) =>
          String(post.id) === String(postId)
            ? {
                ...post,
                comments: post.comments.filter(
                  (comment) => String(comment.id) !== String(commentId)
                ),
              }
            : post
        )
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId("");
    }
  }

  // Save or unsave a post
  async function toggleSavePost(postId) {
    setBusyId(postId);
    setOpenMenuId(null);

    try {
      const data = await api.savePost(postId);

      if (currentView === "saved" && !data.isSaved) {
        setPosts((old) =>
          old.filter((post) => String(post.id) !== String(postId))
        );
      } else {
        setPosts((old) =>
          old.map((post) =>
            String(post.id) === String(postId)
              ? { ...post, isSaved: data.isSaved }
              : post
          )
        );
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId("");
    }
  }

  // Copy post link
  async function copyPostLink(postId) {
    setOpenMenuId(null);

    const link = `${window.location.origin}${window.location.pathname}#post-${postId}`;

    try {
      await navigator.clipboard.writeText(link);
      setError("");
      window.alert("Post link copied!");
    } catch {
      setError("Could not copy the post link. Please try again.");
    }
  }

  // Hide a post
  async function hidePost(postId) {
    setBusyId(postId);
    setOpenMenuId(null);

    try {
      await api.hidePost(postId);

      setPosts((old) =>
        old.filter((post) => String(post.id) !== String(postId))
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId("");
    }
  }

  // Delete your own post
  async function deletePost(postId) {
    const confirmed = window.confirm(
      "Are you sure you want to delete this post? This action cannot be undone."
    );

    if (!confirmed) return;

    setBusyId(postId);
    setOpenMenuId(null);
    setError("");

    try {
      await api.deletePost(postId);

      setPosts((old) =>
        old.filter((post) => String(post.id) !== String(postId))
      );
    } catch (err) {
      setError(err.message || "Could not delete the post.");
    } finally {
      setBusyId("");
    }
  }

  // Restore a hidden post
  async function restorePost(postId) {
    setBusyId(postId);

    try {
      await api.restorePost(postId);

      setPosts((old) =>
        old.filter((post) => String(post.id) !== String(postId))
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId("");
    }
  }

  // Report a post
  async function reportPost(postId) {
    setOpenMenuId(null);

    const reason = window.prompt(
      "Why are you reporting this post?\n\nExamples: Spam, Harassment, Inappropriate content, False information."
    );

    if (reason === null) return;

    if (!reason.trim()) {
      return setError("Please enter a reason for reporting this post.");
    }

    setBusyId(postId);

    try {
      await api.reportPost(postId, reason.trim());
      window.alert("Thank you. Your report has been submitted.");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId("");
    }
  }

  // Show only the login/signup page when the user is logged out.
  if (!user) {
    return (
      <div className="auth-page">
        <a className="brand auth-brand" href="#">
          <span className="brand-mark">n.</span>
          <span>nook</span>
        </a>

        <main className="auth-main">
          <section className="auth-card auth-card-page" id="auth-panel">
            <div className="auth-heading">
              <div>
                <span className="eyebrow">WELCOME TO NOOK</span>
                <h2>
                  {authMode === "signup"
                    ? "Create your account"
                    : "Come on in"}
                </h2>
                <p className="auth-subtitle">
                  {authMode === "signup"
                    ? "Join Nook and start sharing your moments."
                    : "Log in to see what's happening in your community."}
                </p>
              </div>
              <span className="auth-spark">✳</span>
            </div>

            {error && (
              <div className="alert auth-alert">
                <span>{error}</span>
                <button type="button" onClick={() => setError("")}>
                  <X size={15} />
                </button>
              </div>
            )}

            <form onSubmit={submitAuth} className="auth-form">
              {authMode === "signup" && (
                <label>
                  Your name
                  <input
                    required
                    minLength="2"
                    value={auth.username}
                    onChange={(e) =>
                      setAuth({ ...auth, username: e.target.value })
                    }
                    placeholder="e.g. Bob"
                  />
                </label>
              )}

              <label>
                Email address
                <input
                  required
                  type="email"
                  value={auth.email}
                  onChange={(e) =>
                    setAuth({ ...auth, email: e.target.value })
                  }
                  placeholder="you@example.com"
                />
              </label>

              <label className="password-field">
                Password
                <div className="password-input-wrapper">
                  <input
                    required
                    minLength="6"
                    type={showAuthPassword ? "text" : "password"}
                    value={auth.password}
                    onChange={(e) =>
                      setAuth({ ...auth, password: e.target.value })
                    }
                    placeholder="At least 6 characters"
                  />
                  <button
                    type="button"
                    className="password-visibility-button"
                    onClick={() => setShowAuthPassword((old) => !old)}
                    aria-label={
                      showAuthPassword ? "Hide password" : "Show password"
                    }
                  >
                    {showAuthPassword ? (
                      <EyeOff size={18} />
                    ) : (
                      <Eye size={18} />
                    )}
                  </button>
                </div>
              </label>

              <button className="primary-button full" type="submit">
                {authMode === "signup" ? "Create account" : "Log in"}
                <span>→</span>
              </button>
            </form>

            <p className="switch-auth">
              {authMode === "signup"
                ? "Already have an account?"
                : "New around here?"}
              <button
                type="button"
                onClick={() => {
                  setAuthMode(
                    authMode === "signup" ? "login" : "signup"
                  );
                  setError("");
                  setShowAuthPassword(false);
                }}
              >
                {authMode === "signup" ? "Log in" : "Create an account"}
              </button>
            </p>
          </section>

          <p className="auth-page-note">            A little space to share · Built with care
          </p>
        </main>
      </div>
    );
  }

  const viewTitle =
    currentView === "saved"
      ? "Saved posts"
      : currentView === "hidden"
        ? "Hidden posts"
        : "Explore the feed";

  const viewEyebrow =
    currentView === "saved"
      ? "YOUR COLLECTION"
      : currentView === "hidden"
        ? "YOUR HIDDEN POSTS"
        : "THE COMMUNITY";

  return (
    <div className="app-shell">
      <header className="topbar">
        <a className="brand" href="#" onClick={backToFeed}>
          <span className="brand-mark">n.</span>
          <span>nook</span>
        </a>

        <div className="topbar-note">
          <span className="online-dot" /> A little space to share
        </div>

        <div className="topbar-user-actions">
          {/* Notification bell */}
          <div className="notification-wrapper">
            <button
              className="notification-button"
              onClick={() => {
                setShowRequests((old) => !old);
                loadFollowRequests();
              }}
              aria-label="Follow requests"
            >
              <Bell size={19} />

              {followRequests.length > 0 && (
                <span className="notification-count">
                  {followRequests.length}
                </span>
              )}
            </button>

            {showRequests && (
              <div className="notification-dropdown">
                <div className="notification-heading">
                  <h3>Follow requests</h3>
                  <button
                    className="close-notifications"
                    onClick={() => setShowRequests(false)}
                    aria-label="Close notifications"
                  >
                    <X size={16} />
                  </button>
                </div>

                {requestsLoading ? (
                  <p className="notification-empty">
                    Loading requests...
                  </p>
                ) : followRequests.length === 0 ? (
                  <p className="notification-empty">
                    No pending requests.
                  </p>
                ) : (
                  followRequests.map((request) => (
                    <div className="request-item" key={request.id}>
                      <div className="request-user">
                        <span className="avatar small">
                          {initials(request.username)}
                        </span>
                        <div>
                          <strong>{request.username}</strong>
                          <span>Wants to follow you</span>
                        </div>
                      </div>

                      <div className="request-actions">
                        <button
                          className="accept-request"
                          onClick={() => acceptRequest(request.id)}
                          disabled={busyId === request.id}
                        >
                          {busyId === request.id
                            ? "Please wait..."
                            : "Accept"}
                        </button>

                        <button
                          className="reject-request"
                          onClick={() => rejectRequest(request.id)}
                          disabled={busyId === request.id}
                        >
                          Reject
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>

          {/* Profile dropdown */}
          <div className="profile-menu-wrapper">
            <button
              type="button"
              className="profile-menu-trigger"
              onClick={() => {
                setShowProfileMenu((old) => !old);
                setShowRequests(false);
              }}
              aria-label="Open profile menu"
              aria-expanded={showProfileMenu}
            >
              <span className="avatar small">
                {initials(user.username)}
              </span>
              <ChevronDown
                size={16}
                className={
                  showProfileMenu
                    ? "profile-chevron open"
                    : "profile-chevron"
                }
              />
            </button>

            {showProfileMenu && (
              <div className="profile-dropdown">
                <div className="profile-dropdown-user">
                  <span className="avatar">
                    {initials(user.username)}
                  </span>
                  <div>
                    <strong>{user.username}</strong>
                    <span>{user.email}</span>
                  </div>
                </div>

                <div className="profile-dropdown-divider" />

                <button
                  type="button"
                  className="profile-dropdown-item"
                  onClick={openAccountSettings}
                >
                  <Settings size={17} />
                  <span>Account Settings</span>
                </button>

                <button
                  type="button"
                  className="profile-dropdown-item"
                  onClick={openChangePassword}
                >
                  <Lock size={17} />
                  <span>Change Password</span>
                </button>

                <button
                  type="button"
                  className="profile-dropdown-item"
                  onClick={openSavedPosts}
                >
                  <Bookmark size={17} />
                  <span>Saved Posts</span>
                </button>

                <button
                  type="button"
                  className="profile-dropdown-item"
                  onClick={openHiddenPosts}
                >
                  <EyeOff size={17} />
                  <span>Hidden Posts</span>
                </button>

                <div className="profile-dropdown-divider" />

                <button
                  type="button"
                  className="profile-dropdown-item"
                  onClick={logout}
                >
                  <LogOut size={17} />
                  <span>Logout</span>
                </button>

                <button
                  type="button"
                  className="profile-dropdown-item danger"
                  onClick={openDeleteAccount}
                >
                  <Trash2 size={17} />
                  <span>Delete Account</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      <main className="feed-page">
        <section className="feed-column feed-column-full">
          <div className="feed-heading">
            <div>
              <span className="eyebrow">{viewEyebrow}</span>
              <h2>
                {viewTitle}
                <span className="heading-period">.</span>
              </h2>
            </div>
            <span className="feed-count">
              {posts.length} {posts.length === 1 ? "POST" : "POSTS"}
            </span>
          </div>

          {currentView !== "feed" && (
            <button
              type="button"
              className="load-more"
              onClick={backToFeed}
            >
              ← Back to feed
            </button>
          )}

          {error && (
            <div className="alert">
              <span>{error}</span>
              <button onClick={() => setError("")}>
                <X size={15} />
              </button>
            </div>
          )}

          {/* Create post composer - main feed only */}
          {currentView === "feed" && (
            <form className="composer" onSubmit={submitPost}>
              <div className="composer-top">
                <span className="avatar">
                  {initials(user.username)}
                </span>
                <div>
                  <strong>Share something, {user.username}</strong>
                  <span>Your corner of the internet is listening.</span>
                </div>
              </div>

              <textarea
                value={postText}
                onChange={(e) => setPostText(e.target.value)}
                maxLength={2000}
                placeholder="What's happening in your world?"
                rows="3"
              />

              {postImage && (
                <div className="selected-file">
                  <ImagePlus size={15} />
                  <span>{postImage.name}</span>
                  <button
                    type="button"
                    onClick={() => {
                      setPostImage(null);
                      document.getElementById("post-image-input").value = "";
                    }}
                  >
                    <X size={15} />
                  </button>
                </div>
              )}

              <div className="composer-bottom">
                <label className="image-picker" htmlFor="post-image-input">
                  <ImagePlus size={17} /> Add a photo
                  <input
                    id="post-image-input"
                    type="file"
                    accept="image/*"
                    onChange={(e) =>
                      setPostImage(e.target.files?.[0] || null)
                    }
                  />
                </label>

                <span className="char-count">
                  {postText.length}/2000
                </span>

                <button
                  className="primary-button"
                  disabled={posting || (!postText.trim() && !postImage)}
                >
                  {posting ? (
                    <LoaderCircle className="spin" size={16} />
                  ) : (
                    <>
                      Publish <Send size={15} />
                    </>
                  )}
                </button>
              </div>
            </form>
          )}

          <div className="post-list">
            {posts.map((post) => (
              <article
                className="post-card"
                key={post.id}
                id={`post-${post.id}`}
              >
                <div className="post-header">
                  <span className="avatar">
                    {initials(post.username)}
                  </span>

                  <div className="post-author">
                    <strong>{post.username}</strong>
                    <span>{timeAgo(post.createdAt)}</span>
                  </div>

                  {String(post.authorId) !== String(user.id) && (
                    <button
                      className={`follow-button ${
                        post.isFollowing ? "following" : ""
                      }`}
                      onClick={() => toggleFollow(post)}
                      disabled={
                        busyId === post.id || post.isRequested
                      }
                    >
                      {post.isFollowing ? (
                        <>
                          <UserCheck size={14} /> Following
                        </>
                      ) : post.isRequested ? (
                        "Requested"
                      ) : (
                        <>
                          <UserPlus size={14} /> Follow
                        </>
                      )}
                    </button>
                  )}

                  {/* Three dots post menu */}
                  <div className="post-menu-wrapper">
                    <button
                      type="button"
                      className="post-menu-button"
                      aria-label="Post options"
                      aria-expanded={openMenuId === post.id}
                      onClick={() =>
                        setOpenMenuId((old) =>
                          old === post.id ? null : post.id
                        )
                      }
                    >
                      <MoreHorizontal size={21} />
                    </button>

                    {openMenuId === post.id && (
                      <div className="post-menu-dropdown">
                        <button
                          type="button"
                          className="post-menu-item"
                          onClick={() => toggleSavePost(post.id)}
                          disabled={busyId === post.id}
                        >
                          {post.isSaved ? (
                            <BookmarkCheck size={16} />
                          ) : (
                            <Bookmark size={16} />
                          )}
                          {post.isSaved ? "Unsave post" : "Save post"}
                        </button>

                        <button
                          type="button"
                          className="post-menu-item"
                          onClick={() => copyPostLink(post.id)}
                        >
                          <Copy size={16} />
                          Copy link
                        </button>

                        {currentView !== "hidden" && (
                          <button
                            type="button"
                            className="post-menu-item"
                            onClick={() => hidePost(post.id)}
                            disabled={busyId === post.id}
                          >
                            <EyeOff size={16} />
                            Hide post
                          </button>
                        )}

                        {String(post.authorId) === String(user.id) ? (
                          <button
                            type="button"
                            className="post-menu-item danger"
                            onClick={() => deletePost(post.id)}
                            disabled={busyId === post.id}
                          >
                            <Trash2 size={16} />
                            Delete post
                          </button>
                        ) : (
                          <>
                            <div className="post-menu-divider" />

                            <button
                              type="button"
                              className="post-menu-item danger"
                              onClick={() => reportPost(post.id)}
                              disabled={busyId === post.id}
                            >
                              <Flag size={16} />
                              Report post
                            </button>
                          </>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                {post.text && (
                  <p className="post-text">{post.text}</p>
                )}

                {post.image && (
                  <img
                    className="post-image"
                    src={imageUrl(post.image)}
                    alt={`Post by ${post.username}`}
                  />
                )}

                {currentView === "hidden" && (
                  <div className="hidden-post-actions">
                    <button
                      type="button"
                      className="primary-button"
                      onClick={() => restorePost(post.id)}
                      disabled={busyId === post.id}
                    >
                      {busyId === post.id ? (
                        <LoaderCircle className="spin" size={16} />
                      ) : (
                        "Restore post"
                      )}
                    </button>
                  </div>
                )}

                <div className="post-actions">
                  <button
                    className={`action-button ${
                      post.likedByMe ? "liked" : ""
                    }`}
                    onClick={() => toggleLike(post.id)}
                    disabled={busyId === post.id}
                  >
                    <Heart
                      size={18}
                      fill={post.likedByMe ? "currentColor" : "none"}
                    />
                    <span>
                      {post.likesCount}{" "}
                      {post.likesCount === 1 ? "like" : "likes"}
                    </span>
                  </button>

                  <span className="action-button static">
                    <MessageCircle size={18} />
                    <span>
                      {post.comments.length}{" "}
                      {post.comments.length === 1
                        ? "comment"
                        : "comments"}
                    </span>
                  </span>
                </div>

                {post.comments.length > 0 && (
                  <div className="comments-list">
                    {post.comments.map((comment) => (
                      <div className="comment" key={comment.id}>
                        <span className="comment-avatar">
                          {initials(comment.username)}
                        </span>
                        <p>
                          <strong>{comment.username}</strong>{" "}
                          {comment.text}
                        </p>

                        {String(comment.userId) === String(user.id) && (
                          <button
                            type="button"
                            className="delete-comment-button"
                            aria-label="Delete comment"
                            title="Delete comment"
                            onClick={() =>
                              deleteComment(post.id, comment.id)
                            }
                            disabled={busyId === comment.id}
                          >
                            <Trash2 size={14} />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                <form
                  className="comment-form"
                  onSubmit={(e) => {
                    e.preventDefault();
                    addComment(post.id);
                  }}
                >
                  <input
                    value={commentDrafts[post.id] || ""}
                    onChange={(e) =>
                      setCommentDrafts({
                        ...commentDrafts,
                        [post.id]: e.target.value,
                      })
                    }
                    placeholder="Write a comment..."
                    disabled={busyId === post.id}
                  />

                  <button
                    aria-label="Send comment"
                    disabled={
                      busyId === post.id ||
                      !(commentDrafts[post.id] || "").trim()
                    }
                  >
                    <Send size={17} />
                  </button>
                </form>
              </article>
            ))}

            {!loading && posts.length === 0 && (
              <div className="empty-state">
                <span>✳</span>

                {currentView === "saved" ? (
                  <>
                    <h3>No saved posts yet.</h3>
                    <p>
                      Posts you save will appear here for you to revisit.
                    </p>
                  </>
                ) : currentView === "hidden" ? (
                  <>
                    <h3>No hidden posts.</h3>
                    <p>
                      Posts you hide will appear here. You can restore them
                      whenever you want.
                    </p>
                  </>
                ) : (
                  <>
                    <h3>It's quiet in here.</h3>
                    <p>
                      Be the first to share a thought or a photo.
                    </p>
                  </>
                )}
              </div>
            )}

            {loading && (
              <div className="loading-state">
                <LoaderCircle className="spin" size={22} />
                Loading posts...
              </div>
            )}

            {!loading && page < pages && (
              <button
                className="load-more"
                onClick={() => loadCurrentView(page + 1, true)}
              >
                <Plus size={16} /> Load more posts
              </button>
            )}
          </div>
        </section>
      </main>

      {showAccountSettings && (
        <div
          className="account-settings-overlay"
          onClick={() => {
            if (!profileSaving) setShowAccountSettings(false);
          }}
        >
          <section
            className="account-settings-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="account-settings-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="account-settings-heading">
              <div>
                <span className="account-settings-eyebrow">YOUR ACCOUNT</span>
                <h2 id="account-settings-title">Account Settings</h2>
                <p>Update the name people see on Nook.</p>
              </div>
              <button
                type="button"
                className="account-settings-close"
                aria-label="Close account settings"
                onClick={() => setShowAccountSettings(false)}
                disabled={profileSaving}
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={saveAccountSettings}>
              <label className="account-settings-field">
                <span>Username</span>
                <input
                  type="text"
                  value={usernameDraft}
                  onChange={(event) =>
                    setUsernameDraft(event.target.value)
                  }
                  minLength={2}
                  maxLength={30}
                  required
                  autoComplete="username"
                  placeholder="Enter your username"
                />
              </label>

              <label className="account-settings-field">
                <span>Email address</span>
                <input
                  type="email"
                  value={user.email || ""}
                  readOnly
                  disabled
                />
                <small>Email address cannot be changed here.</small>
              </label>

              {profileMessage && (
                <p className="account-settings-message" role="alert">
                  {profileMessage}
                </p>
              )}

              <div className="account-settings-actions">
                <button
                  type="button"
                  className="account-settings-cancel"
                  onClick={() => setShowAccountSettings(false)}
                  disabled={profileSaving}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="account-settings-save"
                  disabled={profileSaving}
                >
                  {profileSaving ? "Saving..." : "Save Changes"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {showChangePassword && (
        <div
          className="account-settings-overlay"
          onClick={() => {
            if (!passwordSaving) setShowChangePassword(false);
          }}
        >
          <section
            className="account-settings-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="change-password-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="account-settings-heading">
              <div>
                <span className="account-settings-eyebrow">
                  ACCOUNT SECURITY
                </span>
                <h2 id="change-password-title">Change Password</h2>
                <p>Choose a new password for your Nook account.</p>
              </div>
              <button
                type="button"
                className="account-settings-close"
                aria-label="Close change password"
                onClick={() => setShowChangePassword(false)}
                disabled={passwordSaving}
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={submitChangePassword}>
              <label className="account-settings-field password-field">
                <span>Current password</span>
                <div className="password-input-wrapper">
                  <input
                    type={showCurrentPassword ? "text" : "password"}
                    value={currentPassword}
                    onChange={(event) =>
                      setCurrentPassword(event.target.value)
                    }
                    autoComplete="current-password"
                    required
                    placeholder="Enter your current password"
                  />
                  <button
                    type="button"
                    className="password-visibility-button"
                    onClick={() =>
                      setShowCurrentPassword((old) => !old)
                    }
                    aria-label={
                      showCurrentPassword
                        ? "Hide password"
                        : "Show password"
                    }
                  >
                    {showCurrentPassword ? (
                      <EyeOff size={18} />
                    ) : (
                      <Eye size={18} />
                    )}
                  </button>
                </div>
              </label>

              <label className="account-settings-field password-field">
                <span>New password</span>
                <div className="password-input-wrapper">
                  <input
                    type={showNewPassword ? "text" : "password"}
                    value={newPassword}
                    onChange={(event) =>
                      setNewPassword(event.target.value)
                    }
                    autoComplete="new-password"
                    minLength={6}
                    maxLength={128}
                    required
                    placeholder="At least 6 characters"
                  />
                  <button
                    type="button"
                    className="password-visibility-button"
                    onClick={() => setShowNewPassword((old) => !old)}
                    aria-label={
                      showNewPassword
                        ? "Hide password"
                        : "Show password"
                    }
                  >
                    {showNewPassword ? (
                      <EyeOff size={18} />
                    ) : (
                      <Eye size={18} />
                    )}
                  </button>
                </div>
              </label>

              <label className="account-settings-field password-field">
                <span>Confirm new password</span>
                <div className="password-input-wrapper">
                  <input
                    type={
                      showConfirmNewPassword ? "text" : "password"
                    }
                    value={confirmNewPassword}
                    onChange={(event) =>
                      setConfirmNewPassword(event.target.value)
                    }
                    autoComplete="new-password"
                    minLength={6}
                    maxLength={128}
                    required
                    placeholder="Re-enter your new password"
                  />
                  <button
                    type="button"
                    className="password-visibility-button"
                    onClick={() =>
                      setShowConfirmNewPassword((old) => !old)
                    }
                    aria-label={
                      showConfirmNewPassword
                        ? "Hide password"
                        : "Show password"
                    }
                  >
                    {showConfirmNewPassword ? (
                      <EyeOff size={18} />
                    ) : (
                      <Eye size={18} />
                    )}
                  </button>
                </div>
              </label>

              {passwordMessage && (
                <p className="account-settings-message" role="alert">
                  {passwordMessage}
                </p>
              )}

              <div className="account-settings-actions">
                <button
                  type="button"
                  className="account-settings-cancel"
                  onClick={() => setShowChangePassword(false)}
                  disabled={passwordSaving}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="account-settings-save"
                  disabled={passwordSaving}
                >
                  {passwordSaving ? "Updating..." : "Change Password"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {/* Delete account confirmation */}
      {showDeleteConfirmation && (
        <div
          className="account-settings-overlay"
          onClick={() => {
            if (!deletingAccount) setShowDeleteConfirmation(false);
          }}
        >
          <section
            className="account-settings-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-account-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="account-settings-heading">
              <div>
                <span className="account-settings-eyebrow">
                  ACCOUNT DELETION
                </span>
                <h2 id="delete-account-title">Delete your account?</h2>
                <p>This action is permanent and cannot be undone.</p>
              </div>
              <button
                type="button"
                className="account-settings-close"
                aria-label="Close delete account confirmation"
                onClick={() => setShowDeleteConfirmation(false)}
                disabled={deletingAccount}
              >
                <X size={20} />
              </button>
            </div>

            <div className="delete-account-warning">
              <p>Deleting your account will permanently remove:</p>
              <ul>
                <li>Your account and profile information</li>
                <li>All posts you created</li>
                <li>Your comments, likes, reports, and follow relationships</li>
              </ul>
            </div>

            <label className="account-settings-field">
              <span>Type DELETE to confirm</span>
              <input
                type="text"
                value={deleteConfirmationText}
                onChange={(event) =>
                  setDeleteConfirmationText(event.target.value)
                }
                placeholder="Type DELETE here"
                autoComplete="off"
                disabled={deletingAccount}
              />
            </label>

            {deleteAccountMessage && (
              <p className="account-settings-message" role="alert">
                {deleteAccountMessage}
              </p>
            )}

            <div className="account-settings-actions">
              <button
                type="button"
                className="account-settings-cancel"
                onClick={() => setShowDeleteConfirmation(false)}
                disabled={deletingAccount}
              >
                Cancel
              </button>
              <button
                type="button"
                className="account-settings-save delete-account-confirm-button"
                onClick={confirmDeleteAccount}
                disabled={
                  deletingAccount || deleteConfirmationText !== "DELETE"
                }
              >
                {deletingAccount ? "Deleting..." : "Permanently Delete"}
              </button>
            </div>
          </section>
        </div>
      )}

      <footer>
        <span className="footer-brand">nook.</span>
        <span>A little space to share · Built with care</span>
      </footer>
    </div>
  );
}

export default App;