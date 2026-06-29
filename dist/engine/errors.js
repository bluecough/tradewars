"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.GameError = void 0;
// A GameError is an expected, user-facing failure (insufficient credits, no port
// here, etc.) as opposed to a programming bug. The session layer catches these
// and prints the message in-character instead of logging a stack trace.
class GameError extends Error {
    constructor(message) {
        super(message);
        this.name = 'GameError';
    }
}
exports.GameError = GameError;
