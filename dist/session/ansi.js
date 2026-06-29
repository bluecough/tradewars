"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.dim = exports.bold = exports.brightCyan = exports.brightMagenta = exports.brightBlue = exports.brightYellow = exports.brightGreen = exports.brightRed = exports.white = exports.cyan = exports.magenta = exports.blue = exports.yellow = exports.green = exports.red = exports.RESET = void 0;
exports.clearScreen = clearScreen;
exports.pad = pad;
exports.padNum = padNum;
exports.rule = rule;
const ESC = '\x1b[';
exports.RESET = `${ESC}0m`;
function code(c, text) {
    return `${ESC}${c}m${text}${exports.RESET}`;
}
const red = (t) => code(31, t);
exports.red = red;
const green = (t) => code(32, t);
exports.green = green;
const yellow = (t) => code(33, t);
exports.yellow = yellow;
const blue = (t) => code(34, t);
exports.blue = blue;
const magenta = (t) => code(35, t);
exports.magenta = magenta;
const cyan = (t) => code(36, t);
exports.cyan = cyan;
const white = (t) => code(37, t);
exports.white = white;
const brightRed = (t) => code(91, t);
exports.brightRed = brightRed;
const brightGreen = (t) => code(92, t);
exports.brightGreen = brightGreen;
const brightYellow = (t) => code(93, t);
exports.brightYellow = brightYellow;
const brightBlue = (t) => code(94, t);
exports.brightBlue = brightBlue;
const brightMagenta = (t) => code(95, t);
exports.brightMagenta = brightMagenta;
const brightCyan = (t) => code(96, t);
exports.brightCyan = brightCyan;
const bold = (t) => `${ESC}1m${t}${exports.RESET}`;
exports.bold = bold;
const dim = (t) => `${ESC}2m${t}${exports.RESET}`;
exports.dim = dim;
function clearScreen() {
    return `${ESC}2J${ESC}H`;
}
function pad(text, width) {
    return text.length >= width ? text : text + ' '.repeat(width - text.length);
}
function padNum(n, width) {
    const s = String(n);
    return s.length >= width ? s : ' '.repeat(width - s.length) + s;
}
function rule(width = 62, char = '-') {
    return (0, exports.dim)(char.repeat(width));
}
