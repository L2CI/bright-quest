// "Canopy Waltz" — a 24-bar original score. The browser schedules short phrases
// ahead of playback, so no streaming or server requests are needed.
export function score(settings) {
  let ac,
    music,
    anthem,
    performing = false,
    fx,
    noise,
    bar = 0,
    next = 0;
  const hz = (n) => 440 * 2 ** ((n - 69) / 12);
  const pending = new Set();
  function track(node) {
    pending.add(node);
    node.onended = () => pending.delete(node);
  }
  function cancelMove() {
    for (const node of pending) node.stop();
    pending.clear();
  }
  function sync() {
    if (!ac) return;
    fx.gain.setTargetAtTime(settings.effects ? 0.58 : 0, ac.currentTime, 0.024);
    music.gain.setTargetAtTime(
      settings.music && !performing ? 0.33 : 0,
      ac.currentTime,
      0.045,
    );
    anthem.gain.setTargetAtTime(
      settings.music && performing ? 0.64 : 0,
      ac.currentTime,
      0.035,
    );
  }
  function wake() {
    try {
      if (!ac) {
        ac = new AudioContext();
        const master = ac.createDynamicsCompressor();
        master.threshold.value = -14;
        master.ratio.value = 5;
        master.connect(ac.destination);
        fx = ac.createGain();
        music = ac.createGain();
        anthem = ac.createGain();
        anthem.connect(master);
        fx.connect(master);
        music.connect(master);
        const echo = ac.createDelay(),
          feedback = ac.createGain();
        echo.delayTime.value = 0.36;
        feedback.gain.value = 0.15;
        music.connect(echo);
        echo.connect(feedback);
        feedback.connect(master);
        feedback.connect(echo);
        noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
        const a = noise.getChannelData(0);
        for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1;
        next = ac.currentTime + 0.14;
        sync();
        setInterval(schedule, 130);
      }
      if (ac.state === "suspended") ac.resume().catch(() => {});
    } catch {
      /* Users can always play silently. */
    }
  }
  document.addEventListener("visibilitychange", () => {
    if (!ac) return;
    (document.hidden ? ac.suspend() : ac.resume()).catch(() => {});
  });
  function tone(
    bus,
    at,
    frequency,
    length,
    gain,
    type = "sine",
    end = frequency,
    attack = 0.009,
  ) {
    const env = ac.createGain(),
      o = ac.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(frequency, at);
    o.frequency.exponentialRampToValueAtTime(end, at + length * 0.82);
    env.gain.setValueAtTime(0.0001, at);
    env.gain.exponentialRampToValueAtTime(gain, at + attack);
    env.gain.exponentialRampToValueAtTime(0.0001, at + length);
    o.connect(env);
    env.connect(bus);
    o.start(at);
    if (bus === fx || bus === anthem) track(o);
    o.stop(at + length + 0.02);
  }
  function air(at, freq, duration, gain, end) {
    const src = ac.createBufferSource(),
      eq = ac.createBiquadFilter(),
      env = ac.createGain();
    src.buffer = noise;
    eq.type = "bandpass";
    eq.Q.value = 0.73;
    eq.frequency.setValueAtTime(freq, at);
    eq.frequency.exponentialRampToValueAtTime(end, at + duration);
    env.gain.setValueAtTime(0.0001, at);
    env.gain.linearRampToValueAtTime(gain, at + 0.019);
    env.gain.exponentialRampToValueAtTime(0.0001, at + duration);
    src.connect(eq);
    eq.connect(env);
    env.connect(fx);
    src.start(at);
    track(src);
    src.stop(at + duration);
  }
  function pluck(bus, at, n, vol, length) {
    const f = hz(n);
    tone(bus, at, f, length, vol, "sine", f, 0.012);
    tone(bus, at, f * 2.007, length * 0.58, vol * 0.39);
    tone(bus, at, f * 3, length * 0.42, vol * 0.13);
    tone(bus, at, f * 4.01, length * 0.25, vol * 0.08);
  }
  const chords = [
    [50, 54, 57, 61],
    [47, 50, 54, 57],
    [43, 47, 50, 54],
    [45, 49, 52, 59],
    [50, 54, 57, 64],
    [42, 45, 49, 52],
    [43, 47, 50, 57],
    [45, 50, 52, 57],
  ];
  const tune = [
    [74, 78, 81, 0, 78, 76],
    [73, 0, 71, 0, 69, 0],
    [67, 71, 74, 0, 78, 0],
    [76, 0, 73, 0, 69, 0],
    [74, 0, 81, 83, 81, 78],
    [76, 73, 69, 0, 0, 0],
    [71, 0, 74, 0, 76, 78],
    [76, 0, 0, 0, 73, 0],
    [81, 0, 78, 76, 74, 0],
    [71, 0, 0, 69, 66, 0],
    [67, 0, 69, 71, 74, 0],
    [73, 0, 76, 0, 0, 0],
    [78, 0, 81, 0, 86, 0],
    [85, 0, 81, 78, 0, 0],
    [79, 78, 76, 0, 74, 0],
    [76, 0, 73, 0, 69, 0],
  ];
  function schedule() {
    if (!ac || performing || ac.state !== "running" || !settings.music) return;
    const unit = 0.318;
    if (next > ac.currentTime + 0.42) return;
    const at = Math.max(next, ac.currentTime + 0.018),
      chord = chords[bar % 8];
    tone(
      music,
      at,
      hz(chord[0] - 12),
      2.55,
      0.19,
      "sine",
      hz(chord[0] - 12),
      0.15,
    );
    for (const n of chord) {
      const f = hz(n);
      tone(music, at, f, 3.25, 0.057, "triangle", f * 1.001, 0.39);
      tone(music, at, f * 0.996, 3.1, 0.045, "sine", f, 0.51);
    }
    [0, 2, 1, 3, 2, 1].forEach((idx, i) => {
      pluck(music, at + unit * i, chord[idx] + 12, i === 0 ? 0.092 : 0.06, 1.5);
      const note = tune[bar]?.[i];
      if (note) pluck(music, at + unit * i, note, 0.115, 1.91);
    });
    if (bar % 4 === 0) pluck(music, at + 0.035, chord[2] + 24, 0.045, 3.4);
    next = at + 6 * unit;
    bar = (bar + 1) % 24;
  }
  function sound(kind, m, time, crowned = false) {
    if (!ac || !settings.effects) return;
    const at = ac.currentTime + 0.015;
    if (kind === "move") {
      const len = time / 1000,
        hit = m.captured,
        strike = hit ? len / 2 : len,
        beats = m.piece === "p" && m.flags.includes("b") ? 2 : 1;
      const weight = { p: 138, k: 80, r: 91, b: 206, n: 119, q: 163 }[m.piece];
      for (let i = 0; i < beats; i++) {
        let t = at + (strike * (hit ? 0.46 : 0.8) * (i + 1)) / beats;
        tone(fx, t, weight, 0.21, 0.44, "sine", weight * 0.38);
        air(t, 560, 0.18, 0.26, 125);
      }
      if (m.piece === "n" || m.piece === "q") air(at, 300, 0.38, 0.2, 2700);
      if (hit) {
        air(at + strike * 0.28, 500, 0.28, 0.32, 3500);
        const t = at + strike * 0.49;
        if (time > 200) {
          for (let i = 0; i < 6; i++) {
            const step = at + len * (0.405 + i * 0.071);
            tone(fx, step, i % 2 ? 230 : 192, 0.09, 0.14, "sine", 70);
            air(step, 750, 0.08, 0.09, 220);
          }
          [69, 74, 78, 81].forEach((n, i) =>
            pluck(fx, at + len * (0.365 + 0.05 * i), n, 0.14, 0.67),
          );
          if (crowned) {
            const fanfare = at + len * 0.55;
            [86, 81, 83, 90].forEach((n, i) =>
              pluck(fx, fanfare + i * 0.123, n, 0.16, 0.81),
            );
            pluck(fx, fanfare + 0.37, 74, 0.13, 0.91);
          }
          tone(fx, at + len * 0.95, 322, 0.2, 0.2, "sine", 90);
          pluck(fx, at + len * 0.958, 86, 0.105, 0.41);
        }
        if (m.piece === "k") {
          tone(fx, Math.max(at, t - 0.12), 212, 0.52, 0.18, "triangle", 423);
          tone(fx, Math.max(at, t - 0.09), 418, 0.49, 0.081, "sine", 604);
        }
        if (m.piece === "n") {
          air(Math.max(at, t - 0.13), 110, 0.72, 0.53, 1700);
          tone(fx, Math.max(at, t - 0.13), 131, 0.45, 0.16, "triangle", 43);
        }
        if (m.piece === "r") {
          tone(fx, t + 0.095, 78, 0.61, 0.45, "sine", 31);
          air(t + 0.091, 222, 0.49, 0.26, 70);
        }
        if (m.piece === "b") {
          for (let i = 0; i < 5; i++)
            pluck(fx, t + 0.05 * i, 81 + [0, 4, 7, 12, 14][i], 0.09, 0.44);
        }
        if (m.piece === "q") {
          for (let i = 0; i < 3; i++)
            air(Math.max(at, t - 0.081) + 0.058 * i, 4300, 0.14, 0.24, 1060);
        }
        if (m.piece === "p") {
          tone(fx, Math.max(at, t - 0.11), 280, 0.19, 0.125, "triangle", 424);
        }
        air(t, 2500, 0.16, 0.5, 320);
        for (const [i, f] of [691, 1067, 1587, 2501, 3911].entries())
          tone(fx, t, f, 0.78, 0.158 / (i + 1), "sine", f * 0.989, 0.003);
        tone(fx, t + 0.1, 410, 0.36, 0.14, "triangle", 94);
        pluck(fx, t + 0.23, 81, 0.16, 0.56);
      }
      if (m.promotion)
        [74, 78, 81, 86].forEach((v, i) =>
          pluck(fx, at + len + i * 0.07, v, 0.21, 0.65),
        );
    } else {
      const notes = {
        pick: [74, 81],
        hint: [74, 78, 83],
        undo: [72, 66],
        check: [62, 69, 74],
        win: [62, 69, 74, 78, 81, 86],
        finish: [74, 71, 69, 62],
        change: [76],
      }[kind];
      notes.forEach((n, i) =>
        pluck(
          fx,
          at + i * (kind === "pick" ? 0.042 : 0.114),
          n,
          kind === "pick" ? 0.107 : 0.24,
          kind === "pick" ? 0.33 : 1.15,
        ),
      );
    }
  }
  // Eight bars in D major. The dancers and the band use the same downbeat.
  function fanfare() {
    const start = performance.now();
    const beat = 60 / 144;
    if (!ac || ac.state !== "running" || !settings.music)
      return () => (performance.now() - start) / (1000 * beat);
    performing = true;
    sync();
    const down = ac.currentTime + 0.045;
    const bars = [
      [50, 54, 57, 62],
      [43, 50, 55, 59],
      [47, 54, 59, 62],
      [45, 52, 57, 61],
      [43, 50, 55, 59],
      [50, 54, 57, 62],
      [45, 52, 57, 61],
      [50, 57, 62, 66],
    ];
    const melody = [
      [74, 74, 78, 81, 0, 78, 81, 0],
      [83, 0, 81, 79, 0, 78, 76, 0],
      [78, 78, 81, 83, 0, 81, 78, 0],
      [76, 0, 73, 76, 81, 0, 0, 0],
      [83, 0, 83, 81, 79, 78, 76, 0],
      [81, 0, 78, 81, 86, 0, 81, 0],
      [83, 81, 79, 78, 76, 0, 73, 0],
      [74, 78, 81, 86, 0, 0, 0, 0],
    ];
    for (const [bar, chord] of bars.entries()) {
      const t = down + bar * 4 * beat;
      for (const n of chord) {
        tone(anthem, t, hz(n), 2.12, 0.122, "triangle", hz(n) * 1.002, 0.13);
        tone(
          anthem,
          t,
          hz(n + 12),
          1.73,
          0.059,
          "sine",
          hz(n + 12) * 0.997,
          0.18,
        );
      }
      for (let i = 0; i < 8; i++) {
        const at = t + (i * beat) / 2,
          n = melody[bar][i],
          finale = bar === 7 && i >= 3;
        if (n) {
          const length = finale ? 1.92 : melody[bar][i + 1] ? 0.39 : 0.74;
          tone(anthem, at, hz(n), length, 0.195, "triangle", hz(n), 0.026);
          tone(
            anthem,
            at,
            hz(n - 12),
            length,
            0.09,
            "sawtooth",
            hz(n - 12) * 1.002,
            0.049,
          );
          pluck(anthem, at, n + 12, 0.071, length + 0.26);
        }
        if (finale && i > 3) continue;
        if (i % 2 === 0 || finale) {
          tone(anthem, at, 145, 0.37, 0.38, "sine", 47);
          tone(anthem, at, hz(chord[0] - 12), 0.62, 0.24, "triangle");
        }
        pluck(anthem, at, chord[i % 4] + 12, 0.1, 0.36);
        if (i % 4 === 2 || i === 7 || finale) {
          const drum = ac.createBufferSource(),
            env = ac.createGain(),
            filter = ac.createBiquadFilter();
          drum.buffer = noise;
          filter.type = "highpass";
          filter.frequency.value = finale ? 5200 : 2300;
          env.gain.setValueAtTime(finale ? 0.18 : 0.1, at);
          env.gain.exponentialRampToValueAtTime(
            0.0001,
            at + (finale ? 0.96 : 0.19),
          );
          drum.connect(filter).connect(env).connect(anthem);
          track(drum);
          drum.start(at);
          drum.stop(at + 1);
        }
      }
    }
    return () => Math.max(0, (ac.currentTime - down) / beat);
  }
  function endFanfare() {
    if (!performing) return;
    performing = false;
    cancelMove();
    sync();
  }
  return { wake, sync, sound, cancelMove, fanfare, endFanfare };
}
