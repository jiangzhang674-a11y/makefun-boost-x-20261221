/**
 * BoostX Entry Link Processor
 * 读取 POSTS.json，验证推文链接，并输出至 JSON 文件。
 */
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));

function exitWithError(message: string): never {
  process.stderr.write(message + '\n');
  process.exit(1);
}

function main() {
  const postsPath = join(__dirname, 'POSTS.json');
  if (!existsSync(postsPath)) exitWithError('POSTS.json not found');

  let data;
  try {
    data = JSON.parse(readFileSync(postsPath, 'utf8'));
  } catch {
    exitWithError('Invalid JSON');
  }

  if (!data.posts || !Array.isArray(data.posts)) exitWithError('Posts not an array');
  const posts = data.posts;
  if (posts.length === 0 || posts.length > 4) exitWithError('Posts count error');

  const urlRegex = /^https:\/\/(?:twitter|x)\.com\/[^/]+\/status\/\d+$/;
  const seen = new Set();

  for (const post of posts) {
    if (typeof post !== 'string') exitWithError('Post must be a string');
    if (/\s/.test(post)) exitWithError('Post contains whitespace');
    if (!urlRegex.test(post)) exitWithError('Invalid post URL format');
    if (seen.has(post)) exitWithError('Duplicate post');
    seen.add(post);
  }

  console.log(JSON.stringify(posts));

  const outputDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';
  let outputPath = join(outputDir, 'entry-link.json');
  let written = false;

  try {
    if (!existsSync(outputDir)) mkdirSync(outputDir, { recursive: true });
    writeFileSync(outputPath, JSON.stringify(posts, null, 2));
    written = true;
  } catch {}

  if (!written) {
    const fallbackDir = join(__dirname, 'output');
    outputPath = join(fallbackDir, 'entry-link.json');
    try {
      if (!existsSync(fallbackDir)) mkdirSync(fallbackDir);
      writeFileSync(outputPath, JSON.stringify(posts, null, 2));
    } catch {
      const fallbackPath = join(__dirname, 'entry-link.json');
      try {
        writeFileSync(fallbackPath, JSON.stringify(posts, null, 2));
      } catch {
        exitWithError('Output directory not writable');
      }
    }
  }
}

main();
