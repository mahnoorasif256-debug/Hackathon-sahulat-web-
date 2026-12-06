export function notFoundHandler(req, res, next) {
  if (req.path.startsWith('/api/')) {
    return res.status(404).json({ error: `API endpoint not found: ${req.method} ${req.path}` });
  }
  next();
}

export function errorHandler(err, _req, res, _next) {
  if (err && err.name === 'MulterError') {
    return res.status(400).json({ error: `Upload error: ${err.message}` });
  }
  if (err && err.name === 'ValidationError') {
    const messages = Object.values(err.errors || {}).map((e) => e.message);
    return res.status(400).json({ error: messages.join(', ') || 'Validation failed.' });
  }
  if (err && err.name === 'CastError') {
    return res.status(400).json({ error: 'Invalid resource identifier format.' });
  }
  if (err && err.code === 11000) {
    return res.status(409).json({ error: 'Duplicate record conflict.' });
  }

  const statusCode = err.statusCode || 500;
  const message =
    statusCode >= 500 && process.env.NODE_ENV === 'production'
      ? 'Internal server error.'
      : err.message || 'An unexpected error occurred.';

  return res.status(statusCode).json({ error: message });
}
