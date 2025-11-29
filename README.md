# AT protocol custom feed generator

[Bluesky custom feed generator](https://docs.bsky.app/docs/starter-templates/custom-feeds)
with Cloudflare workers.

See [github.com/bluesky-social/feed-generator](https://github.com/bluesky-social/feed-generator).

This uses a [Cloudflare D1 database](https://developers.cloudflare.com/d1/)
to save records & indexes.

This is intended to be used with another service that filters the Bluesky
firehose, and then calls this server via HTTP with relevant events. We expose
an endpoint `/ingest` that will accept POST requests with a list of new posts.
This route expects the request to have a seecret key as a `Bearer` HTTP
header:

```ts
if (auth !== `Bearer ${c.env.API_KEY}`)
```

[See below](#generate-an-api-key) for an easy way to generate a random key.


<details><summary><h2>Contents</h2></summary>

<!-- toc -->

- [Configure](#configure)
  * [Generate an API Key](#generate-an-api-key)
  * [Node / Github Actions `.env`](#node--github-actions-env)
- [Feed Generation](#feed-generation)
- [Unpublish](#unpublish)
- [Endpoint `getFeedSkeleton`](#endpoint-getfeedskeleton)
  * [Full Skeleton Schema](#full-skeleton-schema)
- [Auth](#auth)
- [Pagination](#pagination)
- [Subscriptions](#subscriptions)
- [Setup](#setup)
- [Deploy](#deploy)
- [Logic](#logic)
- [Architecture](#architecture)
- [Misc](#misc)
- [See Also](#see-also)

<!-- tocstop -->

</details>

See [github.com/bluesky-social/feed-generator](https://github.com/bluesky-social/feed-generator).

>
> They work very simply: the server receives a request from a user's
> server and returns a list of [post URIs](https://atproto.com/specs/at-uri-scheme)
> with some optional metadata attached. 
>

>
> Those posts are then hydrated into full views by the requesting server
> and sent back to the client. 
>

-------


## Configure

See [Custom Feeds docs](https://docs.bsky.app/docs/starter-templates/custom-feeds).

We use a github action to re-deploy this server on any push to the main branch.
The Github action calls the script
[`./scripts/publish-feed-gen.ts`](./scripts/publish-feed-gen.ts).


### Generate an API Key

The key should be saved in the environment
(`.env` file or secretly on Cloudflare) as `API_KEY`. You should use this to
authenticate any service that calls your endpoint.

```sh
openssl rand -hex 32
```


### Node / Github Actions `.env`

Need to set these on Github, in the repository secrets screen.

```js
FEEDGEN_HOSTNAME="abc.def.workers.dev"
BSKY_DID="did:plc:yip..."
BSKY_APP_PASSWORD="aaaa-bbbb-cccc-dddd"
BSKY_HANDLE="abc.bsky.social"
DISPLAY_NAME="abc123"
RECORD_NAME="abc123"
DESCRIPTION="my amazing feed"
```

The URI for the feed looks like this:

```
at://<publisher-did>/<collection>/<rkey>
```

The `rkey` at the end is set by the `RECORD_NAME` env variable.


-------


I used the [`at` CLI tool](https://github.com/substrate-system/at) to lookup
the DID document for my feed. The feed generator is just another account on
Bluesky. You can paste in the handle and the CLI tool will return the
DID document. Or if you know the DID string, you can do a lookup here:
[web.plc.directory](https://web.plc.directory/resolve).

```sh
npx at did my-handle.bsky.social
```

#### Example `.env` file:

```sh
BSKY_SERVICE="https://bsky.social"
BSKY_HANDLE="handle.bsky.social"
BSKY_APP_PASSWORD="abc123"
BSKY_DID="did:web:app-name.user-name.workers.dev"  # For Cloudflare
WEB_DID="did:web:app-name.user-name.workers.dev"  # For Cloudflare
FEEDGEN_HOSTNAME="app-name.user-name.workers.dev"
PUBLIC_KEY_MULTIBASE="abc123"
FEED_URI="at://did:web:app-name.user-name.workers.dev/app.bsky.feed.generator/app-name"
SEARCH_QUERY="#example"
CF_ACCOUNT_ID="abc123"
DISPLAY_NAME="Example"
RECORD_NAME="example"
DESCRIPTION="A nice example."
```


## Feed Generation

Logic for feeds is in in `src/algos`.


## Unpublish

This will unpublish a feed generator with record key (`rkey`) "example".

```sh
npx tsx scripts/unpublish-feed-gen.ts example
```


-------


As a custom feed, you **need to implement one path**:
[`/xrpc/app.bsky.feed.getFeedSkeleton`](https://docs.bsky.app/docs/api/app-bsky-feed-get-feed-skeleton).


## Endpoint `getFeedSkeleton`

In its simplest form, the skeleton that a feed generator serves is a list
of post URIs.

[`/xrpc/app.bsky.feed.getFeedSkeleton`](https://docs.bsky.app/docs/api/app-bsky-feed-get-feed-skeleton).

```js
[
  { post: 'at://did:example:1234/app.bsky.feed.post/1' },
  { post: 'at://did:example:1234/app.bsky.feed.post/2' },
  { post: 'at://did:example:1234/app.bsky.feed.post/3' }
]
```


### Full Skeleton Schema

> [!NOTE]  
> The full schema:

```ts
type SkeletonItem = {
  post:string  // post URI

  // optional reason for inclusion in the feed
  // (generally to be displayed in client)
  reason?:Reason
}

// for now, the only defined reason is a repost, but this is open to extension
type Reason = ReasonRepost

type ReasonRepost = {
  $type: 'app.bsky.feed.defs#skeletonReasonRepost'
  repost: string  // repost URI
}
```

The **additional metadata** aids the PDS in hydrating all relevant post
information, and gives a cue to the client about context to display
when rendering a post


## Auth

[You **do not need to check auth**](https://github.com/bluesky-social/feed-generator?tab=readme-ov-file#authentication)
if you have a generic feed that does not differ for different users.
If user state (such as follows or likes) is taken into account,
then you should validate their auth token.

> Users are authenticated with a simple JWT signed by the user's repo
> signing key.

[See the example of auth code](https://github.com/bluesky-social/feed-generator/blob/main/src/auth.ts).



## Pagination

The `cursor` parameter is opaque and fully up to the feed's implementation.


## Subscriptions

For most use cases, you will want to subscribe to the firehose at
`com.atproto.sync.subscribeRepos`.

This is a websocket connection that will send **all new records** that are
published to the network. You do not need to provide hydrated posts, so
you don't necessarily need to index very much data.


## Setup

In Cloudflare GUI, [create a new "worker" project](https://developers.cloudflare.com/learning-paths/workers/get-started/first-worker/)
and link it to your Github repo so that it automatically deploys.


## Deploy

This should auto-deploy on any push to the main branch on github, assuming
you have setup Cloudflare correctly.

## Logic

Need some feed indexing logic and feed generation logic.



-------



## Architecture

How does all this work? [From the example repo](https://github.com/bluesky-social/feed-generator#overview),

1. A user requests a feed from their server (PDS) using the at-uri of the
   declared feed.
2. The PDS resolves the at-uri and finds the DID doc of the Feed Generator.
3. The PDS sends a getFeedSkeleton request to the service endpoint declared in
   the Feed Generator's DID doc.
     - This request is authenticated by a JWT signed by the user's repo
       signing key
4. The Feed Generator returns a skeleton of the feed to the user's PDS
5. The PDS hydrates the feed (user info, post contents, aggregates, etc.)
   - In the future, the PDS will hydrate the feed with the help of an App View,
     but for now, the PDS handles hydration itself
6. The PDS returns the hydrated feed to the user


-------

## Test

```sh
npm test
```

-------

## Misc

* Regenerate types: `npx wrangerl types`


-------

## Note

### Dependencies

We depend on `vitest` at `3.x` because version 4 breaks the
`@cloudflare/vitest-pool-workers` dependency.


## See Also

* [`app.bsky.feed.getFeedSkeleton` lexicon](https://docs.bsky.app/docs/api/app-bsky-feed-get-feed-skeleton)
* [github.com/bluesky-social/feed-generator](https://github.com/bluesky-social/feed-generator)
* [Custom Feeds docs](https://docs.bsky.app/docs/starter-templates/custom-feeds)
