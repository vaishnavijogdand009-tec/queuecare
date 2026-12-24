const { z } = require('zod');
const ApiError = require('../utils/ApiError');

const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid id');

// validate({ body, query, params }) parses and replaces each part with the sanitised value.
const validate = (schemas) => (req, res, next) => {
  try {
    for (const part of ['params', 'query', 'body']) {
      if (!schemas[part]) continue;
      const result = schemas[part].safeParse(req[part] ?? {});
      if (!result.success) {
        const details = result.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message }));
        return next(ApiError.badRequest('Validation failed', details, 'VALIDATION_ERROR'));
      }
      // req.query is a getter in newer Express versions, so define it explicitly.
      Object.defineProperty(req, part, { value: result.data, writable: true, configurable: true });
    }
    return next();
  } catch (err) {
    return next(err);
  }
};

module.exports = { validate, objectId, z };
