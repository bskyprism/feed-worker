-- Posts table
CREATE TABLE IF NOT EXISTS posts (
    uri TEXT PRIMARY KEY,
    cid TEXT NOT NULL,
    author TEXT NOT NULL,
    author_handle TEXT,
    text TEXT,
    created_at INTEGER NOT NULL,
    indexed_at INTEGER NOT NULL,
    reply_parent TEXT,
    reply_root TEXT,
    embed_type TEXT,
    embed_uri TEXT,
    images_json TEXT,
    image_count INTEGER DEFAULT 0,
    video_url TEXT,
    video_thumbnail_url TEXT,
    has_app_tag INTEGER DEFAULT 0,
    tags TEXT,
    like_count INTEGER DEFAULT 0,
    repost_count INTEGER DEFAULT 0,
    reply_count INTEGER DEFAULT 0,
    score INTEGER DEFAULT 0
);

-- Indexes for common queries
CREATE INDEX IF NOT EXISTS idx_posts_author ON posts(author);
CREATE INDEX IF NOT EXISTS idx_posts_created_at ON posts(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_posts_indexed_at ON posts(indexed_at DESC);
CREATE INDEX IF NOT EXISTS idx_posts_has_app_tag ON posts(has_app_tag);
CREATE INDEX IF NOT EXISTS idx_posts_score ON posts(score DESC);

-- Interactions table (likes, reposts, etc.)
CREATE TABLE IF NOT EXISTS interactions (
    uri TEXT PRIMARY KEY,
    type TEXT NOT NULL,
    actor TEXT NOT NULL,
    created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_interactions_type ON interactions(type);
CREATE INDEX IF NOT EXISTS idx_interactions_actor ON interactions(actor);

-- Subscription state for firehose cursor
CREATE TABLE IF NOT EXISTS subscription_state (
    id INTEGER PRIMARY KEY,
    cursor INTEGER
);

-- Initialize subscription state
INSERT OR IGNORE INTO subscription_state (id, cursor) VALUES (1, NULL);
