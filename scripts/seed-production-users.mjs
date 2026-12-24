import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { join, resolve } from "node:path";
import { initializeApp, applicationDefault } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";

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

// Always target REAL production Cloud Firestore, never emulator.
delete process.env.FIRESTORE_EMULATOR_HOST;

const PROJECT_ID = process.env.FIREBASE_PROJECT_ID || "app-cuoi-ky-2d653";
const NAMESPACE = process.env.FIRESTORE_NAMESPACE || "app-cuoi-ky";
const MEDIA_DIR = join(ROOT, "apps", "api", "data", "media");
mkdirSync(MEDIA_DIR, { recursive: true });

// Optional Cloudinary upload if keys are present in .env.local
function resolveCloudinary() {
  const urlRaw = (process.env.CLOUDINARY_URL || "").trim();
  if (urlRaw) {
    try {
      const parsed = new URL(urlRaw);
      const cloudName = parsed.hostname;
      const apiKey = decodeURIComponent(parsed.username);
      const apiSecret = decodeURIComponent(parsed.password);
      if (cloudName && apiKey && apiSecret) return { cloudName, apiKey, apiSecret };
    } catch {}
  }
  const cloudName = (process.env.CLOUDINARY_CLOUD_NAME || "").trim();
  const apiKey = (process.env.CLOUDINARY_API_KEY || "").trim();
  const apiSecret = (process.env.CLOUDINARY_API_SECRET || "").trim();
  if (cloudName && apiKey && apiSecret) return { cloudName, apiKey, apiSecret };
  return null;
}
const CLOUDINARY = resolveCloudinary();

async function uploadToCloudinary(bytes, mime) {
  if (!CLOUDINARY) return null;
  const timestamp = Math.floor(Date.now() / 1000);
  const folder = "gap-dating/seed";
  const toSign = `folder=${folder}&timestamp=${timestamp}${CLOUDINARY.apiSecret}`;
  const signature = createHash("sha1").update(toSign).digest("hex");
  const form = new FormData();
  form.append("file", `data:${mime};base64,${bytes.toString("base64")}`);
  form.append("api_key", CLOUDINARY.apiKey);
  form.append("timestamp", String(timestamp));
  form.append("folder", folder);
  form.append("signature", signature);
  const res = await fetch(
    `https://api.cloudinary.com/v1_1/${encodeURIComponent(CLOUDINARY.cloudName)}/image/upload`,
    { method: "POST", body: form, signal: AbortSignal.timeout(15000) }
  );
  if (!res.ok) return null;
  const json = await res.json();
  return json.secure_url ? { secureUrl: json.secure_url, publicId: json.public_id } : null;
}

async function fetchItunesTracks(query) {
  try {
    const res = await fetch(
      `https://itunes.apple.com/search?term=${encodeURIComponent(query)}&media=music&entity=song&country=VN&limit=3`,
      { signal: AbortSignal.timeout(10000) }
    );
    if (!res.ok) return [];
    const data = await res.json();
    return (data.results || [])
      .filter((t) => t.trackId && t.trackName && t.artistName)
      .slice(0, 2)
      .map((t) => ({
        id: String(t.trackId),
        trackName: String(t.trackName),
        artistName: String(t.artistName),
        genre: t.primaryGenreName ? String(t.primaryGenreName) : "V-Pop",
        artworkUrl: t.artworkUrl100 ? String(t.artworkUrl100).replace("100x100", "300x300") : null,
        previewUrl: t.previewUrl ? String(t.previewUrl) : null,
      }));
  } catch {
    return [];
  }
}

async function fetchPortraitBytes(url) {
  const res = await fetch(url, {
    signal: AbortSignal.timeout(15000),
    headers: { "User-Agent": "Mozilla/5.0" },
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  const arr = await res.arrayBuffer();
  return {
    bytes: Buffer.from(arr),
    mime: (res.headers.get("content-type") || "image/jpeg").split(";")[0].trim(),
  };
}

const USERS = [
  // 10 nữ
  { idx: 1, name: "Khánh Linh", gender: "female", dob: "2002-04-12", goal: "relationship", height: 162, edu: "Đại học Ngoại thương", zodiac: "Bạch Dương", mbti: "ENFP", mood: { code: "coffee", label: "Thèm một ly bạc xỉu" }, musicQuery: "Vũ.", interests: ["Cà phê", "Chụp ảnh film", "Du lịch", "Nhạc indie", "Đọc sách"], bio: "Cuối tuần thích lang thang quán cà phê sách quanh Hồ Tây và chụp vài cuộn film.", district: "Tây Hồ, Hà Nội", lat: 21.0583, lng: 105.8235, photos: ["https://randomuser.me/api/portraits/women/44.jpg", "https://images.unsplash.com/photo-1524504388940-b1c1722653e1?w=720&q=80"] },
  { idx: 2, name: "Minh Thư", gender: "female", dob: "2001-08-23", goal: "relationship", height: 165, edu: "Đại học Kinh tế Quốc dân", zodiac: "Xử Nữ", mbti: "INFJ", mood: { code: "chill", label: "Muốn đi dạo tối" }, musicQuery: "Hoàng Dũng", interests: ["Nấu ăn", "Yoga", "Âm nhạc", "Mèo", "Cà phê"], bio: "Làm marketing, thích nấu ăn cho người thương và mê mèo mập.", district: "Cầu Giấy, Hà Nội", lat: 21.0362, lng: 105.7906, photos: ["https://randomuser.me/api/portraits/women/68.jpg", "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=720&q=80"] },
  { idx: 3, name: "Phương Anh", gender: "female", dob: "2003-01-19", goal: "casual", height: 160, edu: "Học viện Ngoại giao", zodiac: "Ma Kết", mbti: "ESFJ", mood: { code: "happy", label: "Năng lượng tích cực" }, musicQuery: "tlinh", interests: ["Thời trang", "Ẩm thực", "Xem phim", "Du lịch"], bio: "Đam mê ẩm thực phố cổ, rủ đi ăn bún chả là đi liền không cần suy nghĩ.", district: "Ba Đình, Hà Nội", lat: 21.0338, lng: 105.8142, photos: ["https://randomuser.me/api/portraits/women/65.jpg", "https://images.unsplash.com/photo-1517841905240-472988babdf9?w=720&q=80"] },
  { idx: 4, name: "Ngọc Diệp", gender: "female", dob: "2000-11-05", goal: "relationship", height: 168, edu: "Đại học Kiến trúc Hà Nội", zodiac: "Thiên Yết", mbti: "INTJ", mood: { code: "music", label: "Nghe nhạc cả tối" }, musicQuery: "Ngọt", interests: ["Thiết kế", "Triển lãm", "Cà phê", "Nhạc indie", "Vẽ"], bio: "Kiến trúc sư thích những góc phố cũ, âm nhạc nhẹ nhàng và cuộc trò chuyện sâu.", district: "Đống Đa, Hà Nội", lat: 21.0181, lng: 105.8292, photos: ["https://randomuser.me/api/portraits/women/32.jpg", "https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=720&q=80"] },
  { idx: 5, name: "Bảo Trâm", gender: "female", dob: "2002-06-15", goal: "friendship", height: 158, edu: "Đại học Hà Nội", zodiac: "Song Tử", mbti: "ENFJ", mood: { code: "travel", label: "Lên kế hoạch đi Đà Lạt" }, musicQuery: "Amee", interests: ["Ngôn ngữ", "Du lịch bụi", "Chụp ảnh", "Trà sữa"], bio: "Thích khám phá quán trà mới và nghe bạn kể về chuyến đi gần nhất.", district: "Thanh Xuân, Hà Nội", lat: 20.9937, lng: 105.8114, photos: ["https://randomuser.me/api/portraits/women/12.jpg", "https://images.unsplash.com/photo-1529626455594-4ff0802cfb7e?w=720&q=80"] },
  { idx: 6, name: "Thảo Vy", gender: "female", dob: "2001-03-29", goal: "relationship", height: 163, edu: "Đại học Bách khoa Hà Nội", zodiac: "Bạch Dương", mbti: "ISTP", mood: { code: "coffee", label: "Cần caffeine gấp" }, musicQuery: "Wren Evans", interests: ["Chạy bộ", "Cà phê", "Công nghệ", "Xem phim", "Đọc sách"], bio: "UI designer ban ngày, runner quanh Hồ Gươm mỗi sáng cuối tuần.", district: "Hoàn Kiếm, Hà Nội", lat: 21.0285, lng: 105.8542, photos: ["https://randomuser.me/api/portraits/women/26.jpg", "https://images.unsplash.com/photo-1508214751196-bcfd4ca60f91?w=720&q=80"] },
  { idx: 7, name: "Hà My", gender: "female", dob: "2004-02-14", goal: "unsure", height: 161, edu: "Đại học Quốc gia Hà Nội", zodiac: "Bảo Bình", mbti: "INFP", mood: { code: "creative", label: "Đang viết nhật ký" }, musicQuery: "Chillies", interests: ["Mèo", "Vẽ", "Nhạc indie", "Làm bánh", "Cắm trại"], bio: "Nhẹ nhàng, thích nướng bánh ngọt và những buổi chiều mưa nghe nhạc.", district: "Nam Từ Liêm, Hà Nội", lat: 21.0119, lng: 105.7695, photos: ["https://randomuser.me/api/portraits/women/55.jpg", "https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=720&q=80"] },
  { idx: 8, name: "Quỳnh Như", gender: "female", dob: "1999-09-09", goal: "relationship", height: 166, edu: "Đại học Dược Hà Nội", zodiac: "Xử Nữ", mbti: "ISFJ", mood: { code: "warm", label: "Muốn gặp người cùng nhịp" }, musicQuery: "Hà Anh Tuấn", interests: ["Du lịch", "Cà phê", "Nấu ăn", "Gym", "Hoa"], bio: "Tìm một mối quan hệ bình yên, tôn trọng và cùng nhau đi ăn ngon.", district: "Hai Bà Trưng, Hà Nội", lat: 21.0091, lng: 105.8596, photos: ["https://randomuser.me/api/portraits/women/76.jpg", "https://images.unsplash.com/photo-1488426862026-3ee34a7d66df?w=720&q=80"] },
  { idx: 9, name: "Lan Chi", gender: "female", dob: "2002-12-03", goal: "casual", height: 164, edu: "Học viện Báo chí", zodiac: "Nhân Mã", mbti: "ESFP", mood: { code: "party", label: "Sẵn sàng cuối tuần" }, musicQuery: "Sơn Tùng M-TP", interests: ["Âm nhạc", "Chụp ảnh", "Ẩm thực", "Du lịch", "Xem phim"], bio: "Cười nhiều, nói chuyện hợp là có thể ngồi quán cà phê tới tối.", district: "Long Biên, Hà Nội", lat: 21.0405, lng: 105.8872, photos: ["https://randomuser.me/api/portraits/women/81.jpg", "https://images.unsplash.com/photo-1519699047748-de8e457a634e?w=720&q=80"] },
  { idx: 10, name: "Thanh Hằng", gender: "female", dob: "2000-05-21", goal: "relationship", height: 167, edu: "Đại học Mỹ thuật Việt Nam", zodiac: "Kim Ngưu", mbti: "ISFP", mood: { code: "chill", label: "Đi xem triển lãm" }, musicQuery: "Cá Hồi Hoang", interests: ["Triển lãm", "Chụp ảnh film", "Cà phê", "Du lịch"], bio: "Yêu nghệ thuật, đồ gốm thủ công và những câu chuyện không vội vàng.", district: "Tây Hồ, Hà Nội", lat: 21.0641, lng: 105.8189, photos: ["https://randomuser.me/api/portraits/women/90.jpg", "https://images.unsplash.com/photo-1531746020798-e6953c6e8e04?w=720&q=80"] },
  // 10 nam
  { idx: 11, name: "Gia Huy", gender: "male", dob: "2000-07-11", goal: "relationship", height: 178, edu: "Đại học Bách khoa Hà Nội", zodiac: "Cự Giải", mbti: "ENFP", mood: { code: "coffee", label: "Tìm bạn uống cà phê" }, musicQuery: "Đen Vâu", interests: ["Chạy bộ", "Nấu ăn", "Cà phê", "Du lịch", "Chó"], bio: "Kỹ sư phần mềm thích tự pha pour-over mỗi sáng và chạy bộ buổi tối.", district: "Cầu Giấy, Hà Nội", lat: 21.0315, lng: 105.7852, photos: ["https://randomuser.me/api/portraits/men/32.jpg", "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=720&q=80"] },
  { idx: 12, name: "Minh Khôi", gender: "male", dob: "1999-10-18", goal: "relationship", height: 181, edu: "Đại học Ngoại thương", zodiac: "Thiên Bình", mbti: "ENTP", mood: { code: "music", label: "Đang nghe playlist chill" }, musicQuery: "Vũ.", interests: ["Cà phê", "Chụp ảnh film", "Guitar", "Du lịch", "Xem phim"], bio: "Thích guitar acoustic, ảnh film Kodak và những buổi tối trò chuyện ở Hồ Tây.", district: "Tây Hồ, Hà Nội", lat: 21.0548, lng: 105.8291, photos: ["https://randomuser.me/api/portraits/men/45.jpg", "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=720&q=80"] },
  { idx: 13, name: "Hoàng Nam", gender: "male", dob: "2001-04-04", goal: "casual", height: 176, edu: "Đại học Kinh tế Quốc dân", zodiac: "Bạch Dương", mbti: "ESTP", mood: { code: "gym", label: "Vừa tập xong" }, musicQuery: "Binz", interests: ["Gym", "Bóng rổ", "Ẩm thực", "Du lịch", "Âm nhạc"], bio: "Năng động, thích thể thao và khám phá quán ăn ngon khắp Hà Nội.", district: "Đống Đa, Hà Nội", lat: 21.0154, lng: 105.8342, photos: ["https://randomuser.me/api/portraits/men/22.jpg", "https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=720&q=80"] },
  { idx: 14, name: "Đức Anh", gender: "male", dob: "2002-01-27", goal: "relationship", height: 175, edu: "Đại học FPT Hà Nội", zodiac: "Bảo Bình", mbti: "INFJ", mood: { code: "chill", label: "Thư giãn cuối ngày" }, musicQuery: "Hoàng Dũng", interests: ["Xem phim", "Đọc sách", "Cà phê", "Công nghệ", "Mèo"], bio: "Sống tình cảm, lắng nghe tốt và luôn sẵn sàng chia sẻ một bộ phim hay.", district: "Nam Từ Liêm, Hà Nội", lat: 21.0211, lng: 105.7745, photos: ["https://randomuser.me/api/portraits/men/54.jpg", "https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?w=720&q=80"] },
  { idx: 15, name: "Quốc Bảo", gender: "male", dob: "1998-12-14", goal: "relationship", height: 183, edu: "Đại học Kiến trúc Hà Nội", zodiac: "Nhân Mã", mbti: "INTP", mood: { code: "travel", label: "Mơ về Hà Giang" }, musicQuery: "Ngọt", interests: ["Du lịch bụi", "Cắm trại", "Chụp ảnh", "Cà phê"], bio: "Mê cung đường đèo miền Bắc, máy ảnh cơ và cà phê đen không đường.", district: "Ba Đình, Hà Nội", lat: 21.0368, lng: 105.8211, photos: ["https://randomuser.me/api/portraits/men/61.jpg", "https://images.unsplash.com/photo-1492562080023-ab3db95bfbce?w=720&q=80"] },
  { idx: 16, name: "Tuấn Kiệt", gender: "male", dob: "2001-09-30", goal: "friendship", height: 174, edu: "Đại học Thương mại", zodiac: "Thiên Bình", mbti: "ESFJ", mood: { code: "food", label: "Thèm lẩu nướng" }, musicQuery: "JustaTee", interests: ["Nấu ăn", "Ẩm thực", "Bóng đá", "Xem phim"], bio: "Vui tính, nấu ăn khá ổn, thích tụ tập ăn uống và nói chuyện trên trời dưới biển.", district: "Thanh Xuân, Hà Nội", lat: 20.9988, lng: 105.8041, photos: ["https://randomuser.me/api/portraits/men/71.jpg", "https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?w=720&q=80"] },
  { idx: 17, name: "Nhật Minh", gender: "male", dob: "2003-03-08", goal: "casual", height: 179, edu: "Học viện Công nghệ Bưu chính", zodiac: "Song Ngư", mbti: "ISFP", mood: { code: "music", label: "Mix nhạc đêm" }, musicQuery: "Low G", interests: ["Âm nhạc", "Thời trang", "Chụp ảnh", "Cà phê"], bio: "Sinh viên mê hip-hop, thrift đồ vintage và la cà phố đi bộ cuối tuần.", district: "Hai Bà Trưng, Hà Nội", lat: 21.0052, lng: 105.8473, photos: ["https://randomuser.me/api/portraits/men/11.jpg", "https://images.unsplash.com/photo-1522075469751-3a6694fb2f61?w=720&q=80"] },
  { idx: 18, name: "Văn Toàn", gender: "male", dob: "1999-06-25", goal: "relationship", height: 177, edu: "Đại học Y Hà Nội", zodiac: "Cự Giải", mbti: "ISTJ", mood: { code: "warm", label: "Cuối tuần rảnh rồi" }, musicQuery: "Bùi Anh Tuấn", interests: ["Đọc sách", "Cà phê", "Chạy bộ", "Du lịch"], bio: "Bác sĩ nội trú hiền lành, rảnh là thích tìm quán yên tĩnh nghỉ ngơi.", district: "Hoàn Kiếm, Hà Nội", lat: 21.0245, lng: 105.8492, photos: ["https://randomuser.me/api/portraits/men/83.jpg", "https://images.unsplash.com/photo-1463453091185-61582044d556?w=720&q=80"] },
  { idx: 19, name: "Hải Đăng", gender: "male", dob: "2000-11-19", goal: "relationship", height: 180, edu: "Đại học Xây dựng", zodiac: "Thiên Yết", mbti: "ENTJ", mood: { code: "coffee", label: "Cà phê làm việc" }, musicQuery: "Karik", interests: ["Du lịch", "Kinh doanh", "Gym", "Ẩm thực", "Cà phê"], bio: "Thẳng thắn, cầu tiến, thích đi du lịch biển và thưởng thức đồ ăn ngon.", district: "Long Biên, Hà Nội", lat: 21.0451, lng: 105.8812, photos: ["https://randomuser.me/api/portraits/men/41.jpg", "https://images.unsplash.com/photo-1519345182560-3f2917c472ef?w=720&q=80"] },
  { idx: 20, name: "Thiên Phúc", gender: "male", dob: "2002-08-07", goal: "unsure", height: 176, edu: "Đại học Quốc gia Hà Nội", zodiac: "Sư Tử", mbti: "ENFJ", mood: { code: "happy", label: "Rất vui được làm quen" }, musicQuery: "Grey D", interests: ["Guitar", "Cắm trại", "Chụp ảnh", "Mèo", "Xem phim"], bio: "Dễ gần, hay cười, mong gặp được một người cùng chia sẻ những điều nhỏ bé.", district: "Đống Đa, Hà Nội", lat: 21.0195, lng: 105.8185, photos: ["https://randomuser.me/api/portraits/men/64.jpg", "https://images.unsplash.com/photo-1504257432389-52343af06ae3?w=720&q=80"] },
];

const DEFAULT_SEED_CAPTIONS = [
  "Cà phê sáng bên Hồ Tây ☕",
  "Chiều nắng nhẹ ở phố cổ 📸",
  "Góc quán quen mỗi tối thứ Sáu 🎶",
  "Cuối tuần đi trốn ở Tam Đảo 🌿",
  "Chạy bộ sớm quanh hồ Hoàn Kiếm 🏃",
  "Một buổi chiều chill cùng máy ảnh film 🎞️",
  "Đêm Hà Nội gió mát quá trời 🌙",
  "Khoảnh khắc vui sau giờ làm ✨",
  "Check-in tiệm bánh nhỏ đầu ngõ 🥐",
  "Nạp năng lượng đầu tuần mới 🌤️",
];

async function main() {
  console.log(`Seeding 20 users to REAL Cloud Firestore: project=${PROJECT_ID} namespace=${NAMESPACE}`);
  console.log(`Cloudinary configured: ${CLOUDINARY ? `YES (${CLOUDINARY.cloudName})` : "NO (using direct HTTPS + local disk backup)"}`);

  const app = initializeApp({
    credential: applicationDefault(),
    projectId: PROJECT_ID,
  });
  const db = getFirestore(app);
  const root = db.collection("projects").doc(NAMESPACE);
  const nowIso = new Date().toISOString();

  // Ensure root doc exists so /health is fast
  await root.set({ updatedAt: nowIso, seededCount: USERS.length }, { merge: true });

  let created = 0;
  for (const u of USERS) {
    const pad = String(u.idx).padStart(4, "0");
    const userId = `10000000-0000-4000-8000-00000000${pad}`;
    const mediaIds = [];

    for (let pi = 0; pi < u.photos.length; pi++) {
      const mediaId = `20000000-0000-4000-8000-${pad}0000000${pi + 1}`;
      const existingMedia = await root.collection("media").doc(mediaId).get();
      const existingExt = existingMedia.data()?.externalUrl;
      if (typeof existingExt === "string" && existingExt.startsWith("https://res.cloudinary.com/")) {
        mediaIds.push(mediaId);
        continue;
      }
      const storageKey = `seed-${pad}-${pi + 1}.jpg`;
      let externalUrl = u.photos[pi];
      let cloudinaryPublicId = null;
      let mime = "image/jpeg";

      try {
        const dl = await fetchPortraitBytes(u.photos[pi]);
        mime = dl.mime;
        writeFileSync(join(MEDIA_DIR, storageKey), dl.bytes);
        if (CLOUDINARY) {
          const uploaded = await uploadToCloudinary(dl.bytes, mime);
          if (uploaded) {
            externalUrl = uploaded.secureUrl;
            cloudinaryPublicId = uploaded.publicId;
          }
        }
      } catch (err) {
        console.warn(`  [warn] photo download failed for ${u.name} #${pi + 1}: ${err.message}`);
      }

      await root.collection("media").doc(mediaId).set({
        userId,
        storageKey,
        kind: "image",
        mime,
        position: pi,
        scope: "profile",
        caption: DEFAULT_SEED_CAPTIONS[(u.idx * 2 + pi) % DEFAULT_SEED_CAPTIONS.length],
        externalUrl,
        ...(cloudinaryPublicId ? { cloudinaryPublicId } : {}),
        createdAt: nowIso,
      });
      mediaIds.push(mediaId);
    }

    const tracks = await fetchItunesTracks(u.musicQuery);
    const musicObj = tracks.length > 0
      ? {
          artists: [...new Set(tracks.map((t) => t.artistName))],
          genres: [...new Set(tracks.map((t) => t.genre))],
          tracks,
          provider: "itunes",
          updatedAt: nowIso,
        }
      : null;
    const personalityObj = {
      type: u.mbti,
      title: u.mbti,
      summary: `Tính cách ${u.mbti}`,
      visible: true,
      answeredAt: nowIso,
    };
    const moodObj = {
      code: u.mood.code,
      label: u.mood.label,
      expiresAt: new Date(Date.now() + 7 * 86400_000).toISOString(),
      updatedAt: nowIso,
    };
    const batch = db.batch();

    batch.set(root.collection("users").doc(userId), {
      id: userId,
      accountStatus: "active",
      createdAt: nowIso,
      provider: "seed",
      demoAccount: false,
      mode: "real",
    }, { merge: true });

    batch.set(root.collection("profiles").doc(userId), {
      userId,
      displayName: u.name,
      dateOfBirth: u.dob,
      gender: u.gender,
      bio: u.bio,
      datingGoal: u.goal,
      interests: u.interests,
      lifestyle: {
        heightCm: u.height,
        education: u.edu,
        hometown: u.district,
        zodiac: u.zodiac,
        drinking: u.idx % 2 === 0 ? "Đôi khi" : "Xã giao",
        smoking: "Không hút",
        exercise: u.idx % 3 === 0 ? "Thường xuyên" : "Đôi khi",
        children: "Chưa quyết định",
        religion: "Không",
      },
      advanced: {
        heightCm: u.height,
        education: u.edu,
        hometown: u.district,
        children: "Chưa quyết định",
        religion: "Không",
      },
      personality: personalityObj,
      mood: moodObj,
      ...(musicObj ? { music: musicObj } : {}),
      mediaIds,
      visibility: "public",
      verification: { status: "verified", mode: "real", verifiedAt: nowIso },
      updatedAt: nowIso,
    }, { merge: true });

    batch.set(root.collection("preferences").doc(userId), {
      genders: ["female", "male", "other"],
      minAge: 18,
      maxAge: 45,
      radiusKm: 50,
      advancedFilters: {},
    }, { merge: true });

    batch.set(root.collection("locations").doc(userId), {
      userId,
      latitude: u.lat,
      longitude: u.lng,
      consent: true,
      updatedAt: nowIso,
    }, { merge: true });

    batch.set(root.collection("personality").doc(userId), {
      userId,
      mbti: u.mbti,
      visible: true,
      updatedAt: nowIso,
    }, { merge: true });

    batch.set(root.collection("moods").doc(userId), {
      userId,
      code: u.mood.code,
      label: u.mood.label,
      expiresAt: new Date(Date.now() + 7 * 86400_000).toISOString(),
      updatedAt: nowIso,
    }, { merge: true });

    if (tracks.length > 0) {
      batch.set(root.collection("musicProfiles").doc(userId), {
        userId,
        provider: "itunes",
        consent: true,
        artists: [...new Set(tracks.map((t) => t.artistName))],
        genres: [...new Set(tracks.map((t) => t.genre))],
        tracks,
        updatedAt: nowIso,
      }, { merge: true });
    }

    await batch.commit();
    created++;
    console.log(`[${created}/20] ${u.name} (${u.gender}, ${u.mbti}, ${tracks.length} tracks, ${mediaIds.length} photos)`);
  }

  console.log("DONE seeding 20 full Vietnamese users into real Cloud Firestore!");
  process.exit(0);
}

main().catch((err) => {
  console.error("SEED FAILED:", err);
  process.exit(1);
});
