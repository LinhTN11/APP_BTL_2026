import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { initializeApp, applicationDefault } from "firebase-admin/app";
import { FieldValue, getFirestore } from "firebase-admin/firestore";

const ROOT = resolve(process.cwd());
const ENV_PATH = join(ROOT, ".env.local");
if (existsSync(ENV_PATH)) {
  for (const line of readFileSync(ENV_PATH, "utf8").split(/\r?\n/)) {
    const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (m && !process.env[m[1]]) {
      process.env[m[1]] = m[2].trim().replace(/^["']|["']$/g, "");
    }
  }
}

delete process.env.FIRESTORE_EMULATOR_HOST;

const PROJECT_ID = process.env.FIREBASE_PROJECT_ID || "app-cuoi-ky-2d653";
const NAMESPACE = process.env.FIRESTORE_NAMESPACE || "app-cuoi-ky";
const CLOUD_NAME = (process.env.CLOUDINARY_CLOUD_NAME || "").trim();
const API_KEY = (process.env.CLOUDINARY_API_KEY || "").trim();
const API_SECRET = (process.env.CLOUDINARY_API_SECRET || "").trim();

if (!CLOUD_NAME || !API_KEY || !API_SECRET) {
  console.error("Missing CLOUDINARY_CLOUD_NAME / CLOUDINARY_API_KEY / CLOUDINARY_API_SECRET in .env.local");
  process.exit(1);
}

const MEDIA_DIRS = [
  join(ROOT, "data", "media"),
  join(ROOT, "apps", "api", "data", "media"),
];

function findLocalFile(storageKey) {
  if (!storageKey) return null;
  for (const dir of MEDIA_DIRS) {
    const candidate = join(dir, storageKey);
    if (existsSync(candidate)) return candidate;
  }
  return null;
}

async function uploadToCloudinary(bytes, mime, folder = "gap-dating/migrated") {
  const timestamp = Math.floor(Date.now() / 1000);
  const toSign = `folder=${folder}&timestamp=${timestamp}${API_SECRET}`;
  const signature = createHash("sha1").update(toSign).digest("hex");
  const form = new FormData();
  form.append("file", `data:${mime};base64,${bytes.toString("base64")}`);
  form.append("api_key", API_KEY);
  form.append("timestamp", String(timestamp));
  form.append("folder", folder);
  form.append("signature", signature);
  const res = await fetch(
    `https://api.cloudinary.com/v1_1/${encodeURIComponent(CLOUD_NAME)}/image/upload`,
    { method: "POST", body: form, signal: AbortSignal.timeout(20000) }
  );
  if (!res.ok) {
    const txt = await res.text().catch(() => "");
    throw new Error(`Cloudinary HTTP ${res.status}: ${txt.slice(0, 180)}`);
  }
  const json = await res.json();
  return { secureUrl: json.secure_url, publicId: json.public_id };
}

async function main() {
  const app = initializeApp({
    credential: applicationDefault(),
    projectId: PROJECT_ID,
  });
  const db = getFirestore(app);
  const root = db.collection("projects").doc(NAMESPACE);

  const snap = await root.collection("media").get();
  console.log(`Found ${snap.size} media docs in ${PROJECT_ID}/${NAMESPACE}`);

  let alreadyCloudinary = 0;
  let migratedToCloudinary = 0;
  let deletedOrphanedBroken = 0;
  let failed = 0;

  for (const doc of snap.docs) {
    const data = doc.data();
    const ext = typeof data.externalUrl === "string" ? data.externalUrl : "";
    if (ext.startsWith("https://res.cloudinary.com/")) {
      alreadyCloudinary += 1;
      continue;
    }

    const localPath = findLocalFile(data.storageKey);
    if (localPath) {
      try {
        const bytes = readFileSync(localPath);
        const mime = data.mime || "image/jpeg";
        const uploaded = await uploadToCloudinary(bytes, mime);
        await doc.ref.update({
          externalUrl: uploaded.secureUrl,
          cloudinaryPublicId: uploaded.publicId,
          storageKey: FieldValue.delete(),
        });
        migratedToCloudinary += 1;
        console.log(`  [migrated] ${doc.id} -> ${uploaded.secureUrl}`);
      } catch (err) {
        failed += 1;
        console.warn(`  [fail] ${doc.id}: ${err.message}`);
      }
      continue;
    }

    // No Cloudinary URL and no local file exists -> orphaned/broken 404 media doc.
    if (data.scope === "profile" && typeof data.userId === "string") {
      const pRef = root.collection("profiles").doc(data.userId);
      await pRef.update({
        mediaIds: FieldValue.arrayRemove(doc.id),
      }).catch(() => {});
    }
    await doc.ref.delete();
    deletedOrphanedBroken += 1;
    console.log(`  [deleted orphan] ${doc.id} (storageKey=${data.storageKey ?? "none"})`);
  }

  console.log("SYNC DONE:", {
    total: snap.size,
    alreadyCloudinary,
    migratedToCloudinary,
    deletedOrphanedBroken,
    failed,
  });
  process.exit(0);
}

main().catch((err) => {
  console.error("SYNC FAILED:", err);
  process.exit(1);
});
