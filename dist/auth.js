"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.hashPassword = hashPassword;
exports.verifyPassword = verifyPassword;
exports.isValidUsername = isValidUsername;
const crypto_1 = require("crypto");
const ITERATIONS = 100000;
const KEYLEN = 32;
const DIGEST = 'sha256';
function hashPassword(password, salt) {
    const useSalt = salt ?? (0, crypto_1.randomBytes)(16).toString('hex');
    const hash = (0, crypto_1.pbkdf2Sync)(password, useSalt, ITERATIONS, KEYLEN, DIGEST).toString('hex');
    return { hash, salt: useSalt };
}
function verifyPassword(password, salt, expectedHash) {
    const { hash } = hashPassword(password, salt);
    return timingSafeEqualStr(hash, expectedHash);
}
function timingSafeEqualStr(a, b) {
    if (a.length !== b.length)
        return false;
    let mismatch = 0;
    for (let i = 0; i < a.length; i++) {
        mismatch |= a.charCodeAt(i) ^ b.charCodeAt(i);
    }
    return mismatch === 0;
}
function isValidUsername(name) {
    return /^[A-Za-z0-9_-]{3,16}$/.test(name);
}
