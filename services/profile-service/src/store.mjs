import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

function getDbFile() {
  const dataDir = process.env.DATA_DIR || path.resolve(process.cwd(), "data");
  return { dataDir, dbFile: path.join(dataDir, "profile-db.json") };
}

const DEFAULT_DB = {
  users: [],
  sessions: [],
  profiles: [],
  media: [],
  preferences: [],
  locations: []
};

export async function loadDb() {
  const { dataDir, dbFile } = getDbFile();
  await mkdir(dataDir, { recursive: true });
  try {
    const raw = await readFile(dbFile, "utf8");
    const parsed = JSON.parse(raw);
    return {
      users: Array.isArray(parsed.users) ? parsed.users : [],
      sessions: Array.isArray(parsed.sessions) ? parsed.sessions : [],
      profiles: Array.isArray(parsed.profiles) ? parsed.profiles : [],
      media: Array.isArray(parsed.media) ? parsed.media : [],
      preferences: Array.isArray(parsed.preferences) ? parsed.preferences : [],
      locations: Array.isArray(parsed.locations) ? parsed.locations : []
    };
  } catch {
    await writeFile(dbFile, JSON.stringify(DEFAULT_DB, null, 2), "utf8");
    return structuredClone(DEFAULT_DB);
  }
}

export async function saveDb(db) {
  const { dataDir, dbFile } = getDbFile();
  await mkdir(dataDir, { recursive: true });
  await writeFile(dbFile, JSON.stringify(db, null, 2), "utf8");
}
