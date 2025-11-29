export interface Post {
    uri: string
    cid: string
    author: string
    author_handle: string | null
    text: string | null
    created_at: number
    indexed_at: number
    reply_parent: string | null
    reply_root: string | null
    embed_type: string | null
    embed_uri: string | null
    images_json: string | null
    image_count: number
    video_url: string | null
    video_thumbnail_url: string | null
    has_app_tag: number  // SQLite uses 0/1 for boolean
    tags: string | null
    like_count: number
    repost_count: number
    reply_count: number
    score: number
}

export interface Interaction {
    uri: string
    type: string
    actor: string
    created_at: number
}

export interface SubscriptionState {
    id: number
    cursor: number | null
}

export interface DatabaseSchema {
    posts: Post
    interactions: Interaction
    subscription_state: SubscriptionState
}
