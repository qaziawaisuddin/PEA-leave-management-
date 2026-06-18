// backend/src/middleware/errorHandler.js

// Keep error responses consistent and avoid leaking stack traces to clients.
function errorHandler(err, req, res, next) {
  console.error(err);

  if (err.name === 'MulterError' || /Only PDF, JPG, PNG/.test(err.message || '')) {
    return res.status(400).json({ error: err.message });
  }

  const status = err.status || 500;
  const message = status === 500 ? 'Something went wrong on our end. Please try again.' : err.message;
  res.status(status).json({ error: message });
}

module.exports = errorHandler;
