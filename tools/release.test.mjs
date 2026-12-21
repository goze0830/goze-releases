import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, readFile, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createHash } from "node:crypto";
import { names, run } from "./release.mjs";

const tag = "v0.3.4";
const win = "Goze-0.3.4-windows-amd64-setup.exe";
const mac = "Goze-0.3.4-macos-arm64.dmg";

async function fixture(t, files) {
  const root = await mkdtemp(join(tmpdir(), "goze-release-check-"));
  t.after(() => rm(root, {recursive:true, force:true}));
  const dir = join(root, "stage");
  await mkdir(dir);
  // Only arbitrary test strings. No executable, disk image or product data.
  for (const name of files) await writeFile(join(dir, name), "fixture " + name);
  return {dir, draft:join(root, "draft.json")};
}

test("canonical tags, release channels and exact filenames", () => {
  assert.deepEqual(names(tag, "both"), [win, mac]);
  assert.deepEqual(names("v0.3.4-beta.1", "macos"), ["Goze-0.3.4-beta.1-macos-arm64.dmg"]);
  for (const v of ["0.3.4","v01.2.3","v1.0","v1.0.1+abc","v1.0.0-01","v1.0.0/other"])
    assert.throws(() => names(v, "both"));
  assert.throws(() => names(tag,"auto"));
});

for (const platform of ["both","windows","macos"]) {
  test(platform + " round trip, exclusive write and changed file", async t => {
    const files = names(tag,platform);
    const {dir} = await fixture(t,files);
    const text = await run(["write",tag,platform,dir]);
    assert.equal(text, files.map(name => createHash("sha256").update("fixture " + name).digest("hex") + "  " + name + "\n").join(""));
    await assert.rejects(run(["write",tag,platform,dir]));
    assert.equal(await run(["verify",tag,platform,dir]),text);
    await writeFile(join(dir,files[0]), "changed");
    await assert.rejects(run(["verify",tag,platform,dir]));
  });
}

test("wrong version, missing platform, test artifacts, empty file and stray data fail", async t => {
  for (const files of [[win],[win,mac.replace(".dmg","-test.dmg")],[mac,win.toLowerCase()],[win,mac,"log.txt"],[win,mac.replace("0.3.4","0.3.3")]]) {
    const {dir} = await fixture(t,files);
    await assert.rejects(run(["write",tag,"both",dir]));
  }
  const {dir} = await fixture(t,[mac]);
  await writeFile(join(dir,mac),"");
  await assert.rejects(run(["write",tag,"macos",dir]));
});

test("duplicate, BOM, whitespace and extra checksum entries fail", async t => {
  const {dir} = await fixture(t,[mac]);
  const text = await run(["write",tag,"macos",dir]);
  for (const bad of [text + text, "\ufeff" + text, text.replace("  "," "), text + "extra\n"]) {
    await writeFile(join(dir,"SHA256SUMS"),bad);
    await assert.rejects(run(["verify",tag,"macos",dir]));
  }
});

test("offline draft comparison checks repository, channel, upload, name, size and digest", async t => {
  const {dir,draft} = await fixture(t,[win,mac]);
  await run(["write",tag,"both",dir]);
  const data = {url:"https://api.github.com/repos/goze0830/goze-releases/releases/1", tag_name:tag, draft:true, prerelease:false, assets:[]};
  for (const name of [win,mac,"SHA256SUMS"]) {
    const file = await readFile(join(dir,name));
    data.assets.push({name, state:"uploaded", size:file.length, digest:"sha256:" + createHash("sha256").update(file).digest("hex")});
  }
  async function check(obj) {
    await writeFile(draft, JSON.stringify(obj));
    return run(["verify",tag,"both",dir,draft]);
  }
  await check(data);
  for (const change of [{url:"wrong"},{draft:false},{prerelease:true},{tag_name:"v0.3.5"},{assets:data.assets.slice(1)},
      {assets:[...data.assets, data.assets[0]]},{assets:[...data.assets,{name:"other.dmg"}]}])
    await assert.rejects(check({...data,...change}));
  for (const change of [{state:"new"},{digest:null},{size:1},{digest:data.assets[0].digest}])
    await assert.rejects(check({...data,assets:data.assets.map(a=>a.name===mac?{...a,...change}:a)}));
});
