// scripts/fetch.js
// Requires Node 18+ (built-in fetch). No dependencies.
const fs = require("fs");

const YOUTUBE_FEEDS = [
  "https://www.youtube.com/feeds/videos.xml?channel_id=YOUR_CHANNEL_ID",
];
const BLOG_FEEDS = [
  "https://yourblog.example.com/feed",
];
const MAX_ITEMS = 6;

// Minimal RSS/Atom parser using regex (good enough for standard feeds)
function parseFeed(xml) {
  const isAtom = xml.includes("<feed");
  const itemTag = isAtom ? "entry" : "item";
  const items = [];
  const re = new RegExp(`<${itemTag}[\\s>][\\s\\S]*?</${itemTag}>`, "g");
  let m;
  while ((m = re.exec(xml)) && items.length < MAX_ITEMS) {
    const block = m[0];
    const get = (tag) => {
      const r = new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`);
      const x = block.match(r);
      return x ? x[1].replace(/<!\[CDATA\[|\]\]>/g, "").trim() : "";
    };
    const link = isAtom
      ? (block.match(/<link[^>]*href="([^"]+)"/) || [])[1] || ""
      : get("link");
    const date = get(isAtom ? "published" : "pubDate") || get("updated");
    const thumb = (block.match(/<media:thumbnail[^>]*url="([^"]+)"/) || [])[1] || "";
    items.push({ title: get("title"), link, date, thumb });
  }
  return items;
}

async function load(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url} -> ${res.status}`);
  return parseFeed(await res.text());
}

(async () => {
  const videos = (await Promise.all(YOUTUBE_FEEDS.map(load))).flat();
  const posts = (await Promise.all(BLOG_FEEDS.map(load))).flat();

  const sortByDate = (a, b) => new Date(b.date) - new Date(a.date);
  const data = {
    updated: new Date().toISOString(),
    videos: videos.sort(sortByDate).slice(0, MAX_ITEMS),
    posts: posts.sort(sortByDate).slice(0, MAX_ITEMS),
  };

  fs.mkdirSync("data", { recursive: true });
  fs.writeFileSync("data/latest.json", JSON.stringify(data, null, 2));
  console.log(`Wrote ${data.videos.length} videos, ${data.posts.length} posts`);
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
