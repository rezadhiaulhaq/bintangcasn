function validateBody(schema) {
  return (req, res, next) => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      const errors = result.error.issues.map((i) => ({
        field: i.path.join('.'),
        message: i.message,
      }));
      return res.status(400).json({
        success: false,
        message: errors[0]?.message || 'Validasi data gagal.',
        errors,
      });
    }
    req.validatedBody = result.data;
    next();
  };
}

module.exports = { validateBody };
