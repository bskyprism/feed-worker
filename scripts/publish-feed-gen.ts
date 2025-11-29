import 'dotenv/config'
import { AtpAgent } from '@atproto/api'
import { fileURLToPath } from 'node:url'
import { join, dirname } from 'node:path'
import { readFile } from 'node:fs/promises'
const __filename = fileURLToPath(import.meta.url)
const __dirname = dirname(__filename)

const COLLECTION_ID = 'app.bsky.feed.generator'

/**
 * This runs in GH actions (node).
 */

async function publish () {
    const service = process.env.BSKY_SERVICE
    const {
        FEEDGEN_HOSTNAME,
        BSKY_APP_PASSWORD,
        BSKY_HANDLE,
        DISPLAY_NAME,
        RECORD_NAME,
        DESCRIPTION,
        BSKY_DID
    } = process.env

    const avatar = join(__dirname, '..', 'assets', 'avatar.jpg')
    // const FEEDGEN_DID = `did:web:${FEEDGEN_HOSTNAME}`

    if (!FEEDGEN_HOSTNAME) throw new Error('Not FEEDGEN_HOSTNAME')
    if (!BSKY_APP_PASSWORD) throw new Error('Not app password')
    if (!BSKY_HANDLE) throw new Error('Not handle')
    if (!RECORD_NAME) throw new Error('Not record name')
    if (!DISPLAY_NAME) throw new Error('Not display name')

    console.log(`publishing "${BSKY_DID}", with record name "${RECORD_NAME}"`)

    const agent = new AtpAgent({ service: service || 'https://bsky.social' })
    await agent.login({
        identifier: BSKY_HANDLE,
        password: BSKY_APP_PASSWORD
    })

    // upload the avatar image
    const img = await readFile(avatar)
    const blobRes = await agent.com.atproto.repo.uploadBlob(img, {
        encoding: 'image/jpeg',
    })
    const avatarRef = blobRes.data.blob

    // now update the DID record
    await agent.com.atproto.repo.putRecord({
        repo: agent.session!.did,
        collection: COLLECTION_ID,
        rkey: RECORD_NAME,
        record: {
            // did: FEEDGEN_DID,
            did: BSKY_DID,
            displayName: DISPLAY_NAME,
            description: DESCRIPTION,
            avatar: avatarRef,
            createdAt: new Date().toISOString(),
        }
    })

    console.log('All done 🎉')
}

publish()
