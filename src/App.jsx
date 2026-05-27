import { useEffect, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import "./styles.css";

const STORAGE_KEY = "deadline-panic-tasks";

function TaskForm({ onAddTask }) {
  const [form, setForm] = useState({
    name: "",
    deadline: "",
    difficulty: 3,
    hours: ""
  });

  function updateField(event) {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
  }

  function handleSubmit(event) {
    event.preventDefault();
    const name = form.name.trim();
    const hours = Number(form.hours);

    if (!name || !form.deadline || hours <= 0) return;

    onAddTask({
      id: crypto.randomUUID(),
      name,
      deadline: form.deadline,
      difficulty: Number(form.difficulty),
      hours
    });

    setForm({ name: "", deadline: "", difficulty: 3, hours: "" });
  }

  return (
    <form className="panel task-form" onSubmit={handleSubmit}>
      <h2>Add Task</h2>
      <label>
        Task name
        <input
          name="name"
          value={form.name}
          onChange={updateField}
          placeholder="Finish HW7"
          required
        />
      </label>

      <label>
        Deadline
        <input
          name="deadline"
          type="datetime-local"
          value={form.deadline}
          onChange={updateField}
          required
        />
      </label>

      <label>
        Difficulty: {form.difficulty}
        <input
          name="difficulty"
          type="range"
          min="1"
          max="5"
          value={form.difficulty}
          onChange={updateField}
        />
      </label>

      <label>
        Estimated hours
        <input
          name="hours"
          type="number"
          min="0.25"
          step="0.25"
          value={form.hours}
          onChange={updateField}
          placeholder="6"
          required
        />
      </label>

      <button type="submit">Add to Panic Queue</button>
    </form>
  );
}

function Dashboard({ tasks, totalHours, onRemoveTask }) {
  return (
    <section className="panel dashboard">
      <div className="section-title">
        <h2>Dashboard</h2>
        <strong>{totalHours.toFixed(1)} hrs total</strong>
      </div>

      {tasks.length === 0 ? (
        <p className="empty">No deadlines yet. The silence is powerful.</p>
      ) : (
        <ul className="task-list">
          {tasks.map((task) => (
            <li className="task-item" key={task.id}>
              <div>
                <h3>{task.name}</h3>
                <p>{formatTimeRemaining(task.deadline)}</p>
              </div>
              <div className="task-meta">
                <span>Difficulty {task.difficulty}/5</span>
                <span>{Number(task.hours).toFixed(1)} hrs</span>
                <button type="button" onClick={() => onRemoveTask(task.id)}>
                  Done
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function StressBar({ score }) {
  const { label, className, message } = getStressLevel(score);

  return (
    <section className="panel stress-panel">
      <div className="section-title">
        <h2>Stress Level</h2>
        <strong>{Math.round(score)}/100</strong>
      </div>
      <div className="progress-shell" aria-label={`Stress score ${score}`}>
        <div className={`progress-fill ${className}`} style={{ width: `${score}%` }} />
      </div>
      <div className={`stress-badge ${className}`}>{label}</div>
      <p className="message">{message}</p>
    </section>
  );
}

function App() {
  const [tasks, setTasks] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
    } catch {
      return [];
    }
  });
  const [productivity, setProductivity] = useState(4);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
  }, [tasks]);

  const stats = useMemo(() => calculateStats(tasks, productivity), [tasks, productivity]);

  function addTask(task) {
    setTasks((current) => [...current, task].sort(sortByDeadline));
  }

  function removeTask(id) {
    setTasks((current) => current.filter((task) => task.id !== id));
  }

  return (
    <main className="app">
      <header>
        <h1>Deadline Panic Simulator</h1>
        <p>Plan calmly now, panic theatrically later.</p>
      </header>

      <section className="panel controls">
        <label>
          Daily productivity hours
          <input
            type="number"
            min="0.5"
            step="0.5"
            value={productivity}
            onChange={(event) => setProductivity(Number(event.target.value) || 0.5)}
          />
        </label>
      </section>

      <div className="grid">
        <TaskForm onAddTask={addTask} />
        <div className="stack">
          <StressBar score={stats.stressScore} />
          <section className="panel panic">
            <h2>Panic Moment</h2>
            <p>{stats.panicMoment}</p>
          </section>
        </div>
      </div>

      <Dashboard tasks={tasks} totalHours={stats.totalHours} onRemoveTask={removeTask} />
    </main>
  );
}

function calculateStats(tasks, productivity) {
  const totalHours = tasks.reduce((sum, task) => sum + Number(task.hours), 0);
  const difficultyAvg =
    tasks.length === 0
      ? 0
      : tasks.reduce((sum, task) => sum + Number(task.difficulty), 0) / tasks.length;

  const earliestDeadline = tasks.reduce((earliest, task) => {
    const deadline = new Date(task.deadline);
    return !earliest || deadline < earliest ? deadline : earliest;
  }, null);

  // Use the nearest deadline as the planning window, with a small floor to avoid infinity.
  const remainingDays = earliestDeadline
    ? Math.max((earliestDeadline.getTime() - Date.now()) / 86400000, 0.1)
    : 1;

  const rawStress = tasks.length
    ? (totalHours / remainingDays) * (difficultyAvg / Math.max(productivity, 0.5))
    : 0;
  const stressScore = Math.min(100, Math.max(0, rawStress * 20));

  return {
    totalHours,
    stressScore,
    panicMoment: getPanicMoment(tasks, totalHours, productivity)
  };
}

function getPanicMoment(tasks, totalHours, productivity) {
  if (tasks.length === 0) return "No panic scheduled. Suspicious, but acceptable.";

  const soonest = tasks.map((task) => new Date(task.deadline)).sort((a, b) => a - b)[0];
  const hoursUntilDeadline = Math.max((soonest.getTime() - Date.now()) / 3600000, 0);
  const capacityUntilDeadline = (hoursUntilDeadline / 24) * productivity;

  if (totalHours <= capacityUntilDeadline) {
    return "At this rate, your panic has been postponed. For now.";
  }

  // Panic begins when remaining time can no longer contain the unfinished workload.
  const overloadHours = (totalHours - capacityUntilDeadline) / Math.max(productivity, 0.5) * 24;
  const panicDate = new Date(Date.now() + Math.max(overloadHours, 0) * 3600000);

  return `At this rate, you will panic on ${panicDate.toLocaleString(undefined, {
    weekday: "long",
    hour: "numeric",
    minute: "2-digit"
  })}.`;
}

function getStressLevel(score) {
  if (score < 30) {
    return {
      label: "Safe",
      className: "safe",
      message: "You're chilling... suspiciously."
    };
  }

  if (score < 70) {
    return {
      label: "Warning",
      className: "warning",
      message: "You're approaching academic danger."
    };
  }

  return {
    label: "Danger",
    className: "danger",
    message: "If you open TikTok now, it's over."
  };
}

function formatTimeRemaining(deadlineValue) {
  const diffMs = new Date(deadlineValue).getTime() - Date.now();
  if (diffMs <= 0) return "Deadline passed. The simulator salutes you.";

  const days = Math.floor(diffMs / 86400000);
  const hours = Math.floor((diffMs % 86400000) / 3600000);
  const minutes = Math.floor((diffMs % 3600000) / 60000);

  if (days > 0) return `${days}d ${hours}h remaining`;
  if (hours > 0) return `${hours}h ${minutes}m remaining`;
  return `${minutes}m remaining`;
}

function sortByDeadline(a, b) {
  return new Date(a.deadline) - new Date(b.deadline);
}

createRoot(document.getElementById("root")).render(<App />);
