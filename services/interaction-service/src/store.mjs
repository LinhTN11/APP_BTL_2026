import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const DATA_DIR = process.env.DATA_DIR || path.resolve(process.cwd(), "data");
const DB_FILE = path.join(DATA_DIR, "interaction-db.json");

const DEFAULT_DB = {
  swipes: [],
  matches: [],
  messages: [],
  blocks: [],
  sagas: []
};

export async function loadDb() {
  await mkdir(DATA_DIR, { recursive: true });
  try {
    const raw = await readFile(DB_FILE, "utf8");
    const parsed = JSON.parse(raw);
    return {
      swipes: Array.isArray(parsed.swipes) ? parsed.swipes : [],
      matches: Array.isArray(parsed.matches) ? parsed.matches : [],
      messages: Array.isArray(parsed.messages) ? parsed.messages : [],
      blocks: Array.isArray(parsed.blocks) ? parsed.blocks : [],
      sagas: Array.isArray(parsed.sagas) ? parsed.sagas : []
    };
  } catch {
    await writeFile(DB_FILE, JSON.stringify(DEFAULT_DB, null, 2), "utf8");
    return structuredClone(DEFAULT_DB);
  }
}

export async function saveDb(db) {
  await mkdir(DATA_DIR, { recursive: true });
  await writeFile(DB_FILE, JSON.stringify(db, null, 2), "utf8");
}
