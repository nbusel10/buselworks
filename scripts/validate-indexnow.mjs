/**
 * Fail the build/CI step if the IndexNow verification key is missing or wrong in the export tree.
 */
import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";

const publishDir = resolve(process.cwd(), process.argv[2] || "out");
const config = JSON.parse(readFileSync("src/indexnow.json", "utf8"));
const keyFile = join(publishDir, `${config.key}.txt`);

if (!existsSync(keyFile)) {
  console.error(`IndexNow key file missing at ${keyFile}. Add public/${config.key}.txt so static export copies it.`);
  process.exit(1);
}

const body = readFileSync(keyFile, "utf8").replace(/^\uFEFF/, "").trim();
if (body !== config.key) {
  console.error(`IndexNow key file content mismatch at ${keyFile}`);
  process.exit(1);
}

console.log(`IndexNow key file OK: ${keyFile}`);