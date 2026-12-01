// Every successful controller response goes through this so the
// frontend can rely on one consistent envelope:
// { success: true, message, data }

function sendSuccess(res, statusCode, message, data = null) {
  return res.status(statusCode).json({
    success: true,
    message,
    data,
  });
}

module.exports = { sendSuccess };
