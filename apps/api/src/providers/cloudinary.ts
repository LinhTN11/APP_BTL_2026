import { createHash } from "node:crypto";

interface CloudinaryConfig {
  cloudName: string;
  apiKey: string;
  apiSecret: string;
}

function resolveCloudinaryConfig(): CloudinaryConfig | null {
  const urlRaw = (process.env.CLOUDINARY_URL ?? "").trim();
  if (urlRaw) {
    try {
      const parsed = new URL(urlRaw);
      const cloudName = parsed.hostname;
      const apiKey = decodeURIComponent(parsed.username);
      const apiSecret = decodeURIComponent(parsed.password);
      if (cloudName && apiKey && apiSecret) {
        return { cloudName, apiKey, apiSecret };
      }
    } catch {
      // Ignore malformed CLOUDINARY_URL
    }
  }
  const cloudName = (process.env.CLOUDINARY_CLOUD_NAME ?? "").trim();
  const apiKey = (process.env.CLOUDINARY_API_KEY ?? "").trim();
  const apiSecret = (process.env.CLOUDINARY_API_SECRET ?? "").trim();
  if (cloudName && apiKey && apiSecret) {
    return { cloudName, apiKey, apiSecret };
  }
  return null;
}

export function isCloudinaryConfigured(): boolean {
  return resolveCloudinaryConfig() !== null;
}

export async function uploadToCloudinary(
  bytes: Buffer,
  mime: string,
  folder = "gap-dating"
): Promise<{ secureUrl: string; publicId: string } | null> {
  const cfg = resolveCloudinaryConfig();
  if (!cfg) {
    return null;
  }
  const timestamp = Math.floor(Date.now() / 1000);
  const toSign = `folder=${folder}&timestamp=${timestamp}${cfg.apiSecret}`;
  const signature = createHash("sha1").update(toSign).digest("hex");

  const form = new FormData();
  const dataUri = `data:${mime};base64,${bytes.toString("base64")}`;
  form.append("file", dataUri);
  form.append("api_key", cfg.apiKey);
  form.append("timestamp", String(timestamp));
  form.append("folder", folder);
  form.append("signature", signature);

  const response = await fetch(
    `https://api.cloudinary.com/v1_1/${encodeURIComponent(cfg.cloudName)}/image/upload`,
    {
      method: "POST",
      body: form,
      signal: AbortSignal.timeout(15_000),
    }
  );
  if (!response.ok) {
    const errText = await response.text().catch(() => "");
    throw new Error(`Cloudinary upload failed (${response.status}): ${errText.slice(0, 200)}`);
  }
  const json = (await response.json()) as {
    secure_url?: string;
    public_id?: string;
  };
  if (!json.secure_url || !json.public_id) {
    return null;
  }
  return {
    secureUrl: json.secure_url,
    publicId: json.public_id,
  };
}

export async function deleteFromCloudinary(publicId: string): Promise<boolean> {
  const cfg = resolveCloudinaryConfig();
  const cleanId = publicId.trim();
  if (!cfg || !cleanId) {
    return false;
  }
  const timestamp = Math.floor(Date.now() / 1000);
  const toSign = `public_id=${cleanId}&timestamp=${timestamp}${cfg.apiSecret}`;
  const signature = createHash("sha1").update(toSign).digest("hex");

  const form = new FormData();
  form.append("public_id", cleanId);
  form.append("api_key", cfg.apiKey);
  form.append("timestamp", String(timestamp));
  form.append("signature", signature);

  try {
    const response = await fetch(
      `https://api.cloudinary.com/v1_1/${encodeURIComponent(cfg.cloudName)}/image/destroy`,
      {
        method: "POST",
        body: form,
        signal: AbortSignal.timeout(15_000),
      }
    );
    return response.ok;
  } catch {
    return false;
  }
}
