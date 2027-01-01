import rssPlugin from "@11ty/eleventy-plugin-rss";

const timeZone = "Australia/Sydney";
const postGlob = "src/posts/*.md";

function asDate(value) {
  return value instanceof Date ? value : new Date(value);
}

function decodeEntities(value) {
  const named = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
  return value.replace(/&(#(?:x[\da-f]+|\d+)|amp|lt|gt|quot|apos|nbsp);/gi, (match, entity) => {
    const lower = entity.toLowerCase();
    if (named[lower] !== undefined) return named[lower];
    try {
      const codePoint = lower.startsWith("#x")
        ? Number.parseInt(lower.slice(2), 16)
        : Number.parseInt(lower.slice(1), 10);
      return String.fromCodePoint(codePoint);
    } catch {
      return match;
    }
  });
}

function plainText(value) {
  const text = String(value ?? "")
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/<[^>]*>/g, " ");
  return decodeEntities(text).replace(/\s+/g, " ").trim();
}

export default function(eleventyConfig) {
  eleventyConfig.addPlugin(rssPlugin);

  eleventyConfig.addPassthroughCopy({
    "src/assets": "assets",
    "src/wp-content": "wp-content",
    "src/robots.txt": "robots.txt"
  });

  eleventyConfig.addCollection("posts", api => {
    return api
      .getFilteredByGlob(postGlob)
      .sort((a, b) => b.date - a.date);
  });

  eleventyConfig.addCollection("postYears", api => {
    const posts = api
      .getFilteredByGlob(postGlob)
      .sort((a, b) => b.date - a.date);
    const groups = new Map();

    for (const post of posts) {
      const year = new Intl.DateTimeFormat("en", {
        year: "numeric",
        timeZone
      }).format(asDate(post.date));
      if (!groups.has(year)) groups.set(year, []);
      groups.get(year).push(post);
    }

    return [...groups.entries()].map(([year, items]) => ({ year, posts: items }));
  });

  eleventyConfig.addFilter("dateLong", value => {
    return new Intl.DateTimeFormat("en-AU", {
      day: "numeric",
      month: "long",
      year: "numeric",
      timeZone
    }).format(asDate(value));
  });

  eleventyConfig.addFilter("dateIso", value => asDate(value).toISOString());

  eleventyConfig.addFilter("xml", value => {
    return String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&apos;");
  });

  eleventyConfig.addFilter("excerpt", (post, length = 180) => {
    const source = post.data.excerpt || post.template?.content || post.content || "";
    const text = plainText(source);
    if (text.length <= length) return text;
    return `${text.slice(0, length).trim()}…`;
  });

  return {
    dir: {
      input: "src",
      includes: "includes",
      data: "data",
      output: "_site"
    },
    templateFormats: ["md", "njk", "html"],
    markdownTemplateEngine: false,
    htmlTemplateEngine: "njk"
  };
}
