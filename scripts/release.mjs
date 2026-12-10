#!/usr/bin/env node
/**
 * 一次更新 = 一个 GitHub Release
 *
 * 用法：
 *   node scripts/release.mjs                 # 按 package.json 的版本发版
 *   node scripts/release.mjs --dry-run       # 只打印将要做什么
 *   node scripts/release.mjs --asset dist.zip # 顺带把打包产物传到 Release
 *   node scripts/release.mjs --version 1.1.0    # 按指定版本补/改历史 Release 说明
 *
 * 它做四件事：
 *   1. 从 package.json 读版本，生成 tag（v1.2.0）
 *   2. 从 CHANGELOG.md 找 `## v1.2.0` 那一节的正文当 Release 说明
 *   3. 打 tag 并推送（有则跳过）
 *   4. 调 GitHub API 建 Release（已存在则更新说明）
 *
 * 令牌：优先读环境变量 GITHUB_TOKEN，没有就尝试 `git credential fill`（Windows 凭据里存的 token）。
 * 都不行时只打 tag 并提示手动在网页上补 Release，不会中断。
 */
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

const args = process.argv.slice(2);
const dryRun = args.includes("--dry-run");
const assetIndex = args.indexOf("--asset");
const assetPath = assetIndex > -1 ? args[assetIndex + 1] : "";
const versionIndex = args.indexOf("--version");
const forcedVersion =
  versionIndex > -1 ? (args[versionIndex + 1] || "").replace(/^v/, "") : "";

const root = resolve(import.meta.dirname, "..");

function run(cmd, argv, opts = {}) {
  return execFileSync(cmd, argv, {
    cwd: root,
    encoding: "utf8",
    stdio: ["pipe", "pipe", "pipe"],
    ...opts
  }).trim();
}

function tryRun(cmd, argv, opts = {}) {
  try {
    return run(cmd, argv, opts);
  } catch {
    return "";
  }
}

function log(msg) {
  console.log(`[release] ${msg}`);
}

const pkg = JSON.parse(readFileSync(resolve(root, "package.json"), "utf8"));
const version = forcedVersion || pkg.version;
const tag = `v${version}`;
log(`版本 ${version} → tag ${tag}`);

// 1. Release 说明：优先 CHANGELOG 里对应版本，其次用提交记录兜底
const changelogPath = resolve(root, "CHANGELOG.md");
let body = "";
if (existsSync(changelogPath)) {
  const text = readFileSync(changelogPath, "utf8");
  const lines = text.split("\n");
  const startIndex = lines.findIndex(line =>
    new RegExp(`^##\\s+\\[?v?${version.replace(/\./g, "\\.")}\\.?\\]?`).test(
      line.trim()
    )
  );
  if (startIndex > -1) {
    const rest = lines.slice(startIndex + 1);
    const endOffset = rest.findIndex(line => /^##\s+/.test(line));
    body = (endOffset > -1 ? rest.slice(0, endOffset) : rest).join("\n").trim();
  }
}
if (!body) {
  body = tryRun("git", ["log", "--oneline", "-20"]) || "见提交记录";
  body = `### 本次更新\n\n${body
    .split("\n")
    .map(l => `- ${l}`)
    .join("\n")}`;
}

// 2. tag
const hasTag = tryRun("git", ["tag", "-l", tag]);
if (hasTag === tag) {
  log(`本地已有 ${tag}，跳过打 tag`);
} else if (dryRun) {
  log(`[dry-run] 将创建 tag ${tag}`);
} else {
  run("git", ["tag", "-a", tag, "-m", `${tag} ${pkg.name || ""}`.trim()]);
  log(`已创建 tag ${tag}`);
}

const remoteTag = tryRun("git", ["ls-remote", "--tags", "origin", tag]);
if (remoteTag) {
  log(`远端已有 ${tag}`);
} else if (dryRun) {
  log(`[dry-run] 将推送 tag ${tag}`);
} else {
  run("git", ["push", "origin", tag]);
  log(`已推送 tag ${tag}`);
}

// 3. 令牌与仓库
function resolveToken() {
  if (process.env.GITHUB_TOKEN) return process.env.GITHUB_TOKEN.trim();
  const filled = tryRun("git", ["credential", "fill"], {
    input: "protocol=https\nhost=github.com\n\n"
  });
  const line = filled.split("\n").find(l => l.startsWith("password="));
  return line ? line.slice("password=".length).trim() : "";
}

const token = resolveToken();
if (!token) {
  log("没有找到 GitHub 令牌（GITHUB_TOKEN 或凭据管理器），tag 已就绪");
  log(
    `请到 https://github.com/<owner>/<repo>/releases/new?tag=${tag} 手动填说明`
  );
  process.exit(0);
}

const originUrl = tryRun("git", ["remote", "get-url", "origin"]);
const matched = originUrl.match(/github\.com[:/]+([^/]+)\/([^/]+?)(?:\.git)?$/);
if (!matched) {
  log(`无法从 origin 解析仓库：${originUrl}`);
  process.exit(1);
}
const [, owner, repo] = matched;
log(`目标仓库 ${owner}/${repo}`);

const headers = {
  Authorization: `token ${token}`,
  Accept: "application/vnd.github+json",
  "User-Agent": "cnc-mes-release",
  "X-GitHub-Api-Version": "2022-11-28"
};

async function gh(path, init = {}) {
  const res = await fetch(`https://api.github.com${path}`, {
    ...init,
    headers: { ...headers, ...(init.headers || {}) }
  });
  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    /* 非 JSON 响应 */
  }
  return { ok: res.ok, status: res.status, json, text };
}

// 4. 建或更新 Release
const existing = await gh(`/repos/${owner}/${repo}/releases/tags/${tag}`);
let release = null;

if (existing.status === 200 && existing.json?.id) {
  const id = existing.json.id;
  if (dryRun) {
    log(`[dry-run] 将更新已有 Release #${id}`);
    release = existing.json;
  } else {
    const updated = await gh(`/repos/${owner}/${repo}/releases/${id}`, {
      method: "PATCH",
      body: JSON.stringify({ body, name: tag, draft: false, prerelease: false })
    });
    if (!updated.ok) {
      log(`更新 Release 失败：${updated.status} ${updated.text.slice(0, 200)}`);
      process.exit(1);
    }
    release = updated.json;
    log(`已更新 Release ${release.html_url}`);
  }
} else {
  if (dryRun) {
    log(`[dry-run] 将创建 Release ${tag}`);
  } else {
    const created = await gh(`/repos/${owner}/${repo}/releases`, {
      method: "POST",
      body: JSON.stringify({
        tag_name: tag,
        target_commitish: run("git", ["rev-parse", "HEAD"]),
        name: tag,
        body,
        draft: false,
        prerelease: false
      })
    });
    if (!created.ok) {
      log(`创建 Release 失败：${created.status} ${created.text.slice(0, 300)}`);
      process.exit(1);
    }
    release = created.json;
    log(`已创建 Release ${release.html_url}`);
  }
}

// 5. 可选：上传产物
if (assetPath) {
  const full = resolve(root, assetPath);
  if (!existsSync(full)) {
    log(`产物不存在，跳过：${full}`);
  } else if (dryRun || !release?.upload_url) {
    log(`[dry-run] 将上传 ${assetPath}`);
  } else {
    const name = assetPath.split(/[\\/]/).pop();
    const url =
      release.upload_url.replace("{?name,label}", "") +
      `?name=${encodeURIComponent(name)}`;
    const bytes = readFileSync(full);
    const upload = await fetch(url, {
      method: "POST",
      headers: {
        ...headers,
        "Content-Type": "application/zip",
        "Content-Length": String(bytes.length)
      },
      body: bytes
    });
    log(upload.ok ? `已上传产物 ${name}` : `产物上传失败：${upload.status}`);
  }
}

log("完成");
