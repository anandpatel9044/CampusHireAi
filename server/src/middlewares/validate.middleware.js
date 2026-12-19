const hasDollarOperator = (value) => {
  if (Array.isArray(value)) {
    return value.some(hasDollarOperator);
  }

  if (value && typeof value === 'object') {
    return Object.entries(value).some(
      ([key, nestedValue]) => key.startsWith('$') || hasDollarOperator(nestedValue),
    );
  }

  return false;
};

/**
 * Reusable Zod validation middleware for req.body or req.query.
 * Blocks MongoDB `$` operator keys and returns structured HTTP 400 field errors.
 */
export const validate = (schema, source = 'body') => {
  return (req, res, next) => {
    const payload = source === 'query' ? req.query : req.body;

    if (hasDollarOperator(payload)) {
      res.status(400).json({
        success: false,
        message: 'Validation failed: disallowed operator ($) detected in request.',
        errors: [
          {
            field: source,
            message: 'Keys starting with "$" are not permitted.',
          },
        ],
      });
      return;
    }

    const result = schema.safeParse(payload);

    if (!result.success) {
      const errors = result.error.issues.map((issue) => ({
        field: issue.path.length > 0 ? issue.path.join('.') : source,
        message: issue.message,
      }));

      res.status(400).json({
        success: false,
        message: errors[0]?.message || 'Validation failed',
        errors,
      });
      return;
    }

    if (source === 'body') {
      req.body = result.data;
    } else {
      // Express 5 exposes req.query as a read-only getter, so store parsed query separately.
      req.validatedQuery = result.data;
    }

    next();
  };
};
