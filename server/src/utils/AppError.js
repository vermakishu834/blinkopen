// An error we THROW ON PURPOSE (e.g. "not found", "out of stock").
// Its message is safe to show to the user. Any other error is a bug and is hidden.
export class AppError extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details;
    this.isOperational = true;
  }
}
