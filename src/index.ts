import { setUser, readConfig } from "./config.js";
import { type User, createUser, getUserByName, deleteAllUsers, getUsers } from "./lib/db/queries/users.js";
import { fetchFeed } from "./rss.js";
import { createFeed, getFeeds, getFeedByUrl, createFeedFollow, getFeedFollowsForUser, deleteFeedFollow, markFeedFetched, getNextFeedToFetch, type Feed } from "./lib/db/queries/feeds.js";
import { createPost, getPostsForUser } from "./lib/db/queries/posts.js";



type CommandHandler = (cmdName: string, ...args: string[]) => Promise<void>;

type CommandsRegistry = Record<string, CommandHandler>;

type UserCommandHandler = (
  cmdName: string,
  user: User,
  ...args: string[]
) => Promise<void>;

function middlewareLoggedIn(handler: UserCommandHandler): CommandHandler {
  return async (cmdName: string, ...args: string[]) => {
    const cfg = readConfig();
    if (!cfg.currentUserName) {
      throw new Error("no user logged in");
    }

    const user = await getUserByName(cfg.currentUserName);
    if (!user) {
      throw new Error(`User ${cfg.currentUserName} not found`);
    }
    await handler(cmdName, user, ...args);
  };
}

async function handlerLogin(cmdName: string, ...args: string[]): Promise<void> {
  if (args.length === 0) {
    throw new Error("login requires a username argument");
  }

  const user = await getUserByName(args[0]);
  if (!user) {
    throw new Error(`User ${args[0]} not found`);
  }

  setUser(args[0]);
  console.log(`User set to: ${args[0]}`);
}

async function handlerRegister(cmdName: string, ...args: string[]): Promise<void> {
  if (args.length === 0) {
    throw new Error("register requieres a username argument");
  }

  const user = await createUser(args[0]);
  setUser(args[0]);
  console.log(`User created: ${user.name}`);
  console.log(user);
}

async function handlerReset(cmdName: string, ...args: string[]): Promise<void> {
  await deleteAllUsers();
  console.log("Database reset successfully");
}

async function handlerUsers(cmdName: string): Promise<void> {
  const cfg = readConfig();
  const allUsers= await getUsers();
  for (const user of allUsers) {
    if (user.name === cfg.currentUserName) {
      console.log(`* ${user.name} (current)`);
    } else {
      console.log(`* ${user.name}`);
    }
  }
}

async function handlerAgg(cmdName: string, ...args: string[]): Promise<void> {
  if (args.length === 0) {
    throw new Error("agg requires a time_between_reqs argument");
  }
  const timeBetweenRequests = parseDuration(args[0]);
  console.log(`Collecting feeds every ${args[0]}`);

  scrapeFeeds().catch(console.error);

  const interval = setInterval(() => {
    scrapeFeeds().catch(console.error);
  }, timeBetweenRequests);

  await new Promise<void>((resolve) => {
    process.on("SIGINT", () => {
      console.log("Shutting down feed aggregator...");
      clearInterval(interval);
      resolve();
    });
  });
}

async function handlerAddFeed(cmdName: string, user: User, ...args: string[]): Promise<void> {
  if (args.length < 2) {
    throw new Error("addfeed requires a name and a url");
  }
  const feed = await createFeed(args[0], args[1], user.id);
  const feedFollow = await createFeedFollow(user.id, feed.id);
  console.log(`User ${feedFollow.userName} is now following ${feedFollow.feedName}`);
  printFeed(feed, user);
}

async function handlerFeeds(cmdName: string): Promise<void> {
  const allFeeds = await getFeeds();
  for (const feed of allFeeds) {
    console.log(`Name: ${feed.name}`);
    console.log(`URL: ${feed.url}`);
    console.log(`User: ${feed.userName}`);
    console.log(`---`);
  }
}

async function handlerFollow(cmdName: string, user: User, ...args: string[]): Promise<void> {
  if (args.length === 0) {
    throw new Error("follow requires a url argument");
  }
  const feed = await getFeedByUrl(args[0]);
  if (!feed) {
    throw new Error(`Feed ${args[0]} not found`);
  }
  const feedFollow = await createFeedFollow(user.id, feed.id);
  console.log(`User ${feedFollow.userName} is now following ${feedFollow.feedName}`);
}

async function handlerFollowing(cmdName: string, user: User): Promise<void> {
  const feedFollows = await getFeedFollowsForUser(user.id);
  for (const follow of feedFollows) {
    console.log(`* ${follow.feedName}`);
  }
}

async function handlerUnfollow(cmdName: string, user: User, ...args: string[]): Promise<void> {
  if (args.length === 0) {
    throw new Error("unfollow requires a url argument");
  }
  await deleteFeedFollow(user.id, args[0]);
  console.log(`User ${user.name} unfollowed ${args[0]}`);
}

async function handlerBrowse(cmdName: string, user: User, ...args: string[]): Promise<void> {
  const limit = args.length > 0 ? parseInt(args[0]) : 2;
  const userPosts = await getPostsForUser(user.id, limit);
  for (const post of userPosts) {
    console.log(`\n${post.title}`);
    console.log(`  ${post.url}`);
    console.log(`  ${post.publishedAt}`);
    console.log(`  ${post.description}`);
  }
}

async function scrapeFeeds(): Promise<void> {
  const feed = await getNextFeedToFetch();
  if (!feed) {
    console.log("No feeds to fetch");
    return;
  }
  console.log(`Fetching feed: ${feed.name}`);
  await markFeedFetched(feed.id);
  const rssFeed = await fetchFeed(feed.url);
  for (const item of rssFeed.channel.item) {
    const publishedAt = item.pubDate ? new Date(item.pubDate) : undefined;
    await createPost(item.title, item.link, feed.id, item.description, publishedAt);
  }
  console.log(`Saved posts from ${feed.name}`);
}

function parseDuration(durationStr: string): number {
  const regex = /^(\d+)(ms|s|m|h)$/;
  const match = durationStr.match(regex);
  if (!match) {
    throw new Error(`Invalid duration: ${durationStr}`);
  }
  const value = parseInt(match[1]);
  const unit = match[2];
  switch (unit) {
    case "ms": return value;
    case "s": return value * 1000;
    case "m": return value * 60 * 1000;
    case "h": return value * 60 * 60 * 1000;
    default: throw new Error(`Invalid unit: ${unit}`);
  }
}

function registerCommand(registry: CommandsRegistry, cmdName: string, handler: CommandHandler): void {
  registry[cmdName] = handler;
}

async function runCommand(registry: CommandsRegistry, cmdName: string, ...args: string[]): Promise<void> {
  const handler = registry[cmdName];
  if (!handler) {
    throw new Error(`unknown command: ${cmdName}`);
  }

  await handler(cmdName, ...args);
}

function printFeed(feed: Feed, user: User): void {
  console.log(`Name: ${feed.name}`);
  console.log(`URL: ${feed.url}`);
  console.log(`User: ${user.name}`);
  console.log(`Created at: ${feed.createdAt}`);
  console.log(`Updated at: ${feed.updatedAt}`);
}

async function main(): Promise<void> {
  const registry: CommandsRegistry = {};
  registerCommand(registry, "login", handlerLogin);
  registerCommand(registry, "register", handlerRegister);
  registerCommand(registry, "reset", handlerReset);
  registerCommand(registry, "users", handlerUsers);
  registerCommand(registry, "agg", handlerAgg);
  registerCommand(registry, "addfeed", middlewareLoggedIn(handlerAddFeed));
  registerCommand(registry, "feeds", handlerFeeds);
  registerCommand(registry, "follow", middlewareLoggedIn(handlerFollow));
  registerCommand(registry, "following", middlewareLoggedIn(handlerFollowing));
  registerCommand(registry, "unfollow", middlewareLoggedIn(handlerUnfollow));
  registerCommand(registry, "browse", middlewareLoggedIn(handlerBrowse));

  const args = process.argv.slice(2);
  if (args.length === 0) {
    console.error("not enough arguments provided");
    process.exit(1);
  }

  const [cmdName, ...cmdArgs] = args;
  try {
    await runCommand(registry, cmdName, ...cmdArgs);
  } catch (err) {
    console.error((err as Error).message);
    process.exit(1);
  }
  process.exit(0);
}

main();
