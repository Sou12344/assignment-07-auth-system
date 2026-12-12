import { useState, useEffect } from 'react';
import {
  BrowserRouter,
  Routes,
  Route,
  NavLink,
  Link,
  Outlet,
  useParams,
  useNavigate,
  useLocation,
  Navigate,
} from 'react-router-dom';
import './App.css';

const TASKS_STORAGE_KEY = 'auth_task_manager_tasks_v1';
const SESSION_STORAGE_KEY = 'auth_task_manager_session_v1';
const REMEMBERED_USER_KEY = 'auth_task_manager_remembered_user_v1';
const DEFAULT_DUE_DATE = '2026-08-28';

function toBase64Url(str) {
  try {
    const bytes = new TextEncoder().encode(str);
    let binary = '';
    bytes.forEach((b) => {
      binary += String.fromCharCode(b);
    });
    return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  } catch {
    return btoa(unescape(encodeURIComponent(str)))
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/, '');
  }
}

function createSimulatedJwt(username) {
  const nowSec = Math.floor(Date.now() / 1000);
  const header = toBase64Url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payload = toBase64Url(
    JSON.stringify({
      sub: username,
      role: 'member',
      iat: nowSec,
      exp: nowSec + 3600,
    })
  );
  const signature = toBase64Url(`sim-jwt-${username}-${nowSec}`);
  return `${header}.${payload}.${signature}`;
}

function evaluatePasswordStrength(password) {
  if (!password) {
    return { score: 0, label: 'None', tone: 'none' };
  }
  let score = 0;
  if (password.length >= 6) score += 1;
  if (password.length >= 10) score += 1;
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score += 1;
  if (/\d/.test(password)) score += 1;
  if (/[^A-Za-z0-9]/.test(password)) score += 1;

  if (score <= 2) {
    return { score: 1, label: 'Weak', tone: 'weak' };
  }
  if (score <= 3) {
    return { score: 2, label: 'Medium', tone: 'medium' };
  }
  return { score: 3, label: 'Strong', tone: 'strong' };
}

function formatDueDateDisplay(dateStr) {
  if (!dateStr) return '28 Aug 2026';
  const parts = dateStr.split('-');
  if (parts.length !== 3) return dateStr;
  const year = Number(parts[0]);
  const monthIndex = Number(parts[1]) - 1;
  const day = Number(parts[2]);
  const dt = new Date(Date.UTC(year, monthIndex, day));
  if (Number.isNaN(dt.getTime())) return dateStr;
  return dt.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

function getCurrentRaisedDateTime() {
  return new Date().toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

const INITIAL_TASKS = [
  {
    id: 'TSK-101',
    header: 'Review Auth & Protected Dashboard',
    description:
      'Verify login validation, password strength indicator, JWT token simulation, and route guards.',
    priority: 'High',
    category: 'Academic',
    raisedAt: '12 Dec 2026, 09:15:00 am',
    dueDate: DEFAULT_DUE_DATE,
    status: 'Pending',
  },
  {
    id: 'TSK-102',
    header: 'Prepare Semester Lab Notes',
    description:
      'Organize practical code snippets and output screenshots for lab review.',
    priority: 'Medium',
    category: 'Academic',
    raisedAt: '10 Dec 2026, 04:30:00 pm',
    dueDate: DEFAULT_DUE_DATE,
    status: 'Raised',
  },
  {
    id: 'TSK-103',
    header: 'Monthly Book & Study Plan',
    description:
      'Review personal reading schedule and evening revision targets.',
    priority: 'Low',
    category: 'Personal',
    raisedAt: '08 Dec 2026, 11:00:00 am',
    dueDate: DEFAULT_DUE_DATE,
    status: 'Closed',
  },
];

function LoginPage({ session, onLoginSuccess }) {
  const navigate = useNavigate();
  const location = useLocation();
  const fromPath = location.state?.from?.pathname || '/';

  const rememberedSaved = (() => {
    try {
      return localStorage.getItem(REMEMBERED_USER_KEY) || '';
    } catch {
      return '';
    }
  })();

  const [username, setUsername] = useState(rememberedSaved || session?.username || '');
  const [password, setPassword] = useState('');
  const [rememberUser, setRememberUser] = useState(Boolean(rememberedSaved));
  const [errors, setErrors] = useState({ username: '', password: '' });

  const strength = evaluatePasswordStrength(password);

  const handleSubmit = (e) => {
    e.preventDefault();
    const trimmedUser = username.trim();
    const nextErrors = { username: '', password: '' };

    if (!trimmedUser) {
      nextErrors.username = 'Username is required.';
    }
    if (!password) {
      nextErrors.password = 'Password is required.';
    }

    setErrors(nextErrors);
    if (nextErrors.username || nextErrors.password) {
      return;
    }

    if (rememberUser) {
      try {
        localStorage.setItem(REMEMBERED_USER_KEY, trimmedUser);
      } catch {
        // Ignore storage errors
      }
    } else {
      try {
        localStorage.removeItem(REMEMBERED_USER_KEY);
      } catch {
        // Ignore storage errors
      }
    }

    const token = createSimulatedJwt(trimmedUser);
    onLoginSuccess({
      username: trimmedUser,
      token,
      loginAt: new Date().toLocaleTimeString('en-IN', {
        hour: '2-digit',
        minute: '2-digit',
      }),
    });

    navigate(fromPath, { replace: true });
  };

  return (
    <div className="auth-shell">
      <section className="auth-card">
        <div className="auth-header">
          <span className="auth-kicker">Assignment 7 — Authentication System</span>
          <h1>Sign In to Task Manager</h1>
          <p>
            {location.state?.from
              ? `Please log in to access ${location.state.from.pathname}.`
              : 'Enter your credentials to access the protected dashboard.'}
          </p>
        </div>

        <form className="auth-form" onSubmit={handleSubmit} noValidate>
          <label>
            Username *
            <input
              type="text"
              placeholder="Enter username"
              value={username}
              onChange={(e) => {
                setUsername(e.target.value);
                if (errors.username) setErrors((prev) => ({ ...prev, username: '' }));
              }}
            />
            {errors.username && <span className="field-error">{errors.username}</span>}
          </label>

          <label>
            Password *
            <input
              type="password"
              placeholder="Enter password"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                if (errors.password) setErrors((prev) => ({ ...prev, password: '' }));
              }}
            />
            {errors.password && <span className="field-error">{errors.password}</span>}
          </label>

          <div className="strength-box" aria-live="polite">
            <div className="strength-meta">
              <span>Password Strength</span>
              <strong className={`strength-label ${strength.tone}`}>{strength.label}</strong>
            </div>
            <div className="strength-bars">
              <span className={`bar ${strength.score >= 1 ? strength.tone : ''}`} />
              <span className={`bar ${strength.score >= 2 ? strength.tone : ''}`} />
              <span className={`bar ${strength.score >= 3 ? strength.tone : ''}`} />
            </div>
          </div>

          <label className="remember-row">
            <input
              type="checkbox"
              checked={rememberUser}
              onChange={(e) => setRememberUser(e.target.checked)}
            />
            <span>Remember User</span>
          </label>

          <button type="submit" className="btn-primary auth-submit">
            Login
          </button>
        </form>
      </section>
    </div>
  );
}

function ProtectedRoute({ session, children }) {
  const location = useLocation();

  if (!session || !session.token) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return children;
}

function AppLayout({ tasks, session, onLogout }) {
  const completedCount = tasks.filter((t) => t.status === 'Closed').length;

  return (
    <div className="tm-shell">
      <header className="tm-topbar">
        <div className="tm-brand">
          <h1>Task Manager</h1>
          <span>Assignment 7 — Authentication &amp; Protected Routes</span>
        </div>

        <div className="tm-user-box">
          <span className="user-chip">Signed in: {session.username}</span>
          <button type="button" className="btn-logout" onClick={onLogout}>
            Logout
          </button>
        </div>
      </header>

      <nav className="tm-nav" aria-label="Main Navigation">
        <NavLink to="/" end className={({ isActive }) => (isActive ? 'active' : '')}>
          Dashboard
        </NavLink>
        <NavLink to="/tasks" className={({ isActive }) => (isActive ? 'active' : '')}>
          Tasks ({tasks.length})
        </NavLink>
        <NavLink to="/add-task" className={({ isActive }) => (isActive ? 'active' : '')}>
          Add Task
        </NavLink>
        <NavLink to="/completed" className={({ isActive }) => (isActive ? 'active' : '')}>
          Completed Tasks ({completedCount})
        </NavLink>
      </nav>

      <main className="tm-main">
        <Outlet />
      </main>
    </div>
  );
}

function DashboardPage({ tasks, session }) {
  const [showFullToken, setShowFullToken] = useState(false);

  const totalCount = tasks.length;
  const raisedCount = tasks.filter((t) => t.status === 'Raised').length;
  const pendingCount = tasks.filter((t) => t.status === 'Pending').length;
  const closedCount = tasks.filter((t) => t.status === 'Closed').length;
  const highPriorityCount = tasks.filter((t) => t.priority === 'High').length;

  const tokenPreview =
    session?.token && !showFullToken
      ? `${session.token.slice(0, 28)}...${session.token.slice(-16)}`
      : session?.token || '';

  return (
    <section className="tm-stack">
      <div className="tm-card token-panel">
        <div className="token-header">
          <div>
            <h2>Protected Dashboard — {session.username}</h2>
            <p>Active since {session.loginAt} • Session stored in Local Storage</p>
          </div>
          <button
            type="button"
            className="btn-secondary"
            onClick={() => setShowFullToken((prev) => !prev)}
          >
            {showFullToken ? 'Hide JWT Token' : 'Show Full JWT Token'}
          </button>
        </div>
        <div className="jwt-box">
          <span>Simulated JWT Token:</span>
          <code>{tokenPreview}</code>
        </div>
      </div>

      <div className="tm-card">
        <div className="section-head">
          <div>
            <h3>Tasks Overview</h3>
            <p>Summary of Academic and Personal tasks</p>
          </div>
          <Link to="/add-task" className="btn-primary link-btn">
            + Create New Task
          </Link>
        </div>

        <div className="stats-grid">
          <div className="stat-tile">
            <span>Total Tasks</span>
            <strong>{totalCount}</strong>
          </div>
          <div className="stat-tile raised">
            <span>Raised</span>
            <strong>{raisedCount}</strong>
          </div>
          <div className="stat-tile pending">
            <span>Pending</span>
            <strong>{pendingCount}</strong>
          </div>
          <div className="stat-tile closed">
            <span>Completed (Closed)</span>
            <strong>{closedCount}</strong>
          </div>
          <div className="stat-tile high">
            <span>High Priority</span>
            <strong>{highPriorityCount}</strong>
          </div>
        </div>
      </div>

      <div className="tm-card">
        <div className="section-head">
          <h3>Recent Tasks</h3>
          <Link to="/tasks" className="link-inline">
            View All Tasks →
          </Link>
        </div>

        {tasks.length === 0 ? (
          <p className="muted-copy">No tasks available yet.</p>
        ) : (
          <ul className="mini-task-list">
            {tasks.slice(0, 4).map((task) => (
              <li key={task.id} className="mini-task-item">
                <div>
                  <strong>{task.header}</strong>
                  <p className="muted-copy">
                    {task.category} • Priority: {task.priority} • Due:{' '}
                    {formatDueDateDisplay(task.dueDate)}
                  </p>
                </div>
                <div className="mini-task-right">
                  <span className={`status-pill status-${task.status.toLowerCase()}`}>
                    {task.status}
                  </span>
                  <Link to={`/tasks/${task.id}`} className="btn-ghost">
                    Details
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

function TaskListView({
  tasks,
  onCompleteTask,
  onDeleteTask,
  onlyCompleted = false,
  title = 'All Tasks',
}) {
  const [statusFilter, setStatusFilter] = useState('All');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [priorityFilter, setPriorityFilter] = useState('All');

  const baseTasks = onlyCompleted
    ? tasks.filter((t) => t.status === 'Closed')
    : tasks;

  const visibleTasks = baseTasks.filter((task) => {
    const matchesStatus =
      onlyCompleted || statusFilter === 'All' || task.status === statusFilter;
    const matchesCategory =
      categoryFilter === 'All' || task.category === categoryFilter;
    const matchesPriority =
      priorityFilter === 'All' || task.priority === priorityFilter;

    return matchesStatus && matchesCategory && matchesPriority;
  });

  return (
    <section className="tm-card">
      <div className="section-head">
        <div>
          <h2>{title}</h2>
          <p>
            Showing {visibleTasks.length} of {baseTasks.length} tasks
          </p>
        </div>
        <Link to="/add-task" className="btn-primary link-btn">
          + Add Task
        </Link>
      </div>

      <div className="filters-bar">
        {!onlyCompleted && (
          <select
            aria-label="Filter by Status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="All">All Statuses</option>
            <option value="Raised">Raised</option>
            <option value="Pending">Pending</option>
            <option value="Closed">Closed</option>
          </select>
        )}

        <select
          aria-label="Filter by Category"
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
        >
          <option value="All">All Categories</option>
          <option value="Academic">Academic</option>
          <option value="Personal">Personal</option>
        </select>

        <select
          aria-label="Filter by Priority"
          value={priorityFilter}
          onChange={(e) => setPriorityFilter(e.target.value)}
        >
          <option value="All">All Priorities</option>
          <option value="High">High</option>
          <option value="Medium">Medium</option>
          <option value="Low">Low</option>
        </select>
      </div>

      {visibleTasks.length === 0 ? (
        <div className="empty-box">
          <p>No tasks match the selected filters.</p>
        </div>
      ) : (
        <div className="task-cards-grid">
          {visibleTasks.map((task) => (
            <article key={task.id} className="task-card">
              <div className="task-card-top">
                <span className={`priority-tag prio-${task.priority.toLowerCase()}`}>
                  {task.priority} Priority
                </span>
                <span className={`status-pill status-${task.status.toLowerCase()}`}>
                  {task.status}
                </span>
              </div>

              <h3>{task.header}</h3>
              <p className="task-desc">{task.description}</p>

              <div className="task-meta-list">
                <span>
                  <strong>Category:</strong> {task.category}
                </span>
                <span>
                  <strong>Raised:</strong> {task.raisedAt}
                </span>
                <span>
                  <strong>Due Date:</strong> {formatDueDateDisplay(task.dueDate)}
                </span>
              </div>

              <div className="task-card-actions">
                <Link to={`/tasks/${task.id}`} className="btn-secondary link-btn">
                  View / Edit
                </Link>
                {task.status !== 'Closed' && (
                  <button
                    type="button"
                    className="btn-complete"
                    onClick={() => onCompleteTask(task.id)}
                  >
                    Complete
                  </button>
                )}
                <button
                  type="button"
                  className="btn-danger"
                  onClick={() => onDeleteTask(task.id)}
                >
                  Delete
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

function AddTaskPage({ onAddTask }) {
  const navigate = useNavigate();
  const [header, setHeader] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState('Medium');
  const [category, setCategory] = useState('Academic');
  const [dueDate, setDueDate] = useState(DEFAULT_DUE_DATE);
  const [status, setStatus] = useState('Raised');
  const [error, setError] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!header.trim() || !description.trim()) {
      setError('Please enter both Task Header and Task Description.');
      return;
    }

    const newTask = {
      id: `TSK-${Date.now().toString().slice(-5)}`,
      header: header.trim(),
      description: description.trim(),
      priority,
      category,
      raisedAt: getCurrentRaisedDateTime(),
      dueDate: dueDate || DEFAULT_DUE_DATE,
      status,
    };

    onAddTask(newTask);
    navigate('/tasks');
  };

  return (
    <section className="tm-card">
      <div className="section-head">
        <div>
          <h2>Add New Task</h2>
          <p>Raised date &amp; time is picked automatically upon creation</p>
        </div>
      </div>

      <form className="task-form" onSubmit={handleSubmit}>
        <label className="full-span">
          Task Header *
          <input
            type="text"
            placeholder="Enter task title"
            value={header}
            onChange={(e) => setHeader(e.target.value)}
          />
        </label>

        <label className="full-span">
          Task Description *
          <textarea
            rows="4"
            placeholder="Describe what needs to be done..."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </label>

        <label>
          Priority
          <select value={priority} onChange={(e) => setPriority(e.target.value)}>
            <option value="High">High</option>
            <option value="Medium">Medium</option>
            <option value="Low">Low</option>
          </select>
        </label>

        <label>
          Category
          <select value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="Academic">Academic</option>
            <option value="Personal">Personal</option>
          </select>
        </label>

        <label>
          Due Date
          <input
            type="date"
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
          />
        </label>

        <label>
          Status
          <select value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="Raised">Raised</option>
            <option value="Pending">Pending</option>
            <option value="Closed">Closed</option>
          </select>
        </label>

        {error && <p className="error-msg full-span">{error}</p>}

        <div className="form-btn-row full-span">
          <button type="submit" className="btn-primary">
            Save Task
          </button>
          <button
            type="button"
            className="btn-secondary"
            onClick={() => navigate('/tasks')}
          >
            Cancel
          </button>
        </div>
      </form>
    </section>
  );
}

function TaskDetailsPage({ tasks, onUpdateTask, onDeleteTask }) {
  const { taskId } = useParams();
  const navigate = useNavigate();

  const task = tasks.find((item) => item.id === taskId);

  const [header, setHeader] = useState(task ? task.header : '');
  const [description, setDescription] = useState(task ? task.description : '');
  const [priority, setPriority] = useState(task ? task.priority : 'Medium');
  const [category, setCategory] = useState(task ? task.category : 'Academic');
  const [dueDate, setDueDate] = useState(task ? task.dueDate : DEFAULT_DUE_DATE);
  const [status, setStatus] = useState(task ? task.status : 'Raised');
  const [savedNotice, setSavedNotice] = useState('');

  useEffect(() => {
    if (task) {
      setHeader(task.header);
      setDescription(task.description);
      setPriority(task.priority);
      setCategory(task.category);
      setDueDate(task.dueDate);
      setStatus(task.status);
    }
  }, [task]);

  if (!task) {
    return (
      <section className="tm-card">
        <h2>Task Not Found</h2>
        <p className="muted-copy">No task matches ID "{taskId}".</p>
        <Link to="/tasks" className="btn-primary link-btn" style={{ marginTop: '12px' }}>
          Back to Tasks
        </Link>
      </section>
    );
  }

  const handleSave = (e) => {
    e.preventDefault();
    if (!header.trim() || !description.trim()) return;

    onUpdateTask({
      ...task,
      header: header.trim(),
      description: description.trim(),
      priority,
      category,
      dueDate: dueDate || DEFAULT_DUE_DATE,
      status,
    });
    setSavedNotice('Task updated successfully.');
  };

  const handleRemove = () => {
    onDeleteTask(task.id);
    navigate('/tasks');
  };

  return (
    <section className="tm-card">
      <div className="section-head">
        <div>
          <h2>Task Details — {task.id}</h2>
          <p>Raised on: {task.raisedAt}</p>
        </div>
        <Link to="/tasks" className="link-inline">
          ← Back to Tasks
        </Link>
      </div>

      {savedNotice && <div className="success-banner">{savedNotice}</div>}

      <form className="task-form" onSubmit={handleSave}>
        <label className="full-span">
          Task Header
          <input
            type="text"
            value={header}
            onChange={(e) => setHeader(e.target.value)}
          />
        </label>

        <label className="full-span">
          Task Description
          <textarea
            rows="4"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </label>

        <label>
          Priority
          <select value={priority} onChange={(e) => setPriority(e.target.value)}>
            <option value="High">High</option>
            <option value="Medium">Medium</option>
            <option value="Low">Low</option>
          </select>
        </label>

        <label>
          Category
          <select value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="Academic">Academic</option>
            <option value="Personal">Personal</option>
          </select>
        </label>

        <label>
          Due Date
          <input
            type="date"
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
          />
        </label>

        <label>
          Status
          <select value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="Raised">Raised</option>
            <option value="Pending">Pending</option>
            <option value="Closed">Closed</option>
          </select>
        </label>

        <div className="form-btn-row full-span">
          <button type="submit" className="btn-primary">
            Update Task
          </button>
          <button type="button" className="btn-danger" onClick={handleRemove}>
            Delete Task
          </button>
        </div>
      </form>
    </section>
  );
}

function App() {
  const [tasks, setTasks] = useState(() => {
    try {
      const raw = localStorage.getItem(TASKS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // Fallback to initial tasks
    }
    return INITIAL_TASKS;
  });

  const [session, setSession] = useState(() => {
    try {
      const raw = localStorage.getItem(SESSION_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.username && parsed.token) {
          return parsed;
        }
      }
    } catch {
      // Ignore storage read errors
    }
    return null;
  });

  useEffect(() => {
    try {
      localStorage.setItem(TASKS_STORAGE_KEY, JSON.stringify(tasks));
    } catch {
      // Ignore storage write errors
    }
  }, [tasks]);

  useEffect(() => {
    try {
      if (session) {
        localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
      } else {
        localStorage.removeItem(SESSION_STORAGE_KEY);
      }
    } catch {
      // Ignore storage write errors
    }
  }, [session]);

  const handleLoginSuccess = (newSession) => {
    setSession(newSession);
  };

  const handleLogout = () => {
    setSession(null);
  };

  const handleAddTask = (newTask) => {
    setTasks((prev) => [newTask, ...prev]);
  };

  const handleUpdateTask = (updatedTask) => {
    setTasks((prev) =>
      prev.map((item) => (item.id === updatedTask.id ? updatedTask : item))
    );
  };

  const handleCompleteTask = (taskId) => {
    setTasks((prev) =>
      prev.map((item) =>
        item.id === taskId ? { ...item, status: 'Closed' } : item
      )
    );
  };

  const handleDeleteTask = (taskId) => {
    setTasks((prev) => prev.filter((item) => item.id !== taskId));
  };

  return (
    <BrowserRouter>
      <Routes>
        <Route
          path="/login"
          element={
            session ? (
              <Navigate to="/" replace />
            ) : (
              <LoginPage session={session} onLoginSuccess={handleLoginSuccess} />
            )
          }
        />

        <Route
          path="/"
          element={
            <ProtectedRoute session={session}>
              <AppLayout
                tasks={tasks}
                session={session}
                onLogout={handleLogout}
              />
            </ProtectedRoute>
          }
        >
          <Route
            index
            element={<DashboardPage tasks={tasks} session={session} />}
          />
          <Route
            path="tasks"
            element={
              <TaskListView
                tasks={tasks}
                onCompleteTask={handleCompleteTask}
                onDeleteTask={handleDeleteTask}
                title="All Tasks"
              />
            }
          />
          <Route
            path="add-task"
            element={<AddTaskPage onAddTask={handleAddTask} />}
          />
          <Route
            path="tasks/:taskId"
            element={
              <TaskDetailsPage
                tasks={tasks}
                onUpdateTask={handleUpdateTask}
                onDeleteTask={handleDeleteTask}
              />
            }
          />
          <Route
            path="completed"
            element={
              <TaskListView
                tasks={tasks}
                onCompleteTask={handleCompleteTask}
                onDeleteTask={handleDeleteTask}
                onlyCompleted
                title="Completed Tasks"
              />
            }
          />
          <Route
            path="*"
            element={<DashboardPage tasks={tasks} session={session} />}
          />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}

export default App;