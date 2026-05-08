import { useEffect, useState } from "react";
import { useAuth, useUser, SignIn } from "@clerk/clerk-react";
import Sidebar from "./components/Sidebar";
import Navbar from "./components/Navbar";
import Home from "./pages/Home";
import "./App.css";
import { createChat, getChats } from "./lib/api";

type Message = { id: string; role: "user" | "assistant"; content: string; };
type Chat = { id: string; title: string; messages: Message[]; };


function App() {
  const { isSignedIn, isLoaded, getToken } = useAuth();
  const { user } = useUser();
  const [chats, setChats] = useState<Chat[]>([]);
  const [activeChatId, setActiveChatId] = useState<string | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);  
  const [todoRefreshKey, setTodoRefreshKey] = useState(0);

  useEffect(() => {
    if (!isSignedIn) return;
    getChats(getToken).then(async (data) => {
      if (!Array.isArray(data)) return;
      const formatted = data.map((chat: any) => ({ ...chat, messages: [] }));
      if (formatted.length === 0) {
        const newChat = await createChat(getToken);
        const first = { id: newChat.id, title: "New Chat", messages: [] };
        setChats([first]);
        setActiveChatId(first.id);
      } else {
        setChats(formatted);
        setActiveChatId(formatted[0].id);
      }
    });
  }, [isSignedIn]);

  const handleNewChat = async () => {
    const data = await createChat(getToken);
    const newChat: Chat = { id: data.id, title: "New Chat", messages: [] };
    setChats((prev) => [newChat, ...prev]);
    setActiveChatId(newChat.id);
    setSidebarOpen(false);  // 👈 close sidebar after new chat
  };

  if (!isLoaded) return <div className="loading">Loading...</div>;

  if (!isSignedIn) {
    return (
      <div className="auth-screen">
        <SignIn routing="hash" />
      </div>
    );
  }

  const userName =
    user?.firstName ||
    user?.emailAddresses[0]?.emailAddress?.split("@")[0] ||
    "User";

  return (
    <div className="div1">
      {/* overlay — clicking outside closes sidebar on mobile */}
      {sidebarOpen && (
        <div className="sidebar-overlay" onClick={() => setSidebarOpen(false)} />
      )}

      <div className={`sidebar-wrapper ${sidebarOpen ? "open" : ""}`}>
        <Sidebar
          chats={chats}
          activeChatId={activeChatId}
          onSelectChat={(id) => {
            setActiveChatId(id);
            setSidebarOpen(false);  
          }}
          onNewChat={handleNewChat}
          setChats={setChats}
          getToken={getToken}
          todoRefreshKey={todoRefreshKey}
        />
      </div>

      <div className="div2">
        <Navbar onMenuClick={() => setSidebarOpen((prev) => !prev)} />
        <div className="div3">
         <Home
  chats={chats}
  activeChatId={activeChatId}
  setChats={setChats}
  userName={userName}
  getToken={getToken}
  onTodoCreated={() => setTodoRefreshKey((k) => k + 1)}
/>
        </div>
      </div>
    </div>
  );
}

export default App;