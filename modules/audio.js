function playWebShot(audioSource) {
  const audio = audioSource.cloneNode();
  audio.volume = 0.3;
  audio
    .play()
    .catch((error) => console.warn("NÃ¤tljud kunde inte spelas", error));
}

function playTone(context, now, from, to, duration, volume, type, delay) {
  const startTime = now + delay;
  const oscillator = context.createOscillator();
  const gain = context.createGain();

  oscillator.type = type;
  oscillator.frequency.setValueAtTime(from, startTime);
  oscillator.frequency.exponentialRampToValueAtTime(to, startTime + duration);
  gain.gain.setValueAtTime(0.0001, startTime);
  gain.gain.exponentialRampToValueAtTime(volume, startTime + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);
  oscillator.connect(gain);
  gain.connect(context.destination);
  oscillator.start(startTime);
  oscillator.stop(startTime + duration + 0.01);
}

function playNoise(context, now, duration, frequency, volume) {
  const count = Math.ceil(context.sampleRate * duration);
  const buffer = context.createBuffer(1, count, context.sampleRate);
  const data = buffer.getChannelData(0);

  for (let index = 0; index < count; index++) {
    data[index] = Math.random() * 2 - 1;
  }

  const source = context.createBufferSource();
  const filter = context.createBiquadFilter();
  const gain = context.createGain();

  source.buffer = buffer;
  filter.type = "bandpass";
  filter.frequency.setValueAtTime(frequency, now);
  filter.frequency.exponentialRampToValueAtTime(
    Math.max(180, frequency * 0.45),
    now + duration,
  );
  filter.Q.value = 0.7;
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(volume, now + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  source.connect(filter);
  filter.connect(gain);
  gain.connect(context.destination);
  source.start(now);
  source.stop(now + duration);
}

export function createSoundPlayer(webShotAudio) {
  let audioContext = null;

  return function playSound(kind) {
    try {
      audioContext ||= new (window.AudioContext || window.webkitAudioContext)();
      if (audioContext.state === "suspended") audioContext.resume();

      const context = audioContext;
      const now = context.currentTime;
      const tone = (from, to, duration, volume, type = "sine", delay = 0) =>
        playTone(context, now, from, to, duration, volume, type, delay);
      const noise = (duration, frequency, volume) =>
        playNoise(context, now, duration, frequency, volume);

      switch (kind) {
        case "shot":
          if (Math.random() < 0.3) {
            noise(0.1, 3200, 0.13);
            tone(1150, 320, 0.09, 0.045, "triangle");
            tone(600, 220, 0.08, 0.025, "sine", 0.035);
          } else {
            playWebShot(webShotAudio);
          }
          break;
        case "swing":
          noise(0.28, 1100, 0.035);
          break;
        case "hit":
          noise(0.12, 650, 0.08);
          tone(145, 65, 0.18, 0.07);
          break;
        case "land":
          noise(0.12, 380, 0.055);
          tone(95, 55, 0.18, 0.06);
          break;
        case "jump":
          noise(0.13, 750, 0.025);
          tone(150, 220, 0.14, 0.018, "triangle");
          break;
        case "point":
          tone(340, 340, 0.18, 0.025, "triangle");
          tone(510, 510, 0.25, 0.022, "sine", 0.1);
          break;
        case "fanfare":
          tone(220, 220, 0.38, 0.026, "triangle");
          tone(330, 330, 0.4, 0.022, "triangle", 0.1);
          tone(440, 440, 0.48, 0.02, "sine", 0.2);
          break;
      }
    } catch (error) {
      console.warn("Ljud saknas", error);
    }
  };
}
