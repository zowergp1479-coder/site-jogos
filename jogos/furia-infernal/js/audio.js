// =====================================================
// ÁUDIO: todos os sons são criados por código (Web Audio)
// Nenhum arquivo .mp3 é usado.
// =====================================================

let ctx = null;
let mestre = null;
let ruido = null;
const ultimoSom = {};

// O navegador só deixa tocar som depois de um clique/tecla
export function iniciarAudio() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume();
    return;
  }
  const Contexto = window.AudioContext || window.webkitAudioContext;
  if (!Contexto) return;
  ctx = new Contexto();

  mestre = ctx.createGain();
  mestre.gain.value = 0.45;
  const compressor = ctx.createDynamicsCompressor();
  mestre.connect(compressor);
  compressor.connect(ctx.destination);

  // 1 segundo de chiado (ruído branco) para impactos e explosões
  ruido = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const dados = ruido.getChannelData(0);
  for (let i = 0; i < dados.length; i++) dados[i] = Math.random() * 2 - 1;
}

// Evita tocar o mesmo som 50 vezes no mesmo instante
function podeTocar(nome, intervalo) {
  if (!ctx) return false;
  const agora = ctx.currentTime;
  if (ultimoSom[nome] !== undefined && agora - ultimoSom[nome] < intervalo) return false;
  ultimoSom[nome] = agora;
  return true;
}

// Um tom que muda de frequência e some
function tom(tipo, freqIni, freqFim, duracao, volume, atraso = 0) {
  const t = ctx.currentTime + atraso;
  const osc = ctx.createOscillator();
  osc.type = tipo;
  osc.frequency.setValueAtTime(freqIni, t);
  osc.frequency.exponentialRampToValueAtTime(Math.max(freqFim, 1), t + duracao);
  const vol = ctx.createGain();
  vol.gain.setValueAtTime(volume, t);
  vol.gain.exponentialRampToValueAtTime(0.001, t + duracao);
  osc.connect(vol);
  vol.connect(mestre);
  osc.start(t);
  osc.stop(t + duracao + 0.02);
}

// Um chiado filtrado (impacto, corte, vento, explosão)
function chiado(duracao, volume, filtro, freqIni, freqFim, atraso = 0) {
  const t = ctx.currentTime + atraso;
  const fonte = ctx.createBufferSource();
  fonte.buffer = ruido;
  const f = ctx.createBiquadFilter();
  f.type = filtro;
  f.frequency.setValueAtTime(freqIni, t);
  if (freqFim) f.frequency.exponentialRampToValueAtTime(freqFim, t + duracao);
  const vol = ctx.createGain();
  vol.gain.setValueAtTime(volume, t);
  vol.gain.exponentialRampToValueAtTime(0.001, t + duracao);
  fonte.connect(f);
  f.connect(vol);
  vol.connect(mestre);
  fonte.start(t);
  fonte.stop(t + duracao + 0.02);
}

export function somSoco(forte) {
  if (!podeTocar('soco', 0.03)) return;
  tom('sine', forte ? 170 : 230, 45, forte ? 0.2 : 0.12, forte ? 0.9 : 0.6);
  chiado(0.07, forte ? 0.7 : 0.45, 'lowpass', 3000, 300);
}

export function somCorte(forte) {
  if (!podeTocar('corte', 0.03)) return;
  chiado(0.16, 0.5, 'bandpass', 3500, 900);
  tom('triangle', 1400, 500, 0.08, 0.12);
  if (forte) tom('sine', 120, 35, 0.3, 0.8);
}

export function somVento() {
  if (!podeTocar('vento', 0.06)) return;
  chiado(0.14, 0.22, 'bandpass', 500, 2200);
}

export function somExplosao() {
  if (!podeTocar('explosao', 0.12)) return;
  chiado(1.0, 0.9, 'lowpass', 1500, 50);
  tom('sine', 95, 25, 0.9, 1.0);
}

// O som do orbe sobe de tom quando você pega vários seguidos
let notaOrbe = 0;
let ultimoOrbe = 0;
export function somOrbe() {
  if (!ctx) return;
  const agora = ctx.currentTime;
  if (agora - ultimoOrbe > 0.7) notaOrbe = 0;
  ultimoOrbe = agora;
  if (!podeTocar('orbe', 0.03)) return;
  const f = 620 * Math.pow(2, Math.min(notaOrbe, 24) / 12);
  notaOrbe++;
  tom('sine', f, f * 1.5, 0.12, 0.22);
  tom('triangle', f * 2, f * 2, 0.06, 0.07);
}

export function somLevelUp() {
  if (!ctx) return;
  const notas = [523, 659, 784, 1047];
  notas.forEach((f, i) => {
    tom('square', f, f, 0.18, 0.12, i * 0.09);
    tom('triangle', f / 2, f / 2, 0.22, 0.2, i * 0.09);
  });
  tom('square', 1319, 1319, 0.5, 0.12, 0.4);
  tom('triangle', 659, 659, 0.6, 0.18, 0.4);
}

export function somPulo() {
  if (!podeTocar('pulo', 0.1)) return;
  tom('square', 220, 520, 0.12, 0.1);
}

export function somDash() {
  if (!podeTocar('dash', 0.1)) return;
  chiado(0.25, 0.4, 'highpass', 700, 4500);
}

export function somDano() {
  if (!podeTocar('dano', 0.15)) return;
  tom('sawtooth', 190, 60, 0.25, 0.35);
  chiado(0.1, 0.4, 'lowpass', 1500, 200);
}

export function somEspecial() {
  if (!ctx) return;
  tom('sawtooth', 70, 420, 0.9, 0.35);
  tom('square', 140, 840, 0.9, 0.12);
  chiado(1.1, 0.45, 'bandpass', 250, 3500);
}

export function somRaio() {
  if (!podeTocar('raio', 0.04)) return;
  chiado(0.35, 0.6, 'highpass', 2500, 400);
  tom('square', 1500, 60, 0.25, 0.18);
}

export function somChefe() {
  if (!ctx) return;
  tom('sawtooth', 55, 38, 1.8, 0.55);
  tom('sawtooth', 58, 40, 1.8, 0.4, 0.06);
  chiado(1.5, 0.3, 'lowpass', 400, 60);
}

export function somGuarda() {
  if (!podeTocar('guarda', 0.2)) return;
  tom('square', 900, 200, 0.3, 0.25);
  chiado(0.3, 0.5, 'bandpass', 2000, 300);
}

export function somMorte() {
  if (!ctx) return;
  tom('sawtooth', 300, 40, 1.4, 0.4);
  tom('sine', 150, 30, 1.6, 0.5);
}
