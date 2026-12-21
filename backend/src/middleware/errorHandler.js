// Last middleware in the chain (registered in app.js after all routes).
// Sanitizes error responses so internal DB/stack details never leak in production.

const env = require('../config/env');

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  let statusCode = err.isApiError ? err.statusCode : 500;
  let message = err.isApiError ? err.message : 'Internal server error';

  // Body-parser malformed JSON or oversized payload
  if (err.type === 'entity.too.large' || err.status === 413) {
    statusCode = 413;
    message = 'Request payload is too large.';
  } else if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    statusCode = 400;
    message = 'Malformed JSON in request body.';
  }

  // Multer upload validation errors
  if (err.name === 'MulterError') {
    statusCode = 400;
    message =
      err.code === 'LIMIT_FILE_SIZE'
        ? 'Image is too large. Maximum size is 5 MB.'
        : `Upload failed: ${err.message}`;
  }

  // Prisma known constraint errors mapped safely without exposing raw SQL/table details
  if (!err.isApiError && err.code === 'P2002') {
    statusCode = 409;
    message = 'A record with these unique details already exists.';
  } else if (!err.isApiError && err.code === 'P2025') {
    statusCode = 404;
    message = 'Requested resource was not found.';
  }

  if (env.nodeEnv === 'development' && statusCode === 500) {
    console.error(err);
  }

  res.status(statusCode).json({
    success: false,
    message,
    details: err.details || undefined,
    stack: env.nodeEnv === 'development' ? err.stack : undefined,
  });
}

module.exports = errorHandler;
