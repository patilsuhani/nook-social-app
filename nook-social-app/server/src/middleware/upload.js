import multer from "multer";
import { storage } from "../config/cloudConfig.js";

function imageOnly(_req, file, cb) {
  if (file.mimetype.startsWith("image/")) {
    return cb(null, true);
  }

  cb(new Error("Only image files are allowed."));
}

export const upload = multer({
  storage,
  fileFilter: imageOnly,
  limits: {
    fileSize: 5 * 1024 * 1024,
  },
});
