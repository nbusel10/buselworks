#!/usr/bin/env node
/**
 * Mock FTP regression: curl -T must update only the uploaded file.
 * Does not contact production hosts.
 */
import { spawn } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(fileURLToPath(import.meta.url), "..");
const putScript = join(root, "ftp-put-one-file.sh");

async function waitForPort(host, port, timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(`http://${host}:${port}`, { signal: AbortSignal.timeout(500) });
      void res;
    } catch {
      // ftp-srv may not speak HTTP; probe TCP via curl instead below
    }
    await new Promise((r) => setTimeout(r, 200));
    if (Date.now() - start > 2000) break;
  }
  await new Promise((r) => setTimeout(r, 1500));
}

async function main() {
  const workDir = mkdtempSync(join(tmpdir(), "indexnow-ftp-mock-"));
  const ftpRoot = join(workDir, "ftp-root");
  mkdirSync(ftpRoot, { recursive: true });

  const keyContent = "mock-key-unchanged";
  const indexContent = "<html><body>production home unchanged</body></html>";
  writeFileSync(join(ftpRoot, "mock-key.txt"), keyContent);
  writeFileSync(join(ftpRoot, "index.html"), indexContent);
  writeFileSync(join(ftpRoot, "indexnow-manifest.json"), '{"pages":{}}\n');

  const manifestLocal = join(workDir, "new-manifest.json");
  writeFileSync(manifestLocal, '{"pages":{"https://example.com/":{}},"generatedAt":"mock"}\n');

  const { FtpSrv } = await import("ftp-srv");
  const ftpServer = new FtpSrv({
    url: "ftp://127.0.0.1:2121",
    anonymous: false,
    pasv_url: "127.0.0.1",
    pasv_min: 30000,
    pasv_max: 30010,
  });

  ftpServer.on("login", ({ connection, username, password }, resolveLogin, reject) => {
    if (username === "testuser" && password === "test pass") {
      resolveLogin({ root: ftpRoot });
    } else {
      reject(new Error("Invalid credentials"));
    }
  });

  await ftpServer.listen();
  await waitForPort("127.0.0.1", 2121);

  const env = {
    ...process.env,
    FTP_SERVER: "127.0.0.1:2121",
    FTP_USERNAME: "testuser",
    FTP_PASSWORD: "test pass",
    FTP_SERVER_DIR: "/",
  };

  const bash = "C:\\Program Files\\Git\\bin\\bash.exe";
  if (!existsSync(bash)) {
    throw new Error("Git Bash required for ftp-put-one-file.sh mock regression");
  }

  await new Promise((resolvePromise, reject) => {
    const child = spawn(bash, [putScript, manifestLocal, "indexnow-manifest.json"], {
      env,
      cwd: root,
      stdio: "inherit",
    });
    child.on("exit", (code) => (code === 0 ? resolvePromise() : reject(new Error(`PUT exit ${code}`))));
  });

  const afterKey = readFileSync(join(ftpRoot, "mock-key.txt"), "utf8");
  const afterIndex = readFileSync(join(ftpRoot, "index.html"), "utf8");
  const afterManifest = readFileSync(join(ftpRoot, "indexnow-manifest.json"), "utf8");

  if (afterKey !== keyContent) throw new Error("mock-key.txt was modified");
  if (afterIndex !== indexContent) throw new Error("index.html was modified");
  if (!afterManifest.includes("https://example.com/")) throw new Error("manifest was not updated");

  await ftpServer.close();
  rmSync(workDir, { recursive: true, force: true });
  console.log("FTP PUT mock regression PASSED: only indexnow-manifest.json changed");
}

main().catch((error) => {
  console.error(`FTP PUT mock regression FAILED: ${error.message}`);
  process.exit(1);
});