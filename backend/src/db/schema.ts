import { sqliteTable, text, integer } from "drizzle-orm/sqlite-core";

export const chats = sqliteTable("chats", {
  id: text("id").primaryKey(),
  title: text("title"),
  userId: text("user_id").notNull(),
});

export const messages = sqliteTable("messages", {
  id: text("id").primaryKey(),
  chatId: text("chat_id"),
  role: text("role"),
  content: text("content"),
});

export const todos = sqliteTable("todos", {
  id: text("id").primaryKey(),
  task: text("task").notNull(),
  done: integer("done", { mode: "boolean" }).default(false),
  userId: text("user_id").notNull(),
  createdAt: text("created_at").$defaultFn(() => new Date().toISOString()),
});