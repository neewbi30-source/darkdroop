(function () {
  const BPM = 126;
  const TRACK = {
    src: 'audio/if-only.mp3',
    title: 'If Only — Glass Vocal Mix',
    artist: 'Luke Bergs ft. Iva Rii',
  };
  const SYNTH_TITLE = 'Fog Engine — Live Synth';

  let ctx = null;
  let analyser = null;
  let source = null;
  let gainNode = null;
  let audio = null;
  let playing = false;
  let vizFrame = null;
  let useSynth = false;

  const trackEl = document.querySelector('.player-track');
  function setTitle(t) { if (trackEl) trackEl.textContent = 'DR. FOSS — ' + t; }

  function init() {
    if (ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    ctx = new AC();
    analyser = ctx.createAnalyser();
    analyser.fftSize = 64;
    gainNode = ctx.createGain();
    gainNode.gain.value = volSlider ? volSlider.value / 100 : 0.7;
    gainNode.connect(analyser);
    analyser.connect(ctx.destination);

    audio = new Audio();
    audio.loop = true;
    audio.preload = 'auto';
    audio.src = TRACK.src;
    source = ctx.createMediaElementSource(audio);
    source.connect(gainNode);
  }

  /* ---------- synth fallback (used when the MP3 is missing) ---------- */
  const synth = { timer: null, nextTime: 0, step: 0, noise: null };
  const STEP = 60 / BPM / 4; // 16th notes
  const BASS = [41, 0, 41, 44, 0, 41, 0, 48, 41, 0, 41, 44, 0, 39, 0, 36]; // MIDI, 0 = rest

  function midi(n) { return 440 * Math.pow(2, (n - 69) / 12); }

  function noiseBuffer() {
    if (synth.noise) return synth.noise;
    const len = ctx.sampleRate * 0.5;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return (synth.noise = buf);
  }

  function kick(t) {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.frequency.setValueAtTime(150, t);
    o.frequency.exponentialRampToValueAtTime(42, t + 0.12);
    g.gain.setValueAtTime(1, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
    o.connect(g).connect(gainNode);
    o.start(t); o.stop(t + 0.5);
  }

  function hat(t, open) {
    const s = ctx.createBufferSource();
    s.buffer = noiseBuffer();
    const f = ctx.createBiquadFilter();
    f.type = 'highpass'; f.frequency.value = 7000;
    const g = ctx.createGain();
    const len = open ? 0.18 : 0.05;
    g.gain.setValueAtTime(open ? 0.22 : 0.12, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + len);
    s.connect(f).connect(g).connect(gainNode);
    s.start(t); s.stop(t + len + 0.02);
  }

  function clap(t) {
    const s = ctx.createBufferSource();
    s.buffer = noiseBuffer();
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass'; f.frequency.value = 1500; f.Q.value = 0.8;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.35, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
    s.connect(f).connect(g).connect(gainNode);
    s.start(t); s.stop(t + 0.25);
  }

  function bass(t, note, bar) {
    const o = ctx.createOscillator();
    const f = ctx.createBiquadFilter();
    const g = ctx.createGain();
    o.type = 'sawtooth';
    o.frequency.value = midi(note);
    f.type = 'lowpass';
    f.Q.value = 9;
    const sweep = 400 + 900 * (0.5 + 0.5 * Math.sin(bar / 4));
    f.frequency.setValueAtTime(sweep * 2.2, t);
    f.frequency.exponentialRampToValueAtTime(sweep * 0.4, t + STEP * 0.9);
    g.gain.setValueAtTime(0.28, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + STEP * 0.95);
    o.connect(f).connect(g).connect(gainNode);
    o.start(t); o.stop(t + STEP);
  }

  function schedule() {
    while (synth.nextTime < ctx.currentTime + 0.12) {
      const s = synth.step % 16;
      const bar = Math.floor(synth.step / 16);
      const t = synth.nextTime;
      if (s % 4 === 0) kick(t);
      if (s % 4 === 2) hat(t, true);
      else if (s % 2 === 1) hat(t, false);
      if (s === 4 || s === 12) clap(t);
      if (BASS[s]) bass(t, BASS[s], bar);
      synth.nextTime += STEP;
      synth.step++;
    }
  }

  function startSynth() {
    synth.nextTime = ctx.currentTime + 0.05;
    synth.step = 0;
    schedule();
    synth.timer = setInterval(schedule, 25);
  }

  function stopSynth() {
    clearInterval(synth.timer);
    synth.timer = null;
  }

  /* ---------- visualiser ---------- */
  function startViz() {
    const bars = document.querySelectorAll('#player-viz span');
    const data = new Uint8Array(analyser.frequencyBinCount);
    function draw() {
      if (!playing) return;
      analyser.getByteFrequencyData(data);
      bars.forEach((bar, i) => {
        const val = data[i + 1] || 0;
        bar.style.height = `${Math.max(12, (val / 255) * 100)}%`;
      });
      vizFrame = requestAnimationFrame(draw);
    }
    draw();
  }

  function stopViz() {
    cancelAnimationFrame(vizFrame);
    document.querySelectorAll('#player-viz span').forEach((bar) => {
      bar.style.height = '12%';
    });
  }

  /* ---------- transport ---------- */
  function setPlayingUI(on) {
    document.getElementById('audio-player')?.classList.toggle('is-playing', on);
    document.body.classList.toggle('audio-sync', on);
  }

  async function start() {
    init();
    if (ctx.state === 'suspended') await ctx.resume();
    if (!useSynth) {
      try {
        await audio.play();
        setTitle(TRACK.title);
      } catch (err) {
        console.warn('Track unavailable, switching to live synth:', err);
        useSynth = true;
      }
    }
    if (useSynth) {
      setTitle(SYNTH_TITLE);
      startSynth();
    }
    playing = true;
    startViz();
    setPlayingUI(true);
  }

  function stop() {
    if (useSynth) stopSynth();
    else if (audio) audio.pause();
    playing = false;
    stopViz();
    setPlayingUI(false);
  }

  const playBtn = document.getElementById('player-play');
  const volSlider = document.getElementById('player-volume');
  const bpmEl = document.getElementById('player-bpm');

  if (bpmEl) bpmEl.textContent = BPM + ' BPM';
  setTitle(TRACK.title);

  playBtn?.addEventListener('click', () => {
    if (playing) stop();
    else start();
  });

  volSlider?.addEventListener('input', () => {
    if (gainNode) gainNode.gain.value = volSlider.value / 100;
  });

  document.documentElement.style.setProperty('--dance-beat', (60 / BPM) + 's');
})();
