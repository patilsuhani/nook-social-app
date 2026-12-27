export function errorHandler(err, _req, res, _next) {
  console.error(err);
  if (err.code === 11000) return res.status(409).json({ message: "That email is already registered." });
  if (err.name === "ValidationError") return res.status(400).json({ message: err.message });
  if (err.name === "MulterError") return res.status(400).json({ message: err.message });
  res.status(err.status || 500).json({ message: err.message || "Something went wrong." });
}
