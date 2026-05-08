import { Hono } from "hono";
import { cors } from "hono/cors";
import { clerkMiddleware, getAuth } from "@hono/clerk-auth";
import { chats, messages } from "./db/schema";
import { v4 as uuidv4 } from "uuid";
import { eq } from "drizzle-orm";
import { getDB } from "./db/index";
import { todos } from "./db/schema";
import { createOpenRouter } from "@openrouter/ai-sdk-provider";
import { z } from "zod";
import { generateText, tool } from "ai";


export type Bindings = {
  OPENROUTER_API_KEY: string;
  ai_chat_db: D1Database;
  CLERK_SECRET_KEY: string;
  CLERK_PUBLISHABLE_KEY: string;
};

const app = new Hono<{ Bindings: Bindings }>();

app.use("*", cors({
  origin: (origin) => {
    const allowed = [
      "http://localhost:5173",
      "https://ai-chat-2-frontend.pages.dev",
    ];
    if (!origin || allowed.includes(origin) || origin.endsWith(".ai-chat-2-frontend.pages.dev")) {
      return origin;
    }
    return null;
  },
  credentials: true,
  allowHeaders: ["Content-Type", "Authorization"],
  allowMethods: ["GET", "POST", "DELETE", "OPTIONS", "PATCH"],
}));

// Clerk middleware 
app.use("*", (c, next) => {
  return clerkMiddleware({
    secretKey: c.env.CLERK_SECRET_KEY,
    publishableKey: c.env.CLERK_PUBLISHABLE_KEY,
  })(c, next);
});

app.get("/", (c) => c.json({ message: "Backend running" }));

// Helper 
const requireAuth = (c: any) => {
  const auth = getAuth(c);
  if (!auth?.userId) return null;
  return auth.userId;
};

// get chats
app.get("/chats", async (c) => {
  const userId = requireAuth(c);
  if (!userId) return c.json({ error: "Unauthorized" }, 401);

  const db = getDB(c);
  const result = await db.select().from(chats).where(eq(chats.userId, userId));
  return c.json(result);
});

// create chat
app.post("/chats", async (c) => {
  const userId = requireAuth(c);
  if (!userId) return c.json({ error: "Unauthorized" }, 401);

  const db = getDB(c);
  const id = uuidv4();
  await db.insert(chats).values({ id, title: "New Chat", userId });
  return c.json({ id });
});

// get messages
app.get("/messages/:chatId", async (c) => {
  const userId = requireAuth(c);
  if (!userId) return c.json({ error: "Unauthorized" }, 401);

  const db = getDB(c);
  const chatId = c.req.param("chatId");

  const chat = await db.select().from(chats).where(eq(chats.id, chatId));
  if (!chat[0]) return c.json({ error: "Not found" }, 404);
  if (chat[0].userId !== userId) return c.json({ error: "Unauthorized" }, 403);

  const rows = await db.select().from(messages).where(eq(messages.chatId, chatId));
  return c.json(rows);
});

// post message
app.post("/messages", async (c) => {
  const userId = requireAuth(c);
  if (!userId) return c.json({ error: "Unauthorized" }, 401);

  const db = getDB(c);
  const { chatId, content } = await c.req.json();

  const chat = await db.select().from(chats).where(eq(chats.id, chatId));
  if (!chat[0]) return c.json({ error: "Not found" }, 404);
  if (chat[0].userId !== userId) return c.json({ error: "Unauthorized" }, 403);

  await db.insert(messages).values({ id: uuidv4(), chatId, content, role: "user" });
  return c.json({ success: true });
});

// delete chat
app.delete("/chats/:id", async (c) => {
  const userId = requireAuth(c);
  if (!userId) return c.json({ error: "Unauthorized" }, 401);

  const db = getDB(c);
  const id = c.req.param("id");

  const chat = await db.select().from(chats).where(eq(chats.id, id));
  if (!chat[0]) return c.json({ error: "Not found" }, 404);
  if (chat[0].userId !== userId) return c.json({ error: "Unauthorized" }, 403);

  await db.delete(messages).where(eq(messages.chatId, id));
  await db.delete(chats).where(eq(chats.id, id));
  return c.json({ success: true });
});

// update chat title
app.patch("/chats/:id/title", async (c) => {
  const userId = requireAuth(c);
  if (!userId) return c.json({ error: "Unauthorized" }, 401);

  const db = getDB(c);
  const id = c.req.param("id");
  const { title } = await c.req.json();

  if (!title) return c.json({ error: "Missing title" }, 400);

  const chat = await db.select().from(chats).where(eq(chats.id, id));
  if (!chat[0]) return c.json({ error: "Not found" }, 404);
  if (chat[0].userId !== userId) return c.json({ error: "Unauthorized" }, 403);

  await db.update(chats).set({ title }).where(eq(chats.id, id));
  return c.json({ success: true });
});
 
// AI chat
app.post("/api/chat", async (c) => {
  const userId = requireAuth(c);
  if (!userId) return c.json({ error: "Unauthorized" }, 401);

  const db = getDB(c);
  const { chatId, content } = await c.req.json();
  if (!chatId || !content) return c.json({ error: "Missing chatId or content" }, 400);

  const chat = await db.select().from(chats).where(eq(chats.id, chatId));
  if (!chat[0]) return c.json({ error: "Not found" }, 404);
  if (chat[0].userId !== userId) return c.json({ error: "Unauthorized" }, 403);

  await db.insert(messages).values({ id: uuidv4(), chatId, content, role: "user" });

  const history = await db.select().from(messages).where(eq(messages.chatId, chatId));
  const formattedHistory = history.map((m) => ({
    role: m.role as "user" | "assistant",
    content: m.content ?? "",
  }));

  const openrouter = createOpenRouter({ apiKey: c.env.OPENROUTER_API_KEY });

 const isTodoRequest = content.toLowerCase().includes("add") || 
  content.toLowerCase().includes("todo") || 
  content.toLowerCase().includes("create") ||
  content.toLowerCase().includes("remember") ||
  content.toLowerCase().includes("mark") ||
  content.toLowerCase().includes("done") ||
  content.toLowerCase().includes("delete") ||
  content.toLowerCase().includes("remove");


  const result = await generateText({
    model: openrouter("anthropic/claude-haiku-4-5"),
    maxTokens: 1000,
   system: `You are a helpful assistant with todo management tools.
RULES - follow exactly:
- User says "add/create/remember [task]" → call createTodo
- User says "delete/remove/get rid of [task]" → call deleteTodo (NOT completeTodo)
- User says "mark done/complete/finish [task]" → call completeTodo with done=true
- User says "mark undone/incomplete [task]" → call completeTodo with done=false
IMPORTANT: "remove" always means deleteTodo. Never use completeTodo for remove requests.
Always act immediately without asking questions.`,
     messages: isTodoRequest 
    ? [{ role: "user", content }]  // only current message for todo requests
    : formattedHistory,   
    tools: {
  createTodo: tool({
    description: "Create a new todo item for the user",
    parameters: z.object({
      task: z.string().describe("The todo task description"),
    }),
    execute: async ({ task }) => {
      const id = uuidv4();
      await db.insert(todos).values({ id, task, userId, createdAt: new Date().toISOString() });
      return { success: true, task };
    },
  }),
 deleteTodo: tool({
  description: "Delete a todo item by its task name",
  parameters: z.object({
    task: z.string().describe("The task name to delete"),
  }),
  execute: async ({ task }) => {
    const userTodos = await db.select().from(todos).where(eq(todos.userId, userId));
    const match = userTodos.find((t) => t.task.toLowerCase().includes(task.toLowerCase()));
    if (!match) return { success: false, message: "Todo not found" };
    await db.delete(todos).where(eq(todos.id, match.id));
    return { success: true, task: match.task };
  },
}),
  completeTodo: tool({
    description: "Mark a todo item as done or not done",
    parameters: z.object({
      task: z.string().describe("The task name to mark as complete"),
      done: z.boolean().describe("True to mark complete, false to mark incomplete"),
    }),
    execute: async ({ task, done }) => {
      const userTodos = await db.select().from(todos).where(eq(todos.userId, userId));
      const match = userTodos.find((t) => t.task.toLowerCase().includes(task.toLowerCase()));
      if (!match) return { success: false, message: "Todo not found" };
      await db.update(todos).set({ done }).where(eq(todos.id, match.id));
      return { success: true, task: match.task, done };
    },
  }),
},
    maxSteps: 2,
  });

  const toolsUsed = result.toolResults?.map((t: any) => t.toolName) ?? [];


 const aiContent = result.text?.trim()
  ? result.text
  : toolsUsed.includes("deleteTodo")
  ? `✅ Done! I've removed that from your todos.`
  : toolsUsed.includes("completeTodo")
  ? `✅ Done! I've updated that todo.`
  : `✅ Done! I've added that to your todos.`;

await db.insert(messages).values({ id: uuidv4(), chatId, content: aiContent, role: "assistant" });

  if (history.length === 1) {
    const title = content.slice(0, 40) + (content.length > 40 ? "..." : "");
    await db.update(chats).set({ title }).where(eq(chats.id, chatId));
  }

  return c.json({ message: aiContent });
});

//Todos
// get todos
app.get("/todos", async (c) => {
  const userId = requireAuth(c);
  if (!userId) return c.json({ error: "Unauthorized" }, 401);

  const db = getDB(c);
  const result = await db.select().from(todos).where(eq(todos.userId, userId));
  return c.json(result);
});

// create todo
app.post("/todos", async (c) => {
  const userId = requireAuth(c);
  if (!userId) return c.json({ error: "Unauthorized" }, 401);

  const db = getDB(c);
  const { task } = await c.req.json();
  if (!task) return c.json({ error: "Missing task" }, 400);

  const id = uuidv4();
  await db.insert(todos).values({ id, task, userId });
  return c.json({ id, task, done: false });
});

// toggle todo done
// app.patch("/todos/:id", async (c) => {
//   const userId = requireAuth(c);
//   if (!userId) return c.json({ error: "Unauthorized" }, 401);

//   const db = getDB(c);
//   const id = c.req.param("id");
//   const { done } = await c.req.json();

//   await db.update(todos).set({ done }).where(eq(todos.id, id));
//   return c.json({ success: true });
// });
app.patch("/todos/:id", async (c) => {
  const userId = requireAuth(c);
  if (!userId) return c.json({ error: "Unauthorized" }, 401);

  const id = c.req.param("id");
  const { done } = await c.req.json();

  await c.env.ai_chat_db.prepare(
    "UPDATE todos SET done = ? WHERE id = ?"
  ).bind(done ? 1 : 0, id).run();
  
  return c.json({ success: true });
});

// delete todo
app.delete("/todos/:id", async (c) => {
  const userId = requireAuth(c);
  if (!userId) return c.json({ error: "Unauthorized" }, 401);

  const db = getDB(c);
  const id = c.req.param("id");
  await db.delete(todos).where(eq(todos.id, id));
  return c.json({ success: true });
});

export default app;