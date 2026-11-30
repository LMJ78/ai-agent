import { useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  BookOpen,
  Brain,
  CalendarClock,
  Flame,
  LoaderCircle,
  Play,
  Target,
  Timer,
  TrendingUp
} from "lucide-react";
import { api } from "../lib/api";
import type { StudyOverview, StudyProfile } from "../types";

type Props = {
  refreshKey: number;
  onOpenChat: (course?: string, sessionId?: number) => void;
  onOpenCourse: (course: string) => void;
  onOpenKnowledge: (course?: string) => void;
  onOpenReview: () => void;
  onStartFocus: () => void;
  notify: (message: string, kind?: "ok" | "error") => void;
};

function todayLabel(): string {
  return new Date().toLocaleDateString("zh-CN", {
    month: "long",
    day: "numeric",
    weekday: "long"
  });
}

function minutesLabel(minutes: number): string {
  if (!minutes) return "0 分钟";
  if (minutes < 60) return `${minutes} 分钟`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest ? `${hours} 小时 ${rest} 分` : `${hours} 小时`;
}

export function StudyHomePage({
  refreshKey,
  onOpenChat,
  onOpenCourse,
  onOpenKnowledge,
  onOpenReview,
  onStartFocus,
  notify
}: Props) {
  const [data, setData] = useState<StudyOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [profileOpen, setProfileOpen] = useState(false);
  const [examDate, setExamDate] = useState("");
  const [examCourse, setExamCourse] = useState("");
  const [goal, setGoal] = useState(120);
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const overview = await api<StudyOverview>("/api/study/overview");
      setData(overview);
      setExamDate(overview.profile.exam_date || "");
      setExamCourse(overview.profile.exam_course || "");
      setGoal(overview.profile.daily_goal_minutes || 120);
      setError("");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "加载学习首页失败");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refreshKey]);

  const weekBars = useMemo(() => {
    const byDate = new Map((data?.focus.by_day || []).map((item) => [item.date, item.minutes]));
    const days = [];
    for (let offset = 6; offset >= 0; offset -= 1) {
      const date = new Date();
      date.setDate(date.getDate() - offset);
      const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(
        date.getDate()
      ).padStart(2, "0")}`;
      days.push({
        key,
        label: date.toLocaleDateString("zh-CN", { weekday: "short" }).replace("周", ""),
        minutes: byDate.get(key) || 0
      });
    }
    const max = Math.max(30, ...days.map((item) => item.minutes));
    return { days, max };
  }, [data]);

  const saveProfile = async () => {
    setSaving(true);
    try {
      const profile = await api<StudyProfile>("/api/study/profile", {
        method: "PUT",
        body: JSON.stringify({
          exam_date: examDate,
          exam_course: examCourse,
          daily_goal_minutes: goal
        })
      });
      setData((current) => (current ? { ...current, profile, exam_days: profile.exam_date ? current.exam_days : null } : current));
      setProfileOpen(false);
      await load();
      notify("学习目标已更新");
    } catch (err: unknown) {
      notify(err instanceof Error ? err.message : "保存失败", "error");
    } finally {
      setSaving(false);
    }
  };

  if (loading && !data) {
    return (
      <div className="study-home">
        <div className="center" style={{ height: 260 }}>
          <LoaderCircle className="spin" size={22} />
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="study-home">
        <div className="card study-error">
          <strong>学习首页加载失败</strong>
          <p>{error || "请稍后再试"}</p>
          <button className="btn primary" onClick={() => void load()}>
            重试
          </button>
        </div>
      </div>
    );
  }

  const { stats, profile, focus, suggestions, courses, recent_sessions: recent } = data;
  const goalPercent = Math.min(100, Math.round((stats.today_focus_minutes / Math.max(1, profile.daily_goal_minutes)) * 100));

  return (
    <div className="study-home">
      <section className="study-hero">
        <div>
          <div className="study-eyebrow">{todayLabel()}</div>
          <h2>今天想推进哪一块？</h2>
          <p>
            {data.exam_days != null && profile.exam_date
              ? `距离「${profile.exam_course || "考试"}」还有 ${data.exam_days} 天。`
              : "设一个考试日期，我帮你把复习节奏排出来。"}
          </p>
          <div className="study-hero-actions">
            <button className="btn primary" onClick={onStartFocus}>
              <Play size={14} /> 开始专注
            </button>
            <button className="btn" onClick={() => void load()}>
              刷新数据
            </button>
            <button className="btn ghost" onClick={() => setProfileOpen((value) => !value)}>
              设置考试目标
            </button>
          </div>
        </div>
        <div className="study-goal-ring" style={{ ["--goal" as string]: `${goalPercent}%` }}>
          <div>
            <strong>{goalPercent}%</strong>
            <span>今日专注</span>
            <small>{minutesLabel(stats.today_focus_minutes)} / {minutesLabel(profile.daily_goal_minutes)}</small>
          </div>
        </div>
      </section>

      {profileOpen && (
        <section className="card study-profile-card">
          <div className="card-head">
            <div>
              <h3>考试与每日目标</h3>
              <p>设置后，首页会按剩余天数调整建议。</p>
            </div>
          </div>
          <div className="study-profile-form">
            <label>
              考试日期
              <input type="date" className="input" value={examDate} onChange={(event) => setExamDate(event.target.value)} />
            </label>
            <label>
              考试科目
              <input
                className="input"
                value={examCourse}
                onChange={(event) => setExamCourse(event.target.value)}
                placeholder="例如：算法设计与分析"
              />
            </label>
            <label>
              每日目标（分钟）
              <input
                className="input"
                type="number"
                min={30}
                max={600}
                value={goal}
                onChange={(event) => setGoal(Number(event.target.value))}
              />
            </label>
            <button className="btn primary" onClick={() => void saveProfile()} disabled={saving}>
              {saving ? <LoaderCircle className="spin" size={14} /> : <Target size={14} />}
              保存目标
            </button>
          </div>
        </section>
      )}

      <section className="study-stat-grid">
        <button className="study-stat-card" onClick={onOpenReview}>
          <span className="study-stat-icon brain"><Brain size={17} /></span>
          <div>
            <strong>{stats.due}</strong>
            <span>今天要复习</span>
          </div>
          <ArrowRight size={15} />
        </button>
        <button className="study-stat-card" onClick={onStartFocus}>
          <span className="study-stat-icon clock"><Timer size={17} /></span>
          <div>
            <strong>{minutesLabel(stats.today_focus_minutes)}</strong>
            <span>今日专注</span>
          </div>
          <ArrowRight size={15} />
        </button>
        <div className="study-stat-card">
          <span className="study-stat-icon flame"><Flame size={17} /></span>
          <div>
            <strong>{stats.streak_days} 天</strong>
            <span>连续学习</span>
          </div>
        </div>
        <button className="study-stat-card" onClick={() => onOpenKnowledge()}>
          <span className="study-stat-icon book"><BookOpen size={17} /></span>
          <div>
            <strong>{stats.documents}</strong>
            <span>份课程资料</span>
          </div>
          <ArrowRight size={15} />
        </button>
      </section>

      <div className="study-main-grid">
        <section className="card study-suggestions">
          <div className="card-head">
            <div>
              <h3>今天建议</h3>
              <p>从最容易开始的一步做起。</p>
            </div>
            <TrendingUp size={18} className="faint" />
          </div>
          <div className="suggestion-list">
            {suggestions.map((item, index) => (
              <button
                className="suggestion-row"
                key={`${item.kind}-${index}`}
                onClick={() => {
                  if (item.kind === "focus") onStartFocus();
                  else if (item.kind === "review") onOpenReview();
                  else if (item.kind === "knowledge") onOpenKnowledge(item.course);
                  else onOpenChat(item.course, item.session_id);
                }}
              >
                <span className={`suggestion-index ${item.kind}`}>{index + 1}</span>
                <span className="suggestion-copy">
                  <strong>{item.title}</strong>
                  <small>{item.body}</small>
                </span>
                <ArrowRight size={15} />
              </button>
            ))}
          </div>
        </section>

        <section className="card study-week">
          <div className="card-head">
            <div>
              <h3>本周专注</h3>
              <p>累计 {minutesLabel(focus.week_minutes)}</p>
            </div>
            <CalendarClock size={18} className="faint" />
          </div>
          <div className="study-week-bars">
            {weekBars.days.map((day) => (
              <div className="study-week-day" key={day.key}>
                <div className="study-week-track">
                  <div
                    className="study-week-fill"
                    style={{ height: `${Math.max(6, (day.minutes / weekBars.max) * 100)}%` }}
                    title={`${day.minutes} 分钟`}
                  />
                </div>
                <span>{day.label}</span>
              </div>
            ))}
          </div>
          <div className="study-week-foot">
            <span>{focus.sessions} 次专注</span>
            <span>{focus.by_course[0]?.course || "还没有记录"}</span>
          </div>
        </section>
      </div>

      <section className="card study-courses">
        <div className="card-head">
          <div>
            <h3>我的课程</h3>
            <p>按科目进入章节工作台。</p>
          </div>
          <button className="btn ghost" onClick={() => onOpenKnowledge()}>
            打开知识库
          </button>
        </div>
        <div className="study-course-grid">
          {courses.map((course) => (
            <button className="study-course-card" key={course.name} onClick={() => onOpenCourse(course.name)}>
              <div className="study-course-top">
                <strong>{course.name}</strong>
                <ArrowRight size={15} />
              </div>
              <div className="study-course-meta">
                <span>{course.documents} 份课件</span>
                <span>{course.reviews} 道错题</span>
                <span>{course.sessions} 次对话</span>
              </div>
            </button>
          ))}
          {courses.length === 0 && <div className="faint">还没有课程资料。</div>}
        </div>
      </section>

      {recent.length > 0 && (
        <section className="card study-recent">
          <div className="card-head">
            <div>
              <h3>继续上次</h3>
              <p>学习会话会自动归到课程下。</p>
            </div>
          </div>
          <div className="study-recent-list">
            {recent.slice(0, 3).map((session) => (
              <button
                className="study-recent-row"
                key={session.id}
                onClick={() => onOpenChat(session.course, session.id)}
              >
                <span>
                  <strong>{session.title || "未命名对话"}</strong>
                  <small>{session.course || "未分类"}</small>
                </span>
                <ArrowRight size={15} />
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
