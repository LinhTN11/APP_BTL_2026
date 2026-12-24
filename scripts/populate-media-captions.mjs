import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { initializeApp, applicationDefault } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";

const envPath = resolve(process.cwd(), ".env.local");
try {
  const raw = readFileSync(envPath, "utf8");
  for (const line of raw.split(/\r?\n/)) {
    const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (!m) continue;
    const key = m[1];
    const val = m[2].trim().replace(/^["']|["']$/g, "");
    if (!process.env[key]) process.env[key] = val;
  }
} catch {
  // Ignore missing .env.local
}

delete process.env.FIRESTORE_EMULATOR_HOST;

const PROJECT_ID =
  process.env.GOOGLE_CLOUD_PROJECT ||
  process.env.FIREBASE_PROJECT_ID ||
  "app-cuoi-ky-2d653";
const NAMESPACE = process.env.FIRESTORE_NAMESPACE || "app-cuoi-ky";

const SAMPLE_CAPTIONS = [
  "Cà phê sáng bên Hồ Tây ☕",
  "Chiều nắng nhẹ ở phố cổ 📸",
  "Góc quán quen mỗi tối thứ Sáu 🎶",
  "Cuối tuần đi trốn ở Tam Đảo 🌿",
  "Chạy bộ sớm quanh hồ Hoàn Kiếm 🏃",
  "Một buổi chiều chill cùng máy ảnh film 🎞️",
  "Đêm Hà Nội gió mát dễ chịu 🌙",
  "Check-in tiệm bánh nhỏ đầu ngõ 🥐",
  "Khoảnh khắc vui sau giờ làm ✨",
  "Bầu trời hoàng hôn hôm nay đẹp quá 🌅",
  "Lạc lối giữa hiệu sách cũ cuối tuần 📚",
  "Một chuyến đi ngắn đổi gió cùng hội bạn 🚗",
  "Thư giãn với list nhạc indie yêu thích 🎧",
  "Bữa tối tự nấu mừng xong deadline 🍝",
  "Gặp nhau làm ly matcha nhé 🍵",
  "Năng lượng tích cực cho tuần mới 🌤️",
  "Tản bộ qua hàng cây xanh mùa thu 🍂",
  "Ảnh chụp vội nhưng ưng ý ghê 😊",
  "Cuối tuần ở nhà chơi với mèo 🐱",
  "Tìm người cùng đi triển lãm cuối tuần 🎨",
];

function stableHash(str) {
  let h = 0;
  for (let i = 0; i < str.length; i++) {
    h = (h * 31 + str.charCodeAt(i)) >>> 0;
  }
  return h;
}

async function main() {
  console.log(`Connecting to Cloud Firestore: project=${PROJECT_ID}, namespace=${NAMESPACE}`);
  const app = initializeApp({
    credential: applicationDefault(),
    projectId: PROJECT_ID,
  });
  const db = getFirestore(app);
  const root = db.collection("projects").doc(NAMESPACE);
  const nowIso = new Date().toISOString();

  const profilesSnap = await root.collection("profiles").get();
  let profilesScanned = 0;
  let mediaUpdated = 0;
  let alreadyHadCaption = 0;
  let batch = db.batch();
  let pendingOps = 0;

  for (const doc of profilesSnap.docs) {
    const userId = doc.id;
    if (!userId.startsWith("10000000-") && !userId.startsWith("f0000000-")) {
      continue;
    }
    profilesScanned++;
    const data = doc.data();
    const mediaIds = Array.isArray(data.mediaIds) ? data.mediaIds : [];
    if (mediaIds.length === 0) continue;

    const mediaRefs = mediaIds.map((id) => root.collection("media").doc(id));
    const mediaSnaps = await db.getAll(...mediaRefs);
    const seedBase = stableHash(userId);

    mediaSnaps.forEach((mSnap, idx) => {
      if (!mSnap.exists) return;
      const mData = mSnap.data();
      if (typeof mData?.caption === "string" && mData.caption.trim()) {
        alreadyHadCaption++;
        return;
      }
      const caption =
        SAMPLE_CAPTIONS[(seedBase + idx * 3) % SAMPLE_CAPTIONS.length];
      batch.update(mSnap.ref, {
        caption,
        updatedAt: nowIso,
      });
      mediaUpdated++;
      pendingOps++;
    });

    if (pendingOps >= 400) {
      await batch.commit();
      batch = db.batch();
      pendingOps = 0;
    }
  }

  if (pendingOps > 0) {
    await batch.commit();
  }

  console.log(
    JSON.stringify({
      profilesScanned,
      mediaUpdated,
      alreadyHadCaption,
    }),
  );
  process.exit(0);
}

main().catch((err) => {
  console.error("POPULATE CAPTIONS FAILED:", err);
  process.exit(1);
});
