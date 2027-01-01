import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const site = path.join(root, "_site");
const source = path.join(root, "src");

function walk(directory) {
  if (!fs.existsSync(directory)) return [];
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap(entry => {
    const file = path.join(directory, entry.name);
    return entry.isDirectory() ? walk(file) : [file];
  });
}

function outputForPermalink(permalink) {
  const relative = permalink.replace(/^\/+/, "");
  return relative.endsWith("/")
    ? path.join(site, relative, "index.html")
    : path.join(site, relative);
}

assert(fs.existsSync(site), "Run npm run build before npm run verify");

const postDirectory = path.join(source, "posts");
const postFiles = fs.readdirSync(postDirectory).filter(file => file.endsWith(".md"));
assert(postFiles.length > 0, "No published posts found");
const permalinks = new Set();

for (const file of postFiles) {
  const raw = fs.readFileSync(path.join(postDirectory, file), "utf8");
  const match = raw.match(/^permalink:\s*(.+)$/m);
  assert(match, `${file} has no explicit permalink`);
  const permalink = match[1].trim().replace(/^(['"])(.*)\1$/, "$2");
  assert(permalink.startsWith("/"), `${file} has an invalid permalink`);
  assert(!permalinks.has(permalink), `Duplicate permalink: ${permalink}`);
  permalinks.add(permalink);

  const output = outputForPermalink(permalink);
  assert(fs.existsSync(output), `${file} did not generate ${path.relative(root, output)}`);
  const html = fs.readFileSync(output, "utf8");
  assert(html.includes('<article class="post">'), `${file} has no post layout`);
}

const generatedPosts = walk(site).filter(file => {
  const relative = path.relative(site, file).split(path.sep).join("/");
  return /^\d{4}\/\d{2}\/\d{2}\/[^/]+\/index\.html$/.test(relative);
});
assert.equal(generatedPosts.length, postFiles.length, "Generated post count does not match source count");

const requiredFiles = [
  "index.html",
  "about-steve-cassidy/index.html",
  "curriculum-vitae/index.html",
  "publications/index.html",
  "year-archive/index.html",
  "404.html",
  "feed.xml",
  "sitemap.xml",
  "robots.txt",
  "assets/css/main.css"
];
for (const file of requiredFiles) {
  assert(fs.existsSync(path.join(site, file)), `Missing required output: ${file}`);
}

const pageCount = Math.ceil(postFiles.length / 5);
for (let page = 2; page <= pageCount; page += 1) {
  assert(fs.existsSync(path.join(site, `page${page}`, "index.html")), `Missing pagination page ${page}`);
}
if (pageCount > 1) {
  assert(fs.readFileSync(path.join(site, "index.html"), "utf8").includes('href="/page2/"'), "Homepage has no next-page link");
}

for (const directory of ["assets", "wp-content"]) {
  for (const file of walk(path.join(source, directory))) {
    const publicPath = path.relative(source, file);
    assert(fs.existsSync(path.join(site, publicPath)), `Asset was not copied: ${publicPath}`);
  }
}

const feed = fs.readFileSync(path.join(site, "feed.xml"), "utf8");
const sitemap = fs.readFileSync(path.join(site, "sitemap.xml"), "utf8");
assert(feed.includes("<feed"), "Feed is missing its Atom root");
assert(sitemap.includes("<urlset"), "Sitemap is missing its URL-set root");
for (const permalink of permalinks) {
  assert(feed.includes(permalink), `Feed is missing ${permalink}`);
  assert(sitemap.includes(permalink), `Sitemap is missing ${permalink}`);
}

let legacyLinks = 0;
for (const file of walk(site).filter(file => file.endsWith(".html"))) {
  const html = fs.readFileSync(file, "utf8");
  assert(!/relative_url|post_url|site\.baseurl|\{%|\{\{/.test(html), `Unrendered template syntax in ${path.relative(root, file)}`);
  for (const match of html.matchAll(/\b(?:href|src)="(\/[^"]*)"/g)) {
    const url = match[1].replace(/&amp;/g, "&");
    const pathname = decodeURIComponent(url.split("#")[0].split("?")[0]);
    if (pathname.startsWith("/~cassidy/")) {
      legacyLinks += 1;
      continue;
    }
    const relative = pathname.replace(/^\/+/, "");
    const candidates = pathname.endsWith("/")
      ? [path.join(site, relative, "index.html")]
      : [path.join(site, relative), path.join(site, relative, "index.html")];
    assert(candidates.some(candidate => fs.existsSync(candidate)), `${path.relative(root, file)} links to missing ${url}`);
  }
}

console.log(`Verified ${postFiles.length} posts, ${pageCount} homepage pages, ${permalinks.size} feed/sitemap entries, and all repository-owned links.`);
console.log(`Skipped ${legacyLinks} legacy /~cassidy/ references hosted outside this repository.`);
