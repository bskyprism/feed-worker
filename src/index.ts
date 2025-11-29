import { type Context, Hono } from 'hono'
import { cors } from 'hono/cors'
import { AtUri } from '@atproto/syntax'
import { TAG, RECORD_NAME } from '@bskyprism/misc'
import { generateFeed, getPersonalizedSkeleton } from './algos/photo-feed'
import { createDb } from './db/index.js'
import * as dbOps from './db/operations.js'
import { did, config } from './config'
import type { BatchPost, ImageEmbed, VideoEmbed } from './types.js'

const app = new Hono<{ Bindings:Env }>()

app.use('*', cors({
    origin: '*',
    allowMethods: ['GET', 'POST', 'OPTIONS']
}))

app.get('/', async (c) => {
    const db = createDb(c.env.DB)
    const totalPosts = await dbOps.getPostCount(db)

    return c.json({
        status: 'ok',
        totalPosts,
        service: config.serviceName
    })
})

// ---

// DID document
app.get('/.well-known/did.json', async (ctx:Context) => {
    // return the DID document
    // `ctx.json` sets Content-Type; cors middleware adds CORS headers
    return ctx.json(did({
        did: ctx.env.BSKY_DID,
        host: ctx.env.FEEDGEN_HOSTNAME,
        publicKey: ctx.env.PUBLIC_KEY_MULTIBASE
    }), 200)
})

/**
 * This is the important bit.
 */
//       /xrpc/app.bsky.feed.getFeedSkeleton&feed=skyprism
app.get('/xrpc/app.bsky.feed.getFeedSkeleton', async (c) => {
    const feed = c.req.query('feed')
    const limit = Math.min(Number(c.req.query('limit') ?? '50'), 100)
    const cursor = c.req.query('cursor')
    // DID of requesting user, from AppView
    const viewer = c.req.query('viewer') ?? null
    const d1 = c.env.DB

    // Validate feed parameter
    if (!feed) {
        console.log('**error** No feed param.')

        return c.json({
            error: 'InvalidRequest',
            message: 'feed parameter required'
        }, 400)
    }

    const feedUri = new AtUri(feed)
    console.log('**feed param**', feed)
    console.log('**feed URI**', feedUri.toString())
    console.log('**feed URI _rkey_**', feedUri.rkey)
    const validRecords = ['atprism', RECORD_NAME]
    if (!validRecords.includes(feedUri.rkey)) {
        return c.json({ error: 'UnknownFeed', message: 'Feed not found' }, 404)
    }

    // If we have a viewer DID, use personalized feed
    if (viewer) {
        const { skeleton, nextCursor } = await getPersonalizedSkeleton(d1, {
            viewer,
            limit,
            cursor
        })

        return c.json({
            feed: skeleton,
            cursor: nextCursor ?? null
        })
    }

    // Anonymous appview - fall back to generic view
    const result = await generateFeed(c.env.DB, { limit, cursor })
    return c.json(result)
})

// Ingest endpoint - receive posts from the external firehose consumer
app.post('/ingest', async (c) => {
    // Verify API key
    const auth = c.req.header('Authorization')
    if (auth !== `Bearer ${c.env.API_KEY}`) {
        return c.json({ error: 'Unauthorized' }, 401)
    }

    try {
        console.log('**ingest was called**')
        const { posts } = await c.req.json<{ posts:BatchPost[] }>()

        if (!Array.isArray(posts)) {
            return c.json({
                error: 'Invalid request: posts must be an array'
            }, 400)
        }

        const db = createDb(c.env.DB)
        let inserted = 0

        for (const post of posts) {
            const now = Date.now()
            const createdAt = new Date(post.createdAt).getTime()

            // should not happen b/c we authenticate requests with
            // our API key
            if (!post.tags?.includes(TAG)) {
                console.log('**got a post, but does not have tag**')
                continue
            }

            // Extract image data if present
            let imagesJson = null
            let imageCount = 0
            let embedType = null
            let videoUrl = null

            if (post.embed) {
                embedType = post.embed.$type

                if (embedType === 'app.bsky.embed.images') {
                    const embed = post.embed as ImageEmbed
                    imageCount = embed.images.length
                    imagesJson = JSON.stringify(
                        embed.images.map((img) => ({
                            url: img.image.ref.$link,
                            alt: img.alt,
                            aspectRatio: img.aspectRatio
                        }))
                    )
                } else if (embedType === 'app.bsky.embed.video') {
                    const embed = post.embed as VideoEmbed
                    videoUrl = embed.video.ref.$link
                }
            }

            // Extract tags
            const tags = post.tags ? post.tags.join(' ') : ''

            // Calculate initial score
            const ageHours = (now - createdAt) / (1000 * 60 * 60)
            const timeDecay = Math.max(
                0,
                1 - (ageHours / config.scoring.timeDecayHours)
            )
            const score = timeDecay // Initial score based on recency

            try {
                await dbOps.insertPost(db, {
                    uri: post.uri,
                    cid: post.cid,
                    author: post.author,
                    author_handle: post.handle || null,
                    text: post.text || '',
                    created_at: createdAt,
                    indexed_at: now,
                    reply_parent: post.reply?.parent?.uri || null,
                    reply_root: post.reply?.root?.uri || null,
                    embed_type: embedType || null,
                    embed_uri: null,
                    images_json: imagesJson,
                    image_count: imageCount,
                    video_url: videoUrl,
                    video_thumbnail_url: null,
                    has_app_tag: 1,
                    tags,
                    score
                })
                inserted++
            } catch (error) {
                console.error('Error inserting post:', post.uri, error)
            }
        }

        console.log(`Ingested ${inserted}/${posts.length} posts`)
        return c.json({ success: true, inserted, total: posts.length })
    } catch (error) {
        console.error('Error in /ingest:', error)
        return c.json({ error: 'Internal server error' }, 500)
    }
})

// Health check
app.get('/health', (c) => {
    return c.json({ status: 'ok' })
})

// Describe available feeds
app.get('/xrpc/app.bsky.feed.describeFeedGenerator', (c) => {
    const feeds = [
        {
            uri: `at://${c.env.BSKY_DID}/app.bsky.feed.generator` +
                `/${config.recordName}`
        }
    ]

    return c.json({
        did: c.env.BSKY_DID,
        feeds
    })
})

export default app

// type StoredPost = {
//     uri: string          // at://did:plc.../app.bsky.feed.post/<rkey>
//     authorDid: string
//     indexedAt: string    // ISO string
//     // maybe: text, tags, etc.
// }

// async function getFollowsFromAppView (
//     viewerDid:string
// ):Promise<Set<string>> {
//     const follows = new Set<string>()
//     let cursor:string|undefined

//     while (true) {
//         const url = new URL('https://api.bsky.app/xrpc/app.bsky.graph.getFollows')
//         url.searchParams.set('actor', viewerDid)
//         if (cursor) url.searchParams.set('cursor', cursor)
//         // you can also add a limit if you want:
//         // url.searchParams.set('limit', '100')

//         const res = await fetch(url.toString(), {
//             headers: {
//                 // no auth needed for public graph;
//                 // AppView exposes public follows
//                 Accept: 'application/json'
//             }
//         })

//         if (!res.ok) {
//             throw new Error(`getFollows failed (${res.status}): ` +
//                 await res.text())
//         }

//         const data = await res.json() as {
//             cursor?:string
//             follows:{ did:string }[]
//         }

//         for (const f of data.follows) {
//             follows.add(f.did)
//         }

//         if (!data.cursor) break
//         cursor = data.cursor
//     }

//     return follows
// }
