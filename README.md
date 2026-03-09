# aggreGATOR

A multi-user CLI RSS feed aggregator. Fetch, follow, and browse posts from your favorite RSS feeds, all from the terminal.

## Requirements

- [Node.js v22.15.0](https://nodejs.org/) (use `nvm use` to activate the correct version)
- [PostgreSQL 16+](https://www.postgresql.org/)

## Setup

### 1. Install dependencies
```bash
npm install
```

### 2. Set up PostgreSQL

Start the PostgreSQL server and create a database:
```bash
sudo service postgresql start
sudo -u postgres psql
```
```sql
CREATE DATABASE gator;
ALTER USER postgres PASSWORD 'postgres';
\q
```

### 3. Configure the app

Create a `~/.gatorconfig.json` file in your home directory:
```json
{
  "db_url": "postgres://postgres:postgres@localhost:5432/gator?sslmode=disable"
}
```

### 4. Run migrations
```bash
npx drizzle-kit migrate
```

## Commands

| Command | Description |
|---|---|
| `npm run start register <username>` | Register a new user |
| `npm run start login <username>` | Login as an existing user |
| `npm run start users` | List all users |
| `npm run start addfeed <name> <url>` | Add and follow a new RSS feed |
| `npm run start feeds` | List all feeds |
| `npm run start follow <url>` | Follow a feed |
| `npm run start unfollow <url>` | Unfollow a feed |
| `npm run start following` | List feeds you follow |
| `npm run start agg <interval>` | Start the aggregator (e.g. `1m`, `30s`) |
| `npm run start browse [limit]` | Browse latest posts (default: 2) |
| `npm run start reset` | Reset the database |

## Example Usage
```bash
npm run start register alice
npm run start addfeed "Hacker News" "https://hnrss.org/newest"
npm run start agg 1m
# In another terminal:
npm run start browse 5
```
