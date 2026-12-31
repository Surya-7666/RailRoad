export function validateRequest(schema, source = 'body') {
  return (req, res, next) => {
    const target = req[source] ?? {};
    const result = schema.safeParse(target);

    if (!result.success) {
      const formattedErrors = result.error.issues.map((issue) => ({
        field: issue.path.join('.') || source,
        message: issue.message
      }));

      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: formattedErrors
      });
    }

    req[source] = result.data;
    return next();
  };
}