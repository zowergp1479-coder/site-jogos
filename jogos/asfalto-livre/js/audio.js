// SOM: motor, pneus cantando, nitro e bipes. Tudo criado pelo navegador (sem arquivos de áudio).
let ctx = null;
let ligado = true;
let motorA, motorB, filtro, volMotor, volPneu, volNitro;

function ruidoBuffer() {
  const buf = ctx.createBuffer(1, ctx.sampleRate * 1, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return buf;
}

export function iniciarSom() {
  if (ctx) { if (ctx.state === "suspended") ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
  } catch (e) { return; }
  // motor: duas ondas passando por um filtro
  motorA = ctx.createOscillator();
  motorB = ctx.createOscillator();
  motorA.type = "sawtooth";
  motorB.type = "square";
  filtro = ctx.createBiquadFilter();
  filtro.type = "lowpass";
  filtro.frequency.value = 900;
  volMotor = ctx.createGain();
  volMotor.gain.value = 0;
  motorA.connect(filtro);
  motorB.connect(filtro);
  filtro.connect(volMotor);
  volMotor.connect(ctx.destination);
  motorA.start();
  motorB.start();
  // pneu cantando: chiado filtrado
  const pneu = ctx.createBufferSource();
  pneu.buffer = ruidoBuffer();
  pneu.loop = true;
  const passaPneu = ctx.createBiquadFilter();
  passaPneu.type = "bandpass";
  passaPneu.frequency.value = 1800;
  passaPneu.Q.value = 3;
  volPneu = ctx.createGain();
  volPneu.gain.value = 0;
  pneu.connect(passaPneu);
  passaPneu.connect(volPneu);
  volPneu.connect(ctx.destination);
  pneu.start();
  // nitro: sopro
  const sopro = ctx.createBufferSource();
  sopro.buffer = ruidoBuffer();
  sopro.loop = true;
  const passaSopro = ctx.createBiquadFilter();
  passaSopro.type = "highpass";
  passaSopro.frequency.value = 600;
  volNitro = ctx.createGain();
  volNitro.gain.value = 0;
  sopro.connect(passaSopro);
  passaSopro.connect(volNitro);
  volNitro.connect(ctx.destination);
  sopro.start();
}

export function alternarSom() {
  ligado = !ligado;
  if (!ligado) pararMotor();
  return ligado;
}

export function pararMotor() {
  if (!ctx) return;
  volMotor.gain.setTargetAtTime(0, ctx.currentTime, 0.05);
  volPneu.gain.setTargetAtTime(0, ctx.currentTime, 0.05);
  volNitro.gain.setTargetAtTime(0, ctx.currentTime, 0.05);
}

// marchas de mentira: o giro sobe e cai a cada faixa de velocidade
const MARCHAS = [0, 11, 20, 29, 39, 50, 100];

export function atualizarMotor(velocidade, acelerando, derrapagem, nitro) {
  if (!ctx || !ligado) return;
  const v = Math.abs(velocidade);
  let m = 0;
  while (m < MARCHAS.length - 2 && v > MARCHAS[m + 1]) m++;
  const giro = (v - MARCHAS[m]) / (MARCHAS[m + 1] - MARCHAS[m]);
  const freq = 45 + giro * 75 + m * 8 + (acelerando ? 8 : 0);
  const t = ctx.currentTime;
  motorA.frequency.setTargetAtTime(freq, t, 0.05);
  motorB.frequency.setTargetAtTime(freq * 0.5, t, 0.05);
  filtro.frequency.setTargetAtTime(500 + giro * 900 + (acelerando ? 500 : 0), t, 0.05);
  volMotor.gain.setTargetAtTime(acelerando ? 0.09 : 0.05, t, 0.08);
  volPneu.gain.setTargetAtTime(Math.min(0.12, derrapagem * 0.012), t, 0.05);
  volNitro.gain.setTargetAtTime(nitro ? 0.08 : 0, t, 0.05);
}

export function bip(freq, duracao, volume) {
  if (!ctx || !ligado) return;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = "square";
  o.frequency.value = freq;
  g.gain.setValueAtTime(volume || 0.08, ctx.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duracao);
  o.connect(g);
  g.connect(ctx.destination);
  o.start();
  o.stop(ctx.currentTime + duracao);
}

export function batida(forca) {
  if (!ctx || !ligado) return;
  const s = ctx.createBufferSource();
  s.buffer = ruidoBuffer();
  const f = ctx.createBiquadFilter();
  f.type = "lowpass";
  f.frequency.value = 400;
  const g = ctx.createGain();
  g.gain.setValueAtTime(Math.min(0.5, forca * 0.03), ctx.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.3);
  s.connect(f);
  f.connect(g);
  g.connect(ctx.destination);
  s.start();
  s.stop(ctx.currentTime + 0.3);
}
