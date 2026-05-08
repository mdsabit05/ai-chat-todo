import { deleteChat, updateChatTitle, getTodos, createTodo, toggleTodo, deleteTodo } from "../lib/api";
import * as React from "react";
import { useState, useEffect } from "react";
import "./Sidebar.css";

type Message = { id: string; role: "user" | "assistant"; content: string; };
type Chat = { id: string; title: string; messages: Message[]; };
type Todo = { id: string; task: string; done: boolean; };

type Props = {
  chats: Chat[];
  activeChatId: string | null;
  onSelectChat: (id: string | null) => void;
  onNewChat: () => void;
  setChats: React.Dispatch<React.SetStateAction<Chat[]>>;
  getToken: () => Promise<string | null>;
  todoRefreshKey: number;
};

export default function Sidebar({ chats, activeChatId, onSelectChat, onNewChat, setChats, getToken, todoRefreshKey }: Props) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editValue, setEditValue] = useState("");
  const [todos, setTodos] = useState<Todo[]>([]);
  const [newTask, setNewTask] = useState("");

  useEffect(() => {
  getTodos(getToken).then((data: any) => {
    console.log("todos from DB:", data); // 👈 add this
    const normalized = (data || []).map((t: any) => ({
      ...t,
      done: t.done === true || t.done === 1,
    }));
    setTodos(normalized);
  });
}, [todoRefreshKey]);
  const handleAddTodo = async () => {
    const trimmed = newTask.trim();
    if (!trimmed) return;
    const todo = await createTodo(trimmed, getToken) as any;
    setTodos((prev) => [...prev, { ...todo, done: false }]);
    setNewTask("");
  };

  const handleToggle = async (id: string, done: boolean) => {
    const newDone = !done;
    await toggleTodo(id, newDone, getToken);
    setTodos((prev) => prev.map((t) => t.id === id ? { ...t, done: newDone } : t));
  };

  const handleDeleteTodo = async (id: string) => {
    await deleteTodo(id, getToken);
    setTodos((prev) => prev.filter((t) => t.id !== id));
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteChat(id, getToken);
      setChats((prev) => {
        const updated = prev.filter((c) => c.id !== id);
        onSelectChat(updated.length > 0 ? updated[0].id : null);
        return updated;
      });
    } catch (err) { console.error(err); }
  };

  const handleEditStart = (chat: Chat) => { setEditingId(chat.id); setEditValue(chat.title); };

  const handleEditSave = async (id: string) => {
    const trimmed = editValue.trim();
    if (!trimmed) return;
    try {
      await updateChatTitle(id, trimmed, getToken);
      setChats((prev) => prev.map((c) => (c.id === id ? { ...c, title: trimmed } : c)));
    } catch (err) { console.error(err); }
    finally { setEditingId(null); }
  };

  return (
    <div className="sidebar">
      <button className="new-chat" onClick={onNewChat}>+ New Chat</button>

      {chats.map((chat) => (
        <div key={chat.id} className={`chat-item ${chat.id === activeChatId ? "active" : ""}`}>
          {editingId === chat.id ? (
            <input className="chat-edit-input" value={editValue} autoFocus
              onChange={(e) => setEditValue(e.target.value)}
              onKeyDown={(e: React.KeyboardEvent<HTMLInputElement>) => {
                if (e.key === "Enter") handleEditSave(chat.id);
                if (e.key === "Escape") setEditingId(null);
              }}
              onBlur={() => handleEditSave(chat.id)} />
          ) : (
            <span className="chat-title" onClick={() => onSelectChat(chat.id)}>{chat.title}</span>
          )}
          <div className="chat-actions">
            {editingId !== chat.id && (
              <button className="edit-btn" onClick={(e) => { e.stopPropagation(); handleEditStart(chat); }}>✎</button>
            )}
            <button className="delete-btn" onClick={(e) => { e.stopPropagation(); handleDelete(chat.id); }}>✕</button>
          </div>
        </div>
      ))}

      <div className="todo-panel">
        <h3 className="todo-heading">📝 Todos</h3>
        <div className="todo-input-row">
          <input className="todo-input" placeholder="Add a task..." value={newTask}
            onChange={(e) => setNewTask(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") handleAddTodo(); }} />
          <button className="todo-add-btn" onClick={handleAddTodo}>+</button>
        </div>
        <div className="todo-list">
          {todos.map((todo) => (
            <div key={todo.id} className="todo-item">
              <input type="checkbox" checked={!!todo.done} onChange={() => handleToggle(todo.id, !!todo.done)} />
              <span className={todo.done ? "todo-done" : ""}>{todo.task}</span>
              <button className="todo-delete-btn" onClick={() => handleDeleteTodo(todo.id)}>✕</button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}