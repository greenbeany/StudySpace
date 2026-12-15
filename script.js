
/* ==========================================
   STUDYSPACE - COMPLETE JAVASCRIPT
   Custom timer + achievements fixes
========================================== */

const STORAGE_KEY = "studyspace_personal_planner_v2";
const GARDEN_STORAGE_KEY = "studyspace_garden_v1";
const QUOTE_STORAGE_KEY = "studyspace_daily_quote_v1";

const defaults = {
  tasks: [],
  classes: [],
  darkMode: false,
  theme: "pink",
  completedSessions: 0,
  completedStudyMinutes: 0,
  timerMode: "pomodoro",
  timerDuration: 1500,
  remainingSeconds: 1500,
  timerRunning: false,
  timerEndAt: null,
  customTimerSet: false
};

function loadData() {
  try {
    return { ...defaults, ...(JSON.parse(localStorage.getItem(STORAGE_KEY)) || {}) };
  } catch {
    return { ...defaults };
  }
}

const saved = loadData();

let tasks = Array.isArray(saved.tasks) ? saved.tasks : [];
let classes = Array.isArray(saved.classes) ? saved.classes : [];
let darkMode = Boolean(saved.darkMode);
let currentTheme = saved.theme || "pink";
let completedSessions = saved.completedSessions || 0;
let completedStudyMinutes = saved.completedStudyMinutes || 0;
let timerMode = saved.timerMode || "pomodoro";
let timerDuration = saved.timerDuration || 1500;
let remainingSeconds = saved.remainingSeconds ?? timerDuration;
let timerRunning = false;
let timerEndAt = saved.timerEndAt || null;
let customTimerSet =
  typeof saved.customTimerSet === "boolean"
    ? saved.customTimerSet
    : timerMode === "custom" &&
      Number.isInteger(timerDuration) &&
      timerDuration >= 60 &&
      timerDuration <= 10800;

let timerInterval = null;
let editingTaskId = null;
let editingClassId = null;

const $ = id => document.getElementById(id);

function saveData() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      tasks,
      classes,
      darkMode,
      theme: currentTheme,
      completedSessions,
      completedStudyMinutes,
      timerMode,
      timerDuration,
      remainingSeconds,
      timerRunning,
      timerEndAt,
      customTimerSet
    }));

    saveGardenData();
  } catch (error) {
    console.error("StudySpace could not save:", error);
  }
}

function dateKey(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

const dayOrder = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

function getMonday(date) {
  const result = new Date(date);
  result.setDate(result.getDate() - (result.getDay() === 0 ? 6 : result.getDay() - 1));
  result.setHours(0, 0, 0, 0);
  return result;
}

function getWeekKey(date) {
  return dateKey(getMonday(date));
}

let selectedWeekKey = getWeekKey(new Date());

classes.forEach(item => {
  if (!item.weeklyDays || typeof item.weeklyDays !== "object") {
    item.weeklyDays = {};
  }

  if (item.day && !item.weeklyDays[selectedWeekKey]) {
    item.weeklyDays[selectedWeekKey] = [item.day];
  }

  delete item.day;
});

function getDaysForWeek(item, week) {
  return Array.isArray(item.weeklyDays?.[week]) ? item.weeklyDays[week] : [];
}

/* ==========================================
   NAVIGATION
========================================== */

const navButtons = document.querySelectorAll(".nav-item, .nav-btn");
const pages = document.querySelectorAll(".page");

const pageNames = {
  dashboard: "Dashboard",
  calendar: "Calendar",
  tasks: "Tasks & Assignments",
  timetable: "Timetable",
  focus: "Focus Mode",
  garden: "Study Garden",
  settings: "Settings"
};

function showPage(name) {
  const target = $("page-" + name);
  if (!target) return;

  pages.forEach(page => page.classList.toggle("active", page === target));

  navButtons.forEach(button => {
    button.classList.toggle("active", button.dataset.page === name);
  });

  if ($("page-title")) {
    $("page-title").textContent = pageNames[name] || "StudySpace";
  }

  if (name === "calendar") renderCalendar();
  if (name === "dashboard") renderDashboard();
  if (name === "timetable") renderTimetable();
  if (name === "focus") updateTimerDisplay();
  if (name === "garden") renderGarden();
}

navButtons.forEach(button => {
  button.addEventListener("click", () => showPage(button.dataset.page));
});

document.querySelectorAll("[data-go]").forEach(button => {
  button.addEventListener("click", () => showPage(button.dataset.go));
});

/* ==========================================
   CLOCK
========================================== */

function updateClock() {
  const now = new Date();

  if ($("live-clock")) {
    $("live-clock").textContent = now.toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit"
    });
  }

  if ($("live-date")) {
    $("live-date").textContent = now.toLocaleDateString([], {
      weekday: "long",
      month: "long",
      day: "numeric",
      year: "numeric"
    });
  }
}

updateClock();
setInterval(updateClock, 1000);

/* ==========================================
   THEMES
========================================== */

const palettes = {
  pink: {
    background: "#fffafd", surface: "#ffffff", text: "#514852",
    muted: "#91858f", border: "#f0e6ec", accent: "#d69bb6",
    soft: "#fceaf2", button: "#dca9c1", sidebar: "#fff1f6"
  },
  lavender: {
    background: "#f8f5ff", surface: "#ffffff", text: "#51465f",
    muted: "#9689a5", border: "#eae2f5", accent: "#a58bd1",
    soft: "#eee7fb", button: "#aa91df", sidebar: "#f1ebfb"
  },
  blue: {
    background: "#f2f9ff", surface: "#ffffff", text: "#435669",
    muted: "#8498a8", border: "#e0edf7", accent: "#91bfdf",
    soft: "#e3f2fc", button: "#8dbde0", sidebar: "#eaf5fc"
  },
  buttercream: {
    background: "#fffbee", surface: "#ffffff", text: "#62583f",
    muted: "#a3987c", border: "#f1ead3", accent: "#dfc477",
    soft: "#fff4cf", button: "#d9bd69", sidebar: "#fff7df"
  },
  mint: {
    background: "#f2fbf5", surface: "#ffffff", text: "#45594d",
    muted: "#8b9f91", border: "#e0eee4", accent: "#94c6a1",
    soft: "#e3f5e9", button: "#8dc5a2", sidebar: "#eaf6ed"
  },
  peach: {
    background: "#fff6f1", surface: "#ffffff", text: "#624b42",
    muted: "#a18c82", border: "#f3e5dc", accent: "#e7a58a",
    soft: "#fce8df", button: "#e7a58a", sidebar: "#fff0e7"
  }
};

function applyPalette(name) {
  const palette = palettes[name] || palettes.pink;
  currentTheme = palettes[name] ? name : "pink";

  Object.entries({
    "--background": palette.background,
    "--surface": palette.surface,
    "--text": palette.text,
    "--muted": palette.muted,
    "--border": palette.border,
    "--accent": palette.accent,
    "--accent-soft": palette.soft,
    "--button-bg": palette.button,
    "--sidebar-bg": palette.sidebar
  }).forEach(([key, value]) => {
    document.documentElement.style.setProperty(key, value);
  });

  document.querySelectorAll(".theme-option").forEach(button => {
    button.classList.toggle("active", button.dataset.theme === currentTheme);
  });

  saveData();
}

document.querySelectorAll(".theme-option").forEach(button => {
  button.addEventListener("click", () => applyPalette(button.dataset.theme));
});

function applyDarkMode() {
  document.body.classList.toggle("dark-mode", darkMode);

  if ($("settings-theme-toggle")) {
    $("settings-theme-toggle").checked = darkMode;
  }
}

$("settings-theme-toggle")?.addEventListener("change", event => {
  darkMode = event.target.checked;
  applyDarkMode();
  saveData();
});

/* ==========================================
   TASKS
========================================== */

function resetTaskForm() {
  editingTaskId = null;
  $("task-form").reset();
  $("task-form-heading").textContent = "New task";
  $("task-submit").textContent = "Add task +";
  $("task-cancel").hidden = true;
}

function addOrUpdateTask(event) {
  event.preventDefault();

  const title = $("new-task").value.trim();
  if (!title) return;

  if (editingTaskId !== null) {
    const task = tasks.find(item => item.id === editingTaskId);

    if (task) {
      task.title = title;
      task.subject = $("task-subject").value;
      task.priority = $("task-priority").value;
      task.date = $("task-date").value;
    }
  } else {
    tasks.push({
      id: Date.now() + Math.random(),
      title,
      subject: $("task-subject").value || "Other",
      priority: $("task-priority").value || "medium",
      date: $("task-date").value || "",
      completed: false
    });
  }

  resetTaskForm();
  refreshAll();
}

$("task-form").addEventListener("submit", addOrUpdateTask);
$("task-cancel").addEventListener("click", resetTaskForm);

function editTask(id) {
  const task = tasks.find(item => item.id === id);
  if (!task) return;

  editingTaskId = id;
  $("new-task").value = task.title;
  $("task-subject").value = task.subject || "";
  $("task-priority").value = String(task.priority || "medium").toLowerCase();
  $("task-date").value = task.date || "";

  $("task-form-heading").textContent = "Edit assignment";
  $("task-submit").textContent = "Save changes";
  $("task-cancel").hidden = false;

  $("new-task").focus();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function deleteTask(id) {
  const task = tasks.find(item => item.id === id);
  if (!task || !confirm(`Delete "${task.title}"?`)) return;

  tasks = tasks.filter(item => item.id !== id);

  if (editingTaskId === id) resetTaskForm();

  refreshAll();
}

function toggleTask(id, completed) {
  const task = tasks.find(item => item.id === id);
  if (!task) return;

  task.completed = completed;
  updateAchievements();
  refreshAll();
}

function formatTaskDate(value) {
  if (!value) return "No due date";

  return new Date(value + "T00:00:00").toLocaleDateString([], {
    month: "short",
    day: "numeric",
    year: "numeric"
  });
}

function renderTaskItem(task, actions = true) {
  const item = document.createElement("div");
  item.className = `task-item ${task.completed ? "completed" : ""}`;

  const checkbox = document.createElement("input");
  checkbox.type = "checkbox";
  checkbox.checked = Boolean(task.completed);
  checkbox.setAttribute("aria-label", "Mark task complete");
  checkbox.addEventListener("change", () => toggleTask(task.id, checkbox.checked));

  const info = document.createElement("div");
  info.className = "task-info";

  const title = document.createElement("strong");
  title.textContent = task.title;

  const details = document.createElement("small");
  details.textContent = `${task.subject || "Other"} · Due: ${formatTaskDate(task.date)}`;

  info.append(title, details);

  const priority = document.createElement("span");
  priority.className = "task-priority";
  priority.textContent = `${task.priority || "medium"} priority`;

  item.append(checkbox, info, priority);

  if (actions) {
    const buttons = document.createElement("div");
    buttons.className = "task-actions";

    const edit = document.createElement("button");
    edit.type = "button";
    edit.className = "small-button";
    edit.textContent = "Edit";
    edit.addEventListener("click", () => editTask(task.id));

    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "small-button danger-button";
    remove.textContent = "Delete";
    remove.addEventListener("click", () => deleteTask(task.id));

    buttons.append(edit, remove);
    item.append(buttons);
  }

  return item;
}

function renderTasks() {
  const container = $("all-tasks");
  const dashboard = $("dashboard-tasks");

  if (!container || !dashboard) return;

  const sort = $("task-sort").value;
  const list = [...tasks];

  if (sort === "date") {
    list.sort((a, b) => (a.date || "9999").localeCompare(b.date || "9999"));
  } else if (sort === "priority") {
    const order = { high: 1, medium: 2, low: 3 };

    list.sort((a, b) =>
      (order[String(a.priority).toLowerCase()] || 2) -
      (order[String(b.priority).toLowerCase()] || 2)
    );
  } else if (sort === "created") {
    list.sort((a, b) => b.id - a.id);
  }

  container.replaceChildren();

  if (!list.length) {
    const empty = document.createElement("p");
    empty.className = "empty-state";
    empty.textContent = "No tasks yet. Add your first assignment above!";
    container.append(empty);
  } else {
    list.forEach(task => container.append(renderTaskItem(task)));
  }

  dashboard.replaceChildren();

  const upcoming = tasks
    .filter(task => !task.completed)
    .sort((a, b) => (a.date || "9999").localeCompare(b.date || "9999"))
    .slice(0, 4);

  if (!upcoming.length) {
    const empty = document.createElement("p");
    empty.className = "empty-state";
    empty.textContent = "You're all caught up! ♡";
    dashboard.append(empty);
  } else {
    upcoming.forEach(task => dashboard.append(renderTaskItem(task, false)));
  }

  updateProgress();
}

$("task-sort").addEventListener("change", renderTasks);

function updateProgress() {
  const total = tasks.length;
  const completed = tasks.filter(task => task.completed).length;
  const remaining = total - completed;
  const percent = total ? Math.round(completed / total * 100) : 0;

  $("remaining-count").textContent = remaining;
  $("completed-count").textContent = completed;
  $("progress-percent").textContent = percent + "%";
  $("progress-fill").style.width = percent + "%";

  $("progress-message").textContent =
    total === 0 ? "Add a task to start tracking your progress!" :
    percent === 100 ? "Amazing work! All tasks completed! ♡" :
    "Keep going. Every little step counts!";
}

/* ==========================================
   TIMETABLE
========================================== */

function getCheckedClassDays() {
  return [...document.querySelectorAll('input[name="class-day"]:checked')]
    .map(input => input.value);
}

function setCheckedClassDays(days) {
  document.querySelectorAll('input[name="class-day"]').forEach(input => {
    input.checked = days.includes(input.value);
  });
}

function resetClassForm() {
  editingClassId = null;
  $("class-form").reset();
  setCheckedClassDays([]);
  $("class-form-heading").textContent = "Add a class";
  $("class-submit").textContent = "Add class +";
  $("class-cancel").hidden = true;
}

function addOrUpdateClass(event) {
  event.preventDefault();

  const start = $("class-start").value;
  const end = $("class-end").value;
  const name = $("class-name").value.trim();

  if (!name) return;

  if (!start || !end || end <= start) {
    alert("Please choose an end time that is after the start time.");
    return;
  }

  const selectedDays = getCheckedClassDays();

  if (editingClassId !== null) {
    const item = classes.find(entry => entry.id === editingClassId);

    if (item) {
      Object.assign(item, {
        name,
        teacher: $("class-teacher").value.trim(),
        room: $("class-room").value.trim(),
        period: $("class-period").value.trim(),
        start,
        end,
        color: $("class-color").value
      });

      if (!item.weeklyDays) item.weeklyDays = {};
      item.weeklyDays[selectedWeekKey] = selectedDays;
    }
  } else {
    classes.push({
      id: Date.now() + Math.random(),
      name,
      teacher: $("class-teacher").value.trim(),
      room: $("class-room").value.trim(),
      period: $("class-period").value.trim(),
      start,
      end,
      color: $("class-color").value,
      weeklyDays: { [selectedWeekKey]: selectedDays }
    });
  }

  resetClassForm();
  refreshAll();
}

$("class-form").addEventListener("submit", addOrUpdateClass);
$("class-cancel").addEventListener("click", resetClassForm);

function editClass(id) {
  const item = classes.find(entry => entry.id === id);
  if (!item) return;

  editingClassId = id;

  $("class-name").value = item.name || "";
  $("class-teacher").value = item.teacher || "";
  $("class-room").value = item.room || "";
  $("class-period").value = item.period || "";
  $("class-start").value = item.start || "";
  $("class-end").value = item.end || "";
  $("class-color").value = item.color || "#e8b7cb";

  setCheckedClassDays(getDaysForWeek(item, selectedWeekKey));

  $("class-form-heading").textContent = "Edit class";
  $("class-submit").textContent = "Save changes";
  $("class-cancel").hidden = false;

  $("class-name").focus();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function deleteClass(id) {
  const item = classes.find(entry => entry.id === id);

  if (!item || !confirm(`Delete ${item.name} from your timetable completely?`)) return;

  classes = classes.filter(entry => entry.id !== id);

  if (editingClassId === id) resetClassForm();

  refreshAll();
}

function formatClassTime(value) {
  if (!value) return "";

  const [hours, minutes] = value.split(":");
  const date = new Date();

  date.setHours(Number(hours), Number(minutes), 0, 0);

  return date.toLocaleTimeString([], {
    hour: "numeric",
    minute: "2-digit"
  });
}

function formatWeekRange(key) {
  const start = new Date(key + "T00:00:00");
  const end = new Date(start);

  end.setDate(end.getDate() + 6);

  return `${start.toLocaleDateString([], { month: "short", day: "numeric" })} – ${end.toLocaleDateString([], { month: "short", day: "numeric", year: "numeric" })}`;
}

function updateScheduleWeekLabel() {
  $("schedule-week-label").textContent =
    `Showing schedule for ${formatWeekRange(selectedWeekKey)}`;
}

function changeSelectedWeek(date) {
  selectedWeekKey = getWeekKey(date);
  $("schedule-week").value = selectedWeekKey;

  resetClassForm();
  renderTimetable();
  renderDashboard();
  saveData();
}

function createClassCard(item) {
  const card = document.createElement("div");
  card.className = "class-item";
  card.style.setProperty("--class-color", item.color || "#d69bb6");

  const info = document.createElement("div");
  info.className = "class-item-info";

  const name = document.createElement("strong");
  name.textContent = item.name;

  const details = document.createElement("small");
  details.textContent = [
    item.period,
    item.teacher ? "Teacher: " + item.teacher : "",
    item.room ? "Room: " + item.room : ""
  ].filter(Boolean).join(" · ") || "Class details not added";

  info.append(name, details);

  const time = document.createElement("span");
  time.className = "class-time";
  time.textContent = `${formatClassTime(item.start)} – ${formatClassTime(item.end)}`;

  const actions = document.createElement("div");
  actions.className = "class-actions";

  const edit = document.createElement("button");
  edit.type = "button";
  edit.className = "small-button";
  edit.textContent = "Edit";
  edit.addEventListener("click", () => editClass(item.id));

  const remove = document.createElement("button");
  remove.type = "button";
  remove.className = "small-button danger-button";
  remove.textContent = "Delete";
  remove.addEventListener("click", () => deleteClass(item.id));

  actions.append(edit, remove);
  card.append(info, time, actions);

  return card;
}

function renderTimetable() {
  const container = $("timetable-list");
  if (!container) return;

  container.replaceChildren();
  updateScheduleWeekLabel();

  dayOrder.forEach(day => {
    const dayClasses = classes
      .filter(item => getDaysForWeek(item, selectedWeekKey).includes(day))
      .sort((a, b) => (a.start || "").localeCompare(b.start || ""));

    if (!dayClasses.length) return;

    const group = document.createElement("div");
    group.className = "class-day-group";

    const heading = document.createElement("h4");
    heading.className = "class-day-title";
    heading.textContent = day;

    group.append(heading);

    dayClasses.forEach(item => group.append(createClassCard(item)));
    container.append(group);
  });

  const unscheduled = classes.filter(item =>
    !getDaysForWeek(item, selectedWeekKey).length
  );

  if (unscheduled.length) {
    const group = document.createElement("div");
    group.className = "class-day-group";

    const heading = document.createElement("h4");
    heading.className = "class-day-title";
    heading.textContent = "Not scheduled this week";

    const note = document.createElement("p");
    note.className = "week-helper";
    note.textContent = "These classes are saved, but don't have any days checked for this week.";

    group.append(heading, note);
    unscheduled.forEach(item => group.append(createClassCard(item)));
    container.append(group);
  }

  if (!classes.length) {
    const empty = document.createElement("p");
    empty.className = "empty-state";
    empty.textContent = "Add your classes to create your timetable ♡";
    container.append(empty);
  }
}

$("schedule-week").value = selectedWeekKey;

$("schedule-week").addEventListener("change", event => {
  if (event.target.value) {
    changeSelectedWeek(new Date(event.target.value + "T00:00:00"));
  }
});

$("schedule-previous-week").addEventListener("click", () => {
  const date = new Date(selectedWeekKey + "T00:00:00");
  date.setDate(date.getDate() - 7);
  changeSelectedWeek(date);
});

$("schedule-next-week").addEventListener("click", () => {
  const date = new Date(selectedWeekKey + "T00:00:00");
  date.setDate(date.getDate() + 7);
  changeSelectedWeek(date);
});

$("schedule-current-week").addEventListener("click", () => {
  changeSelectedWeek(new Date());
});

function renderDashboard() {
  const todayName = new Date().toLocaleDateString("en-US", {
    weekday: "long"
  });

  const week = getWeekKey(new Date());

  const todayClasses = classes
    .filter(item => getDaysForWeek(item, week).includes(todayName))
    .sort((a, b) => (a.start || "").localeCompare(b.start || ""));

  $("today-class-count").textContent = todayClasses.length;

  const container = $("dashboard-schedule");
  container.replaceChildren();

  if (!todayClasses.length) {
    const empty = document.createElement("p");
    empty.className = "empty-state";
    empty.textContent = "No classes scheduled for today. ♡";
    container.append(empty);
  } else {
    todayClasses.forEach(item => {
      const row = document.createElement("div");
      row.className = "schedule-item";
      row.style.borderLeft = `4px solid ${item.color || "#d69bb6"}`;

      const name = document.createElement("strong");
      name.textContent = item.name;

      const time = document.createElement("span");
      time.textContent =
        `${formatClassTime(item.start)}${item.room ? " · Room " + item.room : ""}`;

      row.append(name, time);
      container.append(row);
    });
  }

  renderTasks();
}

/* ==========================================
   CALENDAR
========================================== */

let calendarView = "month";
let calendarDate = new Date();

function getTasksForDate(date) {
  return tasks.filter(task => task.date === dateKey(date));
}

function createCalendarEvent(task) {
  const event = document.createElement("div");
  event.className = "calendar-event";
  event.textContent = task.title;

  if (task.completed) {
    event.style.opacity = ".55";
    event.style.textDecoration = "line-through";
  }

  return event;
}

function createCalendarDay(date, extra = "") {
  const cell = document.createElement("div");
  cell.className = `calendar-day ${extra}`;

  if (dateKey(date) === dateKey(new Date())) {
    cell.classList.add("today");
  }

  const number = document.createElement("div");
  number.className = "calendar-day-number";
  number.textContent = date.getDate();

  cell.append(number);

  getTasksForDate(date).forEach(task => {
    cell.append(createCalendarEvent(task));
  });

  return cell;
}

function renderMonthView() {
  $("calendar-view-title").textContent =
    calendarDate.toLocaleDateString([], { month: "long", year: "numeric" });

  const grid = document.createElement("div");
  grid.className = "calendar-grid month-grid";

  ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].forEach(day => {
    const heading = document.createElement("div");
    heading.className = "calendar-weekday";
    heading.textContent = day;
    grid.append(heading);
  });

  const first = new Date(calendarDate.getFullYear(), calendarDate.getMonth(), 1);
  const offset = (first.getDay() + 6) % 7;
  const start = new Date(
    calendarDate.getFullYear(),
    calendarDate.getMonth(),
    1 - offset
  );

  for (let i = 0; i < 42; i++) {
    const date = new Date(start);
    date.setDate(start.getDate() + i);

    grid.append(createCalendarDay(
      date,
      date.getMonth() !== calendarDate.getMonth() ? "outside-month" : ""
    ));
  }

  document.querySelector(".calendar-placeholder").replaceChildren(grid);
}

function renderWeekView() {
  const start = getMonday(calendarDate);
  const end = new Date(start);
  end.setDate(end.getDate() + 6);

  $("calendar-view-title").textContent =
    start.toLocaleDateString([], { month: "short", day: "numeric" }) + " – " +
    end.toLocaleDateString([], { month: "short", day: "numeric", year: "numeric" });

  const grid = document.createElement("div");
  grid.className = "calendar-grid week-grid";

  for (let i = 0; i < 7; i++) {
    const date = new Date(start);
    date.setDate(start.getDate() + i);

    const column = document.createElement("div");
    column.className = "calendar-week-column";

    if (dateKey(date) === dateKey(new Date())) {
      column.classList.add("today");
    }

    const heading = document.createElement("div");
    heading.className = "calendar-week-heading";
    heading.textContent = date.toLocaleDateString([], {
      weekday: "short",
      day: "numeric"
    });

    column.append(heading);

    const events = getTasksForDate(date);

    if (!events.length) {
      const empty = document.createElement("p");
      empty.className = "calendar-empty";
      empty.textContent = "No tasks";
      column.append(empty);
    } else {
      events.forEach(task => column.append(createCalendarEvent(task)));
    }

    grid.append(column);
  }

  document.querySelector(".calendar-placeholder").replaceChildren(grid);
}

function renderDayView() {
  $("calendar-view-title").textContent =
    calendarDate.toLocaleDateString([], {
      weekday: "long",
      month: "long",
      day: "numeric",
      year: "numeric"
    });

  const container = document.createElement("div");
  container.className = "calendar-day-view";

  const events = getTasksForDate(calendarDate);

  if (!events.length) {
    const empty = document.createElement("p");
    empty.className = "calendar-empty";
    empty.textContent = "Nothing scheduled for this day. Enjoy the breathing room! ♡";
    container.append(empty);
  } else {
    events.forEach(task => {
      const event = document.createElement("div");
      event.className = "calendar-day-event";

      const title = document.createElement("strong");
      title.textContent = task.title;

      const subject = document.createElement("span");
      subject.textContent = task.subject || "Other";

      const priority = document.createElement("small");
      priority.textContent = `${task.priority || "medium"} priority`;

      event.append(title, subject, priority);
      container.append(event);
    });
  }

  document.querySelector(".calendar-placeholder").replaceChildren(container);
}

function renderCalendar() {
  if (calendarView === "month") renderMonthView();
  if (calendarView === "week") renderWeekView();
  if (calendarView === "day") renderDayView();
}

$("calendar-previous").addEventListener("click", () => {
  if (calendarView === "month") {
    calendarDate = new Date(
      calendarDate.getFullYear(),
      calendarDate.getMonth() - 1,
      1
    );
  } else {
    calendarDate.setDate(
      calendarDate.getDate() + (calendarView === "week" ? -7 : -1)
    );
  }

  renderCalendar();
});

$("calendar-next").addEventListener("click", () => {
  if (calendarView === "month") {
    calendarDate = new Date(
      calendarDate.getFullYear(),
      calendarDate.getMonth() + 1,
      1
    );
  } else {
    calendarDate.setDate(
      calendarDate.getDate() + (calendarView === "week" ? 7 : 1)
    );
  }

  renderCalendar();
});

$("calendar-today").addEventListener("click", () => {
  calendarDate = new Date();
  renderCalendar();
});

document.querySelectorAll(".view-btn").forEach(button => {
  button.addEventListener("click", () => {
    calendarView = button.dataset.view;

    document.querySelectorAll(".view-btn").forEach(item => {
      item.classList.toggle("active", item === button);
    });

    renderCalendar();
  });
});

/* ==========================================
   FOCUS TIMER
   CUSTOM TIMER FIX
========================================== */

const timerModes = {
  pomodoro: 1500,
  short: 300,
  long: 900
};

function formatTime(seconds) {
  seconds = Math.max(0, Number(seconds) || 0);

  const minutes = Math.floor(seconds / 60);
  const remaining = seconds % 60;

  return `${String(minutes).padStart(2, "0")}:${String(remaining).padStart(2, "0")}`;
}

function showCustomTimerArea(show) {
  const area = $("custom-timer-area");
  if (!area) return;

  area.hidden = !show;

  if (show) {
    area.style.setProperty("display", "block", "important");
  } else {
    area.style.removeProperty("display");
  }
}

function updateTimerDisplay() {
  if ($("timer-display")) {
    $("timer-display").textContent = formatTime(remainingSeconds);
  }

  if ($("timer-start")) {
    $("timer-start").textContent = timerRunning ? "Pause" : "Start focus";
  }

  if ($("session-count")) {
    $("session-count").textContent = completedSessions;
  }

  if ($("study-minutes")) {
    $("study-minutes").textContent = completedStudyMinutes;
  }

  if (timerRunning && $("timer-status")) {
    $("timer-status").textContent = "You're doing great. Stay focused! ♡";
  }
}

function stopTimerInterval() {
  clearInterval(timerInterval);
  timerInterval = null;
}

function finishTimer() {
  stopTimerInterval();

  const focus = timerMode === "pomodoro" || timerMode === "custom";
  const minutes = Math.round(timerDuration / 60);

  if (focus) {
    completedSessions++;
    completedStudyMinutes += minutes;
    awardGardenFlower(minutes);
  }

  timerRunning = false;
  timerEndAt = null;
  remainingSeconds = 0;

  updateTimerDisplay();

  if ($("timer-status")) {
    $("timer-status").textContent = "Session complete! Great job! ♡";
  }

  updateAchievements();
  saveData();
}

function tickTimer() {
  if (!timerRunning || !timerEndAt) return;

  remainingSeconds = Math.max(
    0,
    Math.ceil((timerEndAt - Date.now()) / 1000)
  );

  if (remainingSeconds <= 0) {
    finishTimer();
  } else {
    updateTimerDisplay();
  }
}

function startTimerInterval() {
  stopTimerInterval();
  timerInterval = setInterval(tickTimer, 250);
}

function toggleTimer() {
  if (timerRunning) {
    remainingSeconds = Math.max(
      0,
      Math.ceil((timerEndAt - Date.now()) / 1000)
    );

    timerRunning = false;
    timerEndAt = null;
    stopTimerInterval();
  } else {
    if (timerMode === "custom" && !customTimerSet) {
      alert("Please set your custom focus time first! ♡");
      $("custom-minutes")?.focus();
      return;
    }

    if (remainingSeconds <= 0) {
      remainingSeconds = timerDuration;
    }

    timerRunning = true;
    timerEndAt = Date.now() + remainingSeconds * 1000;
    startTimerInterval();
  }

  updateTimerDisplay();
  saveData();
}

function resetTimer() {
  stopTimerInterval();

  timerRunning = false;
  timerEndAt = null;
  remainingSeconds = timerDuration;

  if ($("timer-status")) {
    $("timer-status").textContent = "Ready when you are ♡";
  }

  updateTimerDisplay();
  saveData();
}

function chooseTimerMode(mode) {
  if (!timerModes[mode]) return;

  stopTimerInterval();

  timerMode = mode;
  timerDuration = timerModes[mode];
  remainingSeconds = timerDuration;
  timerRunning = false;
  timerEndAt = null;
  customTimerSet = false;

  document.querySelectorAll(".timer-mode").forEach(button => {
    button.classList.toggle("active", button.dataset.mode === mode);
  });

  showCustomTimerArea(false);

  $("timer-status").textContent = "Ready when you are ♡";

  updateTimerDisplay();
  saveData();
}

/* Timer mode buttons */
document.querySelectorAll(".timer-mode").forEach(button => {
  button.addEventListener("click", () => {
    const mode = button.dataset.mode;

    if (mode === "custom") {
      stopTimerInterval();

      timerMode = "custom";
      timerRunning = false;
      timerEndAt = null;
      customTimerSet = false;

      document.querySelectorAll(".timer-mode").forEach(item => {
        item.classList.toggle("active", item.dataset.mode === "custom");
      });

      showCustomTimerArea(true);

      $("timer-status").textContent = "Choose your focus time ♡";

      updateTimerDisplay();
      saveData();

      $("custom-minutes").focus();
    } else {
      chooseTimerMode(mode);
    }
  });
});

/* Set custom timer */
$("set-custom-timer").addEventListener("click", () => {
  const input = $("custom-minutes");
  const minutes = Number(input.value);

  if (
    !Number.isInteger(minutes) ||
    minutes < 1 ||
    minutes > 180
  ) {
    alert("Please enter a whole number between 1 and 180 minutes.");
    input.focus();
    return;
  }

  stopTimerInterval();

  timerMode = "custom";
  timerDuration = minutes * 60;
  remainingSeconds = timerDuration;
  timerRunning = false;
  timerEndAt = null;
  customTimerSet = true;

  document.querySelectorAll(".timer-mode").forEach(button => {
    button.classList.toggle("active", button.dataset.mode === "custom");
  });

  showCustomTimerArea(true);

  $("timer-status").textContent = "Ready when you are ♡";

  updateTimerDisplay();
  saveData();
});

$("timer-start").addEventListener("click", toggleTimer);
$("timer-reset").addEventListener("click", resetTimer);

/* ==========================================
   DAILY QUOTES
========================================== */

const studyQuotes = [
  ["I am the master of my fate, I am the captain of my soul.", "William Ernest Henley · Invictus"],
  ["Be patient toward all that is unsolved in your heart.", "Rainer Maria Rilke · Letters to a Young Poet"],
  ["Hope is the thing with feathers that perches in the soul.", "Emily Dickinson"],
  ["To strive, to seek, to find, and not to yield.", "Alfred, Lord Tennyson · Ulysses"],
  ["I contain multitudes.", "Walt Whitman · Song of Myself"],
  ["Tell me, what is it you plan to do with your one wild and precious life?", "Mary Oliver · The Summer Day"],
  ["What is this life if, full of care, we have no time to stand and stare.", "W. H. Davies · Leisure"],
  ["The best way out is always through.", "Robert Frost · A Servant to Servants"],
  ["No man is an island, entire of itself.", "John Donne · Meditation XVII"],
  ["The woods are lovely, dark and deep, but I have promises to keep.", "Robert Frost · Stopping by Woods on a Snowy Evening"],
  ["Act well your part; there all the honour lies.", "Alexander Pope · An Essay on Man"],
  ["Our doubts are traitors, and make us lose the good we oft might win, by fearing to attempt.", "William Shakespeare · Measure for Measure"],
  ["There is nothing either good or bad, but thinking makes it so.", "William Shakespeare · Hamlet"],
  ["Forever is composed of nows.", "Emily Dickinson"],
  ["I dwell in possibility.", "Emily Dickinson"],
  ["The flower that blooms in adversity is the most rare and beautiful of all.", "Mulan · Disney"],
  ["It is never too late to be what you might have been.", "Commonly attributed to George Eliot · attribution unverified"],
  ["There is some good in this world, and it's worth fighting for.", "J. R. R. Tolkien · The Two Towers"],
  ["Even the darkest night will end and the sun will rise.", "Victor Hugo · Les Misérables"],
  ["And now that you don't have to be perfect, you can be good.", "John Steinbeck · East of Eden"],
  ["Nothing can bring you peace but yourself.", "Ralph Waldo Emerson · Self-Reliance"],
  ["The world is full of magic things, patiently waiting for our senses to grow sharper.", "Commonly attributed to W. B. Yeats · source uncertain"],
  ["Do not spoil what you have by desiring what you have not.", "Epicurus · Vatican Sayings"],
  ["There is no exquisite beauty without some strangeness in the proportion.", "Edgar Allan Poe · Ligeia"],
  ["We are all in the gutter, but some of us are looking at the stars.", "Oscar Wilde · Lady Windermere's Fan"],
  ["A thing of beauty is a joy for ever.", "John Keats · Endymion"],
  ["The soul should always stand ajar, ready to welcome the ecstatic experience.", "Emily Dickinson"],
  ["How wild it was, to let it be.", "Cheryl Strayed · Wild"],
  ["I took a deep breath and listened to the old brag of my heart. I am, I am, I am.", "Sylvia Plath · The Bell Jar"],
  ["There is a crack in everything. That's how the light gets in.", "Leonard Cohen · Anthem"],
  ["May you always have a shell in your pocket and sand in your shoes.", "Traditional saying · attribution unknown"],
  ["Be soft. Do not let the world make you hard.", "Iain Thomas · I Wrote This for You"],
  ["The cure for anything is salt water: sweat, tears, or the sea.", "Commonly attributed to Isak Dinesen"],
  ["You are not a drop in the ocean. You are the entire ocean in a drop.", "Commonly attributed to Rumi · attribution disputed"],
  ["We must be willing to let go of the life we have planned, so as to accept the life that is waiting for us.", "Joseph Campbell"],
  ["There is always light, if only we're brave enough to see it. If only we're brave enough to be it.", "Amanda Gorman · The Hill We Climb"],
  ["Nothing is worth more than this day.", "Commonly attributed to Goethe"],
  ["I am not afraid of storms, for I am learning how to sail my ship.", "Louisa May Alcott · Little Women"],
  ["Let everything happen to you: beauty and terror. Just keep going. No feeling is final.", "Rainer Maria Rilke · Go to the Limits of Your Longing"],
  ["Perhaps one did not want to be loved so much as to be understood.", "George Orwell · 1984"],
  ["You are allowed to grow at your own pace.", "A StudySpace reminder"],
  ["A little progress is still progress.", "A StudySpace reminder"],
  ["You do not need to have everything figured out today.", "A StudySpace reminder"],
  ["Make room for rest. You deserve that, too.", "A StudySpace reminder"],
  ["Your journey does not have to look like anyone else's.", "A StudySpace reminder"],
  ["Even the smallest steps can take you somewhere beautiful.", "A StudySpace reminder"],
  ["You can begin again as many times as you need.", "A StudySpace reminder"],
  ["Let yourself be a work in progress.", "A StudySpace reminder"]
];

function getDailyQuote() {
  const today = dateKey(new Date());
  let savedQuote = null;

  try {
    savedQuote = JSON.parse(localStorage.getItem(QUOTE_STORAGE_KEY));
  } catch {}

  if (
    savedQuote?.date === today &&
    Number.isInteger(savedQuote.index) &&
    studyQuotes[savedQuote.index]
  ) {
    return studyQuotes[savedQuote.index];
  }

  let index = Math.floor(Math.random() * studyQuotes.length);

  if (savedQuote && studyQuotes.length > 1) {
    while (index === savedQuote.index) {
      index = Math.floor(Math.random() * studyQuotes.length);
    }
  }

  localStorage.setItem(
    QUOTE_STORAGE_KEY,
    JSON.stringify({ date: today, index })
  );

  return studyQuotes[index];
}

const todaysQuote = getDailyQuote();

/* ==========================================
   STUDY GARDEN
========================================== */

const gardenDefaults = {
  flowers: {},
  flowerBadgesVisible: true,
  stickers: [],
  achievements: []
};

let gardenData = { ...gardenDefaults };

try {
  const oldGarden = JSON.parse(localStorage.getItem(GARDEN_STORAGE_KEY));

  if (oldGarden && typeof oldGarden === "object") {
    gardenData = {
      ...gardenDefaults,
      ...oldGarden,
      flowers: oldGarden.flowers || {},
      stickers: Array.isArray(oldGarden.stickers) ? oldGarden.stickers : [],
      achievements: Array.isArray(oldGarden.achievements) ? oldGarden.achievements : []
    };
  }
} catch {}

function saveGardenData() {
  try {
    localStorage.setItem(GARDEN_STORAGE_KEY, JSON.stringify(gardenData));
  } catch (error) {
    console.error("Could not save garden:", error);
  }
}

/* Apply the saved appearance only after gardenData exists. */
applyPalette(currentTheme);
applyDarkMode();

const flowerRewards = [
  { id: "clover", name: "Clover Bloom", emoji: "🍀", minutes: 1, rarity: "Common", description: "A tiny beginning." },
  { id: "tulip", name: "Tulip", emoji: "🌷", minutes: 5, rarity: "Common", description: "A little more progress." },
  { id: "chrysanthemum", name: "Chrysanthemum", emoji: "🌼", minutes: 10, rarity: "Common", description: "A bright little bloom." },
  { id: "daisy", name: "Daisy", emoji: "🌼", minutes: 15, rarity: "Common", description: "A fresh start." },
  { id: "anemone", name: "Anemone", emoji: "🌸", minutes: 20, rarity: "Uncommon", description: "A lovely milestone." },
  { id: "forgetmenot", name: "Forget-me-not", emoji: "💠", minutes: 30, rarity: "Uncommon", description: "A little reminder of your progress." },
  { id: "ranunculus", name: "Ranunculus", emoji: "🌺", minutes: 45, rarity: "Uncommon", description: "Layers of lovely progress." },
  { id: "bluepoppy", name: "Blue Poppy", emoji: "🪻", minutes: 60, rarity: "Rare", description: "A special hour of focus." },
  { id: "foxglove", name: "Foxglove", emoji: "💮", minutes: 90, rarity: "Rare", description: "A beautiful milestone." },
  { id: "moonflower", name: "Moonflower", emoji: "🌙", minutes: 120, rarity: "Very rare", description: "A remarkable garden discovery." },
  { id: "starjasmine", name: "Star Jasmine", emoji: "✨", minutes: 150, rarity: "Very rare", description: "A sparkling achievement." },
  { id: "lily", name: "Lily of the Valley", emoji: "🤍", minutes: 180, rarity: "Legendary", description: "Your rarest flower." }
];

function getFlowerForSession(minutes) {
  return [...flowerRewards].reverse().find(flower => minutes >= flower.minutes);
}

function awardGardenFlower(minutes) {
  const flower = getFlowerForSession(minutes);
  if (!flower) return;

  gardenData.flowers[flower.id] = (gardenData.flowers[flower.id] || 0) + 1;

  saveGardenData();
  renderGarden();

  $("timer-status").textContent =
    `${flower.emoji} You grew a ${flower.name}! Lovely work. ♡`;
}

function getTotalFlowers() {
  return Object.values(gardenData.flowers)
    .reduce((sum, count) => sum + Number(count || 0), 0);
}

function getSpeciesCount() {
  return flowerRewards.filter(flower =>
    (gardenData.flowers[flower.id] || 0) > 0
  ).length;
}

const gardenAchievements = [
  { id: "first_flower", name: "First Bloom", emoji: "🌷", description: "Collect your first flower.", check: () => getTotalFlowers() >= 1 },
  { id: "five_flowers", name: "Little Bouquet", emoji: "💐", description: "Collect five flowers.", check: () => getTotalFlowers() >= 5 },
  { id: "ten_flowers", name: "Growing Garden", emoji: "🌻", description: "Collect ten flowers.", check: () => getTotalFlowers() >= 10 },
  { id: "five_species", name: "Flower Explorer", emoji: "🪻", description: "Discover five flower varieties.", check: () => getSpeciesCount() >= 5 },
  { id: "ten_sessions", name: "Finding Your Focus", emoji: "📚", description: "Complete ten focus sessions.", check: () => completedSessions >= 10 },
  { id: "twenty_sessions", name: "Steady Progress", emoji: "🌱", description: "Complete twenty focus sessions.", check: () => completedSessions >= 20 },
  { id: "ten_tasks", name: "Getting Things Done", emoji: "📝", description: "Complete ten assignments.", check: () => tasks.filter(task => task.completed).length >= 10 },
  { id: "twentyfive_tasks", name: "Task Tamer", emoji: "⭐", description: "Complete twenty-five assignments.", check: () => tasks.filter(task => task.completed).length >= 25 },
  { id: "lily_collector", name: "A Rare Discovery", emoji: "🤍", description: "Unlock Lily of the Valley.", check: () => (gardenData.flowers.lily || 0) > 0 }
];

function updateAchievements() {
  let changed = false;

  gardenAchievements.forEach(item => {
    if (item.check() && !gardenData.achievements.includes(item.id)) {
      gardenData.achievements.push(item.id);
      changed = true;
    }
  });

  if (changed) {
    saveGardenData();
  }
}

function renderAchievements() {
  const container = $("garden-achievements") || $("achievement-list");
  if (!container) return;

  container.replaceChildren();

  gardenAchievements.forEach(item => {
    const unlocked = gardenData.achievements.includes(item.id);

    const card = document.createElement("div");
    card.className = `achievement-card ${unlocked ? "" : "locked"}`;

    const icon = document.createElement("span");
    icon.className = "achievement-icon";
    icon.textContent = item.emoji;

    const details = document.createElement("div");

    const name = document.createElement("strong");
    name.textContent = item.name;

    const description = document.createElement("small");
    description.textContent = unlocked ? "Unlocked! ♡" : item.description;

    details.append(name, description);
    card.append(icon, details);
    container.append(card);
  });
}

const gardenStickers = [
  "🌷", "🌸", "🌼", "🌻", "🪻", "🦋", "🐝", "🐞", "🍄", "🌿",
  "☁️", "🌈", "⭐", "💗", "✨", "🍓", "🌙", "🧚", "🪺", "💐"
];

function createGardenExtras() {
  if ($("garden-extras")) return;

  const page = $("page-garden");
  const extras = document.createElement("div");

  extras.id = "garden-extras";
  extras.className = "garden-extra-grid";

  const achievementsPanel = $("garden-achievements")
    ? ""
    : `
      <div class="panel">
        <div class="panel-heading">
          <div>
            <h3>Your achievements</h3>
            <p class="week-helper">Little milestones worth celebrating.</p>
          </div>
          <span>🏅</span>
        </div>
        <div id="achievement-list" class="achievement-list"></div>
      </div>
    `;

  extras.innerHTML = `
    <div class="panel">
      <div class="panel-heading">
        <div>
          <h3>Your garden stickers</h3>
          <p class="week-helper">Choose little decorations for your garden.</p>
        </div>
        <span>🦋</span>
      </div>
      <div id="garden-sticker-board" class="garden-sticker-board"></div>
      <div id="garden-sticker-picker" class="sticker-picker"></div>
      <p class="garden-note">Select a sticker to add it. Select it again to remove it.</p>
    </div>

    ${achievementsPanel}
  `;

  const quoteCard = page.querySelector(".garden-quote-card");

  if (quoteCard) {
    page.insertBefore(extras, quoteCard);
  } else {
    page.append(extras);
  }
}

function renderStickers() {
  const board = $("garden-sticker-board");
  const picker = $("garden-sticker-picker");

  if (!board || !picker) return;

  board.replaceChildren();
  picker.replaceChildren();

  if (!gardenData.stickers.length) {
    const message = document.createElement("p");
    message.className = "empty-state";
    message.textContent = "Your garden is waiting for its first decoration! ♡";
    board.append(message);
  } else {
    gardenData.stickers.forEach(sticker => {
      const decoration = document.createElement("span");
      decoration.className = "garden-sticker";
      decoration.textContent = sticker;
      board.append(decoration);
    });
  }

  gardenStickers.forEach(sticker => {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = sticker;

    const selected = gardenData.stickers.includes(sticker);

    button.classList.toggle("selected", selected);
    button.setAttribute(
      "aria-label",
      selected ? `Remove ${sticker}` : `Add ${sticker}`
    );

    button.addEventListener("click", () => {
      if (gardenData.stickers.includes(sticker)) {
        gardenData.stickers = gardenData.stickers.filter(item => item !== sticker);
      } else {
        gardenData.stickers.push(sticker);
      }

      saveGardenData();
      renderStickers();
    });

    picker.append(button);
  });
}

function renderFlowerCollection() {
  const container = $("flower-collection");
  const guide = $("flower-field-guide");

  if (!container || !guide) return;

  container.replaceChildren();
  guide.replaceChildren();

  flowerRewards.forEach(flower => {
    const count = gardenData.flowers[flower.id] || 0;
    const unlocked = count > 0;

    const card = document.createElement("div");
    card.className = "flower-card";

    if (!unlocked) card.classList.add("locked");

    if (flower.rarity === "Rare" || flower.rarity === "Very rare") {
      card.classList.add("rare");
    }

    if (flower.rarity === "Legendary") {
      card.classList.add("legendary");
    }

    const emoji = document.createElement("span");
    emoji.className = "flower-emoji";
    emoji.textContent = unlocked ? flower.emoji : "❔";

    const name = document.createElement("strong");
    name.textContent = unlocked ? flower.name : "Undiscovered flower";

    const description = document.createElement("small");
    description.textContent = unlocked
      ? flower.description
      : `Complete a ${flower.minutes}-minute focus session to discover it.`;

    const countLabel = document.createElement("div");
    countLabel.className = "flower-count";
    countLabel.textContent = unlocked
      ? `Collected: ${count}`
      : "Not discovered yet";

    const rarity = document.createElement("span");
    rarity.className = "rarity-label";
    rarity.textContent = flower.rarity;

    card.append(emoji, name, description, countLabel, rarity);
    container.append(card);

    const guideCard = document.createElement("div");
    guideCard.className = "flower-card";

    const guideEmoji = document.createElement("span");
    guideEmoji.className = "flower-emoji";
    guideEmoji.textContent = flower.emoji;

    const guideName = document.createElement("strong");
    guideName.textContent = flower.name;

    const guideTime = document.createElement("small");
    guideTime.textContent = `${flower.minutes} minutes of focus`;

    const guideRarity = document.createElement("span");
    guideRarity.className = "rarity-label";
    guideRarity.textContent = flower.rarity;

    guideCard.append(guideEmoji, guideName, guideTime, guideRarity);
    guide.append(guideCard);
  });
}

function renderQuoteBadges() {
  ["quote-flower-badges", "garden-quote-badges"].forEach(id => {
    const container = $(id);
    if (!container) return;

    container.replaceChildren();

    if (!gardenData.flowerBadgesVisible) return;

    flowerRewards.forEach(flower => {
      const count = gardenData.flowers[flower.id] || 0;
      if (!count) return;

      const badge = document.createElement("span");
      badge.className = "flower-badge";
      badge.textContent = `${flower.emoji} ${flower.name} ×${count}`;

      container.append(badge);
    });
  });
}

function renderDailyQuote() {
  const [quoteText, authorText] = todaysQuote;

  ["daily-quote", "garden-daily-quote"].forEach(id => {
    if ($(id)) $(id).textContent = quoteText;
  });

  ["daily-quote-author", "garden-quote-author"].forEach(id => {
    if ($(id)) $(id).textContent = "— " + authorText;
  });

  renderQuoteBadges();
}

if ($("flower-badges-toggle")) {
  $("flower-badges-toggle").checked = gardenData.flowerBadgesVisible;

  $("flower-badges-toggle").addEventListener("change", event => {
    gardenData.flowerBadgesVisible = event.target.checked;
    saveGardenData();
    renderQuoteBadges();
  });
}

function renderGardenStats() {
  if ($("garden-flower-count")) {
    $("garden-flower-count").textContent = getTotalFlowers();
  }

  if ($("garden-minute-count")) {
    $("garden-minute-count").textContent = completedStudyMinutes;
  }

  if ($("garden-species-count")) {
    $("garden-species-count").textContent = getSpeciesCount();
  }
}

function renderGarden() {
  createGardenExtras();
  updateAchievements();
  renderGardenStats();
  renderFlowerCollection();
  renderStickers();
  renderAchievements();
  renderQuoteBadges();
}

/* ==========================================
   REFRESH AND RESTORE
========================================== */

function refreshAll() {
  renderTasks();
  renderTimetable();
  renderDashboard();
  renderCalendar();
  updateAchievements();
  renderAchievements();
  renderGardenStats();
  saveData();
}

/* Restore a timer that was running before refresh */
if (saved.timerRunning && saved.timerEndAt) {
  remainingSeconds = Math.max(
    0,
    Math.ceil((saved.timerEndAt - Date.now()) / 1000)
  );

  if (remainingSeconds > 0) {
    timerRunning = true;
    startTimerInterval();
  } else {
    timerRunning = true;
    finishTimer();
  }
}

/* Validate restored timer mode */
if (!timerModes[timerMode] && timerMode !== "custom") {
  timerMode = "pomodoro";
  timerDuration = timerModes.pomodoro;
  remainingSeconds = timerDuration;
}

/* Restore active timer button */
document.querySelectorAll(".timer-mode").forEach(button => {
  button.classList.toggle("active", button.dataset.mode === timerMode);
});

/* Restore custom input visibility */
showCustomTimerArea(timerMode === "custom");

/* Restore the saved custom minutes in the input */
if (timerMode === "custom" && $("custom-minutes")) {
  $("custom-minutes").value = Math.max(
    1,
    Math.min(180, Math.round(timerDuration / 60))
  );
}

/* Initial page rendering */
renderDailyQuote();
renderTasks();
renderTimetable();
renderDashboard();
renderCalendar();
renderGarden();
updateTimerDisplay();
showPage("dashboard");
saveData();

console.log("StudySpace is ready! ♡");
