import { AppError } from '../errors.js';

export function validate({ body, query, params } = {}) {
  return (req, _res, next) => {
    try {
      if (params) {
        req.params = params.parse(req.params);
      }
      if (query) {
        req.query = query.parse(req.query);
      }
      if (body) {
        req.body = body.parse(req.body);
      }
      next();
    } catch (err) {
      if (err?.name === 'ZodError') {
        const message = err.issues
          .map((i) => (i.path.length ? `${i.path.join('.')}: ${i.message}` : i.message))
          .join('; ');
        return next(new AppError(400, 'VALIDATION_ERROR', message));
      }
      return next(err);
    }
  };
}
