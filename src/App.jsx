import React, { useState, useEffect, useRef } from 'react';
import { Bell, BellOff, Plus, Trash2, Clock, Play, Pause, Music, VolumeX, Volume2, Target } from 'lucide-react';
import confetti from 'canvas-confetti';
import { Analytics } from '@vercel/analytics/react';

function App() {
  // ---------------- STATE ----------------
  const [tasks, setTasks] = useState(() => {
    const saved = localStorage.getItem('studyTasks');
    return saved ? JSON.parse(saved) : [];
  });
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskTime, setNewTaskTime] = useState('');
  
  // Gamification State
  const [xp, setXp] = useState(() => parseInt(localStorage.getItem('studyXp') || '0'));
  
  // Notifications
  const [notificationsEnabled, setNotificationsEnabled] = useState(false);
  const [toastMessage, setToastMessage] = useState(null);

  // Pomodoro State
  const [isPomodoroActive, setIsPomodoroActive] = useState(false);
  const [pomodoroTimeLeft, setPomodoroTimeLeft] = useState(25 * 60); // 25 mins
  const [isPomodoroRunning, setIsPomodoroRunning] = useState(false);

  // Lofi State
  const [isLofiPlaying, setIsLofiPlaying] = useState(false);
  const audioRef = useRef(null);

  // ---------------- EFFECTS ----------------
  // Save tasks and XP
  useEffect(() => {
    localStorage.setItem('studyTasks', JSON.stringify(tasks));
  }, [tasks]);

  useEffect(() => {
    localStorage.setItem('studyXp', xp.toString());
  }, [xp]);

  // Notifications permission initialization
  useEffect(() => {
    if ("Notification" in window && Notification.permission === "granted") {
      setNotificationsEnabled(true);
    }
  }, []);

  // Universal Notification Helper (Handles both Desktop & Mobile fallback)
  const showNotification = (title, body) => {
    if ("Notification" in window && Notification.permission === "granted") {
      new Notification(title, { body });
    } else {
      // Mobile fallback: In-app toast and sound
      setToastMessage(`${title} - ${body}`);
      setTimeout(() => setToastMessage(null), 5000);
      try {
        const audio = new Audio("https://actions.google.com/sounds/v1/alarms/beep_short.ogg");
        audio.play().catch(() => console.log("Audio autoplay prevented by browser"));
      } catch(e) {}
    }
  };

  // Reminder Engine
  useEffect(() => {
    if (!notificationsEnabled) return;
    const interval = setInterval(() => {
      const now = new Date();
      const currentTime = `${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}`;
      
      tasks.forEach(task => {
        if (!task.completed && task.time === currentTime && !task.notified) {
          showNotification("Study Reminder!", `It's time for: ${task.title}`);
          setTasks(prev => prev.map(t => t.id === task.id ? { ...t, notified: true } : t));
        }
      });
    }, 60000);
    return () => clearInterval(interval);
  }, [tasks, notificationsEnabled]);

  // Pomodoro Timer
  useEffect(() => {
    let interval;
    if (isPomodoroRunning && pomodoroTimeLeft > 0) {
      interval = setInterval(() => {
        setPomodoroTimeLeft(prev => prev - 1);
      }, 1000);
    } else if (pomodoroTimeLeft === 0) {
      setIsPomodoroRunning(false);
      // Ring alarm & Confetti on pomodoro complete
      if (notificationsEnabled) {
        showNotification("Pomodoro Complete!", "Great focus session. Take a 5 minute break!");
      }
      triggerConfetti();
      setXp(prev => prev + 100); // bonus XP for pomodoro
    }
    return () => clearInterval(interval);
  }, [isPomodoroRunning, pomodoroTimeLeft, notificationsEnabled]);

  // Lofi audio handling
  useEffect(() => {
    if (audioRef.current) {
      if (isLofiPlaying) {
        audioRef.current.play().catch(e => console.log("Audio play failed:", e));
      } else {
        audioRef.current.pause();
      }
    }
  }, [isLofiPlaying]);


  // ---------------- ACTIONS ----------------
  const requestNotificationPermission = async () => {
    if (!("Notification" in window)) {
      // Mobile fallback
      setNotificationsEnabled(true);
      setToastMessage("Using in-app alerts instead of desktop notifications!");
      setTimeout(() => setToastMessage(null), 4000);
      return;
    }
    if (Notification.permission === "granted") {
        setNotificationsEnabled(true);
        return;
    }
    const permission = await Notification.requestPermission();
    setNotificationsEnabled(permission === "granted");
  };

  const addTask = (e) => {
    e.preventDefault();
    if (!newTaskTitle.trim() || !newTaskTime) return;
    const newTask = {
      id: Date.now().toString(),
      title: newTaskTitle,
      time: newTaskTime,
      completed: false,
      notified: false
    };
    setTasks(prev => [...prev, newTask].sort((a, b) => a.time.localeCompare(b.time)));
    setNewTaskTitle('');
    setNewTaskTime('');
  };

  const triggerConfetti = () => {
    confetti({
      particleCount: 100,
      spread: 70,
      origin: { y: 0.6 },
      colors: ['#8b5cf6', '#3b82f6', '#10b981', '#f8fafc']
    });
  };

  const triggerBigConfetti = () => {
    var duration = 3 * 1000;
    var animationEnd = Date.now() + duration;
    var defaults = { startVelocity: 30, spread: 360, ticks: 60, zIndex: 0 };

    var interval = setInterval(function() {
      var timeLeft = animationEnd - Date.now();
      if (timeLeft <= 0) {
        return clearInterval(interval);
      }
      var particleCount = 50 * (timeLeft / duration);
      confetti(Object.assign({}, defaults, { particleCount, origin: { x: Math.random(), y: Math.random() - 0.2 } }));
    }, 250);
  };

  const toggleTask = (id) => {
    setTasks(prev => {
      const updated = prev.map(t => {
        if (t.id === id) {
          const isCompleting = !t.completed;
          if (isCompleting) {
            triggerConfetti();
            setXp(x => x + 50); // Add 50 XP
          } else {
            setXp(x => Math.max(0, x - 50)); // Remove XP if unchecking
          }
          return { ...t, completed: isCompleting };
        }
        return t;
      });
      
      // Check if all tasks are completed after this toggle
      const newlyCompleted = updated.find(t => t.id === id)?.completed;
      if (newlyCompleted && updated.length > 0 && updated.every(t => t.completed)) {
        setTimeout(triggerBigConfetti, 500);
      }
      return updated;
    });
  };

  const deleteTask = (id) => {
    setTasks(prev => prev.filter(t => t.id !== id));
  };

  const startPomodoro = () => {
    setIsPomodoroActive(true);
    setPomodoroTimeLeft(25 * 60);
    setIsPomodoroRunning(true);
  };

  const closePomodoro = () => {
    setIsPomodoroActive(false);
    setIsPomodoroRunning(false);
  };

  const formatTime = (seconds) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  // ---------------- DERIVED STATE ----------------
  const level = Math.floor(xp / 500) + 1;
  const xpForNextLevel = level * 500;
  const xpProgress = (xp % 500) / 500 * 100;
  
  const completedCount = tasks.filter(t => t.completed).length;
  const completionPercent = tasks.length === 0 ? 0 : Math.round((completedCount / tasks.length) * 100);

  return (
    <div className="app-container">
      {/* Mobile Fallback Toast Notification */}
      {toastMessage && (
        <div className="animate-slide-in" style={{
          position: 'fixed', top: '20px', left: '50%', transform: 'translateX(-50%)',
          background: 'var(--accent-primary)', color: 'white', padding: '1rem 2rem',
          borderRadius: '8px', zIndex: 1000, boxShadow: '0 4px 15px rgba(0,0,0,0.3)',
          fontWeight: '500', textAlign: 'center', minWidth: '300px'
        }}>
          <Bell size={16} style={{ display: 'inline', marginRight: '8px', verticalAlign: 'text-bottom' }}/>
          {toastMessage}
        </div>
      )}

      {/* Audio Element for Lofi */}
      <audio 
        ref={audioRef} 
        src="https://stream.zeno.fm/f3wvbbqmdg8uv" 
        loop 
        preload="none"
      />

      <header className="glass-panel" style={{ padding: '1.5rem' }}>
        <div className="flex-between">
          <div>
            <h1>Study Planner</h1>
            <p className="text-sm">Stay on track with your daily goals.</p>
          </div>
          <button 
            className="btn-icon" 
            onClick={requestNotificationPermission}
            title={notificationsEnabled ? "Notifications Enabled" : "Enable Notifications"}
          >
            {notificationsEnabled ? <Bell size={20} color="var(--accent-primary)" /> : <BellOff size={20} />}
          </button>
        </div>

        {/* Gamification Level & XP Bar */}
        <div style={{ marginTop: '1.5rem' }}>
          <div className="flex-between text-sm" style={{ marginBottom: '0.25rem' }}>
            <span style={{ fontWeight: 600, color: 'var(--accent-primary)' }}>Level {level} Scholar</span>
            <span>{xp} / {xpForNextLevel} XP</span>
          </div>
          <div className="xp-container">
            <div className="xp-bar" style={{ width: `${xpProgress}%` }}></div>
          </div>
        </div>
      </header>

      {/* Analytics Dashboard */}
      <div className="glass-panel animate-slide-in" style={{ padding: '1.5rem', animationDelay: '0.1s' }}>
        <h2>Today's Progress</h2>
        <div className="stats-grid">
          <div className="stat-card">
            <div className="stat-value">{completedCount}/{tasks.length}</div>
            <div className="stat-label">Tasks Done</div>
          </div>
          <div className="stat-card">
            <div className="stat-value">{completionPercent}%</div>
            <div className="stat-label">Completion</div>
          </div>
        </div>
      </div>

      <form className="glass-panel animate-slide-in" style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem', animationDelay: '0.2s' }} onSubmit={addTask}>
        <h2>Add New Session</h2>
        <div style={{ display: 'flex', gap: '1rem' }}>
          <input 
            type="text" 
            placeholder="What do you need to study?" 
            value={newTaskTitle}
            onChange={(e) => setNewTaskTitle(e.target.value)}
            style={{ flex: 2 }}
            required
          />
          <input 
            type="time" 
            value={newTaskTime}
            onChange={(e) => setNewTaskTime(e.target.value)}
            style={{ flex: 1 }}
            required
          />
        </div>
        <button type="submit" className="btn">
          <Plus size={20} /> Add Task
        </button>
      </form>

      <div className="glass-panel animate-slide-in" style={{ animationDelay: '0.3s' }}>
        <div className="flex-between" style={{ padding: '1.5rem', borderBottom: '1px solid var(--border-color)' }}>
          <h2>Today's Plan</h2>
          <button className="btn" style={{ padding: '0.5rem 1rem', fontSize: '0.875rem' }} onClick={startPomodoro}>
            <Target size={16} /> Focus Mode
          </button>
        </div>
        
        {tasks.length === 0 ? (
          <div style={{ padding: '3rem 1.5rem', textAlign: 'center', color: 'var(--text-muted)' }}>
            <p>Your schedule is clear. Take a break or add a new task!</p>
          </div>
        ) : (
          <div className="task-list">
            {tasks.map(task => (
              <div key={task.id} className={`task-item ${task.completed ? 'task-completed' : ''}`}>
                <label className="checkbox-container">
                  <input 
                    type="checkbox" 
                    checked={task.completed} 
                    onChange={() => toggleTask(task.id)} 
                  />
                  <span className="checkmark"></span>
                  <div className="task-details">
                    <span className="task-title">{task.title}</span>
                    <span className="task-time">
                      <Clock size={14} /> {task.time}
                    </span>
                  </div>
                </label>
                <button 
                  className="btn-icon btn-danger" 
                  onClick={() => deleteTask(task.id)}
                  title="Delete Task"
                  type="button"
                >
                  <Trash2 size={18} />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Floating Lofi Player Toggle */}
      <div className="lofi-player">
        <button 
          className={`lofi-btn ${isLofiPlaying ? 'playing' : ''}`}
          onClick={() => setIsLofiPlaying(!isLofiPlaying)}
          title="Toggle Lofi Beats"
        >
          {isLofiPlaying ? <Volume2 size={24} /> : <Music size={24} />}
        </button>
      </div>

      {/* Pomodoro Overlay */}
      {isPomodoroActive && (
        <div className="pomodoro-overlay">
          <h2>Pomodoro Focus</h2>
          <div className="timer-display">
            {formatTime(pomodoroTimeLeft)}
          </div>
          <div style={{ display: 'flex', gap: '1rem' }}>
            <button className="btn" onClick={() => setIsPomodoroRunning(!isPomodoroRunning)}>
              {isPomodoroRunning ? <Pause size={20} /> : <Play size={20} />} 
              {isPomodoroRunning ? 'Pause' : 'Start'}
            </button>
            <button className="btn btn-danger" onClick={closePomodoro} style={{ color: 'white' }}>
              Exit Focus
            </button>
          </div>
        </div>
      )}
      <Analytics />
    </div>
  );
}

export default App;
