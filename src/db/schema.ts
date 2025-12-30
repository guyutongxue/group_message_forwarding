import { OB11MessageData } from '@/types'
import { pgTable, serial, text, timestamp, json, boolean, bigint } from 'drizzle-orm/pg-core'

export const messages = pgTable('messages', {
  id: serial().primaryKey(),
  createdAt: timestamp('created_at').defaultNow(),
  time: timestamp().notNull(),
  message_id: bigint({ mode: "number" }).notNull(),
  user_id: bigint({ mode: "number" }).notNull(),
  user_nickname: text(),
  user_role: text(),
  message: json().$type<OB11MessageData[] | string>(),
  recalled: boolean().default(false),
  isEssence: boolean().default(false),
})
