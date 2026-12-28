// Validates POSTS.json (next to this file) and writes a formatted copy to
// MAKEFUN_OUTPUT_DIR, or ./output when that variable is not set.
// Node 22+ standard library only; run with: node main.ts

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

type PostEntry =
  | string
  | { url?: unknown; link?: unknown; href?: unknown; [key: string]: unknown };

type PostsFile = {
  posts: PostEntry[];
  [key: string]: unknown;
};

const here = path.dirname(fileURLToPath(import.meta.url));
const inputPath = path.join(here, "POSTS.json");
const outputDir = process.env.MAKEFUN_OUTPUT_DIR || path.join(process.cwd(), "output");
const outputPath = path.join(outputDir, "POSTS.json");

// Handle: 1-15 chars of [A-Za-z0-9_], never an X reserved route.
// Id: decimal, no leading zero (X never issues those).
const POST_URL_PATTERN =
  /^https:\/\/x\.com\/(?!(?:home|explore|notifications|messages|settings|search|i|login|signup)\/)([A-Za-z0-9_]{1,15})\/status\/([1-9]\d*)\/?$/;

function fail(message: string): never {
  throw new Error(message);
}

function extractUrl(entry: PostEntry, index: number): string {
  if (typeof entry === "string") return entry;
  if (entry !== null && typeof entry === "object") {
    for (const field of ["url", "link", "href"] as const) {
      const value = entry[field];
      if (typeof value === "string") return value;
    }
  }
  return fail(`posts[${index}] must be a URL string or an object with a "url" field`);
}

function main(): void {
  let raw: string;
  try {
    raw = readFileSync(inputPath, "utf8");
  } catch {
    fail(`cannot read POSTS.json next to main.ts (${inputPath})`);
  }

  let data: PostsFile;
  try {
    data = JSON.parse(raw!) as PostsFile;
  } catch {
    fail("POSTS.json is not valid JSON");
  }

  if (data === null || typeof data !== "object" || !Array.isArray(data.posts)) {
    fail('POSTS.json must be an object with a "posts" array');
  }
  if (data.posts.length < 1 || data.posts.length > 4) {
    fail(`"posts" must contain between 1 and 4 entries, got ${data.posts.length}`);
  }

  const firstIndexById = new Map<string, number>();
  let expectedHandle: string | null = null;

  data.posts.forEach((entry, index) => {
    const url = extractUrl(entry, index);
    const match = POST_URL_PATTERN.exec(url);
    if (!match) {
      fail(
        `posts[${index}] is not a valid X post URL: ${url}\n` +
          "  expected: https://x.com/<handle>/status/<id> " +
          "(https scheme, x.com host, numeric id, no query string)",
      );
    }
    const [, handle, id] = match;

    const firstIndex = firstIndexById.get(id);
    if (firstIndex !== undefined) {
      fail(
        `duplicate post id ${id}: posts[${firstIndex}] and posts[${index}] ` +
          "point to the same post; every entry in \"posts\" must be unique",
      );
    }
    firstIndexById.set(id, index);

    if (expectedHandle === null) {
      expectedHandle = handle.toLowerCase();
    } else if (handle.toLowerCase() !== expectedHandle) {
      fail(
        `posts[${index}] is by @${handle}, but the earlier posts are by ` +
          `@${expectedHandle}; all posts must come from the same account`,
      );
    }
  });

  mkdirSync(outputDir, { recursive: true });
  writeFileSync(outputPath, JSON.stringify(data, null, 2) + "\n", "utf8");
  console.log(`OK: ${data.posts.length} post(s) validated -> ${outputPath}`);
}

try {
  main();
} catch (error) {
  console.error(`Error: ${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
}
