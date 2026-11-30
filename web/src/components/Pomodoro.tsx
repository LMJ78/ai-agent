import { useEffect, useMemo, useRef, useState } from "react";
import { Coffee, Pause, Play, RotateCcw, Timer, X } from "lucide-react";
import { api } from "../lib/api";
import type { CourseSummary, FocusSession, FocusStats } from "../types";

type Props = {
  mode: "study" | "life";
  courses: CourseSummary[];
  defaultCourse: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onRecorded: () => void;
  notify: (message: string, kind?: "ok" | "error") => void;
};

type StoredTimer = {
  sessionId: number;
  endAt: number | null;
  remainingMs: number;
  pausedMs: number;
  pausedAt: number | null;
  paused: boolean;
  task: string;
  course: string;
  plannedMinutes: number;
};

const STORAGE_KEY = "ai_agent_focus_timer";
const DURATIONS = [25, 45, 60];

function format(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

function beep(): void {
  try {
    const AudioContextClass = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const context = new AudioContextClass();
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.connect(gain);
    gain.connect(context.destination);
    oscillator.frequency.value = 880;
    gain.gain.setValueAtTime(0.08, context.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + 0.6);
    oscillator.start();
    oscillator.stop(context.currentTime + 0.6);
  } catch {
    // 浏览器不支持音频时静默失败
  }
}

function readStored(): StoredTimer | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as StoredTimer) : null;
  } catch {
    return null;
  }
}

export function Pomodoro({
  mode,
  courses,
  defaultCourse,
  open,
  onOpenChange,
  onRecorded,
  notify
}: Props) {
  const [duration, setDuration] = useState(25);
  const [task, setTask] = useState("");
  const [course, setCourse] = useState(defaultCourse);
  const [timer, setTimer] = useState<StoredTimer | null>(() => readStored());
  const [remaining, setRemaining] = useState(25 * 60_000);
  const [stats, setStats] = useState<FocusStats | null>(null);
  const [starting, setStarting] = useState(false);
  const finishRef = useRef<(completed: boolean) => Promise<void>>(async () => {});
  const finishingRef = useRef(false);

  const running = Boolean(timer && !timer.paused);

  const loadStats = async () => {
    try {
      setStats(await api<FocusStats>("/api/focus/stats?days=1"));
    } catch {
      // 统计失败不影响计时
    }
  };

  useEffect(() => {
    void loadStats();
  }, []);

  useEffect(() => {
    if (open) void loadStats();
  }, [open]);

  useEffect(() => {
    if (!timer) {
      setRemaining(duration * 60_000);
      return;
    }
    if (timer.paused) {
      setRemaining(timer.remainingMs);
      return;
    }
    if (!timer.endAt) return;
    setRemaining(Math.max(0, timer.endAt - Date.now()));
  }, [timer, duration]);

  useEffect(() => {
    if (!timer?.endAt || timer.paused) return;
    const tick = () => {
      const left = Math.max(0, timer.endAt! - Date.now());
      setRemaining(left);
      if (left <= 0) void finishRef.current(true);
    };
    tick();
    const id = window.setInterval(tick, 250);
    return () => window.clearInterval(id);
  }, [timer?.endAt, timer?.paused]);

  const persist = (value: StoredTimer | null) => {
    setTimer(value);
    if (value) localStorage.setItem(STORAGE_KEY, JSON.stringify(value));
    else localStorage.removeItem(STORAGE_KEY);
  };

  const start = async () => {
    setStarting(true);
    try {
      const row = await api<FocusSession>("/api/focus/sessions", {
        method: "POST",
        body: JSON.stringify({
          task: task.trim() || "专注学习",
          course: course || defaultCourse,
          planned_minutes: duration
        })
      });
      const next: StoredTimer = {
        sessionId: row.id,
        endAt: Date.now() + duration * 60_000,
        remainingMs: duration * 60_000,
        pausedMs: 0,
        pausedAt: null,
        paused: false,
        task: row.task,
        course: row.course,
        plannedMinutes: duration
      };
      finishingRef.current = false;
      persist(next);
      setRemaining(duration * 60_000);
      if ("Notification" in window && Notification.permission === "default") {
        void Notification.requestPermission();
      }
      notify("番茄钟开始，先只做这一件事");
    } catch (err: unknown) {
      notify(err instanceof Error ? err.message : "无法开始专注", "error");
    } finally {
      setStarting(false);
    }
  };

  const pause = () => {
    if (!timer || timer.paused) return;
    const left = Math.max(0, (timer.endAt || Date.now()) - Date.now());
    persist({ ...timer, paused: true, remainingMs: left, endAt: null, pausedAt: Date.now() });
  };

  const resume = () => {
    if (!timer?.paused) return;
    persist({
      ...timer,
      paused: false,
      endAt: Date.now() + timer.remainingMs,
      pausedMs: timer.pausedMs + (Date.now() - (timer.pausedAt || Date.now())),
      pausedAt: null
    });
  };

  const reset = async () => {
    if (timer) await finishRef.current(false);
    persist(null);
    setRemaining(duration * 60_000);
  };

  const finish = async (completed: boolean) => {
    const current = timer;
    if (!current || finishingRef.current) return;
    finishingRef.current = true;
    persist(null);
    setRemaining(duration * 60_000);
    try {
      // 暂停时间不计入 actual_minutes。
      const pausedNow = current.pausedAt ? Date.now() - current.pausedAt : 0;
      const endedAt = new Date(Date.now() - current.pausedMs - pausedNow).toISOString();
      await api(`/api/focus/sessions/${current.sessionId}`, {
        method: "PATCH",
        body: JSON.stringify({ ended_at: endedAt, completed })
      });
      if (completed) {
        beep();
        notify(`完成 ${current.plannedMinutes} 分钟专注，休息一下`);
        if ("Notification" in window && Notification.permission === "granted") {
          new Notification("番茄钟完成", {
            body: `${current.task} · ${current.plannedMinutes} 分钟`,
            tag: "ai-agent-pomodoro"
          });
        }
        onRecorded();
        await loadStats();
      }
    } catch (err: unknown) {
      notify(err instanceof Error ? err.message : "保存专注记录失败", "error");
    } finally {
      finishingRef.current = false;
    }
  };
  finishRef.current = finish;

  useEffect(() => {
    // 刷新页面后恢复；已经到点的记录补一次完成。
    const stored = readStored();
    if (!stored) return;
    if (!stored.paused && stored.endAt && stored.endAt <= Date.now()) {
      localStorage.removeItem(STORAGE_KEY);
      const pausedNow = stored.pausedAt ? Date.now() - stored.pausedAt : 0;
      void api(`/api/focus/sessions/${stored.sessionId}`, {
        method: "PATCH",
        body: JSON.stringify({
          ended_at: new Date(Date.now() - stored.pausedMs - pausedNow).toISOString(),
          completed: true
        })
      })
        .then(() => {
          onRecorded();
          void loadStats();
        })
        .catch(() => undefined);
    }
  }, []);

  const active = timer;
  const progress = active
    ? Math.max(0, Math.min(100, (remaining / Math.max(1, active.plannedMinutes * 60_000)) * 100))
    : 100;
  const display = active ? format(remaining) : format(duration * 60_000);
  const coursesOptions = useMemo(() => {
    const names = courses.map((item) => item.name);
    if (defaultCourse && !names.includes(defaultCourse)) names.unshift(defaultCourse);
    return names;
  }, [courses, defaultCourse]);

  if (mode === "life") return null;

  if (!open) {
    return (
      <button
        className={`pomodoro-fab ${running ? "running" : ""}`}
        onClick={() => onOpenChange(true)}
        title="番茄钟"
      >
        <Timer size={16} />
        <span>{running ? display : "专注"}</span>
      </button>
    );
  }

  return (
    <section className="pomodoro-panel" aria-label="番茄钟">
      <header className="pomodoro-head">
        <div>
          <strong>番茄钟</strong>
          <span>{active ? (active.paused ? "已暂停" : "专注中") : "25 分钟，只做一件事"}</span>
        </div>
        <button className="icon-btn" onClick={() => onOpenChange(false)} title="收起">
          <X size={16} />
        </button>
      </header>

      <div className="pomodoro-ring" style={{ ["--progress" as string]: `${progress}%` }}>
        <div>
          <strong>{display}</strong>
          <span>{active ? active.task : "准备好了就开始"}</span>
        </div>
      </div>

      {!active ? (
        <>
          <div className="pomodoro-durations">
            {DURATIONS.map((minutes) => (
              <button
                key={minutes}
                className={`chip ${duration === minutes ? "active" : ""}`}
                onClick={() => setDuration(minutes)}
              >
                {minutes} 分钟
              </button>
            ))}
          </div>
          <label className="pomodoro-field">
            这次要完成什么
            <input
              className="input"
              value={task}
              onChange={(event) => setTask(event.target.value)}
              placeholder="例如：复习动态规划错题"
              maxLength={120}
            />
          </label>
          <label className="pomodoro-field">
            课程
            <select className="input" value={course} onChange={(event) => setCourse(event.target.value)}>
              {coursesOptions.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
          </label>
          <button className="btn primary pomodoro-start" onClick={() => void start()} disabled={starting}>
            <Play size={15} /> {starting ? "正在开始…" : "开始专注"}
          </button>
        </>
      ) : (
        <div className="pomodoro-actions">
          {active.paused ? (
            <button className="btn primary" onClick={resume}>
              <Play size={14} /> 继续
            </button>
          ) : (
            <button className="btn" onClick={pause}>
              <Pause size={14} /> 暂停
            </button>
          )}
          <button className="btn" onClick={() => void reset()}>
            <RotateCcw size={14} /> 放弃
          </button>
          <button className="btn primary" onClick={() => void finishRef.current(true)}>
            <Coffee size={14} /> 提前完成
          </button>
        </div>
      )}

      {stats && (
        <div className="pomodoro-stats">
          今天已专注 <strong>{stats.today_minutes}</strong> 分钟 · 连续 {stats.streak_days} 天
        </div>
      )}
    </section>
  );
}
