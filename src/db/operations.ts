/**
 * Database operations using Kysely
 * Helper functions for common database queries
 */

import type { Database } from './index.js'
import type { Post } from './schema.js'

// Posts operations
export async function insertPost (
    db: Database,
    post: Omit<Post, 'like_count' | 'repost_count' | 'reply_count'>
): Promise<void> {
    await db
        .insertInto('posts')
        .values({
            uri: post.uri,
            cid: post.cid,
            author: post.author,
            author_handle: post.author_handle,
            text: post.text,
            created_at: post.created_at,
            indexed_at: post.indexed_at,
            reply_parent: post.reply_parent,
            reply_root: post.reply_root,
            embed_type: post.embed_type,
            embed_uri: post.embed_uri,
            images_json: post.images_json,
            image_count: post.image_count,
            video_url: post.video_url,
            video_thumbnail_url: post.video_thumbnail_url,
            has_app_tag: post.has_app_tag ? 1 : 0,
            tags: post.tags,
            score: post.score,
            like_count: 0,
            repost_count: 0,
            reply_count: 0,
        })
        .onConflict((oc) => oc.column('uri').doUpdateSet({
            cid: post.cid,
            author: post.author,
            author_handle: post.author_handle,
            text: post.text,
            created_at: post.created_at,
            indexed_at: post.indexed_at,
            reply_parent: post.reply_parent,
            reply_root: post.reply_root,
            embed_type: post.embed_type,
            embed_uri: post.embed_uri,
            images_json: post.images_json,
            image_count: post.image_count,
            video_url: post.video_url,
            video_thumbnail_url: post.video_thumbnail_url,
            has_app_tag: post.has_app_tag ? 1 : 0,
            tags: post.tags,
            score: post.score,
        }))
        .execute()
}

export async function deletePost (db: Database, uri: string): Promise<void> {
    await db
        .deleteFrom('posts')
        .where('uri', '=', uri)
        .execute()
}

export async function getPost (db: Database, uri: string): Promise<Post | null> {
    const result = await db
        .selectFrom('posts')
        .selectAll()
        .where('uri', '=', uri)
        .executeTakeFirst()

    return result || null
}

export async function getPostEngagement (
    db: Database,
    uri: string
): Promise<{
    like_count: number
    repost_count: number
    reply_count: number
    created_at: number
} | null> {
    const result = await db
        .selectFrom('posts')
        .select(['like_count', 'repost_count', 'reply_count', 'created_at'])
        .where('uri', '=', uri)
        .executeTakeFirst()

    return result || null
}

export async function updatePostScore (
    db: Database,
    uri: string,
    score: number
): Promise<void> {
    await db
        .updateTable('posts')
        .set({ score })
        .where('uri', '=', uri)
        .execute()
}

export async function incrementLikeCount (
    db: Database,
    uri: string,
    score: number
): Promise<void> {
    await db
        .updateTable('posts')
        .set((eb) => ({
            like_count: eb('like_count', '+', 1),
            score,
        }))
        .where('uri', '=', uri)
        .execute()
}

export async function incrementRepostCount (
    db: Database,
    uri: string,
    score: number
): Promise<void> {
    await db
        .updateTable('posts')
        .set((eb) => ({
            repost_count: eb('repost_count', '+', 1),
            score,
        }))
        .where('uri', '=', uri)
        .execute()
}

export async function incrementReplyCount (
    db: Database,
    uri: string,
    score: number
): Promise<void> {
    await db
        .updateTable('posts')
        .set((eb) => ({
            reply_count: eb('reply_count', '+', 1),
            score,
        }))
        .where('uri', '=', uri)
        .execute()
}

// Feed queries
export async function getAppTaggedImagePosts (
    db:Database,
    limit:number,
    cursorIndexedAt?:number,
    cursorUri?:string
):Promise<Post[]> {
    let query = db
        .selectFrom('posts')
        .selectAll()
        .where('has_app_tag', '=', 1)
        .where('image_count', '>', 0)

    if (cursorIndexedAt && cursorUri) {
        query = query
            .where((eb) => eb.or([
                eb('indexed_at', '<', cursorIndexedAt),
                eb.and([
                    eb('indexed_at', '=', cursorIndexedAt),
                    eb('uri', '<', cursorUri),
                ]),
            ]))
    }

    const results = await query
        .orderBy('score', 'desc')
        .orderBy('created_at', 'desc')
        .limit(limit)
        .execute()

    return results as Post[]
}

export async function getAllMediaPosts (
    db: Database,
    limit: number,
    cursorIndexedAt?: number,
    cursorUri?: string
): Promise<Post[]> {
    let query = db
        .selectFrom('posts')
        .selectAll()
        .where((eb) => eb.or([
            eb('image_count', '>', 0),
            eb('video_url', 'is not', null),
        ]))

    if (cursorIndexedAt && cursorUri) {
        query = query
            .where((eb) => eb.or([
                eb('indexed_at', '<', cursorIndexedAt),
                eb.and([
                    eb('indexed_at', '=', cursorIndexedAt),
                    eb('uri', '<', cursorUri),
                ]),
            ]))
    }

    const results = await query
        .orderBy('score', 'desc')
        .orderBy('created_at', 'desc')
        .limit(limit)
        .execute()

    return results as Post[]
}

export async function getTrendingPosts (
    db: Database,
    limit: number,
    oneDayAgo: number,
    cursorIndexedAt?: number,
    cursorUri?: string
): Promise<Post[]> {
    let query = db
        .selectFrom('posts')
        .selectAll()
        .where('has_app_tag', '=', 1)
        .where('image_count', '>', 0)
        .where('created_at', '>', oneDayAgo)

    if (cursorIndexedAt && cursorUri) {
        query = query
            .where((eb) => eb.or([
                eb('indexed_at', '<', cursorIndexedAt),
                eb.and([
                    eb('indexed_at', '=', cursorIndexedAt),
                    eb('uri', '<', cursorUri),
                ]),
            ]))
    }

    const results = await query
        .orderBy('score', 'desc')
        .limit(limit)
        .execute()

    return results as Post[]
}

// Interactions operations
export async function insertInteraction (
    db: Database,
    interaction: {
        uri: string
        type: string
        actor: string
        created_at: number
    }
): Promise<void> {
    await db
        .insertInto('interactions')
        .values(interaction)
        .onConflict((oc) => oc.doNothing())
        .execute()
}

// Subscription state operations
export async function updateCursor (db: Database, cursor: number): Promise<void> {
    await db
        .insertInto('subscription_state')
        .values({ id: 1, cursor })
        .onConflict((oc) => oc.column('id').doUpdateSet({ cursor }))
        .execute()
}

export async function getCursor (db: Database): Promise<number | null> {
    const result = await db
        .selectFrom('subscription_state')
        .select('cursor')
        .where('id', '=', 1)
        .executeTakeFirst()

    return result?.cursor ?? null
}

// Utility
export async function getPostCount (db: Database): Promise<number> {
    const result = await db
        .selectFrom('posts')
        .select((eb) => eb.fn.count<number>('uri').as('count'))
        .executeTakeFirst()

    return result?.count ?? 0
}

export async function getAppTaggedPostCount (db: Database): Promise<number> {
    const result = await db
        .selectFrom('posts')
        .select((eb) => eb.fn.count<number>('uri').as('count'))
        .where('has_app_tag', '=', 1)
        .executeTakeFirst()

    return result?.count ?? 0
}
