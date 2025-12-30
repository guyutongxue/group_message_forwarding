import { OB11MessageData } from '@/types'
import { pgTable, serial, text, timestamp, integer, json, boolean } from 'drizzle-orm/pg-core'

export const messages = pgTable('messages', {
  id: serial().primaryKey(),
  createdAt: timestamp('created_at').defaultNow(),
  time: timestamp().notNull(),
  message_id: integer().notNull(),
  user_id: integer().notNull(),
  user_nickname: text(),
  user_role: text(),
  message: json().$type<OB11MessageData[] | string>(),
  recalled: boolean().default(false),
  isEssence: boolean().default(false),
})
