export async function getFollowsFromAppView (
    viewerDid:string
):Promise<Set<string>> {
    const follows = new Set<string>()
    let cursor:string|undefined

    while (true) {
        const url = new URL('https://api.bsky.app/xrpc/app.bsky.graph.getFollows')
        url.searchParams.set('actor', viewerDid)
        if (cursor) url.searchParams.set('cursor', cursor)
        // you can also add a limit if you want:
        // url.searchParams.set('limit', '100')

        const res = await fetch(url.toString(), {
            headers: {
                // no auth needed for public graph;
                // AppView exposes public follows
                Accept: 'application/json'
            }
        })

        if (!res.ok) {
            throw new Error(`getFollows failed (${res.status}): ` +
                await res.text())
        }

        const data = await res.json() as {
            cursor?:string
            follows:{ did:string }[]
        }

        for (const f of data.follows) {
            follows.add(f.did)
        }

        if (!data.cursor) break
        cursor = data.cursor
    }

    return follows
}

/**
 * Parse the author DID from a URI.
 *
 * @param {string} uri The URL, eg at://did:plc:abc123/app.bsky.feed.post/xyz
 * @returns {string|null}
 */
export function getAuthorDidFromUri (uri:string):string|null {
    const match = uri.match(/^at:\/\/([^/]+)\//)
    return match ? match[1] : null
}
