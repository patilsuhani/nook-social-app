import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import User from "../models/User.js";
import { asyncHandler } from "../utils/asyncHandler.js";

const makeToken = (user) => jwt.sign(
  { id: user._id, username: user.username },
  process.env.JWT_SECRET,
  { expiresIn: "7d" }
);

export const signup = asyncHandler(async (req, res) => {
  const { username, email, password } = req.body;
  if (!username?.trim() || !email?.trim() || !password) {
    return res.status(400).json({ message: "Username, email and password are required." });
  }
  if (password.length < 6) return res.status(400).json({ message: "Password must be at least 6 characters." });

  const existing = await User.findOne({ email: email.toLowerCase().trim() });
  if (existing) return res.status(409).json({ message: "An account with this email already exists." });

  const hashedPassword = await bcrypt.hash(password, 12);
  const user = await User.create({ username: username.trim(), email, password: hashedPassword });
  res.status(201).json({
    token: makeToken(user),
    user: { id: user._id, username: user.username, email: user.email }
  });
});

export const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  const user = await User.findOne({ email: email?.toLowerCase().trim() });
  if (!user || !(await bcrypt.compare(password || "", user.password))) {
    return res.status(401).json({ message: "Invalid email or password." });
  }
  res.json({
    token: makeToken(user),
    user: { id: user._id, username: user.username, email: user.email }
  });
});
