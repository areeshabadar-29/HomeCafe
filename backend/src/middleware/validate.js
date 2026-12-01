// Wraps a Zod schema (shaped { body?, params?, query? }) into Express
// middleware. Reused by every route that needs input validation —
// route files just do `validate(someSchema)` before the controller.

const ApiError = require('../utils/ApiError');

function validate(schema) {
  return (req, res, next) => {
    const result = schema.safeParse({
      body: req.body,
      params: req.params,
      query: req.query,
    });

    if (!result.success) {
      const details = result.error.issues.map((issue) => ({
        path: issue.path.join('.'),
        message: issue.message,
      }));
      return next(ApiError.badRequest('Validation failed', details));
    }

    // Use the parsed (and coerced/trimmed/lowercased) values downstream.
    if (result.data.body) req.body = result.data.body;
    if (result.data.params) req.params = result.data.params;
    if (result.data.query) req.query = result.data.query;

    next();
  };
}

module.exports = validate;
