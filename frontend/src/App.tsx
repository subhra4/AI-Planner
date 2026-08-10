import { FormEvent, useEffect, useMemo, useState } from "react";
import { CalendarDays, Check, LogOut, Mic, Plus, Send, Trash2, Volume2 } from "lucide-react";
import {
  askPlanner, clearStoredToken, createPlan, deletePlan, getCurrentUser, getStoredToken, login,
  listPlans, PlanInput, PlanItem, Priority, setStoredToken, signup, updatePlan, User
} from "./api";

const priorities: Priority[] = ["low", "medium", "high", "urgent"];

type SpeechRecognitionConstructor = new () => SpeechRecognition;

interface SpeechRecognition extends EventTarget {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  start: () => void;
  stop: () => void;
  onresult: ((event: SpeechRecognitionEvent) => void) | null;
  onend: (() => void) | null;
}

interface SpeechRecognitionEvent {
  results: {
    [index: number]: {
      [index: number]: {
        transcript: string;
      };
    };
    length: number;
  };
}

declare global {
  interface Window {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  }
}

function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

function formatTime(value?: string | null) {
  return value ? value.slice(0, 5) : "";
}

function priorityRank(priority: Priority) {
  return priorities.indexOf(priority);
}

export function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(Boolean(getStoredToken()));
  const [authMode, setAuthMode] = useState<"login" | "signup">("login");
  const [authEmail, setAuthEmail] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [selectedDate, setSelectedDate] = useState(todayIso());
  const [items, setItems] = useState<PlanItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [chatInput, setChatInput] = useState("What do I have today?");
  const [chatAnswer, setChatAnswer] = useState("");
  const [listening, setListening] = useState(false);
  const [form, setForm] = useState<PlanInput>({
    title: "",
    notes: "",
    scheduled_date: todayIso(),
    start_time: "09:00",
    end_time: "10:00",
    priority: "medium",
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone
  });

  useEffect(() => {
    if (!getStoredToken()) return;
    void getCurrentUser()
      .then(setUser)
      .catch(() => clearStoredToken())
      .finally(() => setAuthLoading(false));
  }, []);

  const sortedItems = useMemo(
    () =>
      [...items].sort((a, b) => {
        const timeCompare = a.start_time.localeCompare(b.start_time);
        if (timeCompare !== 0) return timeCompare;
        return priorityRank(b.priority) - priorityRank(a.priority);
      }),
    [items]
  );

  async function loadPlans(date: string) {
    setLoading(true);
    setError("");
    try {
      setItems(await listPlans(date));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load plans");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (user) void loadPlans(selectedDate);
  }, [selectedDate, user]);

  async function handleAuth(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    try {
      const response = authMode === "signup"
        ? await signup(authEmail, authPassword)
        : await login(authEmail, authPassword);
      setStoredToken(response.access_token);
      setUser(response.user);
      setAuthPassword("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to sign in");
    }
  }

  function handleLogout() {
    clearStoredToken();
    setUser(null);
    setItems([]);
    setChatAnswer("");
  }

  async function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    try {
      await createPlan(form);
      setForm((current) => ({ ...current, title: "", notes: "" }));
      setSelectedDate(form.scheduled_date);
      await loadPlans(form.scheduled_date);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to create plan");
    }
  }

  async function toggleComplete(item: PlanItem) {
    const updated = await updatePlan(item.id, { completed: !item.completed });
    setItems((current) => current.map((candidate) => (candidate.id === updated.id ? updated : candidate)));
  }

  async function removeItem(id: string) {
    await deletePlan(id);
    setItems((current) => current.filter((item) => item.id !== id));
  }

  async function sendChat(message = chatInput) {
    if (!message.trim()) return;
    setError("");
    setChatAnswer("Thinking...");
    try {
      const response = await askPlanner(message.trim());
      setChatAnswer(response.answer);
      if (response.date) {
        setSelectedDate(response.date);
      }
    } catch (err) {
      setChatAnswer("");
      setError(err instanceof Error ? err.message : "Unable to ask planner");
    }
  }

  function speakAnswer() {
    if (!chatAnswer || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(new SpeechSynthesisUtterance(chatAnswer));
  }

  function startVoiceInput() {
    const Recognition = window.SpeechRecognition ?? window.webkitSpeechRecognition;
    if (!Recognition) {
      setError("Voice recognition is not supported in this browser.");
      return;
    }

    const recognition = new Recognition();
    recognition.lang = "en-US";
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.onresult = (event) => {
      const transcript = event.results[0][0].transcript;
      setChatInput(transcript);
      void sendChat(transcript);
    };
    recognition.onend = () => setListening(false);
    setListening(true);
    recognition.start();
  }

  if (authLoading) {
    return <main className="auth-shell"><p className="muted">Loading your planner...</p></main>;
  }

  if (!user) {
    return (
      <main className="auth-shell">
        <section className="auth-panel">
          <p className="eyebrow">AI Planner</p>
          <h1>{authMode === "login" ? "Welcome back." : "Create your planner."}</h1>
          <p className="auth-copy">Your schedule stays private to your account.</p>
          <form className="auth-form" onSubmit={handleAuth}>
            <label>Email<input type="email" value={authEmail} onChange={(event) => setAuthEmail(event.target.value)} required /></label>
            <label>Password<input type="password" minLength={8} value={authPassword} onChange={(event) => setAuthPassword(event.target.value)} required /></label>
            {error ? <p className="error">{error}</p> : null}
            <button className="primary-button" type="submit">{authMode === "login" ? "Log in" : "Create account"}</button>
          </form>
          <button className="text-button" type="button" onClick={() => { setAuthMode(authMode === "login" ? "signup" : "login"); setError(""); }}>
            {authMode === "login" ? "Need an account? Sign up" : "Already have an account? Log in"}
          </button>
        </section>
      </main>
    );
  }

  return (
    <main className="app-shell">
      <section className="planner-panel">
        <div className="panel-heading">
          <div>
            <p className="eyebrow">AI Planner</p>
            <h1>Schedule the day, then ask it back.</h1>
          </div>
          <label className="date-picker">
            <CalendarDays size={18} aria-hidden="true" />
            <input value={selectedDate} onChange={(event) => setSelectedDate(event.target.value)} type="date" />
          </label>
        </div>

        <form className="plan-form" onSubmit={handleCreate}>
          <input
            aria-label="Plan title"
            placeholder="Add a plan item"
            value={form.title}
            onChange={(event) => setForm({ ...form, title: event.target.value })}
            required
          />
          <div className="form-row">
            <input
              aria-label="Scheduled date"
              type="date"
              value={form.scheduled_date}
              onChange={(event) => setForm({ ...form, scheduled_date: event.target.value })}
              required
            />
            <input
              aria-label="Start time"
              type="time"
              value={form.start_time}
              onChange={(event) => setForm({ ...form, start_time: event.target.value })}
              required
            />
            <input
              aria-label="End time"
              type="time"
              value={form.end_time}
              onChange={(event) => setForm({ ...form, end_time: event.target.value })}
            />
            <select
              aria-label="Priority"
              value={form.priority}
              onChange={(event) => setForm({ ...form, priority: event.target.value as Priority })}
            >
              {priorities.map((priority) => (
                <option key={priority} value={priority}>
                  {priority}
                </option>
              ))}
            </select>
          </div>
          <textarea
            aria-label="Notes"
            placeholder="Notes"
            value={form.notes}
            onChange={(event) => setForm({ ...form, notes: event.target.value })}
          />
          <button className="primary-button" type="submit">
            <Plus size={18} aria-hidden="true" />
            Add item
          </button>
        </form>

        {error ? <p className="error">{error}</p> : null}

        <div className="timeline">
          {loading ? <p className="muted">Loading plans...</p> : null}
          {!loading && sortedItems.length === 0 ? <p className="muted">No scheduled items for this date.</p> : null}
          {sortedItems.map((item) => (
            <article className={`timeline-item priority-${item.priority}`} key={item.id}>
              <button
                className={item.completed ? "complete-button done" : "complete-button"}
                onClick={() => void toggleComplete(item)}
                title={item.completed ? "Mark incomplete" : "Mark complete"}
                type="button"
              >
                <Check size={16} aria-hidden="true" />
              </button>
              <div className="item-time">
                <span>{formatTime(item.start_time)}</span>
                {item.end_time ? <small>{formatTime(item.end_time)}</small> : null}
              </div>
              <div className="item-body">
                <h2>{item.title}</h2>
                {item.notes ? <p>{item.notes}</p> : null}
              </div>
              <span className="priority-pill">{item.priority}</span>
              <button className="icon-button" onClick={() => void removeItem(item.id)} title="Delete" type="button">
                <Trash2 size={17} aria-hidden="true" />
              </button>
            </article>
          ))}
        </div>
      </section>

      <aside className="chat-panel">
        <div className="panel-heading compact">
          <div>
            <p className="eyebrow">Chat</p>
            <h2>Ask your schedule</h2>
          </div>
          <button className="icon-button" onClick={handleLogout} title="Log out" type="button">
            <LogOut size={17} aria-hidden="true" />
            <span>Log out</span>
          </button>
        </div>
        <div className="chat-answer" aria-live="polite">
          {chatAnswer || "Try: What do I have tomorrow between 2pm and 5pm?"}
        </div>
        <div className="chat-controls">
          <textarea
            aria-label="Chat message"
            value={chatInput}
            onChange={(event) => setChatInput(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
                void sendChat();
              }
            }}
          />
          <div className="chat-actions">
            <button className="icon-button" onClick={startVoiceInput} title="Speak question" type="button">
              <Mic size={18} aria-hidden="true" />
              <span>{listening ? "Listening" : "Voice"}</span>
            </button>
            <button className="icon-button" onClick={speakAnswer} title="Read answer aloud" type="button">
              <Volume2 size={18} aria-hidden="true" />
              <span>Read</span>
            </button>
            <button className="primary-button" onClick={() => void sendChat()} type="button">
              <Send size={18} aria-hidden="true" />
              Ask
            </button>
          </div>
        </div>
      </aside>
    </main>
  );
}
