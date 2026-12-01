"use client";
/**
 * 環境音（任意・初期 OFF・本人の操作でのみ再生。ビジュアル指示書 §24）。
 * 外部素材を使わず Web Audio でその場で合成する柔らかな和音（権利の問題がない）。
 */
let ctx: AudioContext | null = null;
let nodes: { stop: () => void } | null = null;

export function playAmbient(seconds = 16) {
  if (typeof window === "undefined") return;
  stopAmbient();
  const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return;
  ctx = ctx ?? new AC();
  const c = ctx;
  const master = c.createGain();
  master.gain.setValueAtTime(0, c.currentTime);
  master.gain.linearRampToValueAtTime(0.08, c.currentTime + 2.5);
  master.gain.setValueAtTime(0.08, c.currentTime + seconds - 3);
  master.gain.linearRampToValueAtTime(0, c.currentTime + seconds);
  master.connect(c.destination);
  // C メジャー9 の柔らかな和音（ピアノの余韻のように、音の立ち上がりを遅く）
  const freqs = [130.81, 196.0, 261.63, 329.63, 392.0, 587.33];
  const oscs = freqs.map((f, i) => {
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = i % 2 ? "sine" : "triangle";
    o.frequency.value = f;
    g.gain.value = 0.18 / (i + 1);
    o.connect(g).connect(master);
    o.start(c.currentTime + i * 0.35);
    o.stop(c.currentTime + seconds);
    return o;
  });
  nodes = { stop: () => { oscs.forEach((o) => { try { o.stop(); } catch { /* 停止済み */ } }); master.disconnect(); } };
}

export function stopAmbient() {
  nodes?.stop();
  nodes = null;
}
