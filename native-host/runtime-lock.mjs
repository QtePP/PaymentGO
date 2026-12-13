// Release tooling for staged Windows artifacts. No discovery of system installs,
// no PATH edits, downloads or execution of the artifacts under inspection.
import { createHash } from "node:crypto";
import { createReadStream } from "node:fs";
import { readFile, realpath, lstat, writeFile } from "node:fs/promises";
import { resolve, relative, isAbsolute, sep } from "node:path";
import { pathToFileURL } from "node:url";
const allowed = new Set(["host", "node", "dsh", "profile", "plugin"]);
function reject(message) {
  throw new Error(message);
}
const inside = (root, file) => {
  const part = relative(root, file);
  return !!part && !isAbsolute(part) && part !== ".." && !part.startsWith(".." + sep);
};
async function hash(file) {
  const result = createHash("sha256");
  for await (const buffer of createReadStream(file)) result.update(buffer);
  return result.digest("hex");
}
export async function record(root, plan) {
  const dir = await realpath(root),
    seen = new Set(),
    names = new Set(),
    kinds = new Set(),
    artifacts = [];
  if (
    !plan ||
    !["x64", "arm64"].includes(plan.arch) ||
    !Array.isArray(plan.artifacts) ||
    !plan.artifacts.length
  )
    reject("invalid-release-plan");
  for (const item of plan.artifacts) {
    const { kind, name, version, path } = item;
    if (
      !allowed.has(kind) ||
      typeof name !== "string" ||
      !name.trim() ||
      typeof version !== "string" ||
      !version.trim() ||
      /^(latest|next|\*)$/i.test(version) ||
      /[~^><]/.test(version)
    )
      reject("pin-each-component");
    if (
      typeof path !== "string" ||
      !path.length ||
      /[:\\]/.test(path) ||
      path.split("/").some((s) => !s || s === "." || s === "..")
    )
      reject("use-relative-staged-paths");
    const entry = resolve(dir, path);
    if (!inside(dir, entry) || !inside(dir, await realpath(entry))) reject("outside-staging-directory");
    const stat = await lstat(entry);
    if (!stat.isFile() || stat.size === 0) reject("expected-a-release-file");
    if (seen.has(path.toLowerCase()) || names.has(kind + "/" + name.toLowerCase()))
      reject("duplicate-artifact");
    seen.add(path.toLowerCase());
    names.add(kind + "/" + name.toLowerCase());
    kinds.add(kind);
    artifacts.push({ kind, name, version, path, bytes: stat.size, sha256: await hash(entry) });
  }
  for (const k of allowed) if (!kinds.has(k)) reject("missing-" + k);
  return { format: 1, arch: plan.arch, artifacts };
}
export async function verify(root, lock) {
  if (lock?.format !== 1) reject("unknown-format");
  const observed = await record(root, lock);
  for (let i = 0; i < lock.artifacts.length; i++) {
    if (
      lock.artifacts[i].sha256 !== observed.artifacts[i].sha256 ||
      lock.artifacts[i].bytes !== observed.artifacts[i].bytes
    )
      reject("digest-mismatch: " + observed.artifacts[i].path);
  }
  return observed.artifacts.length;
}
async function main() {
  const [mode, root, input, output] = process.argv.slice(2);
  if (!root || !input || !["record", "verify"].includes(mode) || (mode === "record" && !output))
    reject("record <staging> <plan> <new-lock> or verify <staging> <trusted-lock>");
  const doc = JSON.parse((await readFile(input, "utf8")).replace(/^\uFEFF/, ""));
  if (mode === "verify") console.log("Verified staged files:", await verify(root, doc));
  else {
    const lock = await record(root, doc);
    await writeFile(output, JSON.stringify(lock, null, 2) + "\n", { flag: "wx" });
    console.log("Recorded staged files:", lock.artifacts.length);
  }
}
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href)
  main().catch((e) => {
    console.error(e.message);
    process.exitCode = 1;
  });
