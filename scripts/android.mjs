import { spawnSync } from "node:child_process";
import { adbPath, devices, environment, spawnNpm } from "./common.mjs";

const env = environment();
const connected = devices(env);
const deviceFlagIndex = process.argv.findIndex(
  (arg) => arg === "--device" || arg === "--deviceId"
);
const requested =
  (deviceFlagIndex >= 0 ? process.argv[deviceFlagIndex + 1] : undefined) ||
  process.env.ANDROID_SERIAL;

if (connected.length === 0) {
  console.error("No Android emulator or authorized USB device found.");
  process.exit(1);
}
if (requested && !connected.includes(requested)) {
  console.error(
    `Requested device "${requested}" not found. Connected: ${connected.join(", ")}`
  );
  process.exit(1);
}
if (!requested && connected.length > 1) {
  console.error(
    `Found ${connected.length} devices (${connected.join(", ")}). Pass --device <id>, e.g. npm run android -- --device ${connected[1]}`
  );
  process.exit(1);
}

const target = requested ?? connected[0];
for (const device of connected) {
  for (const port of [env.PORT, "8081"]) {
    const reverse = spawnSync(
      adbPath(env),
      ["-s", device, "reverse", `tcp:${port}`, `tcp:${port}`],
      { env, stdio: "inherit", windowsHide: true }
    );
    if (reverse.status !== 0) process.exit(reverse.status || 1);
  }
}

const child = spawnNpm(
  [
    "run",
    "android",
    "--workspace",
    "@gap/mobile",
    "--",
    "--no-packager",
    "--active-arch-only",
    "--device",
    target,
  ],
  { env: { ...env, ANDROID_SERIAL: target } }
);
child.once("error", (error) => {
  console.error(error.message);
  process.exitCode = 1;
});
child.once("exit", (code) => {
  process.exitCode = code ?? 1;
});
