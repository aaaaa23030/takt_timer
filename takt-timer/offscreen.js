
let audioContext = null;
let soundInterval = null;
let stopped = false;

function playNote(frequency, startTime, duration = 0.3) {
  const oscillator = audioContext.createOscillator();
  const gain = audioContext.createGain();

  oscillator.type = "sine";
  oscillator.frequency.value = frequency;

  gain.gain.setValueAtTime(0.001, startTime);
  gain.gain.linearRampToValueAtTime(0.22, startTime + 0.04);
  gain.gain.exponentialRampToValueAtTime(
    0.001,
    startTime + duration
  );

  oscillator.connect(gain);
  gain.connect(audioContext.destination);

  oscillator.start(startTime);
  oscillator.stop(startTime + duration);
}

function playMelody() {
  if (!audioContext || stopped) return;

  const now = audioContext.currentTime;

  playNote(660, now);
  playNote(784, now + 0.35);
  playNote(988, now + 0.7);
}

async function startSound() {
  stopped = false;

  if (!audioContext) {
    audioContext = new AudioContext();
  }

  await audioContext.resume();

  if (soundInterval) {
    clearInterval(soundInterval);
  }

  playMelody();

  soundInterval = setInterval(() => {
    playMelody();
  }, 10000);
}

async function stopSound() {
  stopped = true;

  if (soundInterval) {
    clearInterval(soundInterval);
    soundInterval = null;
  }

  if (audioContext) {
    await audioContext.close();
    audioContext = null;
  }
}

chrome.runtime.onMessage.addListener((message) => {
  if (message.type === "START_SOUND") {
    startSound();
  }

  if (message.type === "STOP_SOUND") {
    stopSound();
  }
});
