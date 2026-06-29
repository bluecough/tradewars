"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.ensureDataDir = ensureDataDir;
exports.loadUniverse = loadUniverse;
exports.saveUniverse = saveUniverse;
const fs = __importStar(require("fs"));
const path = __importStar(require("path"));
const DATA_DIR = process.env.TW_DATA_DIR ?? path.join(__dirname, '..', 'data');
const SAVE_FILE = path.join(DATA_DIR, 'universe.json');
const TMP_FILE = path.join(DATA_DIR, 'universe.json.tmp');
function ensureDataDir() {
    if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
    }
}
function loadUniverse() {
    ensureDataDir();
    if (!fs.existsSync(SAVE_FILE))
        return null;
    try {
        const raw = fs.readFileSync(SAVE_FILE, 'utf-8');
        return JSON.parse(raw);
    }
    catch (err) {
        console.error('[persistence] Failed to load save file, starting fresh:', err);
        return null;
    }
}
function saveUniverse(save) {
    ensureDataDir();
    // Write to a temp file then rename, so a crash mid-write can't corrupt the save.
    fs.writeFileSync(TMP_FILE, JSON.stringify(save));
    fs.renameSync(TMP_FILE, SAVE_FILE);
}
