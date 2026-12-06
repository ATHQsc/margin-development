import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import { spawnSync } from "node:child_process";
import { mkdir, readFile, copyFile, writeFile, rename } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const repo = fileURLToPath(new URL("../", import.meta.url));
const root = path.resolve(repo);
assert.equal(
  process.platform,
  "win32",
  "Build the portable Windows package on Windows.",
);
const profile = process.env.USERPROFILE;
assert.ok(profile, "Windows profile path is unavailable.");
const flags = [
  process.env.CARGO_ENCODED_RUSTFLAGS,
  "--remap-path-prefix=" + profile + "=/build/user",
  "--remap-path-prefix=" + root + "=/build/margin",
]
  .filter(Boolean)
  .join("\x1f");
const result = spawnSync(
  process.execPath,
  [
    path.join(root, "node_modules/@tauri-apps/cli/tauri.js"),
    "build",
    "--no-bundle",
  ],
  {
    cwd: root,
    env: {
      ...process.env,
      CARGO_ENCODED_RUSTFLAGS: flags,
      CARGO_PROFILE_RELEASE_STRIP: "symbols",
    },
    stdio: "inherit",
  },
);
if (result.error) throw result.error;
if (result.status !== 0) process.exit(result.status ?? 1);
const binary = await readFile(
  path.join(root, "src-tauri/target/release/margin.exe"),
);
const notices = ["native.txt", "web.txt"];
const localPaths = [profile, root]
  .flatMap((p) => [p, p.replaceAll("\\", "/")])
  .map((p) => p.toLowerCase());
function checkPaths(bytes) {
  const representations = [bytes.toString("latin1"), bytes.toString("utf16le")];
  for (const representation of representations) {
    const text = representation.toLowerCase();
    assert.ok(
      !localPaths.some((p) => text.includes(p)),
      "This build includes a local machine path. Keep it local.",
    );
  }
}
checkPaths(binary);
for (const name of notices)
  checkPaths(await readFile(path.join(root, "src-tauri/notices", name)));
const out = path.join(root, "Windows");
await mkdir(path.join(out, "notices"), { recursive: true });
await writeFile(path.join(out, "Margin.exe"), binary);
for (const name of notices)
  await copyFile(
    path.join(root, "src-tauri/notices", name),
    path.join(out, "notices", name),
  );
const hash = createHash("sha256").update(binary).digest("hex");
await writeFile(path.join(out, "SHA256SUMS.txt"), hash + "  Margin.exe\n");
await copyFile(path.join(root, "LICENSE"), path.join(out, "LICENSE"));
const { version } = JSON.parse(
  await readFile(path.join(root, "package.json"), "utf8"),
);
assert.equal(
  process.arch,
  "x64",
  "This package name is reserved for x64 Windows builds.",
);
await writeFile(
  path.join(out, "README.txt"),
  "Margin " +
    version +
    " for Windows x64\r\n\r\nExtract all files into a folder, then double-click Margin.exe. Microsoft Edge WebView2 Runtime is required. Settings and the document index use the current user's local application data. Your original documents stay in the workspace folder you choose. To customize colors and motion, open Settings and choose Appearance.\r\n",
);
const artifacts = path.join(root, "artifacts");
await mkdir(artifacts, { recursive: true });
const temp = path.join(artifacts, randomUUID() + ".zip");
const archive = path.join(artifacts, "Margin-v" + version + "-windows-x64.zip");
const zip = spawnSync(
  "powershell.exe",
  [
    "-NoProfile",
    "-NonInteractive",
    "-Command",
    `
$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.IO.Compression.FileSystem
$zip=[System.IO.Compression.ZipFile]::Open($env:MARGIN_ZIP_PATH,'Create')
try {
  foreach ($name in 'Margin.exe','LICENSE','README.txt','SHA256SUMS.txt','notices/native.txt','notices/web.txt') {
    [System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip,(Join-Path $env:MARGIN_ZIP_INPUT $name),$name,'Optimal') | Out-Null
  }
} finally { $zip.Dispose() }
`,
  ],
  {
    env: { ...process.env, MARGIN_ZIP_PATH: temp, MARGIN_ZIP_INPUT: out },
    stdio: "inherit",
    windowsHide: true,
  },
);
if (zip.error) throw zip.error;
if (zip.status !== 0) throw Error("Windows ZIP creation failed");
await rename(temp, archive);
console.log("Windows/Margin.exe", hash);
console.log(
  path.basename(archive),
  createHash("sha256")
    .update(await readFile(archive))
    .digest("hex"),
);
