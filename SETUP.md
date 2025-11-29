# AtPrism Feed Worker Setup Guide

This is an AT Protocol feed generator for a photo/visual media sharing app
(Instagram-like). It filters the Bluesky firehose for posts tagged with your
app's identifier and posts containing images/video.


## Architecture Overview

### Components

1. **Cloudflare Worker (Hono)**: Main HTTP server that handles feed requests
2. **Durable Object**: Maintains persistent WebSocket connection to AT Protocol firehose
3. **D1 Database**: Stores filtered posts and engagement metrics
4. **Feed Algorithm**: Returns scored photo posts for the custom feed

### How the Firehose WebSocket Works

The key to understanding this setup is how the WebSocket connection to the AT
Protocol firehose is maintained:

- **Durable Objects** are perfect for long-lived connections because they maintain state and run continuously
- The `@atproto/xrpc-server` library's `Subscription` class **handles the WebSocket internally**
- You don't manually create or manage the WebSocket - the `Subscription` class does it for you
- The connection automatically reconnects on errors
- Events are processed as they arrive from the firehose

The firehose subscription flow:

```
AT Protocol Firehose (wss://bsky.network)
  WebSocket connection (managed by Subscription class)
AtPrismFeed Durable Object
  Filters events
D1 Database (stores matching posts)
  Query on request
Feed Generator (returns posts to clients)
```

## Setup Steps

### 1. Database Migration

Apply the schema to your D1 database:

```bash
# Create migration file
wrangler d1 migrations create DB initial-schema

# Copy the contents of src/db/tables.sql into the migration file

# Apply migration to local dev database
wrangler d1 migrations apply DB --local

# Apply migration to production database
wrangler d1 migrations apply DB --remote
```

### 2. Configure Environment Variables

Update `wrangler.jsonc` with your values:

```json
{
  "BSKY_SERVICE": "https://bsky.social",
  "FEEDGEN_HOSTNAME": "your-worker.workers.dev",
  "BSKY_HANDLE": "your-handle.bsky.social",
  "BSKY_DID": "did:plc:your-did",
  "WEB_DID": "did:web:your-worker.workers.dev"
}
```

### 3. Set Secrets

Set your private key and app password:

```bash
# Your feed generator's private key (in multibase format)
wrangler secret put PUBLIC_KEY_MULTIBASE

# Your Bluesky app password (for publishing the feed)
wrangler secret put BSKY_APP_PASSWORD
```

### 4. Deploy

```bash
# Deploy to Cloudflare
wrangler deploy
```

### 5. Start the Firehose Subscription

After deployment, you need to start the Durable Object's firehose subscription:

```bash
# Start the subscription
curl -X POST https://your-worker.workers.dev/admin/firehose/start

# Check status
curl https://your-worker.workers.dev/admin/firehose/status

# Stop the subscription (if needed)
curl -X POST https://your-worker.workers.dev/admin/firehose/stop
```

**Important**: The Durable Object will maintain the WebSocket connection continuously after you start it. It will automatically reconnect on errors.

## Tag Filtering

The feed filters posts in two ways:

1. **App Tag**: Posts containing the keyword "atprism" (configured in `src/config.ts`)
2. **Media Content**: Posts with images or video embeds

You can adjust the filtering logic in `src/services/subscription.ts`:

```typescript
private async handlePostCreate (post: any) {
    const hasAppTag = this.containsAppTag(record)
    const hasMedia = this.hasMediaEmbed(record)

    // Customize this filter as needed
    if (!hasAppTag && !hasMedia) {
        return
    }
    // ... store post
}
```

## Client Integration

When users post from your app, include the tag in the post text or tags:

```ts
// In your client app
await agent.post({
    text: "Check out this photo! #atprism",
    embed: {
        $type: 'app.bsky.embed.images',
        images: [/* your images */]
    },
    tags: ['skyprism']  // This helps with filtering
})
```

## Feed Endpoints

### Get Feed Skeleton
```
GET /xrpc/app.bsky.feed.getFeedSkeleton?feed=at://did:plc:xxx/app.bsky.feed.generator/atprism&limit=50
```

### Describe Feed Generator
```
GET /xrpc/app.bsky.feed.describeFeedGenerator
```

### Admin Endpoints
```
POST /admin/firehose/start   - Start firehose subscription
POST /admin/firehose/stop    - Stop firehose subscription
GET  /admin/firehose/status  - Check subscription status
```

## Customization

### Feed Algorithms

The project includes multiple feed algorithms in `src/algos/photo-feed.ts`:

1. **generateFeed**: Tagged posts with images, sorted by score
2. **generateAllMediaFeed**: All media posts (not just tagged)
3. **generateTrendingFeed**: Top-scoring posts from last 24 hours

You can switch between them by updating the import in `src/index.ts`.

### Scoring

Adjust scoring weights in `src/config.ts`:

```typescript
scoring: {
    likeWeight: 1,
    repostWeight: 2,
    replyWeight: 0.5,
    timeDecayHours: 48,
    minScore: 0.5
}
```

## Monitoring

Check the Cloudflare dashboard for:
- Worker logs
- Durable Object usage
- D1 query performance

You can also add custom logging in the subscription handler to monitor firehose events.

## Troubleshooting

### Subscription not receiving events

1. Check the Durable Object status: `GET /admin/firehose/status`
2. Check worker logs in Cloudflare dashboard
3. Verify D1 database is accessible
4. Restart subscription: `POST /admin/firehose/stop` then `POST /admin/firehose/start`

### Database errors

Make sure migrations are applied:
```bash
wrangler d1 migrations list DB
wrangler d1 migrations apply DB --remote
```

### Feed returns empty results

1. Check that posts with your tag are being indexed
2. Query D1 directly to see stored posts:
```bash
wrangler d1 execute DB --remote --command "SELECT COUNT(*) FROM posts WHERE has_app_tag = 1"
```
3. Verify the tag matching logic in `src/services/subscription.ts`

## Development

### Local Testing

```bash
# Start local dev server
npm run dev

# In another terminal, start the subscription
curl -X POST http://localhost:9999/admin/firehose/start
```

Note: Local dev uses a local D1 database. You'll need to apply migrations with `--local` flag.

### Type Generation

After modifying `wrangler.jsonc`, regenerate types:

```bash
npm run cf-typegen
```

## Cost Considerations

- **Durable Objects**: Charged for duration (continuously running)
- **D1**: Free tier: 5GB storage, 5M reads/day, 100K writes/day
- **Worker**: Free tier: 100K requests/day

For a production feed, you'll likely exceed the free tier. Monitor usage in Cloudflare dashboard.

## Next Steps

1. Publish your feed generator to Bluesky (see `script/publish-feed-gen.ts`)
2. Add more sophisticated filtering/ranking algorithms
3. Implement content moderation
4. Add analytics and metrics
5. Create a web interface for feed stats
