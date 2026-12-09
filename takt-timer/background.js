
const ALARM_NAME = "takt-timer";
const NOTIFICATION_ID = "takt-timer-complete";

async function getTimerState() {
  const data = await chrome.storage.local.get("timerState");

  return data.timerState || {
    endTime: null,
    remainingSeconds: 1500,
    selectedMinutes: 25,
    running: false
  };
}

async function saveTimerState(state) {
  await chrome.storage.local.set({ timerState: state });
}

async function startAlarmSound() {
  const contexts = await chrome.runtime.getContexts({
    contextTypes: ["OFFSCREEN_DOCUMENT"]
  });

  if (contexts.length === 0) {
    await chrome.offscreen.createDocument({
      url: "offscreen.html",
      reasons: ["AUDIO_PLAYBACK"],
      justification: "Play a repeating sound when the focus timer finishes."
    });
  }

  await chrome.runtime.sendMessage({ type: "START_SOUND" });
}

async function stopAlarmSound() {
  const contexts = await chrome.runtime.getContexts({
    contextTypes: ["OFFSCREEN_DOCUMENT"]
  });

  if (contexts.length > 0) {
    await chrome.runtime.sendMessage({ type: "STOP_SOUND" });
  }
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  handleMessage(message).then(sendResponse);
  return true;
});

async function handleMessage(message) {
  const state = await getTimerState();

  if (message.type === "START") {
    const remainingSeconds = state.remainingSeconds > 0
      ? state.remainingSeconds
      : state.selectedMinutes * 60;

    const endTime = Date.now() + remainingSeconds * 1000;

    await chrome.alarms.create(ALARM_NAME, { when: endTime });

    const newState = {
      ...state,
      endTime,
      remainingSeconds,
      running: true
    };

    await saveTimerState(newState);
    return newState;
  }

  if (message.type === "PAUSE") {
    await chrome.alarms.clear(ALARM_NAME);

    const remainingSeconds = state.endTime
      ? Math.max(0, Math.ceil((state.endTime - Date.now()) / 1000))
      : state.remainingSeconds;

    const newState = {
      ...state,
      endTime: null,
      remainingSeconds,
      running: false
    };

    await saveTimerState(newState);
    return newState;
  }
  if (message.type === "SET_CUSTOM_TIME") {
  const seconds = Number(message.seconds);

  if (!Number.isInteger(seconds) || seconds < 1 || seconds > 359999) {
    return state;
  }

  await chrome.alarms.clear(ALARM_NAME);

  const selectedMinutes = Math.ceil(seconds / 60);

  const newState = {
    endTime: null,
    remainingSeconds: seconds,
    selectedMinutes,
    running: false
  };

  await saveTimerState(newState);
  return newState;
}
  if (message.type === "RESET" || message.type === "SET_PRESET") {
    await chrome.alarms.clear(ALARM_NAME);

    const selectedMinutes =
      message.type === "SET_PRESET"
        ? message.minutes
        : state.selectedMinutes;

    const newState = {
      endTime: null,
      remainingSeconds: selectedMinutes * 60,
      selectedMinutes,
      running: false
    };

    await saveTimerState(newState);
    return newState;
  }

  if (message.type === "GET_STATE") {
    return state;
  }

  return state;
}

chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name !== ALARM_NAME) return;

  const state = await getTimerState();

  await saveTimerState({
    ...state,
    endTime: null,
    remainingSeconds: 0,
    running: false
  });

  await chrome.notifications.create(NOTIFICATION_ID, {
    type: "basic",
    iconUrl: "icon.png",
    title: "Takt Timer",
    message: "Your focus session is complete!",
    priority: 2,
    requireInteraction: true
  });

  try {
    await startAlarmSound();
  } catch (error) {
    console.error("Could not start alarm sound:", error);
  }
});

chrome.notifications.onClosed.addListener((notificationId) => {
  if (notificationId === NOTIFICATION_ID) {
    stopAlarmSound();
  }
});

chrome.notifications.onClicked.addListener((notificationId) => {
  if (notificationId === NOTIFICATION_ID) {
    chrome.notifications.clear(NOTIFICATION_ID);
    stopAlarmSound();
  }
});
