import { useEffect, useMemo, useRef, useState } from "react";
import { Bell, Menu, PanelLeftOpen } from "lucide-react";
import { Sidebar, type PageKey } from "./components/Sidebar";
import { ChatView } from "./components/ChatView";
import { MobileNav } from "./components/MobileNav";
import { Onboarding } from "./components/Onboarding";
import { Pomodoro } from "./components/Pomodoro";
import { LoginPage } from "./pages/LoginPage";
import { KnowledgePage } from "./pages/KnowledgePage";
import { QuestionBankPage } from "./pages/QuestionBankPage";
import { ReviewPage } from "./pages/ReviewPage";
import { CalendarPage } from "./pages/CalendarPage";
import { NewsPage } from "./pages/NewsPage";
import { HabitsPage } from "./pages/HabitsPage";
import { SettingsPage } from "./pages/SettingsPage";
import { NotificationsPage } from "./pages/NotificationsPage";
import { StudyHomePage } from "./pages/StudyHomePage";
import { LifeHomePage } from "./pages/LifeHomePage";
import { CourseWorkspacePage } from "./pages/CourseWorkspacePage";
import { ApiError, api, clearAuth, getStoredUser, getToken, me } from "./lib/api";
import type {
  AuthResponse,
  ChatSession,
  CourseSummary,
  DocumentContext,
  QuestionItem,
  User
} from "./types";

type Toast = { id: number; text: string; kind: "ok" | "error" };

export default function App() {
  const [user, setUser] = useState<User | null>(() => getStoredUser());
  const [booting, setBooting] = useState(true);
  const [page, setPage] = useState<PageKey>("home");
  const [mode, setMode] = useState<"study" | "life">("study");
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [courses, setCourses] = useState<CourseSummary[]>([]);
  const [activeSession, setActiveSession] = useState<ChatSession | null>(null);
  // 不再把课程写死；优先恢复上次选择，否则用 /api/courses 的第一门课。
  const [activeCourse, setActiveCourse] = useState(
    () => localStorage.getItem("ai_agent_active_course") || ""
  );
  const [studyCourse, setStudyCourse] = useState(
    () => localStorage.getItem("ai_agent_study_course") || ""
  );
  const [knowledgeFilter, setKnowledgeFilter] = useState<{ course: string; chapter: string }>({
    course: "",
    chapter: ""
  });
  const [reviewCourse, setReviewCourse] = useState("");
  const [selectedQuestion, setSelectedQuestion] = useState<QuestionItem | null>(null);
  const [documentContext, setDocumentContext] = useState<DocumentContext | null>(null);
  const [pomodoroOpen, setPomodoroOpen] = useState(false);
  const [studyRefresh, setStudyRefresh] = useState(0);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(
    () => localStorage.getItem("ai_agent_sidebar_collapsed") === "1"
  );
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [unread, setUnread] = useState(0);
  const [reviewDue, setReviewDue] = useState(0);
  const [onboarding, setOnboarding] = useState(false);
  const sessionsRequest = useRef(0);

  useEffect(() => {
    if (!user) return;
    const key = `ai_agent_onboarded_${user.id}`;
    if (!localStorage.getItem(key)) setOnboarding(true);
  }, [user?.id]);

  const closeOnboarding = () => {
    if (user) localStorage.setItem(`ai_agent_onboarded_${user.id}`, "1");
    setOnboarding(false);
  };

  const notify = (text: string, kind: "ok" | "error" = "ok") => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, text, kind }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 3600);
  };

  useEffect(() => {
    localStorage.setItem("ai_agent_sidebar_collapsed", sidebarCollapsed ? "1" : "0");
  }, [sidebarCollapsed]);

  useEffect(() => {
    if (activeCourse) localStorage.setItem("ai_agent_active_course", activeCourse);
  }, [activeCourse]);

  useEffect(() => {
    if (studyCourse) localStorage.setItem("ai_agent_study_course", studyCourse);
  }, [studyCourse]);

  const refreshSessions = async (selectId?: number, modeOverride?: "study" | "life") => {
    const requestId = ++sessionsRequest.current;
    try {
      const targetMode = modeOverride ?? mode;
      const data = await api<ChatSession[]>(`/api/sessions?limit=100&mode=${targetMode}`);
      // 快速切换模式时，旧请求可能后返回；只认最后一次。
      if (requestId !== sessionsRequest.current) return;
      setSessions(data);
      if (selectId != null) {
        const found = data.find((item) => item.id === selectId) || null;
        setActiveSession(found);
        if (found?.course) setActiveCourse(found.course);
      }
    } catch (err: unknown) {
      if (err instanceof ApiError && err.status === 401) {
        clearAuth();
        setUser(null);
      }
    }
  };

  const refreshCourses = async () => {
    try {
      const data = await api<CourseSummary[]>("/api/courses");
      setCourses(data);
      const first = data[0]?.name || "";
      if (first) {
        const names = new Set(data.map((item) => item.name));
        setActiveCourse((prev) => (prev && names.has(prev) ? prev : first));
        setStudyCourse((prev) => (prev && names.has(prev) ? prev : first));
      }
    } catch {
      // 课程列表失败不影响聊天
    }
  };

  const refreshBadges = async () => {
    try {
      const [notifications, stats] = await Promise.all([
        api<{ unread: number }>("/api/notifications/unread-count"),
        api<{ due: number }>("/api/review/stats")
      ]);
      setUnread(notifications.unread);
      setReviewDue(stats.due);
    } catch {
      // 徽标失败不影响主流程
    }
  };

  const refreshAll = async () => {
    await Promise.all([refreshSessions(), refreshCourses(), refreshBadges()]);
  };

  useEffect(() => {
    let cancelled = false;
    const boot = async () => {
      if (!getToken()) {
        setBooting(false);
        return;
      }
      try {
        const current = await me();
        if (cancelled) return;
        setUser(current);
        await refreshAll();
      } catch {
        if (!cancelled) {
          clearAuth();
          setUser(null);
        }
      } finally {
        if (!cancelled) setBooting(false);
      }
    };
    void boot();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!user) return;
    void refreshAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  // 切换学习/生活模式时，只拉这个模式的历史。
  useEffect(() => {
    if (!user) return;
    void refreshSessions(undefined, mode);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, user?.id]);

  // 打开 Agent 时先把今天的新闻抓回来；失败不影响登录和聊天。
  useEffect(() => {
    if (!user) return;
    void api("/api/news?days=1")
      .then(() => {
        // 抓完后让生活首页重新取一次，避免首页先于新闻加载。
        setStudyRefresh((value) => value + 1);
      })
      .catch(() => {
        // 新闻抓取失败时保持静默，进新闻页仍可手动刷新。
      });
  }, [user?.id]);

  // 顶栏/侧栏红点：每分钟刷新一次，切页时也刷新。
  useEffect(() => {
    if (!user) return;
    void refreshBadges();
    const timer = window.setInterval(() => void refreshBadges(), 60_000);
    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, page]);

  const handleAuthed = (data: AuthResponse) => {
    setUser(data.user);
    setPage("home");
    setBooting(false);
  };

  const logout = () => {
    clearAuth();
    setUser(null);
    setSessions([]);
    setCourses([]);
    setActiveSession(null);
    setSelectedQuestion(null);
    setDocumentContext(null);
    setActiveCourse("");
    setStudyCourse("");
    localStorage.removeItem("ai_agent_active_course");
    localStorage.removeItem("ai_agent_study_course");
  };

  const changeMode = (next: "study" | "life") => {
    if (next === mode) return;
    setMode(next);
    setSessions([]);
    setSelectedQuestion(null);
    setDocumentContext(null);
    // 模式切换直接回对应首页，避免停在空聊天里。
    setPage("home");
    if (activeSession) {
      setActiveSession(null);
      notify(next === "study" ? "已切到学习模式，开一个新对话" : "已切到生活模式，开一个新对话");
    }
  };

  const newChat = () => {
    setPage("chat");
    setActiveSession(null);
    setSelectedQuestion(null);
    setDocumentContext(null);
    setActiveCourse(courses[0]?.name || "");
  };

  const selectSession = (session: ChatSession) => {
    setPage("chat");
    setActiveSession(session);
    setSelectedQuestion(null);
    setDocumentContext(null);
    setMode(session.mode === "life" ? "life" : "study");
    if (session.course) setActiveCourse(session.course);
  };

  const openStudyChat = (course?: string, sessionId?: number) => {
    setMode("study");
    setPage("chat");
    setSelectedQuestion(null);
    setDocumentContext(null);
    if (course) setActiveCourse(course);
    if (sessionId != null) {
      const found = sessions.find((item) => item.id === sessionId) || null;
      setActiveSession(found);
      if (found?.course) setActiveCourse(found.course);
    } else {
      setActiveSession(null);
    }
  };

  const openLifeChat = (sessionId?: number) => {
    setMode("life");
    setPage("chat");
    setSelectedQuestion(null);
    setDocumentContext(null);
    if (sessionId != null) {
      setActiveSession(sessions.find((item) => item.id === sessionId) || null);
    } else {
      setActiveSession(null);
    }
  };

  const openCourse = (course: string) => {
    setStudyCourse(course);
    setActiveCourse(course);
    setMode("study");
    setPage("course");
  };

  const openKnowledge = (course = "", chapter = "") => {
    setKnowledgeFilter({ course, chapter });
    if (course) setActiveCourse(course);
    setMode("study");
    setPage("knowledge");
  };

  const openReview = (course = "") => {
    setReviewCourse(course);
    if (course) setActiveCourse(course);
    setMode("study");
    setPage("review");
  };

  const askDocumentPage = (context: DocumentContext) => {
    setDocumentContext(context);
    setSelectedQuestion(null);
    setActiveSession(null);
    setActiveCourse(context.course || activeCourse);
    setMode("study");
    setPage("chat");
    notify(`已选《${context.filename}》第 ${context.page} 页，直接问就行`);
  };

  const removeSession = async (session: ChatSession) => {
    const title = session.title || "未命名对话";
    if (!window.confirm(`删除「${title}」？题目会保留在题库里。`)) return;
    try {
      await api(`/api/sessions/${session.id}`, { method: "DELETE" });
      if (activeSession?.id === session.id) {
        setActiveSession(null);
        setSelectedQuestion(null);
      }
      await refreshSessions(undefined, mode);
      notify("已删除这条历史");
    } catch (err: unknown) {
      const text = err instanceof ApiError ? err.message : "删除失败，请稍后再试";
      notify(text, "error");
    }
  };

  const askQuestion = (question: QuestionItem) => {
    setSelectedQuestion(question);
    setActiveSession(null);
    setMode("study");
    setActiveCourse(question.course || activeCourse);
    setPage("chat");
    notify("题目已放进聊天框，选好节奏后发送");
  };

  const openNotificationLink = (link: string) => {
    const target = (link || "notifications") as PageKey;
    if (
      target === "home" ||
      target === "course" ||
      target === "review" ||
      target === "knowledge" ||
      target === "questions"
    ) {
      setMode("study");
    }
    if (["news", "calendar", "habits", "settings"].includes(target)) {
      setMode("life");
    }
    setPage(target);
    setSidebarOpen(false);
  };

  const topTitle = useMemo(() => {
    if (page === "home") return mode === "study" ? "学习首页" : "生活首页";
    if (page === "course") return studyCourse || "课程";
    if (page === "knowledge") return "知识库";
    if (page === "questions") return "题库";
    if (page === "review") return "错题本";
    if (page === "news") return "每日新闻";
    if (page === "calendar") return "日程";
    if (page === "habits") return "习惯";
    if (page === "settings") return "设置与用量";
    if (page === "notifications") return "通知";
    return activeSession?.title || (selectedQuestion ? "讲解这道题" : "新对话");
  }, [page, activeSession, selectedQuestion, studyCourse, mode]);

  const pageSubtitle = useMemo(() => {
    if (page === "home") {
      return mode === "study"
        ? "今天该学什么、专注了多久，都在这里"
        : "今天有什么安排、状态怎么样，都在这里";
    }
    if (page === "course") return "按章节看课件、错题和掌握度";
    if (page === "knowledge") return "公共课件 + 你的资料，按科目归档";
    if (page === "questions") return "按科目归档的题目和原图";
    if (page === "review") return "答错的题，过几天再来一次";
    if (page === "news") return "每天五个方向，只看最近三天";
    if (page === "calendar") return "课表、实验和约会，提前提醒";
    if (page === "habits") return "每天一点，连续天数自己会说话";
    if (page === "settings") return "早晚简报与 token 用量";
    if (page === "notifications") return "简报、待办、日程、习惯与错题提醒";
    return `${mode === "study" ? "学习模式" : "生活模式"}${
      mode === "study" && activeCourse ? ` · ${activeCourse}` : ""
    }`;
  }, [page, mode, activeCourse]);

  if (booting) {
    return <div className="center">正在恢复登录…</div>;
  }

  if (!user) {
    return <LoginPage onAuthed={handleAuthed} />;
  }

  return (
    <div className="app-shell" data-mode={mode}>
      <Sidebar
        user={user}
        sessions={sessions}
        activeSessionId={activeSession?.id ?? null}
        activePage={page}
        mode={mode}
        unreadNotifications={unread}
        reviewDue={reviewDue}
        open={sidebarOpen}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((value) => !value)}
        onClose={() => setSidebarOpen(false)}
        onSelectSession={selectSession}
        onDeleteSession={(session) => void removeSession(session)}
        onNewChat={newChat}
        onPage={(next) => {
          setPage(next);
          setSidebarOpen(false);
        }}
        onModeChange={changeMode}
        onLogout={logout}
      />

      <main className="main-area">
        <header className="topbar">
          <button className="icon-btn mobile-menu" onClick={() => setSidebarOpen(true)} aria-label="打开菜单">
            <Menu size={18} />
          </button>
          {sidebarCollapsed && (
            <button
              className="icon-btn desktop-expand"
              onClick={() => setSidebarCollapsed(false)}
              aria-label="展开侧边栏"
              title="展开侧边栏"
            >
              <PanelLeftOpen size={17} />
            </button>
          )}
          <div className="topbar-title">
            <h1>{topTitle}</h1>
            <p>{pageSubtitle}</p>
          </div>

          <button
            className="icon-btn notification-bell"
            onClick={() => setPage("notifications")}
            title="通知"
            aria-label="通知"
          >
            <Bell size={17} />
            {unread > 0 && (
              <span className="notification-badge">{unread > 99 ? "99+" : unread}</span>
            )}
          </button>

        </header>

        <div className="content">
          {page === "home" && mode === "study" && (
            <StudyHomePage
              refreshKey={studyRefresh}
              onOpenChat={openStudyChat}
              onOpenCourse={openCourse}
              onOpenKnowledge={openKnowledge}
              onOpenReview={openReview}
              onStartFocus={() => setPomodoroOpen(true)}
              notify={notify}
            />
          )}
          {page === "home" && mode === "life" && (
            <LifeHomePage
              refreshKey={studyRefresh}
              onOpenChat={openLifeChat}
              onOpenCalendar={() => setPage("calendar")}
              onOpenHabits={() => setPage("habits")}
              onOpenNews={() => setPage("news")}
              notify={notify}
            />
          )}
          {page === "course" && (
            <CourseWorkspacePage
              course={studyCourse}
              courses={courses}
              onCourseChange={(course) => {
                setStudyCourse(course);
                setActiveCourse(course);
              }}
              onOpenKnowledge={openKnowledge}
              onOpenReview={openReview}
              onOpenChat={openStudyChat}
              onBackHome={() => setPage("home")}
            />
          )}
          {page === "chat" && (
            <ChatView
              mode={mode}
              courses={courses}
              activeSession={activeSession}
              activeCourse={activeCourse}
              question={selectedQuestion}
              documentContext={documentContext}
              onCourseChange={setActiveCourse}
              onClearQuestion={() => setSelectedQuestion(null)}
              onClearDocumentContext={() => setDocumentContext(null)}
              onSessionCreated={(id) => void refreshSessions(id)}
              onSessionsChanged={() => void refreshSessions()}
            />
          )}
          {page === "knowledge" && (
            <KnowledgePage
              courses={courses}
              initialCourse={knowledgeFilter.course}
              initialChapter={knowledgeFilter.chapter}
              onAskPage={askDocumentPage}
              onChanged={() => void refreshCourses()}
              notify={notify}
            />
          )}
          {page === "questions" && (
            <QuestionBankPage
              courses={courses}
              onAsk={askQuestion}
              notify={notify}
              onChanged={() => void refreshCourses()}
            />
          )}
          {page === "review" && <ReviewPage initialCourse={reviewCourse} />}
          {page === "news" && <NewsPage />}
          {page === "calendar" && <CalendarPage />}
          {page === "habits" && <HabitsPage />}
          {page === "settings" && <SettingsPage notify={notify} />}
          {page === "notifications" && (
            <NotificationsPage
              onOpen={openNotificationLink}
              onUnreadChange={(count) => setUnread(count)}
            />
          )}
        </div>
      </main>

      <MobileNav
        mode={mode}
        page={page}
        onNavigate={(next) => {
          setPage(next);
          setSidebarOpen(false);
        }}
      />

      {sidebarOpen && (
        <div
          style={{ position: "fixed", inset: 0, zIndex: 15 }}
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <Pomodoro
        mode={mode}
        courses={courses}
        defaultCourse={activeCourse}
        open={pomodoroOpen}
        onOpenChange={setPomodoroOpen}
        onRecorded={() => setStudyRefresh((value) => value + 1)}
        notify={notify}
      />

      {onboarding && (
        <Onboarding
          name={user.display_name || user.username}
          onClose={closeOnboarding}
          onStartStudy={() => {
            setMode("study");
            setPage("home");
            closeOnboarding();
          }}
          onStartLife={() => {
            setMode("life");
            setPage("home");
            closeOnboarding();
          }}
        />
      )}

      {toasts.map((toast) => (
        <div className={`toast ${toast.kind === "error" ? "error" : ""}`} key={toast.id}>
          {toast.text}
        </div>
      ))}
    </div>
  );
}
