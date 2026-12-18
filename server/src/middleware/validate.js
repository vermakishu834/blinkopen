// Usage: router.post('/x', validate({ body: schema, params: schema, query: schema }), handler)
// Every body/param/query goes through zod. Unknown keys are stripped (z.object default),
// so the handler only ever sees the fields we expect, with the right types.
import { AppError } from '../utils/AppError.js';

export const validate = (schemas) => (req, _res, next) => {
  for (const part of ['body', 'params', 'query']) {
    if (!schemas[part]) continue;
    const result = schemas[part].safeParse(req[part]);
    if (!result.success) {
      const details = result.error.issues.map((i) => ({
        field: i.path.join('.'),
        message: i.message,
      }));
      return next(new AppError(400, 'Validation failed', details));
    }
    // Express 4 lets us overwrite these; we store the CLEANED values.
    req[part] = result.data;
  }
  next();
};
