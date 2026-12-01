// Last middleware in the chain (registered in app.js after all routes).
// Any error passed to next(err), or thrown inside an async handler
// wrapped by express-async-handler, ends up here.

const env = require('../config/env');

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  let statusCode = err.isApiError ? err.statusCode : 500;
  let message = err.isApiError ? err.message : 'Internal server error';

  // Multer throws its own error type for rejected uploads (file too large,
  // unexpected field) — surface those as client errors, not server errors.
  if (err.name === 'MulterError') {
    statusCode = 400;
    message =
      err.code === 'LIMIT_FILE_SIZE'
        ? 'Image is too large. Maximum size is 5 MB.'
        : `Upload failed: ${err.message}`;
  }

  if (env.nodeEnv === 'development' && statusCode === 500) {
    // Unexpected errors are worth seeing in full during development.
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
