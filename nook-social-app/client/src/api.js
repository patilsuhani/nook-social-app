const API = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

// Handle Cloudinary URLs and older local image paths
export const imageUrl = (path) => {
  if (!path) return "";

  if (path.startsWith("http://") || path.startsWith("https://")) {
    return path;
  }

  const serverURL = API.replace(/\/api\/?$/, "");
  return `${serverURL}${path.startsWith("/") ? path : `/${path}`}`;
};

async function request(path, options = {}) {
  const token = localStorage.getItem("nook_token");
  const headers = { ...(options.headers || {}) };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  if (!(options.body instanceof FormData) && options.body) {
    headers["Content-Type"] = "application/json";
  }

  const response = await fetch(`${API}${path}`, {
    ...options,
    headers,
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.message || "Request failed.");
  }

  return data;
}

export const api = {
  // Authentication
  signup: (body) =>
    request("/auth/signup", {
      method: "POST",
      body: JSON.stringify(body),
    }),

  login: (body) =>
    request("/auth/login", {
      method: "POST",
      body: JSON.stringify(body),
    }),

  // Public feed
  feed: (page = 1) => request(`/posts?page=${page}&limit=8`),

  // Saved posts
  savedPosts: (page = 1) => request(`/posts/saved?page=${page}&limit=8`),

  // Hidden posts
  hiddenPosts: (page = 1) => request(`/posts/hidden?page=${page}&limit=8`),

  // Restore hidden post
  restorePost: (id) =>
    request(`/posts/${id}/restore`, {
      method: "POST",
    }),

  // Create a post
  createPost: (form) =>
    request("/posts", {
      method: "POST",
      body: form,
    }),

  // Delete your own post
  deletePost: (id) =>
    request(`/posts/${id}`, {
      method: "DELETE",
    }),

  // Like post
  like: (id) =>
    request(`/posts/${id}/like`, {
      method: "POST",
    }),

  // Add comment
  comment: (id, text) =>
    request(`/posts/${id}/comments`, {
      method: "POST",
      body: JSON.stringify({ text }),
    }),

  // Delete comment
  deleteComment: (postId, commentId) =>
    request(`/posts/${postId}/comments/${commentId}`, {
      method: "DELETE",
    }),

  // Save or unsave post
  savePost: (id) =>
    request(`/posts/${id}/save`, {
      method: "POST",
    }),

  // Hide post
  hidePost: (id) =>
    request(`/posts/${id}/hide`, {
      method: "POST",
    }),

  // Report post
  reportPost: (id, reason) =>
    request(`/posts/${id}/report`, {
      method: "POST",
      body: JSON.stringify({ reason }),
    }),

  // Update account profile
  updateProfile: (username) =>
    request("/users/profile", {
      method: "PUT",
      body: JSON.stringify({ username }),
    }),

  // Change password
  changePassword: (currentPassword, newPassword) =>
    request("/users/change-password", {
      method: "PUT",
      body: JSON.stringify({ currentPassword, newPassword }),
    }),

  // Delete account
  deleteAccount: () =>
    request("/users/account", {
      method: "DELETE",
    }),

  // Follow
  follow: (id) =>
    request(`/users/${id}/follow`, {
      method: "POST",
    }),

  // Unfollow
  unfollow: (id) =>
    request(`/users/${id}/follow`, {
      method: "DELETE",
    }),

  // Follow requests
  followRequests: () => request("/users/requests"),

  acceptFollowRequest: (id) =>
    request(`/users/requests/${id}/accept`, {
      method: "POST",
    }),

  rejectFollowRequest: (id) =>
    request(`/users/requests/${id}/reject`, {
      method: "POST",
    }),
};
