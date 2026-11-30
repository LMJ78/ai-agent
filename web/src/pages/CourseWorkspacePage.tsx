import { useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  BookOpen,
  Brain,
  ChevronDown,
  FileText,
  LoaderCircle,
  MessageSquare,
  Target
} from "lucide-react";
import { api } from "../lib/api";
import type { CourseSummary, StudyWorkspace } from "../types";

type Props = {
  course: string;
  courses: CourseSummary[];
  onCourseChange: (course: string) => void;
  onOpenKnowledge: (course: string, chapter?: string) => void;
  onOpenReview: (course: string) => void;
  onOpenChat: (course?: string, sessionId?: number) => void;
  onBackHome: () => void;
};

export function CourseWorkspacePage({
  course,
  courses,
  onCourseChange,
  onOpenKnowledge,
  onOpenReview,
  onOpenChat,
  onBackHome
}: Props) {
  const [data, setData] = useState<StudyWorkspace | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [openChapters, setOpenChapters] = useState<Record<string, boolean>>({});

  const load = async () => {
    setLoading(true);
    try {
      const query = course ? `?course=${encodeURIComponent(course)}` : "";
      const workspace = await api<StudyWorkspace>(`/api/study/workspace${query}`);
      setData(workspace);
      setError("");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "加载课程工作台失败");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [course]);

  const courseOptions = useMemo(() => {
    const names = courses.map((item) => item.name);
    if (course && !names.includes(course)) names.unshift(course);
    return names;
  }, [courses, course]);

  if (loading && !data) {
    return (
      <div className="course-workspace">
        <div className="center" style={{ height: 260 }}>
          <LoaderCircle className="spin" size={22} />
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="course-workspace">
        <div className="card study-error">
          <strong>课程工作台加载失败</strong>
          <p>{error || "请稍后再试"}</p>
          <button className="btn primary" onClick={() => void load()}>
            重试
          </button>
        </div>
      </div>
    );
  }

  const { stats, chapters, recent_sessions: recent } = data;
  const currentCourse = course || "全部课程";

  return (
    <div className="course-workspace">
      <section className="workspace-head">
        <div>
          <button className="btn ghost workspace-back" onClick={onBackHome}>
            学习首页
          </button>
          <h2>{currentCourse}</h2>
          <p>按章节看课件、错题和对话，把一章真正过完。</p>
        </div>
        <div className="workspace-course-pick">
          <label>
            课程
            <select className="input" value={course} onChange={(event) => onCourseChange(event.target.value)}>
              {courseOptions.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
          </label>
          <button className="btn" onClick={() => void load()}>
            刷新
          </button>
        </div>
      </section>

      <section className="workspace-stats">
        <div>
          <BookOpen size={16} />
          <strong>{stats.documents}</strong>
          <span>份课件</span>
        </div>
        <div>
          <Brain size={16} />
          <strong>{stats.reviews}</strong>
          <span>道错题</span>
        </div>
        <div>
          <Target size={16} />
          <strong>{stats.due}</strong>
          <span>今天到期</span>
        </div>
        <div>
          <MessageSquare size={16} />
          <strong>{stats.questions}</strong>
          <span>道录题</span>
        </div>
        <div className="workspace-mastery">
          <strong>{stats.reviews ? `${stats.mastery}%` : "—"}</strong>
          <span>整体掌握度</span>
          <div className="workspace-mastery-track">
            <div style={{ width: `${stats.mastery}%` }} />
          </div>
        </div>
      </section>

      <div className="workspace-main">
        <section className="workspace-chapters">
          <div className="card-head">
            <div>
              <h3>章节</h3>
              <p>从最薄弱的一章开始也可以。</p>
            </div>
          </div>
          {chapters.length === 0 ? (
            <div className="card faint">这个课程还没有章节资料。先去知识库上传课件。</div>
          ) : (
            chapters.map((chapter) => {
              const isOpen = !!openChapters[chapter.chapter];
              return (
                <section className={`chapter-card ${isOpen ? "open" : ""}`} key={chapter.chapter}>
                  <button
                    className="chapter-head"
                    onClick={() => setOpenChapters((prev) => ({ ...prev, [chapter.chapter]: !prev[chapter.chapter] }))}
                  >
                    <ChevronDown size={16} className={isOpen ? "rotated" : ""} />
                    <div className="chapter-title">
                      <strong>{chapter.chapter}</strong>
                      <span>
                        {chapter.document_count} 份课件 · {chapter.review_total} 道错题
                        {chapter.review_due > 0 ? ` · ${chapter.review_due} 道到期` : ""}
                      </span>
                    </div>
                    <div className="chapter-mastery">
                      <strong>{chapter.review_total ? `${chapter.mastery}%` : "—"}</strong>
                      <div className="workspace-mastery-track">
                        <div style={{ width: `${chapter.review_total ? chapter.mastery : 0}%` }} />
                      </div>
                    </div>
                  </button>

                  {isOpen && (
                    <div className="chapter-body">
                      <div className="chapter-actions">
                        <button className="btn" onClick={() => onOpenKnowledge(course, chapter.chapter)}>
                          <BookOpen size={14} /> 看这一章课件
                        </button>
                        <button className="btn" onClick={() => onOpenReview(course)}>
                          <Brain size={14} /> 复习错题
                        </button>
                        <button className="btn primary" onClick={() => onOpenChat(course)}>
                          <MessageSquare size={14} /> 问这一章
                        </button>
                      </div>
                      <div className="chapter-docs">
                        {chapter.documents.slice(0, 6).map((doc) => (
                          <button
                            className="chapter-doc"
                            key={doc.id}
                            onClick={() => onOpenKnowledge(course, chapter.chapter)}
                          >
                            <FileText size={14} />
                            <span>{doc.filename}</span>
                            <ArrowRight size={13} />
                          </button>
                        ))}
                        {chapter.documents.length > 6 && (
                          <button className="chapter-more" onClick={() => onOpenKnowledge(course, chapter.chapter)}>
                            还有 {chapter.documents.length - 6} 份，去知识库看
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </section>
              );
            })
          )}
        </section>

        <aside className="workspace-side">
          <section className="card">
            <div className="card-head">
              <div>
                <h3>这一门的最近对话</h3>
                <p>接着上次的问题继续。</p>
              </div>
            </div>
            <div className="workspace-recent">
              {recent.length === 0 ? (
                <div className="faint">还没有对话。</div>
              ) : (
                recent.map((session) => (
                  <button
                    className="workspace-recent-row"
                    key={session.id}
                    onClick={() => onOpenChat(course, session.id)}
                  >
                    <span>
                      <strong>{session.title || "未命名对话"}</strong>
                      <small>{new Date(session.updated_at).toLocaleDateString("zh-CN")}</small>
                    </span>
                    <ArrowRight size={14} />
                  </button>
                ))
              )}
            </div>
          </section>

          <section className="card workspace-tip">
            <strong>怎么用这张工作台</strong>
            <p>先看这一章课件，再做错题；卡住时直接问这一章，回答会优先带课件依据。</p>
            <button className="btn" onClick={() => onOpenKnowledge(course)}>
              打开这门课的资料
            </button>
          </section>
        </aside>
      </div>
    </div>
  );
}
