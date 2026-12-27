import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

/**
 * AES-256-GCM encryption for stored broker credentials.
 * The key lives in data/.secret (created on first use, never leaves
 * this machine). Noir itself only ever reads trade history — the
 * investor password is used once, to provision the account with
 * MetaAPI, and is never stored at all.
 */

const dataDir = process.env.NOIR_DATA_DIR ?? path.join(process.cwd(), "data");
const secretPath = path.join(dataDir, ".secret");

function loadKey(): Buffer {
  if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });
  if (!fs.existsSync(secretPath)) {
    fs.writeFileSync(secretPath, randomBytes(32).toString("hex"), { mode: 0o600 });
    // POSIX mode bits are ignored on Windows — restrict the file's ACL to
    // the current user instead. Best effort: never block startup on it.
    if (process.platform === "win32") {
      try {
        execFileSync(
          "icacls",
          [
            secretPath,
            "/inheritance:r",
            "/grant:r",
            `${os.userInfo().username}:F`,
          ],
          { stdio: "ignore" },
        );
      } catch {
        // The key still sits inside the user's own profile folder.
      }
    }
  }
  const hex = fs.readFileSync(secretPath, "utf8").trim();
  const key = Buffer.from(hex, "hex");
  if (key.length !== 32) throw new Error("Invalid local secret key.");
  return key;
}

let cachedKey: Buffer | null = null;
function key(): Buffer {
  if (!cachedKey) cachedKey = loadKey();
  return cachedKey;
}

export function encryptSecret(plain: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(), iv);
  const enc = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `v1:${iv.toString("base64")}:${tag.toString("base64")}:${enc.toString("base64")}`;
}

export function decryptSecret(stored: string): string {
  const parts = stored.split(":");
  if (parts.length !== 4 || parts[0] !== "v1") throw new Error("Bad secret format.");
  const iv = Buffer.from(parts[1], "base64");
  const tag = Buffer.from(parts[2], "base64");
  const data = Buffer.from(parts[3], "base64");
  const decipher = createDecipheriv("aes-256-gcm", key(), iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(data), decipher.final()]).toString("utf8");
}
