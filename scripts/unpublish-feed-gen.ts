import 'dotenv/config'
import { AtpAgent } from '@atproto/api'

const COLLECTION_ID = 'app.bsky.feed.generator'

async function unpublish () {
    const rkey = process.argv[2]

    if (!rkey) {
        console.error('Usage: npx tsx scripts/unpublish-feed-gen.ts <rkey>')
        console.error('Example: npx tsx scripts/unpublish-feed-gen.ts photos')
        process.exit(1)
    }

    const service = process.env.BSKY_SERVICE
    const { BSKY_APP_PASSWORD, BSKY_HANDLE } = process.env

    if (!BSKY_APP_PASSWORD) throw new Error('Missing BSKY_APP_PASSWORD')
    if (!BSKY_HANDLE) throw new Error('Missing BSKY_HANDLE')

    const agent = new AtpAgent({ service: service || 'https://bsky.social' })
    await agent.login({
        identifier: BSKY_HANDLE,
        password: BSKY_APP_PASSWORD
    })

    await agent.com.atproto.repo.deleteRecord({
        repo: agent.session!.did,
        collection: COLLECTION_ID,
        rkey
    })

    console.log(`Deleted feed generator record: ${rkey}`)
}

unpublish()
