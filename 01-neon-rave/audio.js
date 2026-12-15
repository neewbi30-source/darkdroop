(() => {
  'use strict';

  const BPM = 126;
  const STEP_SECONDS = 60 / BPM / 4;
  const BASS_PATTERN = [41, 0, 41, 44, 0, 41, 0, 48, 41, 0, 41, 44, 0, 39, 0, 36];
  const playButton = document.getElementById('player-play');
  const volumeSlider = document.getElementById('player-volume');
  const statusEl = document.getElementById('player-status');
  const player = document.getElementById('audio-player');
  const trackEl = document.getElementById('player-track');
  const bpmEl = document.getElementById('player-bpm');
  const bars = Array.from(document.querySelectorAll('#player-viz span'));
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  let context = null;
  let analyser = null;
  let masterGain = null;
  let playing = false;
  let scheduler = null;
  let animationFrame = null;
  let nextStepTime = 0;
  let stepIndex = 0;
  let noise = null;
  let starting = false;

  if (bpmEl) bpmEl.textContent = `${BPM} BPM · ORIGINAL DEMO`;
  if (!playButton) return;

  function setStatus(message) {
    if (statusEl) statusEl.textContent = message;
  }

  function setPlaying(next) {
    playing = next;
    player?.classList.toggle('is-playing', next);
    document.body.classList.toggle('audio-sync', next && !reducedMotion);
    playButton.setAttribute('aria-pressed', String(next));
    playButton.setAttribute('aria-label', next ? 'Pause DARKDROOP synth demo' : 'Play DARKDROOP synth demo');
  }

  function makeContext() {
    if (context) return;
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) throw new Error('Web Audio is not supported in this browser.');
    context = new AudioContextClass();
    analyser = context.createAnalyser();
    analyser.fftSize = 64;
    masterGain = context.createGain();
    masterGain.gain.value = volumeSlider ? Number(volumeSlider.value) / 100 : 0.7;
    masterGain.connect(analyser);
    analyser.connect(context.destination);
  }

  function noiseBuffer() {
    if (noise) return noise;
    const length = Math.floor(context.sampleRate * 0.5);
    noise = context.createBuffer(1, length, context.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
    return noise;
  }

  function midiFrequency(note) {
    return 440 * Math.pow(2, (note - 69) / 12);
  }

  function kick(time) {
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = 'sine';
    oscillator.frequency.setValueAtTime(145, time);
    oscillator.frequency.exponentialRampToValueAtTime(42, time + 0.13);
    gain.gain.setValueAtTime(0.78, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.42);
    oscillator.connect(gain).connect(masterGain);
    oscillator.start(time);
    oscillator.stop(time + 0.44);
  }

  function hat(time, open = false) {
    const source = context.createBufferSource();
    source.buffer = noiseBuffer();
    const filter = context.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = open ? 6200 : 7600;
    const gain = context.createGain();
    const duration = open ? 0.17 : 0.045;
    gain.gain.setValueAtTime(open ? 0.13 : 0.075, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + duration);
    source.connect(filter).connect(gain).connect(masterGain);
    source.start(time);
    source.stop(time + duration + 0.01);
  }

  function clap(time) {
    const source = context.createBufferSource();
    source.buffer = noiseBuffer();
    const filter = context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1450;
    filter.Q.value = 0.75;
    const gain = context.createGain();
    gain.gain.setValueAtTime(0.19, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.18);
    source.connect(filter).connect(gain).connect(masterGain);
    source.start(time);
    source.stop(time + 0.2);
  }

  function bass(time, note, bar) {
    const oscillator = context.createOscillator();
    const filter = context.createBiquadFilter();
    const gain = context.createGain();
    oscillator.type = 'sawtooth';
    oscillator.frequency.setValueAtTime(midiFrequency(note), time);
    filter.type = 'lowpass';
    filter.Q.value = 7;
    const sweep = 340 + 680 * (0.5 + 0.5 * Math.sin(bar / 3));
    filter.frequency.setValueAtTime(sweep * 2, time);
    filter.frequency.exponentialRampToValueAtTime(Math.max(120, sweep * 0.42), time + STEP_SECONDS * 0.9);
    gain.gain.setValueAtTime(0.16, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + STEP_SECONDS * 0.94);
    oscillator.connect(filter).connect(gain).connect(masterGain);
    oscillator.start(time);
    oscillator.stop(time + STEP_SECONDS);
  }

  function schedule() {
    if (!context || !playing) return;
    while (nextStepTime < context.currentTime + 0.12) {
      const step = stepIndex % 16;
      const bar = Math.floor(stepIndex / 16);
      const time = nextStepTime;
      if (step % 4 === 0) kick(time);
      if (step % 4 === 2) hat(time, true);
      else if (step % 2 === 1) hat(time, false);
      if (step === 4 || step === 12) clap(time);
      if (BASS_PATTERN[step]) bass(time, BASS_PATTERN[step], bar);
      nextStepTime += STEP_SECONDS;
      stepIndex += 1;
    }
  }

  function drawVisualizer() {
    if (!playing || !analyser) return;
    const values = new Uint8Array(analyser.frequencyBinCount);
    analyser.getByteFrequencyData(values);
    bars.forEach((bar, index) => {
      const value = values[index + 1] || 0;
      bar.style.height = `${Math.max(10, (value / 255) * 100)}%`;
    });
    animationFrame = requestAnimationFrame(drawVisualizer);
  }

  function stopVisualizer() {
    if (animationFrame) cancelAnimationFrame(animationFrame);
    animationFrame = null;
    bars.forEach((bar) => { bar.style.height = '10%'; });
  }

  async function start() {
    if (starting || playing) return;
    starting = true;
    try {
      makeContext();
      if (context.state === 'suspended') await context.resume();
      if (context.state !== 'running') throw new Error('Audio could not start. Check your browser audio permissions.');
      nextStepTime = context.currentTime + 0.06;
      stepIndex = 0;
      setPlaying(true);
      if (trackEl) trackEl.textContent = 'FOG ENGINE · LIVE SYNTH';
      setStatus('Playing the original DARKDROOP 126 BPM synth demo.');
      schedule();
      scheduler = window.setInterval(schedule, 25);
      drawVisualizer();
    } catch (error) {
      setPlaying(false);
      setStatus(error instanceof Error ? error.message : 'The audio demo could not start.');
      if (trackEl) trackEl.textContent = 'AUDIO UNAVAILABLE';
      console.warn('DARKDROOP audio:', error);
    } finally {
      starting = false;
    }
  }

  function stop() {
    if (scheduler) window.clearInterval(scheduler);
    scheduler = null;
    setPlaying(false);
    stopVisualizer();
    setStatus('Audio is stopped.');
  }

  playButton.addEventListener('click', () => {
    if (playing) stop();
    else start();
  });

  volumeSlider?.addEventListener('input', () => {
    if (masterGain && context) masterGain.gain.setTargetAtTime(Number(volumeSlider.value) / 100, context.currentTime, 0.025);
  });

  window.addEventListener('pagehide', stop, { once: true });
})();
