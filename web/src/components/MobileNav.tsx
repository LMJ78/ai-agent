import { BookOpen, CalendarDays, Home, LayoutGrid, MessageCircle, Timer } from "lucide-react";
import type { PageKey } from "./Sidebar";

type Props = {
  mode: "study" | "life";
  page: PageKey;
  onNavigate: (page: PageKey) => void;
};

export function MobileNav({ mode, page, onNavigate }: Props) {
  const items: { key: PageKey; label: string; icon: typeof Home }[] =
    mode === "study"
      ? [
          { key: "home", label: "首页", icon: Home },
          { key: "chat", label: "聊天", icon: MessageCircle },
          { key: "review", label: "错题", icon: LayoutGrid },
          { key: "knowledge", label: "资料", icon: BookOpen }
        ]
      : [
          { key: "home", label: "首页", icon: Home },
          { key: "chat", label: "聊天", icon: MessageCircle },
          { key: "calendar", label: "日程", icon: CalendarDays },
          { key: "habits", label: "习惯", icon: Timer }
        ];

  return (
    <nav className="mobile-nav" aria-label="主导航">
      {items.map(({ key, label, icon: Icon }) => (
        <button
          key={key}
          className={page === key ? "active" : ""}
          onClick={() => onNavigate(key)}
          aria-current={page === key ? "page" : undefined}
        >
          <Icon size={19} />
          <span>{label}</span>
        </button>
      ))}
    </nav>
  );
}
