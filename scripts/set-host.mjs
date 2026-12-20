// Меняет IP веб-сервиса во всех местах, где Tauri-приложению нужен адрес локальной сети:
//   src/shared/config/target.ts           — адрес API и MinIO в коде
//   src-tauri/tauri.conf.json             — CSP (connect-src / img-src)
//   src-tauri/capabilities/default.json   — разрешённые URL плагина http
//
//   npm run set-host                 # взять IP Wi-Fi (en0 на macOS)
//   npm run set-host 192.168.0.172   # задать вручную
import { execSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { networkInterfaces } from "node:os";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");

const detect = () => {
  try {
    return execSync("ipconfig getifaddr en0", { encoding: "utf8" }).trim();
  } catch {
    return Object.values(networkInterfaces())
      .flat()
      .find((item) => item?.family === "IPv4" && !item.internal)?.address;
  }
};

const host = process.argv[2] ?? detect();
if (!host || !/^(?:\d{1,3}\.){3}\d{1,3}$/.test(host) || host.startsWith("127.")) {
  console.error("Нужен IPv4 адрес в локальной сети (не 127.0.0.1), например: npm run set-host 192.168.0.172");
  process.exit(1);
}

const replaceIn = (file, replacer) => {
  const path = resolve(root, file);
  const before = readFileSync(path, "utf8");
  const after = replacer(before);
  writeFileSync(path, after);
  console.log(`${before === after ? "=" : "✎"} ${file}`);
};

replaceIn("src/shared/config/target.ts", (text) =>
  text.replace(/export const BACKEND_HOST = "[^"]*";/, `export const BACKEND_HOST = "${host}";`),
);
// В конфигах Tauri заменяется только IP веб-сервиса (порты 8000 и 9000), остальные адреса не трогаются.
const tauriFiles = ["src-tauri/tauri.conf.json", "src-tauri/capabilities/default.json"];
for (const file of tauriFiles) {
  replaceIn(file, (text) => text.replace(/http:\/\/((?:\d{1,3}\.){3}\d{1,3})(?=:(?:8000|9000)\b)/g, `http://${host}`));
}
console.log(`IP веб-сервиса: ${host}. Пересоберите приложение: npm run tauri build`);
