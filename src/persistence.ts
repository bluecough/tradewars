import * as fs from 'fs';
import * as path from 'path';
import { UniverseSave } from './types';

const DATA_DIR = process.env.TW_DATA_DIR ?? path.join(__dirname, '..', 'data');
const SAVE_FILE = path.join(DATA_DIR, 'universe.json');
const TMP_FILE = path.join(DATA_DIR, 'universe.json.tmp');

export function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

export function loadUniverse(): UniverseSave | null {
  ensureDataDir();
  if (!fs.existsSync(SAVE_FILE)) return null;
  try {
    const raw = fs.readFileSync(SAVE_FILE, 'utf-8');
    return JSON.parse(raw) as UniverseSave;
  } catch (err) {
    console.error('[persistence] Failed to load save file, starting fresh:', err);
    return null;
  }
}

export function saveUniverse(save: UniverseSave) {
  ensureDataDir();
  // Write to a temp file then rename, so a crash mid-write can't corrupt the save.
  fs.writeFileSync(TMP_FILE, JSON.stringify(save));
  fs.renameSync(TMP_FILE, SAVE_FILE);
}
