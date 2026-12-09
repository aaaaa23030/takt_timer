
let timeDisplay = document.getElementById("time");
const statusDisplay = document.getElementById("status");
const startButton = document.getElementById("start");
const resetButton = document.getElementById("reset");
const presetButtons = document.querySelectorAll("[data-minutes]");
const themeToggle = document.getElementById("theme-toggle");

let state = null;
let interval = null;
let editingTime = false;

function formatTime(seconds) {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;

  if (hours > 0) {
    return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }

  return `${String(minutes).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function parseTime(value) {
  const parts = value.trim().split(":").map(Number);

  if (
    parts.length < 2 ||
    parts.length > 3 ||
    parts.some((part) => !Number.isInteger(part) || part < 0)
  ) {
    return null;
  }

  let seconds;

  if (parts.length === 2) {
    const [minutes, secs] = parts;

    if (secs > 59) return null;
    seconds = minutes * 60 + secs;
  } else {
    const [hours, minutes, secs] = parts;

    if (minutes > 59 || secs > 59) return null;
    seconds = hours * 3600 + minutes * 60 + secs;
  }

  if (seconds < 1 || seconds > 359999) return null;

  return seconds;
}

function getRemainingSeconds() {
  if (state.running && state.endTime) {
    return Math.max(0, Math.ceil((state.endTime - Date.now()) / 1000));
  }

  return state.remainingSeconds;
}

function render() {
  if (!state || editingTime) return;

  const remaining = getRemainingSeconds();

  timeDisplay.textContent = formatTime(remaining);
  startButton.textContent = state.running ? "Pause" : "Start";

  if (remaining === 0 && !state.running) {
    statusDisplay.textContent = "Time's up!";
  } else if (state.running) {
    statusDisplay.textContent = "Focus on your task";
  } else {
    statusDisplay.textContent = "Ready to focus";
  }

  presetButtons.forEach((button) => {
    button.classList.toggle(
      "selected",
      Number(button.dataset.minutes) === state.selectedMinutes
    );
  });
}

async function sendMessage(type, extra = {}) {
  const response = await chrome.runtime.sendMessage({ type, ...extra });

  if (response) {
    state = response;
    render();
  }
}

function editTime() {
  if (!state || editingTime) return;

  editingTime = true;

  const remaining = getRemainingSeconds();

  const hours = Math.floor(remaining / 3600);
  const minutes = Math.floor((remaining % 3600) / 60);
  const seconds = remaining % 60;

  const editor = document.createElement("div");
  editor.className = "time-editor";
  editor.addEventListener("mousedown", (event) => {
  if (event.target === editor) {
    event.preventDefault();
  }
});

  function createField(value, label) {
    const input = document.createElement("input");

    input.type = "text";
    input.inputMode = "numeric";
    input.maxLength = 2;
    input.value = String(value).padStart(2, "0");
    input.setAttribute("aria-label", label);

    input.addEventListener("input", () => {
      input.value = input.value.replace(/\D/g, "").slice(0, 2);
    });

    return input;
  }

  const hourInput = createField(hours, "Hours");
  const minuteInput = createField(minutes, "Minutes");
  const secondInput = createField(seconds, "Seconds");

  function addSeparator(nextInput) {
  const separator = document.createElement("span");
  separator.className = "separator";
  separator.textContent = ":";

  separator.addEventListener("mousedown", (event) => {
    event.preventDefault();
  });

  separator.addEventListener("click", () => {
    nextInput.focus();
    nextInput.select();
  });

  editor.appendChild(separator);
}

  editor.append(hourInput);
  addSeparator();
  editor.append(minuteInput);
  addSeparator();
  editor.append(secondInput);

  timeDisplay.replaceChildren(editor);

  let finished = false;

  function closeEditor() {
    editingTime = false;
    render();
  }

  function cancel() {
    if (finished) return;
    finished = true;
    closeEditor();
  }

  async function save() {
    if (finished) return;

    const h = Number(hourInput.value || 0);
    const m = Number(minuteInput.value || 0);
    const s = Number(secondInput.value || 0);

    if (
      m > 59 ||
      s > 59 ||
      h > 99 ||
      (h === 0 && m === 0 && s === 0)
    ) {
      statusDisplay.textContent = "Invalid time";
      finished = true;
      closeEditor();
      return;
    }

    finished = true;

    const totalSeconds = h * 3600 + m * 60 + s;

    closeEditor();

    await sendMessage("SET_CUSTOM_TIME", {
      seconds: totalSeconds
    });
  }

  const fields = [hourInput, minuteInput, secondInput];

fields.forEach((input, index) => {
  input.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      save();
      return;
    }

    if (event.key === "Escape") {
      event.preventDefault();
      cancel();
      return;
    }

    if (event.key === "ArrowRight" && index < 2) {
      event.preventDefault();
      fields[index + 1].focus();
      fields[index + 1].select();
    }

    if (event.key === "ArrowLeft" && index > 0) {
      event.preventDefault();
      fields[index - 1].focus();
      fields[index - 1].select();
    }
  });
});

  editor.addEventListener("focusout", () => {
    setTimeout(() => {
      if (!editor.contains(document.activeElement)) {
        save();
      }
    }, 0);
  });

  hourInput.focus();
  hourInput.select();
}

timeDisplay.addEventListener("click", editTime);

startButton.addEventListener("click", async () => {
  await sendMessage(state.running ? "PAUSE" : "START");
});

resetButton.addEventListener("click", async () => {
  await sendMessage("RESET");
});

presetButtons.forEach((button) => {
  button.addEventListener("click", async () => {
    await sendMessage("SET_PRESET", {
      minutes: Number(button.dataset.minutes)
    });
  });
});

async function initialize() {
  state = await chrome.runtime.sendMessage({ type: "GET_STATE" });

  render();
  interval = setInterval(render, 250);
}

async function loadTheme() {
  const data = await chrome.storage.local.get("theme");
  const theme = data.theme || "dark";

  document.body.classList.toggle("light", theme === "light");
  themeToggle.textContent = theme === "light" ? "☾" : "☼";
}

themeToggle.addEventListener("click", async () => {
  const isLight = document.body.classList.contains("light");
  const newTheme = isLight ? "dark" : "light";

  document.body.classList.toggle("light", newTheme === "light");
  themeToggle.textContent = newTheme === "light" ? "☾" : "☼";

  await chrome.storage.local.set({ theme: newTheme });
});

initialize();
loadTheme();
