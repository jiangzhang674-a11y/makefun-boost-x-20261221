/**
 * make.fun Boost X entry
 * ----------------------
 * Node 22, standard library only, no network.
 * Reads POSTS.json next to this file, validates 1-4 x.com status URLs,
 * prints the JSON array to stdout and writes the same array to
 * /output/entry-link.json when writable, otherwise ./output/entry-link.json.
 */
import { readFileSync, writeFileSync, mkdirSync, accessSync, constants } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));

const POSTS_PATH = join(__dirname, "POSTS.json");

interface PostsFile {
  posts: string[];
}

/** Return true only for https://x.com/<user>/status/<digits> with no extras. */
function isXStatusUrl(value: string): boolean {
  try {
    const url = new URL(value);
    if (url.protocol !== "https:") return false;
    if (url.hostname !== "x.com") return false;
    const segments = url.pathname.split("/").filter(Boolean);
    if (segments.length !== 3) return false;
    if (segments[0] !== "Jiangzhang9g") return false;
    if (segments[1] !== "status") return false;
    if (!/^\d{15,25}$/.test(segments[2])) return false;
    if (url.search || url.hash) return false;
    return true;
  } catch {
    return false;
  }
}

/** Read and validate POSTS.json; returns the posts array. */
function loadAndValidatePosts(): string[] {
  let raw: string;
  try {
    raw = readFileSync(POSTS_PATH, "utf8");
  } catch {
    throw new Error(`POSTS.json not found at ${POSTS_PATH}`);
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error("POSTS.json is not valid JSON");
  }
  if (
    !parsed ||
    typeof parsed !== "object" ||
    !Array.isArray((parsed as PostsFile).posts)
  ) {
    throw new Error('POSTS.json must contain a "posts" array');
  }
  const rawPosts = (parsed as PostsFile).posts;
  // Normalize: trim whitespace, drop empty strings, dedupe while preserving order.
  const posts: string[] = [];
  const seen = new Set<string>();
  for (const entry of rawPosts) {
    const value = typeof entry === "string" ? entry.trim() : entry;
    if (typeof value !== "string" || value.length === 0) continue;
    if (seen.has(value)) {
      throw new Error(`duplicate post URL found: ${value}`);
    }
    if (/\s/.test(value)) {
      throw new Error(`post URL cannot contain whitespace: ${value}`);
    }
    seen.add(value);
    posts.push(value);
  }
  if (posts.length < 1 || posts.length > 4) {
    throw new Error("posts must contain between 1 and 4 entries");
  }
  for (const url of posts) {
    if (typeof url !== "string" || !isXStatusUrl(url)) {
      throw new Error(
        `invalid x.com status URL: ${String(url)} ` +
          "(expected format: https://x.com/<user>/status/<numeric-id>, e.g. " +
          "https://x.com/Jiangzhang9g/status/2134898334007787701)"
      );
    }
  }
  return posts;
}

/** True if the directory for an absolute output path exists and is writable. */
function isWritableDir(dir: string): boolean {
  try {
    accessSync(dir, constants.W_OK);
    return true;
  } catch {
    return false;
  }
}

/** Write the JSON array to /output/entry-link.json if writable, else ./output/entry-link.json. */
function writeOutput(posts: string[]): string {
  const json = JSON.stringify(posts);
  const absoluteTarget = "/output/entry-link.json";
  if (isWritableDir(dirname(absoluteTarget))) {
    try {
      writeFileSync(absoluteTarget, json, "utf8");
      return absoluteTarget;
    } catch {
      // fall through to local output
    }
  }
  const localTarget = join(__dirname, "output", "entry-link.json");
  mkdirSync(dirname(localTarget), { recursive: true });
  writeFileSync(localTarget, json, "utf8");
  return localTarget;
}

function main(): void {
  try {
    const posts = loadAndValidatePosts();
    console.log(JSON.stringify(posts));
    const writtenTo = writeOutput(posts);
    console.error(`entry-link.json written to ${writtenTo}`);
    process.exitCode = 0;
  } catch (err) {
    console.error(`error: ${err instanceof Error ? err.message : String(err)}`);
    process.exitCode = 1;
  }
}

main();
