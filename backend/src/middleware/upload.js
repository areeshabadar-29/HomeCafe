// Image upload handling. Local disk storage in development; in production
// this is the one file to swap for an S3/Azure Blob storage engine — the
// rest of the app only ever sees the URL string produced by
// utils/fileUrl.js, never a local path.

const path = require('path');
const fs = require('fs');
const os = require('os');
const crypto = require('crypto');
const multer = require('multer');
const env = require('../config/env');
const ApiError = require('../utils/ApiError');

// Vercel serverless filesystems are read-only outside /tmp
const UPLOAD_ROOT = process.env.VERCEL
  ? path.join(os.tmpdir(), 'homecafe-uploads')
  : path.resolve(process.cwd(), env.uploadDir);

// Ensure the directory exists on boot rather than failing on first upload.
fs.mkdirSync(UPLOAD_ROOT, { recursive: true });

const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

/**
 * Inspect the first 12 bytes of a buffer to verify true binary image format
 * (independent of client-supplied filename extension or Content-Type header).
 */
function detectImageMimeFromMagicBytes(buf) {
  if (!buf || buf.length < 12) return null;
  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return 'image/jpeg';
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return 'image/png';
  }
  // WebP: "RIFF" (0..3) + "WEBP" (8..11)
  if (
    buf.toString('ascii', 0, 4) === 'RIFF' &&
    buf.toString('ascii', 8, 12) === 'WEBP'
  ) {
    return 'image/webp';
  }
  return null;
}

function readHeaderBytes(filePath, length = 12) {
  const fd = fs.openSync(filePath, 'r');
  try {
    const buf = Buffer.alloc(length);
    const bytesRead = fs.readSync(fd, buf, 0, length, 0);
    return buf.subarray(0, bytesRead);
  } finally {
    fs.closeSync(fd);
  }
}

function collectUploadedFiles(req) {
  const list = [];
  if (req.file) list.push(req.file);
  if (Array.isArray(req.files)) {
    list.push(...req.files);
  } else if (req.files && typeof req.files === 'object') {
    for (const group of Object.values(req.files)) {
      if (Array.isArray(group)) list.push(...group);
    }
  }
  return list;
}

function safeUnlink(filePath) {
  if (!filePath) return;
  try {
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
  } catch {
    // ignore cleanup error
  }
}

/**
 * Middleware to run right after Multer. Verifies the real file magic bytes
 * on disk and immediately deletes spoofed/non-image files.
 */
function verifyUploadedImages(req, res, next) {
  const files = collectUploadedFiles(req);
  if (files.length === 0) return next();

  for (const file of files) {
    try {
      const header = readHeaderBytes(file.path, 12);
      const detected = detectImageMimeFromMagicBytes(header);
      if (!detected || !ALLOWED_MIME_TYPES.includes(detected)) {
        // Delete all uploaded files from this request before rejecting
        files.forEach((f) => safeUnlink(f.path));
        return next(
          ApiError.badRequest(
            'Uploaded file contents do not match a valid JPEG, PNG, or WebP image'
          )
        );
      }
    } catch {
      files.forEach((f) => safeUnlink(f.path));
      return next(ApiError.badRequest('Could not validate uploaded image file'));
    }
  }

  return next();
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOAD_ROOT),
  filename: (req, file, cb) => {
    // Random filename — never trust the client's original name, which can
    // contain path traversal sequences or collide with existing files.
    const ext = path.extname(file.originalname).toLowerCase();
    const safeExt = ['.jpg', '.jpeg', '.png', '.webp'].includes(ext) ? ext : '.jpg';
    cb(null, `${crypto.randomUUID()}${safeExt}`);
  },
});

function fileFilter(req, file, cb) {
  if (!ALLOWED_MIME_TYPES.includes(file.mimetype)) {
    return cb(ApiError.badRequest('Only JPEG, PNG and WebP images are allowed'));
  }
  cb(null, true);
}

const upload = multer({
  storage,
  fileFilter,
  limits: { fileSize: MAX_FILE_SIZE_BYTES },
});

module.exports = {
  upload,
  verifyUploadedImages,
  detectImageMimeFromMagicBytes,
  UPLOAD_ROOT,
};
