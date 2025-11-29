/**
 * Feed algorithm for AtPrism photo sharing
 * Returns posts with images/video, sorted by score and recency
 */
import { createDb, type Post } from '../db/index.js'
import {
    getAppTaggedImagePosts,
    getAllMediaPosts,
    getTrendingPosts
} from '../db/operations.js'
import { getFollowsFromAppView, getAuthorDidFromUri } from '../util.js'

export interface FeedParams {
    limit?:number|null
    cursor?:string|null
}

export interface FeedSkeletonPost {
    post:string  // AT URI
}

export interface FeedSkeleton {
    cursor?:string
    feed:FeedSkeletonPost[]
}

export async function generateFeed (
    d1:D1Database,
    params:FeedParams
):Promise<FeedSkeleton> {
    const db = createDb(d1)
    const limit = Math.min(params.limit || 50, 100)

    let cursorIndexedAt:number|undefined
    let cursorUri:string|undefined

    if (params.cursor) {
        const [indexedAt, uri] = params.cursor.split('::')
        cursorIndexedAt = parseInt(indexedAt)
        cursorUri = uri
    }

    const results = await getAppTaggedImagePosts(
        db,
        limit + 1,
        cursorIndexedAt,
        cursorUri
    )

    return buildFeedResponse(results, limit)
}

/**
 * Alternative feed: all media posts (not just tagged ones)
 */
export async function generateAllMediaFeed (
    d1:D1Database,
    params:FeedParams
):Promise<FeedSkeleton> {
    const db = createDb(d1)
    const limit = Math.min(params.limit || 50, 100)

    let cursorIndexedAt: number | undefined
    let cursorUri: string | undefined

    if (params.cursor) {
        const [indexedAt, uri] = params.cursor.split('::')
        cursorIndexedAt = parseInt(indexedAt)
        cursorUri = uri
    }

    const results = await getAllMediaPosts(
        db,
        limit + 1,
        cursorIndexedAt,
        cursorUri
    )

    return buildFeedResponse(results, limit)
}

/**
 * Feed of top-scoring posts from the last 24 hours
 */
export async function generateTrendingFeed (
    d1:D1Database,
    params:FeedParams
):Promise<FeedSkeleton> {
    const db = createDb(d1)
    const limit = Math.min(params.limit || 50, 100)
    const oneDayAgo = Date.now() - (24 * 60 * 60 * 1000)

    let cursorIndexedAt: number | undefined
    let cursorUri: string | undefined

    if (params.cursor) {
        const [indexedAt, uri] = params.cursor.split('::')
        cursorIndexedAt = parseInt(indexedAt)
        cursorUri = uri
    }

    const results = await getTrendingPosts(
        db,
        limit + 1,
        oneDayAgo,
        cursorIndexedAt,
        cursorUri
    )

    return buildFeedResponse(results, limit)
}

function buildFeedResponse (results:Post[], limit:number):FeedSkeleton {
    let cursor:string|undefined
    const feed:FeedSkeletonPost[] = []

    // If we got more results than the limit, we have more pages
    if (results.length > limit) {
        results = results.slice(0, limit)
        const last = results[results.length - 1]
        cursor = `${last.indexed_at}::${last.uri}`
    }

    for (const row of results) {
        feed.push({ post: row.uri })
    }

    return { cursor, feed }
}

export async function getPersonalizedSkeleton (d1:D1Database, {
    viewer,
    limit,
    cursor,
}:{
    viewer:string
    limit:number
    cursor?:string
}):Promise<{
    skeleton:{ post:string }[]
    nextCursor?:string
}> {
    // 1. Who does this viewer follow?
    const follows = await getFollowsFromAppView(viewer)

    // 2. Load a pool of candidate posts (bigger than limit so we can filter)
    const { feed: candidates, cursor: nextCursor } = await generateFeed(d1, {
        limit: limit * 5,  // grab extra to allow filtering
        cursor,
    })

    // 3. Filter down to posts authored by people they follow
    const filtered = candidates.filter(item => {
        const authorDid = getAuthorDidFromUri(item.post)
        return authorDid !== null && follows.has(authorDid)
    })

    // (Optional) if the viewer follows nobody, fall back to global feed:
    const base = filtered.length > 0 ? filtered : candidates

    // 4. We *could* re-sort here if we had timestamps,
    //    but generateFeed already returns posts sorted by your
    //    scoring/indexed_at, so just preserve that order:
    const slice = base.slice(0, limit)

    // 5. Build skeleton in the shape the XRPC expects
    const skeleton = slice.map(item => ({
        post: item.post
    }))

    // you can use nextCursor from your store, or build your own cursor
    // based on last post, etc.
    return {
        skeleton,
        nextCursor
    }
}
