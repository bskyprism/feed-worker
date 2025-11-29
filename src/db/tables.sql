-- Store photo/media posts from the app
CREATE TABLE IF NOT EXISTS posts (
  uri TEXT PRIMARY KEY,
  cid TEXT NOT NULL,
  author TEXT NOT NULL,
  author_handle TEXT,
  text TEXT,  -- caption/description
  created_at INTEGER NOT NULL,
  indexed_at INTEGER NOT NULL,
  reply_parent TEXT,
  reply_root TEXT,

  -- Media/embed information
  embed_type TEXT,  -- 'app.bsky.embed.images', 'app.bsky.embed.video', etc.
  embed_uri TEXT,

  -- Image-specific fields (for multi-image posts, store as JSON array)
  images_json TEXT,  -- JSON array of {url, alt, aspectRatio}
  image_count INTEGER DEFAULT 0,

  -- Video-specific fields
  video_url TEXT,
  video_thumbnail_url TEXT,

  -- Tags and filtering
  has_app_tag BOOLEAN DEFAULT FALSE,  -- TRUE if from our app
  tags TEXT,  -- Space-separated tags for additional filtering

  -- Engagement metrics
  like_count INTEGER DEFAULT 0,
  repost_count INTEGER DEFAULT 0,
  reply_count INTEGER DEFAULT 0,

  -- Scoring for feed ranking
  score REAL DEFAULT 0
);

CREATE INDEX idx_posts_score ON posts(score DESC);
CREATE INDEX idx_posts_created_at ON posts(created_at DESC);
CREATE INDEX idx_posts_indexed_at_uri ON posts(indexed_at DESC, uri DESC);
CREATE INDEX idx_posts_author ON posts(author);
CREATE INDEX idx_posts_has_app_tag ON posts(has_app_tag);
CREATE INDEX idx_posts_image_count ON posts(image_count);
CREATE INDEX idx_posts_embed_type ON posts(embed_type);

-- Track interactions for scoring
CREATE TABLE IF NOT EXISTS interactions (
  uri TEXT NOT NULL,
  type TEXT NOT NULL, -- 'like', 'repost', 'reply'
  actor TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (uri, type, actor)
);

CREATE INDEX idx_interactions_uri ON interactions(uri);
CREATE INDEX idx_interactions_created_at ON interactions(created_at DESC);

-- Track our subscription state
CREATE TABLE IF NOT EXISTS subscription_state (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  cursor INTEGER
);
