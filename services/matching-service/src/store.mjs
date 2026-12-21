import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

function getDbFile() {
  const dataDir = process.env.DATA_DIR || path.resolve(process.cwd(), "data");
  return { dataDir, dbFile: path.join(dataDir, "matching-db.json") };
}

const DEFAULT_DB = {
  swipes: [],
  matches: [],
  blocks: [],
  reports: [],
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
      blocks: Array.isArray(parsed.blocks) ? parsed.blocks : [],
      reports: Array.isArray(parsed.reports) ? parsed.reports : [],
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
