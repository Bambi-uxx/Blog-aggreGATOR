import { XMLParser } from "fast-xml-parser";

type RSSFeed = {
  channel: {
    title: string;
    link: string;
    description: string;
    item: RSSItem[];
  };
};

type RSSItem = {
  title: string;
  link: string;
  description: string;
  pubDate: string;
};

export async function fetchFeed(feedURL: string): Promise<RSSFeed> {
  const response = await fetch(feedURL, {
    headers: { "User-Agent": "gator" },
  });
  const xml = await response.text();

  const parser = new XMLParser();
  const parsed = parser.parse(xml);

  const channel = parsed?.rss?.channel || parsed?.channel;
  if (!channel) {
    throw new Error("Invalid RSS feed: missing channel");
  }

  if (!channel.title || !channel.link || !channel.description) {
    throw new Error("Invalid RSS feed: missing channel metadata");
  }

  let items: RSSItem[] = [];
  if (channel.item) {
    const raw = Array.isArray(channel.item) ? channel.item : [channel.item];
    for (const item of raw) {
      if (!item.title || !item.link || !item.description || !item.pubDate) {
        continue;
      }
      items.push({
        title: item.title,
        link: item.link,
        description: item.description,
        pubDate: item.pubDate,
      });
    }
  }

  return {
    channel: {
      title: channel.title,
      link: channel.link,
      description: channel.description,
      item: items,
    },
  };
}
