import { UserButton } from "@clerk/clerk-react";
import "./Navbar.css";

type Props = {
  onMenuClick: () => void;
};

export default function Navbar({ onMenuClick }: Props) {
  return (
    <nav className="navbar">
      <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
        {/* hamburger — only visible on mobile */}
        <button className="hamburger" onClick={onMenuClick}>
          <span /><span /><span />
        </button>
        <span className="navbar-title">AI Chat</span>
      </div>
      <UserButton afterSignOutUrl="/" />
    </nav>
  );
}