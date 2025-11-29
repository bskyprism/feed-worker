/**
 * Types for ATprism feed generator
 */

// Embed types
export interface BlobRef {
    $type:'blob'
    ref:{ $link:string }
    mimeType:string
    size:number
}

export interface Facet {
    index:{ byteStart:number; byteEnd:number }
    features:Array<{
        $type:string
        [k:string]:unknown
    }>
}

export interface ImageEmbed {
    $type:'app.bsky.embed.images'
    images:Array<{
        image:BlobRef
        alt:string
        aspectRatio?:{ width:number; height:number }
    }>
}

export interface VideoEmbed {
    $type:'app.bsky.embed.video'
    video:BlobRef
    captions?:Array<{
        lang:string
        file:BlobRef
    }>
    alt?:string
    aspectRatio?:{ width:number; height:number }
}

export interface ExternalEmbed {
    $type: 'app.bsky.embed.external'
    external:{
        uri:string
        title:string
        description:string
        thumb?:BlobRef
    }
}

export interface RecordEmbed {
    $type:'app.bsky.embed.record'
    record:{
        uri:string
        cid:string
    }
}

export interface PostRecord {
    $type:'app.bsky.feed.post'
    text:string
    createdAt:string
    reply?:{
        root:{ uri:string; cid:string }
        parent: { uri:string; cid:string }
    }
    embed?:ImageEmbed|VideoEmbed|ExternalEmbed|RecordEmbed
    facets?:Facet[]
    tags?:string[]
    langs?:string[]
    [k:string]:unknown
}

export interface BatchPost {
    uri:string
    cid:string
    author:string
    handle?:string
    text:string
    createdAt:string
    embed?:PostRecord['embed']
    reply?:PostRecord['reply']
    tags?:string[]
    seq?:number
}

export interface RepostRecord {
    $type:'app.bsky.feed.repost'
    subject:{ uri:string; cid:string }
    createdAt:string
    [k:string]:unknown
}

export interface LikeRecord {
    $type:'app.bsky.feed.like'
    subject:{ uri:string; cid:string }
    createdAt:string
    [k:string]:unknown
}

export interface FollowRecord {
    $type:'app.bsky.graph.follow'
    subject:string
    createdAt:string
    [k:string]:unknown
}
