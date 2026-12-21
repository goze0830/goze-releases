// Offline release preparation only. No network, package execution, or publishing.
import { createHash } from "node:crypto";
import { lstat, open, readFile, readdir, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

const manifest = "SHA256SUMS";
const tagPattern = /^v(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)(?:-([a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)*))?$/;

export function names(tag, platform) {
  const match = tagPattern.exec(tag);
  if (!match || match[0] !== tag || match[4]?.split(".").some(x => /^0[0-9]+$/.test(x)))
    throw new Error("标签应为 vX.Y.Z 或 vX.Y.Z-beta.1，不附加构建元数据");
  const prefix = "Goze-" + tag.slice(1);
  const win = prefix + "-windows-amd64-setup.exe";
  const mac = prefix + "-macos-arm64.dmg";
  if (platform === "both") return [win, mac];
  if (platform === "windows") return [win];
  if (platform === "macos") return [mac];
  throw new Error("请显式指定 both、windows 或 macos");
}

async function digestFile(path) {
  const stat = await lstat(path);
  if (!stat.isFile() || !stat.size || stat.size > 2 ** 31)
    throw new Error("安装包必须是非空普通文件，大小不超过 2 GiB");
  const file = await open(path, "r");
  try {
    const hash = createHash("sha256");
    let count = 0;
    for await (const chunk of file.createReadStream({autoClose:false})) {
      hash.update(chunk);
      count += chunk.length;
    }
    const after = await lstat(path);
    if (count !== stat.size || after.size !== count || stat.mtimeMs !== after.mtimeMs ||
        stat.ino !== after.ino || stat.dev !== after.dev || !after.isFile())
      throw new Error("文件在校验时被修改，请重新检查");
    return {size:count, digest:hash.digest("hex")};
  } finally {
    await file.close();
  }
}

function checkDraft(data, tag, expected) {
  if (data.tag_name !== tag || data.draft !== true || data.prerelease !== tag.includes("-") ||
      !/^https:\/\/api\.github\.com\/repos\/goze0830\/goze-releases\/releases\/[0-9]+$/.test(data.url))
    throw new Error("草稿仓库、标签或预发行标记不匹配");
  if (!Array.isArray(data.assets)) throw new Error("缺少草稿附件列表");
  for (const [name, file] of expected) {
    const matches = data.assets.filter(a => a.name === name);
    const asset = matches[0];
    if (matches.length !== 1 || asset.state !== "uploaded" || asset.size !== file.size ||
        asset.digest?.toLowerCase() !== "sha256:" + file.digest)
      throw new Error("草稿附件不完整或摘要不一致，请核对 " + name);
  }
  for (const asset of data.assets) {
    if (!expected.has(asset.name) && /(\.(exe|dmg|msi|pkg)$|^SHA256SUMS)/i.test(asset.name))
      throw new Error("草稿存在计划外的安装包或校验清单");
  }
}

export async function run([mode, tag, platform, folder, draft, ...other]) {
  if (!folder || !["write","verify"].includes(mode) || (draft && mode !== "verify") || other.length)
    throw new Error("用法 node tools/release.mjs write|verify vX.Y.Z both|windows|macos 目录 [草稿JSON，仅 verify]");
  const files = names(tag, platform);
  const dir = resolve(folder);
  if (!(await lstat(dir)).isDirectory()) throw new Error("请指定独立的普通目录");
  const entries = await readdir(dir);
  const allowed = mode === "write" ? files : [...files, manifest];
  if (entries.length !== allowed.length || !allowed.every(f => entries.includes(f)))
    throw new Error("目录文件不匹配，请检查大小写、平台和版本。仅允许 " + allowed.join("、"));
  const expected = new Map();
  let text = "";
  for (const name of files) {
    const item = await digestFile(join(dir, name));
    expected.set(name, item);
    text += item.digest + "  " + name + "\n";
  }
  const path = join(dir, manifest);
  if (mode === "write") {
    await writeFile(path, text, {flag:"wx"});
  } else {
    const info = await lstat(path);
    if (!info.isFile() || info.size > 65536 || !(await readFile(path)).equals(Buffer.from(text)))
      throw new Error("SHA256SUMS 与最终安装包或规范不一致");
    if (draft) {
      expected.set(manifest, {size:Buffer.byteLength(text), digest:createHash("sha256").update(text).digest("hex")});
      await checkDraft(JSON.parse(await readFile(draft,"utf8")), tag, expected);
    }
  }
  return text;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const result = await run(process.argv.slice(2));
    process.stdout.write(result);
    console.log("文件检查完成。签名、包内版本、架构和安装回归需另行确认。未执行上传或发布。");
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
