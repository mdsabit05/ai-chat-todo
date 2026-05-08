const BASE_URL = "https://backend-2.mdsabitrazabarkati.workers.dev";

export const api = async (
  path: string,
  getToken: () => Promise<string | null>,
  options: RequestInit = {}
) => {
  const token = await getToken();

  const res = await fetch(BASE_URL + path, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(token && { Authorization: `Bearer ${token}` }),
      ...(options.headers || {}),
    },
  });

  return res.json();
};

// All functions now accept getToken as a parameter
export const getChats = (getToken: () => Promise<string | null>) =>
  api("/chats", getToken);

export const createChat = (getToken: () => Promise<string | null>) =>
  api("/chats", getToken, { method: "POST" });

export const deleteChat = (chatId: string, getToken: () => Promise<string | null>) =>
  api(`/chats/${chatId}`, getToken, { method: "DELETE" });

export const getMessages = (chatId: string, getToken: () => Promise<string | null>) =>
  api(`/messages/${chatId}`, getToken);

export const updateChatTitle = (
  chatId: string,
  title: string,
  getToken: () => Promise<string | null>
) =>
  api(`/chats/${chatId}/title`, getToken, {
    method: "PATCH",
    body: JSON.stringify({ title }),
  });

export const sendMessage = async (
  chatId: string,
  content: string,
  onToken: (token: string) => void,
  getToken: () => Promise<string | null>
): Promise<void> => {
  const token = await getToken();

  const res = await fetch(`${BASE_URL}/api/chat`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(token && { Authorization: `Bearer ${token}` }),
    },
    body: JSON.stringify({ chatId, content }),
  });

  const data = await res.json() as any;
  if (data.message !== undefined) {
    onToken(data.message || "✅ Done!");
  }
};

export const getTodos = (getToken: () => Promise<string | null>) =>
  api("/todos", getToken);

export const createTodo = (task: string, getToken: () => Promise<string | null>) =>
  api("/todos", getToken, {
    method: "POST",
    body: JSON.stringify({ task }),
  });

export const toggleTodo = (id: string, done: boolean, getToken: () => Promise<string | null>) =>
  api(`/todos/${id}`, getToken, {
    method: "PATCH",
    body: JSON.stringify({ done }),
  });

export const deleteTodo = (id: string, getToken: () => Promise<string | null>) =>
  api(`/todos/${id}`, getToken, { method: "DELETE" });