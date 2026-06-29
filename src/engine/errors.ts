// A GameError is an expected, user-facing failure (insufficient credits, no port
// here, etc.) as opposed to a programming bug. The session layer catches these
// and prints the message in-character instead of logging a stack trace.
export class GameError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'GameError';
  }
}
