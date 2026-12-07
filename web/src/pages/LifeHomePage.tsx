import { useEffect, useState } from "react";
import {
  ArrowRight,
  CalendarDays,
  Check,
  ChevronRight,
  Clock3,
  Coffee,
  Flame,
  ListTodo,
  LoaderCircle,
  MapPin,
  MessageCircle,
  Newspaper,
  RefreshCw,
  Sparkles
} from "lucide-react";
import { ApiError, api } from "../lib/api";
import type { LifeOverview } from "../types";

type Props = {
  refreshKey: number;
  onOpenChat: (sessionId?: number) => void;
  onOpenCalendar: () => void;
  onOpenHabits: () => void;
  onOpenNews: () => void;
  notify: (text: string, kind?: "ok" | "error") => void;
};

function clock(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit" });
}

function dueLabel(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleString("zh-CN", {
    month: "numeric",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  });
}

export function LifeHomePage({
  refreshKey,
  onOpenChat,
  onOpenCalendar,
  onOpenHabits,
  onOpenNews,
  notify
}: Props) {
  const [data, setData] = useState<LifeOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const next = await api<LifeOverview>("/api/life/overview");
      setData(next);
    } catch (err: unknown) {
      setError(err instanceof ApiError ? err.message : "生活首页加载失败，请稍后再试");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refreshKey]);

  const toggleHabit = async (id: number) => {
    setBusy(`habit-${id}`);
    try {
      await api(`/api/habits/${id}/toggle`, { method: "POST" });
      await load();
    } catch (err: unknown) {
      notify(err instanceof ApiError ? err.message : "打卡失败", "error");
    } finally {
      setBusy("");
    }
  };

  const finishTodo = async (id: number) => {
    setBusy(`todo-${id}`);
    try {
      await api(`/api/todos/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ done: true })
      });
      notify("待办已完成");
      await load();
    } catch (err: unknown) {
      notify(err instanceof ApiError ? err.message : "更新待办失败", "error");
    } finally {
      setBusy("");
    }
  };

  if (loading && !data) {
    return (
      <div className="center" style={{ height: 300 }}>
        <LoaderCircle className="spin" size={20} />
      </div>
    );
  }

  if (error && !data) {
    return (
      <div className="page">
        <div className="empty-state">
          <Coffee size={30} />
          <strong>生活首页没加载出来</strong>
          <span>{error}</span>
          <button className="btn ghost" onClick={() => void load()}>
            <RefreshCw size={14} /> 再试一次
          </button>
        </div>
      </div>
    );
  }

  if (!data) return null;

  const nextEvent = data.events[0];
  const doneHabits = data.habits.items.filter((item) => item.done_today).length;

  return (
    <div className="page life-home">
      <section className="life-hero">
        <div className="life-hero-copy">
          <div className="life-eyebrow">
            <Coffee size={14} />
            {data.date} · {data.weekday}
          </div>
          <h2>
            {data.greeting}，今天过得怎么样？
          </h2>
          <p>
            {data.suggestion || "不用把今天塞满，先看看已经有什么，再决定下一步。"}
          </p>
          <div className="life-hero-actions">
            <button className="btn primary" onClick={() => onOpenChat()}>
              <MessageCircle size={14} /> 聊两句
            </button>
            <button className="btn ghost" onClick={onOpenCalendar}>
              <CalendarDays size={14} /> 看日程
            </button>
            <button className="btn ghost" onClick={onOpenHabits}>
              <Flame size={14} /> 去打卡
            </button>
          </div>
        </div>
        <div className="life-hero-stats">
          <div>
            <strong>{data.stats.events}</strong>
            <span>今日日程</span>
          </div>
          <div>
            <strong>{data.stats.todos}</strong>
            <span>待办</span>
          </div>
          <div>
            <strong>
              {doneHabits}/{data.stats.habits_total}
            </strong>
            <span>习惯</span>
          </div>
          <div>
            <strong>{data.stats.news}</strong>
            <span>新闻</span>
          </div>
        </div>
      </section>

      <div className="life-grid">
        <section className="card life-card life-events">
          <div className="card-head">
            <div>
              <h3>
                <Clock3 size={16} /> 今天的日程
              </h3>
              <p>{nextEvent ? `下一件：${nextEvent.title}` : "今天没有安排，留点空白也很好"}</p>
            </div>
            <button className="btn ghost btn-sm" onClick={onOpenCalendar}>
              全部 <ArrowRight size={13} />
            </button>
          </div>
          {data.events.length === 0 ? (
            <div className="life-empty">
              <CalendarDays size={22} />
              <span>今天没有日程。想加一条就去日程页。</span>
            </div>
          ) : (
            <div className="life-timeline">
              {data.events.map((event) => (
                <div className="life-timeline-row" key={`${event.id}-${event.start_at}`}>
                  <div className="life-time">
                    <strong>{clock(event.start_at)}</strong>
                    <span>{clock(event.end_at)}</span>
                  </div>
                  <div className="life-timeline-main">
                    <strong>{event.title}</strong>
                    <span>
                      {event.location && (
                        <>
                          <MapPin size={11} /> {event.location}
                        </>
                      )}
                      {event.recurrence === "weekly" && <em>每周</em>}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="card life-card life-todos">
          <div className="card-head">
            <div>
              <h3>
                <ListTodo size={16} /> 今天要做
              </h3>
              <p>{data.todos.length ? `${data.todos.length} 件待办` : "没有待办，轻松一点"}</p>
            </div>
          </div>
          {data.todos.length === 0 ? (
            <div className="life-empty">
              <Check size={22} />
              <span>今天没有到期的待办。</span>
            </div>
          ) : (
            <div className="life-check-list">
              {data.todos.map((todo) => (
                <button
                  className="life-check-row"
                  key={todo.id}
                  disabled={busy === `todo-${todo.id}`}
                  onClick={() => void finishTodo(todo.id)}
                >
                  <span className={`life-check-box ${busy === `todo-${todo.id}` ? "busy" : ""}`} />
                  <span className="life-check-main">
                    <strong>{todo.title}</strong>
                    <span className={todo.overdue ? "overdue" : ""}>
                      {todo.overdue ? "已过期 · " : ""}
                      {dueLabel(todo.due_at)}
                    </span>
                  </span>
                  <ChevronRight size={14} />
                </button>
              ))}
            </div>
          )}
        </section>

        <section className="card life-card life-habits">
          <div className="card-head">
            <div>
              <h3>
                <Flame size={16} /> 今日习惯
              </h3>
              <p>
                {data.habits.total
                  ? `${doneHabits}/${data.habits.total} 已完成`
                  : "还没有习惯，去添加一个"}
              </p>
            </div>
            <button className="btn ghost btn-sm" onClick={onOpenHabits}>
              管理 <ArrowRight size={13} />
            </button>
          </div>
          {data.habits.total === 0 ? (
            <div className="life-empty">
              <Sparkles size={22} />
              <span>从一个小习惯开始，比如每天喝水。</span>
            </div>
          ) : (
            <div className="life-habit-list">
              {data.habits.items.map((habit) => (
                <button
                  key={habit.id}
                  className={`life-habit ${habit.done_today ? "done" : ""}`}
                  disabled={busy === `habit-${habit.id}`}
                  onClick={() => void toggleHabit(habit.id)}
                >
                  <span className="life-habit-icon">{habit.icon}</span>
                  <span className="life-habit-name">{habit.name}</span>
                  <span className="life-habit-streak">
                    {habit.done_today ? <Check size={13} /> : `${habit.streak} 天`}
                  </span>
                </button>
              ))}
            </div>
          )}
        </section>

        <section className="card life-card life-news">
          <div className="card-head">
            <div>
              <h3>
                <Newspaper size={16} /> 今天值得看
              </h3>
              <p>从每日新闻里挑的几条</p>
            </div>
            <button className="btn ghost btn-sm" onClick={onOpenNews}>
              更多 <ArrowRight size={13} />
            </button>
          </div>
          {data.news.length === 0 ? (
            <div className="life-empty">
              <Newspaper size={22} />
              <span>新闻还在整理，去每日新闻页看看。</span>
            </div>
          ) : (
            <div className="life-news-list">
              {data.news.map((item) => (
                <a
                  className="life-news-row"
                  key={item.id}
                  href={item.url}
                  target="_blank"
                  rel="noreferrer"
                >
                  <span className="life-news-category">{item.category}</span>
                  <strong>{item.title}</strong>
                  <span className="life-news-source">{item.source}</span>
                </a>
              ))}
            </div>
          )}
        </section>
      </div>

      <section className="life-recent">
        <div className="life-recent-head">
          <h3>最近聊过</h3>
          <button className="text-link" onClick={() => onOpenChat()}>
            开个新对话 <ArrowRight size={13} />
          </button>
        </div>
        {data.sessions.length === 0 ? (
          <p className="faint">还没有生活模式的对话。聊聊今天发生了什么吧。</p>
        ) : (
          <div className="life-session-list">
            {data.sessions.map((session) => (
              <button
                key={session.id}
                className="life-session"
                onClick={() => onOpenChat(session.id)}
              >
                <MessageCircle size={14} />
                <span>{session.title || "未命名对话"}</span>
                <em>{session.message_count} 条</em>
              </button>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
