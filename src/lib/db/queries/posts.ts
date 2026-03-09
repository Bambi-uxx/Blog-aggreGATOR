import { db } from "..";
import { posts, feeds, feedFollows } from "src/schema";
import { eq, desc, inArray } from "drizzle-orm";
import { stringify } from "node:querystring";

export async function createPost(title: string, url: string, feedId: string, description?: string, publishedAt?: Date) {
  try {
    const [result] = await db
      .insert(posts)
      .values({ title, url, feedId, description, publishedAt })
      .returning();
    return result;
  } catch (err: any) {
    if (err.cause?.code === "23505") return;
    throw err;
  }
}

export async function getPostsForUser(userId: string, limit: number = 2) {
  const userFeeds = await db
    .select({ feedId: feedFollows.feedId })
    .from(feedFollows)
    .where(eq(feedFollows.userId, userId));

  if (userFeeds.length === 0) return [];

  const feedIds = userFeeds.map((f) => f.feedId);

  return await db
    .select()
    .from(posts)
    .where(inArray(posts.feedId, feedIds))
    .orderBy(desc(posts.publishedAt))
    .limit(limit);
}
