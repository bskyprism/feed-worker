import { Kysely } from 'kysely'
import { D1Dialect } from '@nichoth/kysely-d1'
import type { DatabaseSchema } from './schema'

export type Database = Kysely<DatabaseSchema>

export const createDb = (d1: D1Database): Database => {
    return new Kysely<DatabaseSchema>({
        dialect: new D1Dialect({ database: d1 }),
    })
}

// Re-export types from schema
export type { Post, Interaction, SubscriptionState } from './schema'
