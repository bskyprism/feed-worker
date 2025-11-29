import { defineWorkersConfig } from '@cloudflare/vitest-pool-workers/config'

export default defineWorkersConfig({
    test: {
        poolOptions: {
            workers: {
                wrangler: { configPath: './wrangler.jsonc' },
                miniflare: {
                    compatibilityDate: '2025-11-09',
                    compatibilityFlags: ['nodejs_compat']
                }
            },
        },
        server: {
            deps: {
                inline: [
                    '@atproto/api',
                    '@atproto/lexicon',
                    '@nichoth/atproto-repo',
                    '@atproto/sync',
                    '@atproto/xrpc-server',
                    '@atproto/common',
                    '@atproto/common-web',
                    '@atproto/syntax',
                    '@atproto/identity',
                    '@atproto/crypto'
                ]
            }
        }
    },
})
