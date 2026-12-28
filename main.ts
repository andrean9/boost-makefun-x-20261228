// Boost round 20261228-2000: validate the four quote posts, copy POSTS.json out.
import { readFileSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const raw = readFileSync(new URL("./POSTS.json", import.meta.url), "utf8");
const data = JSON.parse(raw) as { posts: unknown };
if (!Array.isArray(data.posts) || data.posts.length < 1 || data.posts.length > 4) {
  throw new Error("POSTS.json must list between 1 and 4 posts");
}
const seen = new Set<string>();
let handle = "";
for (const post of data.posts) {
  if (typeof post !== "string") throw new Error("every post must be a URL string");
  const m = /^https:\/\/x\.com\/([A-Za-z0-9_]{1,15})\/status\/(\d+)$/.exec(post);
  if (!m) throw new Error(`not an X status URL: ${post}`);
  if (seen.has(m[2])) throw new Error(`duplicate post id: ${m[2]}`);
  seen.add(m[2]);
  const h = m[1].toLowerCase();
  if (handle && h !== handle) throw new Error("all posts must share one X account");
  handle = h;
}
const payload = JSON.stringify({ posts: data.posts }, null, 2) + "\n";
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? "./output";
mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, "POSTS.json"), payload);
console.log(`ok: ${data.posts.length} quote posts by @${handle}, POSTS.json copied`);
