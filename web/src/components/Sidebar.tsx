import { useMemo, useState } from "react";
import {
  Bell,
  BookOpen,
  Brain,
  CalendarDays,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Coffee,
  GraduationCap,
  Layers3,
  LayoutDashboard,
  Library,
  ListChecks,
  LogOut,
  MessageSquare,
  Newspaper,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Search,
  Settings,
  Trash2,
  X
} from "lucide-react";
import type { ChatSession, User } from "../types";
import { LifeTodoCard } from "./LifeTodoCard";

export type PageKey =
  | "home"
  | "course"
  | "chat"
  | "review"
  | "knowledge"
  | "questions"
  | "news"
  | "calendar"
  | "habits"
  | "settings"
  | "notifications";

type Props = {
  user: User;
  sessions: ChatSession[];
  activeSessionId: number | null;
  activePage: PageKey;
  mode: "study" | "life";
  unreadNotifications: number;
  reviewDue: number;
  open: boolean;
  collapsed: boolean;
  onToggleCollapse: () => void;
  onClose: () => void;
  onSelectSession: (session: ChatSession) => void;
  onDeleteSession: (session: ChatSession) => void;
  onNewChat: () => void;
  onPage: (page: PageKey) => void;
  onModeChange: (mode: "study" | "life") => void;
  onLogout: () => void;
};

const STUDY_PAGES: { key: PageKey; label: string; icon: typeof MessageSquare }[] = [
  { key: "home", label: "学习首页", icon: LayoutDashboard },
  { key: "course", label: "课程", icon: Layers3 },
  { key: "chat", label: "聊天", icon: MessageSquare },
  { key: "review", label: "错题本", icon: Brain },
  { key: "knowledge", label: "知识库", icon: Library },
  { key: "questions", label: "题库", icon: BookOpen },
  { key: "notifications", label: "通知", icon: Bell }
];

const LIFE_PAGES: { key: PageKey; label: string; icon: typeof MessageSquare }[] = [
  { key: "home", label: "生活首页", icon: LayoutDashboard },
  { key: "chat", label: "聊天", icon: MessageSquare },
  { key: "calendar", label: "日程", icon: CalendarDays },
  { key: "habits", label: "习惯", icon: ListChecks },
  { key: "news", label: "每日新闻", icon: Newspaper },
  { key: "notifications", label: "通知", icon: Bell }
];

function formatSessionDate(iso: string): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const now = new Date();
  const sameDay = date.toDateString() === now.toDateString();
  if (sameDay) return "今天";
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (date.toDateString() === yesterday.toDateString()) return "昨天";
  return `${date.getMonth() + 1}月${date.getDate()}日`;
}

export function Sidebar({
  user,
  sessions,
  activeSessionId,
  activePage,
  mode,
  unreadNotifications,
  reviewDue,
  open,
  collapsed,
  onToggleCollapse,
  onClose,
  onSelectSession,
  onDeleteSession,
  onNewChat,
  onPage,
  onModeChange,
  onLogout
}: Props) {
  const [query, setQuery] = useState("");
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});
  const [accountOpen, setAccountOpen] = useState(false);

  const groups = useMemo(() => {
    const map = new Map<string, ChatSession[]>();
    const keyword = query.trim().toLowerCase();
    for (const session of sessions) {
      if (
        keyword &&
        !session.title.toLowerCase().includes(keyword) &&
        !session.course.toLowerCase().includes(keyword)
      ) {
        continue;
      }
      const course = session.course || "未分类";
      const list = map.get(course) || [];
      list.push(session);
      map.set(course, list);
    }
    return Array.from(map.entries()).sort((a, b) => {
      if (a[0] === "未分类") return 1;
      if (b[0] === "未分类") return -1;
      return b[1].length - a[1].length;
    });
  }, [sessions, query]);

  const initial = (user.display_name || user.username || "?").slice(0, 1).toUpperCase();

  return (
    <aside className={`sidebar ${open ? "open" : ""} ${collapsed ? "collapsed" : ""}`}>
      <div className="sidebar-head">
        <div className="brand">
          <div className="brand-mark">伴</div>
          <div className="brand-copy">
            <div className="brand-name">伴学</div>
            <div className="brand-sub">{mode === "study" ? "学习模式" : "生活模式"}</div>
          </div>
          <button
            className="icon-btn sidebar-collapse"
            onClick={onToggleCollapse}
            title={collapsed ? "展开侧边栏" : "收起侧边栏"}
            aria-label={collapsed ? "展开侧边栏" : "收起侧边栏"}
          >
            {collapsed ? <PanelLeftOpen size={16} /> : <PanelLeftClose size={16} />}
          </button>
          <button className="icon-btn sidebar-close" onClick={onClose} aria-label="关闭侧边栏">
            <X size={16} />
          </button>
        </div>

        <div className={`sidebar-mode-switch ${collapsed ? "compact" : ""}`} role="tablist" aria-label="切换模式">
          <button
            role="tab"
            aria-selected={mode === "study"}
            className={mode === "study" ? "active" : ""}
            onClick={() => onModeChange("study")}
            title="学习模式"
          >
            <GraduationCap size={14} />
            <span className="nav-label">学习</span>
          </button>
          <button
            role="tab"
            aria-selected={mode === "life"}
            className={mode === "life" ? "active" : ""}
            onClick={() => onModeChange("life")}
            title="生活模式"
          >
            <Coffee size={14} />
            <span className="nav-label">生活</span>
          </button>
        </div>

        <button className="new-chat" onClick={onNewChat} title="新建对话">
          <Plus size={16} /> <span className="nav-label">新建对话</span>
        </button>

        <label className="search-box">
          <Search size={14} />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="搜索会话"
          />
        </label>
      </div>

      <div className="session-groups">
        {groups.length === 0 && (
          <div className="faint" style={{ fontSize: 12, padding: "18px 10px", lineHeight: 1.7 }}>
            还没有会话。点「新建对话」开始，第一条消息会自动成为标题。
          </div>
        )}
        {groups.map(([course, items]) => {
          const isCollapsed = collapsedGroups[course];
          return (
            <div className="course-group" key={course}>
              <button
                className="course-head"
                onClick={() =>
                  setCollapsedGroups((prev) => ({ ...prev, [course]: !prev[course] }))
                }
              >
                {isCollapsed ? <ChevronRight size={13} /> : <ChevronDown size={13} />}
                <GraduationCap size={13} />
                <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  {course}
                </span>
                <span className="count">{items.length}</span>
              </button>
              {!isCollapsed && (
                <div className="session-list">
                  {items.map((session) => (
                    <div
                      className={`session-row ${session.id === activeSessionId ? "active" : ""}`}
                      key={session.id}
                    >
                      <button
                        className={`session-item ${session.id === activeSessionId ? "active" : ""}`}
                        onClick={() => {
                          onSelectSession(session);
                          onClose();
                        }}
                        title={session.title}
                      >
                        {session.title || "未命名对话"}
                        <div className="session-date">
                          {formatSessionDate(session.updated_at)} · {session.message_count} 条
                        </div>
                      </button>
                      <button
                        className="session-delete"
                        onClick={() => onDeleteSession(session)}
                        title="删除这条历史"
                        aria-label={`删除 ${session.title || "未命名对话"}`}
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {mode === "life" && <LifeTodoCard />}

      <nav className="sidebar-nav">
        {(mode === "life" ? LIFE_PAGES : STUDY_PAGES).map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.key}
              className={`nav-item ${activePage === item.key ? "active" : ""}`}
              onClick={() => {
                onPage(item.key);
                onClose();
              }}
              title={collapsed ? item.label : undefined}
            >
              <Icon size={15} /> <span className="nav-label">{item.label}</span>
              {item.key === "notifications" && unreadNotifications > 0 && (
                <span className="nav-badge">{unreadNotifications > 99 ? "99+" : unreadNotifications}</span>
              )}
              {item.key === "review" && reviewDue > 0 && (
                <span className="nav-badge">{reviewDue > 99 ? "99+" : reviewDue}</span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="account-area">
        {accountOpen && (
          <div className="account-menu" role="menu">
            <div className="account-menu-head">
              <strong>{user.display_name || user.username}</strong>
              <span>@{user.username}</span>
            </div>
            <button
              role="menuitem"
              onClick={() => {
                setAccountOpen(false);
                onPage("settings");
                onClose();
              }}
            >
              <Settings size={15} />
              设置与用量
            </button>
            <button
              role="menuitem"
              className="danger"
              onClick={() => {
                setAccountOpen(false);
                onLogout();
              }}
            >
              <LogOut size={15} />
              退出登录
            </button>
          </div>
        )}
        <button
          className={`account-trigger ${accountOpen ? "open" : ""}`}
          onClick={() => setAccountOpen((value) => !value)}
          title="账号与设置"
          aria-expanded={accountOpen}
        >
          <div className="avatar">{initial}</div>
          <div className="user-meta">
            <div className="user-name">{user.display_name || user.username}</div>
            <div className="user-role">@{user.username}</div>
          </div>
          <ChevronUp size={14} className="account-chevron" />
        </button>
      </div>
    </aside>
  );
}
