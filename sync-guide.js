#!/usr/bin/env node
/*
 * AeroTunnel 网页教程自动同步脚本
 *
 * 输入：
 *   - web-guide/guide-content.json   FAQ / 预设 / 静态配置（人工维护）
 *   - <repo>/cmd/tunnel-client/main.go  AppVersion（版本号唯一来源）
 *   - <repo>/CHANGELOG.md            最近版本更新内容
 * 输出：
 *   - web-guide/guide-data.js        window.AERO_GUIDE_DATA = {...}
 *   - 自动刷新 index.html 中 guide-data.js 的 ?v= 版本号，避免浏览器旧缓存
 *
 * 用法：
 *   node web-guide/sync-guide.js
 *   node web-guide/sync-guide.js --repo "D:\\antigravity\\projects\\隧道\\aerotunnel"
 *   node web-guide/sync-guide.js --watch
 *   node web-guide/sync-guide.js --allow-downgrade   # 允许旧版本覆盖（默认防回退）
 *
 * 默认不带 --repo 时会扫描候选代码根，并选 AppVersion 最高的那个，
 * 因此无论源码在 aerotunnel/ 还是 .cache/wt-* 工作树中，都会自动跟随最新版本。
 */
"use strict";

const fs = require("fs");
const path = require("path");

const HERE = __dirname;
const args = process.argv.slice(2);
let repoArg = "";
let watchMode = false;
let allowDowngrade = false;
for (let i = 0; i < args.length; i++) {
  if (args[i] === "--repo" && args[i + 1]) repoArg = args[++i];
  else if (args[i] === "--watch") watchMode = true;
  else if (args[i] === "--allow-downgrade") allowDowngrade = true;
}

function readText(p) {
  return fs.readFileSync(p, "utf8").replace(/^\uFEFF/, "");
}

function semverTuple(v) {
  return String(v || "")
    .replace(/^v/i, "")
    .split(/[.\-+]/)
    .slice(0, 3)
    .map((n) => parseInt(n, 10) || 0);
}

function compareSemver(a, b) {
  const ta = semverTuple(a);
  const tb = semverTuple(b);
  for (let i = 0; i < 3; i++) {
    if (ta[i] !== tb[i]) return ta[i] - tb[i];
  }
  return 0;
}

function readVersion(repo) {
  try {
    const mainGo = readText(path.join(repo, "cmd", "tunnel-client", "main.go"));
    const m = mainGo.match(/AppVersion\s*=\s*"([^"]+)"/);
    return m ? m[1].trim() : "";
  } catch (_) {
    return "";
  }
}

function isValidRepo(p) {
  return !!p && fs.existsSync(path.join(p, "cmd", "tunnel-client", "main.go")) && fs.existsSync(path.join(p, "CHANGELOG.md"));
}

function findRepo() {
  if (repoArg) {
    const p = path.resolve(repoArg);
    if (!isValidRepo(p)) throw new Error(`指定的代码根无效（需包含 cmd/tunnel-client/main.go 与 CHANGELOG.md）：${p}`);
    return p;
  }
  const candidates = [
    path.resolve(HERE, "..", ".cache", "wt-v2.1.1-clean"),
    path.resolve(HERE, "..", "aerotunnel"),
    path.resolve(HERE, "..", "AeroTunnel"),
    path.resolve(HERE, "..")
  ];
  // 也扫描 .cache 下其他 wt-* 工作树，便于并行开发时始终跟随最高版本
  const cacheDir = path.resolve(HERE, "..", ".cache");
  if (fs.existsSync(cacheDir)) {
    try {
      for (const name of fs.readdirSync(cacheDir)) {
        if (name.startsWith("wt-")) candidates.push(path.join(cacheDir, name));
      }
    } catch (_) {}
  }
  const valid = [...new Set(candidates)].filter(isValidRepo);
  if (!valid.length) throw new Error("找不到包含 cmd/tunnel-client/main.go 与 CHANGELOG.md 的代码根，可用 --repo 指定。");
  let best = valid[0];
  let bestVer = readVersion(best);
  for (const p of valid.slice(1)) {
    const v = readVersion(p);
    if (compareSemver(v, bestVer) > 0) {
      best = p;
      bestVer = v;
    }
  }
  return best;
}

function parseChangelog(md, maxReleases) {
  const lines = md.split(/\r?\n/);
  const releases = [];
  let cur = null;
  let currentBullet = "";
  const flushBullet = () => {
    if (cur && currentBullet) cur.bullets.push(currentBullet.trim());
    currentBullet = "";
  };
  for (const line of lines) {
    const hm = line.match(/^##\s+(.+?)\s*$/);
    if (hm) {
      flushBullet();
      if (cur) releases.push(cur);
      cur = { title: hm[1], version: (hm[1].match(/v?(\d+\.\d+\.\d+)/i) || [])[1] || "", bullets: [] };
      if (releases.length >= maxReleases) {
        cur = null;
        break;
      }
      continue;
    }
    if (!cur) continue;
    if (/^\s*[-*]\s+/.test(line)) {
      flushBullet();
      currentBullet = line.replace(/^\s*[-*]\s+/, "").trim();
    } else if (currentBullet && line.trim()) {
      currentBullet += " " + line.trim();
    } else if (!line.trim()) {
      flushBullet();
    }
  }
  flushBullet();
  if (cur) releases.push(cur);
  return releases.slice(0, maxReleases);
}

function cleanInlineMd(text) {
  return String(text || "")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\*\*([^*]+)\*\*/g, "$1");
}

function buildOnce() {
  const repo = findRepo();
  const content = JSON.parse(readText(path.join(HERE, "guide-content.json")));
  const version = readVersion(repo) || "未知";
  const changelog = readText(path.join(repo, "CHANGELOG.md"));
  const releases = parseChangelog(changelog, 8).map((r) => ({
    title: r.title,
    version: r.version,
    bullets: r.bullets.map(cleanInlineMd)
  }));
  const latest = releases[0] || { title: "", bullets: [] };

  // 防回退 / 无变更跳过：默认不允许旧代码仓版本覆盖已发布的更新教程（GitHub Actions 定时同步尤其需要）
  const dataPath = path.join(HERE, "guide-data.js");
  let existingData = null;
  if (fs.existsSync(dataPath)) {
    const oldText = readText(dataPath);
    const parsed = oldText.match(/window\.AERO_GUIDE_DATA\s*=\s*([\s\S]*?);\s*$/);
    if (parsed) {
      try { existingData = JSON.parse(parsed[1]); } catch (_) {}
    }
    const oldVersion = existingData && existingData.version ? existingData.version : ((oldText.match(/"version"\s*:\s*"([^"]+)"/) || [])[1] || "");
    if (!allowDowngrade && oldVersion && oldVersion !== version && compareSemver(version, oldVersion) < 0) {
      console.log(`[web-guide] 跳过：源码版本 ${version} 低于已生成版本 ${oldVersion}（如需强制回退请加 --allow-downgrade）repo=${repo}`);
      return;
    }
  }

  const data = {
    product: content.product || "AeroTunnel",
    tagline: content.tagline || "",
    version,
    updatedAt: new Date().toISOString().slice(0, 10),
    generatedFrom: path.basename(repo),
    latestTitle: latest.title,
    latestChanges: latest.bullets,
    releases,
    testManifestUrl: content.testManifestUrl || "",
    updateCommand: content.updateCommand || "",
    faq: content.faq || [],
    presets: content.presets || []
  };
  function canonical(d) {
    const copy = Object.assign({}, d);
    delete copy.updatedAt;
    delete copy.generatedFrom;
    return JSON.stringify(copy);
  }
  let writeData = true;
  if (existingData) {
    if (existingData.version === version && existingData.updatedAt) data.updatedAt = existingData.updatedAt;
    if (canonical(existingData) === canonical(data)) writeData = false;
  }
  const banner = "/* AUTO-GENERATED by web-guide/sync-guide.js from guide-content.json + repo version/CHANGELOG. Do not edit guide-data.js directly. */\n";
  if (writeData) {
    fs.writeFileSync(dataPath, banner + "window.AERO_GUIDE_DATA = " + JSON.stringify(data, null, 2) + ";\n", "utf8");
  }

  // 自动刷新 index.html 里 guide-data.js 的缓存版本号
  const indexPath = path.join(HERE, "index.html");
  if (fs.existsSync(indexPath)) {
    const html = readText(indexPath);
    const next = html.replace(/(<script\s+src=["'])guide-data\.js(?:\?v=[^"']+)?(["'])/g, `$1guide-data.js?v=${encodeURIComponent(version)}$2`);
    if (next !== html) fs.writeFileSync(indexPath, next, "utf8");
  }
  console.log(`[web-guide] 已同步 version=${version} faqs=${data.faq.length} presets=${data.presets.length} releases=${releases.length} repo=${repo}`);
}

function main() {
  try {
    buildOnce();
  } catch (e) {
    console.error("[web-guide] 同步失败：" + (e && e.message ? e.message : e));
    process.exit(1);
  }
  if (watchMode) {
    let timer = null;
    const trigger = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        try { buildOnce(); } catch (e) { console.error("[web-guide] 同步失败：" + e.message); }
      }, 400);
    };
    const repo = findRepo();
    const targets = [
      path.join(HERE, "guide-content.json"),
      path.join(repo, "CHANGELOG.md"),
      path.join(repo, "cmd", "tunnel-client", "main.go")
    ].filter((p) => fs.existsSync(p));
    for (const p of targets) {
      try { fs.watch(p, trigger); } catch (_) {}
    }
    console.log("[web-guide] watch 模式已启动（Ctrl+C 退出），监控：" + targets.join(" | "));
  }
}

main();
