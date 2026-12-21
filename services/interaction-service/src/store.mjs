import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

function getDbFile() {
  const dataDir = process.env.DATA_DIR || path.resolve(process.cwd(), "data");
  return { dataDir, dbFile: path.join(dataDir, "interaction-db.json") };
}

const DEFAULT_DB = {
  swipes: [],
  matches: [],
  messages: [],
  blocks: [],
  sagas: []
};

export async function loadDb() {
  const { dataDir, dbFile } = getDbFile();
  await mkdir(dataDir, { recursive: true });
  try {
    const raw = await readFile(dbFile, "utf8");
    const parsed = JSON.parse(raw);
    return {
      swipes: Array.isArray(parsed.swipes) ? parsed.swipes : [],
      matches: Array.isArray(parsed.matches) ? parsed.matches : [],
      messages: Array.isArray(parsed.messages) ? parsed.messages : [],
      blocks: Array.isArray(parsed.blocks) ? parsed.blocks : [],
      sagas: Array.isArray(parsed.sagas) ? parsed.sagas : []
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
