// =====================================================
// MOTO TURBO - corrida de moto com física
// As pistas e as motos ficam no arquivo fases.js
// =====================================================
const tela = document.getElementById("tela");
const ctx = tela.getContext("2d");

// ---------- Física ----------
const SUB = 4;          // passos de física por quadro (fica mais estável)
const GRAVIDADE = 0.42;
const RAIO = 15;        // raio das rodas
const ENTRE_RODAS = 58; // distância entre as rodas
const PASSO = 5;        // distância entre os pontos do chão
const BASE = 340;       // altura inicial da pista
const FUNDO = 2500;     // fundo dos buracos

// =====================================================
// DADOS SALVOS
// =====================================================
const CHAVE = "moto-turbo-dados";
let dados = { moedas: 0, motos: [0], moto: 0, liberada: 0, fases: {} };
try {
  const salvo = JSON.parse(localStorage.getItem(CHAVE));
  if (salvo) dados = Object.assign(dados, salvo);
} catch (e) {}

function salvar() {
  try { localStorage.setItem(CHAVE, JSON.stringify(dados)); } catch (e) {}
}

// =====================================================
// SONS (feitos por código)
// =====================================================
let audio = null;
let motor = null;
let mudo = false;

function iniciarAudio() {
  if (!audio) {
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C) return;
    audio = new C();
    // som do motor: fica ligado e muda de tom
    const osc = audio.createOscillator();
    const filtro = audio.createBiquadFilter();
    const vol = audio.createGain();
    osc.type = "sawtooth";
    osc.frequency.value = 60;
    filtro.type = "lowpass";
    filtro.frequency.value = 600;
    vol.gain.value = 0;
    osc.connect(filtro);
    filtro.connect(vol);
    vol.connect(audio.destination);
    osc.start();
    motor = { osc: osc, vol: vol };
  }
  if (audio.state === "suspended") audio.resume();
}

function tom(tipo, f1, f2, dur, v, atraso) {
  if (!audio || mudo) return;
  const t = audio.currentTime + (atraso || 0);
  const o = audio.createOscillator();
  const g = audio.createGain();
  o.type = tipo;
  o.frequency.setValueAtTime(f1, t);
  o.frequency.exponentialRampToValueAtTime(Math.max(f2, 1), t + dur);
  g.gain.setValueAtTime(v, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g);
  g.connect(audio.destination);
  o.start(t);
  o.stop(t + dur + 0.02);
}

const som = {
  moeda: function () { tom("square", 1046, 1568, 0.1, 0.06); },
  turbo: function () { tom("sawtooth", 200, 900, 0.4, 0.08); },
  queda: function () { tom("sawtooth", 300, 40, 0.6, 0.15); tom("square", 120, 30, 0.5, 0.1, 0.05); },
  pouso: function () { tom("triangle", 120, 50, 0.15, 0.15); },
  mortal: function () { [660, 880, 1100].forEach(function (f, i) { tom("square", f, f, 0.1, 0.07, i * 0.07); }); },
  chegada: function () { [523, 659, 784, 1047, 1319].forEach(function (f, i) { tom("square", f, f, 0.15, 0.08, i * 0.1); }); },
  clique: function () { tom("square", 600, 800, 0.05, 0.05); },
  erro: function () { tom("square", 200, 150, 0.15, 0.06); }
};

function atualizarMotor() {
  if (!motor) return;
  const ligado = estado === "corrida" && !mudo;
  const vel = moto ? Math.abs(velocidadeMoto()) : 0;
  const alvoVol = ligado ? 0.035 + (teclaAcelerar() ? 0.02 : 0) : 0;
  motor.vol.gain.setTargetAtTime(alvoVol, audio.currentTime, 0.05);
  motor.osc.frequency.setTargetAtTime(55 + vel * 9 + (teclaAcelerar() ? 25 : 0) + (usandoTurbo ? 40 : 0), audio.currentTime, 0.05);
}

// =====================================================
// ESTADO
// =====================================================
let estado = "menu"; // "menu", "fases", "garagem", "corrida", "queda", "chegada", "pausa"
let faseAtual = 0;
let alturas = [];
let buracos = [];
let checkpoints = [];
let chegadaX = 0;
let comprimento = 0;
let moedasPista = [];
let turbosPista = [];
let particulas = [];
let textos = [];
let moto = null;
let camX = 0;
let camY = 0;
let tempo = 0;
let timer = 0;
let relogio = 0;
let moedasCorrida = 0;
let mortaisCorrida = 0;
let ultimoCheckpoint = 120;
let usandoTurbo = false;
let resultado = null;
let selecao = 0;
let motoVista = 0;
let gravidadeFase = 1;
let aderenciaFase = 1;
let botoes = [];

const teclas = {};
function teclaAcelerar() { return teclas["ArrowRight"] || teclas["d"] || teclas["D"]; }
function teclaFrear() { return teclas["ArrowLeft"] || teclas["a"] || teclas["A"]; }
function teclaTras() { return teclas["ArrowUp"] || teclas["w"] || teclas["W"]; }
function teclaFrente() { return teclas["ArrowDown"] || teclas["s"] || teclas["S"]; }
function teclaTurbo() { return teclas[" "] || teclas["Shift"]; }

// =====================================================
// PISTA
// =====================================================
function montarPista(fase) {
  alturas = [];
  buracos = [];
  checkpoints = [];
  let x = 0;
  let y = BASE;
  function adicionar(tamanho, f) {
    const n = Math.max(1, Math.round(tamanho / PASSO));
    for (let i = 0; i < n; i++) alturas.push(f(i / n));
    x += n * PASSO;
  }
  for (const t of fase.trechos) {
    const tipo = t[0];
    const tam = t[1];
    const a = t[2];
    const b = t[3];
    const y0 = y;
    if (tipo === "plano") adicionar(tam, function () { return y0; });
    else if (tipo === "morro") adicionar(tam, function (p) { return y0 - a * (1 - Math.cos(p * Math.PI * 2)) / 2; });
    else if (tipo === "vale") adicionar(tam, function (p) { return y0 + a * (1 - Math.cos(p * Math.PI * 2)) / 2; });
    else if (tipo === "ondas") adicionar(tam, function (p) { return y0 - b * (1 - Math.cos(p * Math.PI * 2 * a)) / 2; });
    else if (tipo === "subida") { adicionar(tam, function (p) { return y0 - a * (1 - Math.cos(p * Math.PI)) / 2; }); y = y0 - a; }
    else if (tipo === "descida") { adicionar(tam, function (p) { return y0 + a * (1 - Math.cos(p * Math.PI)) / 2; }); y = y0 + a; }
    else if (tipo === "rampa") adicionar(tam, function (p) { return y0 - a * p * p; });
    else if (tipo === "buraco" || tipo === "lava") {
      buracos.push({ x1: x, x2: x + tam, borda: y0, lava: tipo === "lava" });
      adicionar(tam, function () { return FUNDO; });
    } else if (tipo === "checkpoint") checkpoints.push({ x: x, ativo: false });
  }
  chegadaX = x;
  adicionar(900, function () { return y; }); // pista depois da chegada
  comprimento = x;
}

// Altura do chão numa posição x
function chao(x) {
  const i = x / PASSO;
  if (i <= 0) return alturas[0];
  if (i >= alturas.length - 1) return alturas[alturas.length - 1];
  const i0 = Math.floor(i);
  const f = i - i0;
  return alturas[i0] * (1 - f) + alturas[i0 + 1] * f;
}

function inclinacao(x) {
  return (chao(x + 2) - chao(x - 2)) / 4;
}

function buracoEm(x) {
  for (const b of buracos) if (x > b.x1 && x < b.x2) return b;
  return null;
}

// =====================================================
// MOTO (duas rodas ligadas por uma barra)
// =====================================================
function criarMoto(x) {
  const y = chao(x) - RAIO - 2;
  function roda(px) {
    const ry = chao(px) - RAIO - 1;
    return { x: px, y: Math.min(y, ry), px: px, py: Math.min(y, ry), chao: false };
  }
  return {
    tras: roda(x - ENTRE_RODAS / 2),
    frente: roda(x + ENTRE_RODAS / 2),
    giroAr: 0, anguloAntes: 0, tempoAr: 0, roda: 0, noChao: true,
    turbo: 60, dados: MOTOS[dados.moto]
  };
}

function centroMoto() {
  return { x: (moto.tras.x + moto.frente.x) / 2, y: (moto.tras.y + moto.frente.y) / 2 };
}

function anguloMoto() {
  return Math.atan2(moto.frente.y - moto.tras.y, moto.frente.x - moto.tras.x);
}

// velocidade para frente (pixels por quadro)
function velocidadeMoto() {
  const vx = (moto.tras.x - moto.tras.px + moto.frente.x - moto.frente.px) / 2;
  return vx * SUB;
}

function girarMoto(ang) {
  const c = centroMoto();
  const cos = Math.cos(ang);
  const sen = Math.sin(ang);
  [moto.tras, moto.frente].forEach(function (r) {
    const dx = r.x - c.x;
    const dy = r.y - c.y;
    r.x = c.x + dx * cos - dy * sen;
    r.y = c.y + dx * sen + dy * cos;
    const pdx = r.px - c.x;
    const pdy = r.py - c.y;
    r.px = c.x + pdx * cos - pdy * sen;
    r.py = c.y + pdx * sen + pdy * cos;
  });
}

// Empurra a roda para fora do chão. Devolve true se bateu forte numa parede.
// Procura o ponto do chão mais perto do centro da roda (funciona até nas quinas).
function colidirRoda(r) {
  let menor = RAIO;
  let nx = 0;
  let ny = -1;
  const alturaAqui = chao(r.x);
  if (r.y > alturaAqui) {
    // o centro da roda entrou no chão
    if (r.y - alturaAqui > 30) return true; // bateu de frente num paredão
    menor = -(r.y - alturaAqui);
  } else {
    for (let sx = r.x - RAIO; sx <= r.x + RAIO; sx += 2.5) {
      const dx = r.x - sx;
      const dy = r.y - chao(sx);
      const d = Math.hypot(dx, dy);
      if (d < menor && d > 0.001) {
        menor = d;
        nx = dx / d;
        ny = dy / d;
      }
    }
    if (menor >= RAIO) {
      r.chao = false;
      return false;
    }
  }
  const entrou = RAIO - menor;
  r.x += nx * entrou;
  r.y += ny * entrou;
  let vx = r.x - r.px;
  let vy = r.y - r.py;
  const vn = vx * nx + vy * ny;
  if (vn < 0) {
    vx -= vn * nx * 1.05;
    vy -= vn * ny * 1.05;
  }
  vx *= 0.9995;
  vy *= 0.9995;
  r.px = r.x - vx;
  r.py = r.y - vy;
  r.nx = nx; // guarda a direção do chão para o motor
  r.ny = ny;
  r.chao = true;
  return false;
}

function fisicaMoto() {
  const m = moto;
  const d = m.dados;
  const g = GRAVIDADE * gravidadeFase / (SUB * SUB);
  usandoTurbo = teclaTurbo() && m.turbo > 0 && estado === "corrida";
  if (usandoTurbo) m.turbo = Math.max(0, m.turbo - 0.6);

  for (let passo = 0; passo < SUB; passo++) {
    // movimento + gravidade
    [m.tras, m.frente].forEach(function (r) {
      const vx = (r.x - r.px) * 0.9998;
      const vy = (r.y - r.py) * 0.9998;
      r.px = r.x;
      r.py = r.y;
      r.x += vx;
      r.y += vy + g;
    });

    if (estado === "corrida") {
      // acelerar (força na roda de trás, na direção do chão)
      const r = m.tras;
      if (r.chao) {
        // direção do chão embaixo da roda
        const tx = -r.ny;
        const ty = r.nx;
        const vel = ((r.x - r.px) * tx + (r.y - r.py) * ty) * SUB;
        const maxima = d.velocidade + (usandoTurbo ? 4 * d.turbo : 0);
        let forca = 0;
        if (teclaAcelerar() && vel < maxima) forca = d.aceleracao * aderenciaFase;
        if (usandoTurbo && vel < maxima) forca += 0.22 * d.turbo;
        if (teclaFrear()) forca = vel > 0.5 ? -0.35 : (vel > -3 ? -0.08 : 0);
        const empurra = forca / (SUB * SUB);
        r.x += tx * empurra;
        r.y += ty * empurra;
        m.frente.x += tx * empurra;
        m.frente.y += ty * empurra;
      }
      // girar: no ar gira livre, no chão só um pouquinho (empinar)
      let giro = 0;
      if (teclaTras()) giro -= 1;
      if (teclaFrente()) giro += 1;
      if (!m.tras.chao && !m.frente.chao) {
        if (teclaFrear()) giro -= 1;
        if (teclaAcelerar() && !usandoTurbo) giro += 0.4;
      }
      if (giro !== 0) girarMoto((giro * d.giro / SUB) * (m.noChao ? 0.45 : 1));
    }

    // mantém as rodas na mesma distância
    for (let k = 0; k < 3; k++) {
      const dx = m.frente.x - m.tras.x;
      const dy = m.frente.y - m.tras.y;
      const dist = Math.hypot(dx, dy) || 1;
      const dif = (dist - ENTRE_RODAS) / dist / 2;
      m.tras.x += dx * dif;
      m.tras.y += dy * dif;
      m.frente.x -= dx * dif;
      m.frente.y -= dy * dif;
    }

    if (colidirRoda(m.tras) || colidirRoda(m.frente)) {
      cair();
      return;
    }
  }

  const noChaoAntes = m.noChao;
  m.noChao = m.tras.chao || m.frente.chao;
  m.roda += velocidadeMoto() / RAIO;

  // conta o giro no ar para os mortais
  const ang = anguloMoto();
  let delta = ang - m.anguloAntes;
  while (delta > Math.PI) delta -= Math.PI * 2;
  while (delta < -Math.PI) delta += Math.PI * 2;
  m.anguloAntes = ang;
  if (!m.noChao) {
    m.giroAr += delta;
    m.tempoAr++;
  } else if (!noChaoAntes && m.noChao) {
    // acabou de pousar
    const voltas = Math.floor((Math.abs(m.giroAr) + 0.7) / (Math.PI * 2));
    if (voltas > 0 && estado === "corrida") {
      mortaisCorrida += voltas;
      moedasCorrida += 10 * voltas;
      m.turbo = Math.min(100, m.turbo + 25 * voltas);
      const c = centroMoto();
      textoFlutuante(voltas > 1 ? voltas + "x MORTAL!" : "MORTAL!", c.x, c.y - 70, "#FFE14D");
      textoFlutuante("+" + 10 * voltas, c.x, c.y - 45, "#FFFFFF");
      som.mortal();
    } else if (m.tempoAr > 25) {
      som.pouso();
    }
    if (m.tempoAr > 20) poeira(centroMoto().x, centroMoto().y + 15, 12);
    m.giroAr = 0;
    m.tempoAr = 0;
  }

  // a cabeça do piloto bateu no chão?
  const c = centroMoto();
  const ax = Math.cos(ang);
  const ay = Math.sin(ang);
  const cabecaX = c.x + ay * 38 + ax * 4;
  const cabecaY = c.y - ax * 38 + ay * 4;
  const corpoX = c.x + ay * 16;
  const corpoY = c.y - ax * 16;
  if (chao(cabecaX) - cabecaY < 4 || chao(corpoX) - corpoY < 2) {
    cair();
    return;
  }
  // caiu no buraco
  const b = buracoEm(c.x);
  if (b && c.y > b.borda + 90) {
    cair();
  }
}

// =====================================================
// CORRIDA
// =====================================================
function comecarFase(indice) {
  faseAtual = indice;
  const fase = FASES[indice];
  gravidadeFase = fase.gravidade || 1;
  aderenciaFase = fase.aderencia || 1;
  montarPista(fase);
  moedasPista = [];
  fase.moedas.forEach(function (m) {
    for (let i = 0; i < m[1]; i++) {
      const x = m[0] + i * 40;
      const b = buracoEm(x);
      const y = b ? b.borda - 90 : chao(x) - 48;
      moedasPista.push({ x: x, y: y, pegou: false });
    }
  });
  turbosPista = fase.turbos.map(function (x) {
    const b = buracoEm(x);
    return { x: x, y: (b ? b.borda : chao(x)) - 40, pegou: false };
  });
  particulas = [];
  textos = [];
  tempo = 0;
  moedasCorrida = 0;
  mortaisCorrida = 0;
  ultimoCheckpoint = 120;
  moto = criarMoto(ultimoCheckpoint);
  const c = centroMoto();
  camX = c.x - 250;
  camY = c.y - 270;
  estado = "corrida";
  timer = 0;
}

function cair() {
  if (estado !== "corrida") return;
  estado = "queda";
  timer = 0;
  som.queda();
  const c = centroMoto();
  for (let i = 0; i < 20; i++) {
    particulas.push({ x: c.x, y: c.y, vx: (Math.random() - 0.5) * 8, vy: -Math.random() * 6, vida: 40, cor: i % 2 ? "#FFE14D" : "#FF7A3A", tam: 4 });
  }
}

function renascer() {
  const m = criarMoto(ultimoCheckpoint);
  m.turbo = moto.turbo;
  moto = m;
  estado = "corrida";
  timer = 0;
}

function terminar() {
  estado = "chegada";
  timer = 0;
  som.chegada();
  const tempo3 = Math.round(chegadaX / 470);
  const tempo2 = Math.round(chegadaX / 340);
  let estrelas = 1;
  if (tempo <= tempo2) estrelas = 2;
  if (tempo <= tempo3) estrelas = 3;
  const antes = dados.fases[faseAtual] || { estrelas: 0, tempo: 0 };
  const recorde = !antes.tempo || tempo < antes.tempo;
  const ganho = moedasCorrida + estrelas * 15;
  dados.moedas += ganho;
  dados.fases[faseAtual] = { estrelas: Math.max(antes.estrelas, estrelas), tempo: recorde ? tempo : antes.tempo };
  if (faseAtual + 1 > dados.liberada && faseAtual + 1 < FASES.length) dados.liberada = faseAtual + 1;
  salvar();
  resultado = { estrelas: estrelas, ganho: ganho, recorde: recorde, tempo3: tempo3, tempo2: tempo2 };
  selecao = 0;
}

function atualizarCorrida() {
  if (estado === "corrida") tempo += 1 / 60;
  fisicaMoto();
  if (estado !== "corrida" && estado !== "queda") return;
  const c = centroMoto();

  // fumaça e poeira
  if (estado === "corrida" && (teclaAcelerar() || usandoTurbo) && relogio % 3 === 0) {
    const ang = anguloMoto();
    particulas.push({ x: c.x - Math.cos(ang) * 36, y: c.y - Math.sin(ang) * 36 - 6, vx: -1 - Math.random(), vy: -0.5 - Math.random() * 0.5, vida: 30, cor: usandoTurbo ? "#5AE8FF" : "rgba(200,200,200,0.6)", tam: usandoTurbo ? 6 : 5, fumaca: true });
  }
  if (moto.tras.chao && Math.abs(velocidadeMoto()) > 4 && relogio % 4 === 0) {
    poeira(moto.tras.x, moto.tras.y + RAIO, 1);
  }

  if (estado !== "corrida") return;

  // moedas e turbo
  moedasPista.forEach(function (m) {
    if (!m.pegou && Math.hypot(m.x - c.x, m.y - c.y) < 38) {
      m.pegou = true;
      moedasCorrida++;
      som.moeda();
    }
  });
  turbosPista.forEach(function (t) {
    if (!t.pegou && Math.hypot(t.x - c.x, t.y - c.y) < 42) {
      t.pegou = true;
      moto.turbo = Math.min(100, moto.turbo + 50);
      som.turbo();
      textoFlutuante("+TURBO", t.x, t.y - 30, "#5AE8FF");
    }
  });
  // checkpoints
  checkpoints.forEach(function (k) {
    if (!k.ativo && c.x > k.x) {
      k.ativo = true;
      ultimoCheckpoint = k.x + 20;
      textoFlutuante("CHECKPOINT", k.x, chao(k.x) - 90, "#7CFF6A");
      som.moeda();
    }
  });
  if (c.x > chegadaX) terminar();
}

// =====================================================
// EFEITOS
// =====================================================
function poeira(x, y, qtd) {
  const cor = TEMAS[FASES[faseAtual].tema].topo;
  for (let i = 0; i < qtd; i++) {
    particulas.push({ x: x, y: y, vx: -Math.random() * 2, vy: -Math.random() * 2, vida: 25, cor: cor, tam: 3 + Math.random() * 3 });
  }
}

function textoFlutuante(texto, x, y, cor) {
  textos.push({ texto: texto, x: x, y: y, vida: 70, cor: cor });
}

function atualizarEfeitos() {
  particulas.forEach(function (p) {
    p.x += p.vx;
    p.y += p.vy;
    if (!p.fumaca) p.vy += 0.2;
    p.vida--;
  });
  particulas = particulas.filter(function (p) { return p.vida > 0; });
  textos.forEach(function (t) { t.y -= 0.7; t.vida--; });
  textos = textos.filter(function (t) { return t.vida > 0; });
}

// =====================================================
// ATUALIZAR (60 vezes por segundo)
// =====================================================
function atualizar() {
  relogio++;
  timer++;
  atualizarEfeitos();
  if (estado === "corrida" || estado === "queda") {
    atualizarCorrida();
    if (estado === "queda" && timer > 75) renascer();
    // câmera
    const c = centroMoto();
    const alvoX = c.x - 250 + Math.max(-60, Math.min(120, velocidadeMoto() * 10));
    camX += (alvoX - camX) * 0.1;
    const alvoY = Math.min(c.y, FUNDO - 400) - 270;
    camY += (alvoY - camY) * 0.08;
  }
  atualizarMotor();
}

// =====================================================
// DESENHO
// =====================================================
function escrever(texto, x, y, tamanho, cor, alinhar) {
  ctx.font = tamanho + "px 'Press Start 2P', monospace";
  ctx.textAlign = alinhar || "center";
  ctx.fillStyle = "rgba(0,0,0,0.55)";
  ctx.fillText(texto, x + 2, y + 2);
  ctx.fillStyle = cor;
  ctx.fillText(texto, x, y);
}

function desenharCeu(tema, cx, cy) {
  const g = ctx.createLinearGradient(0, 0, 0, tela.height);
  g.addColorStop(0, tema.ceu[0]);
  g.addColorStop(1, tema.ceu[1]);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, tela.width, tela.height);
  if (tema.estrelas) {
    for (let i = 0; i < 70; i++) {
      const x = ((i * 131 - cx * 0.03) % 800 + 800) % 800;
      ctx.fillStyle = i % 7 === 0 ? "#FFD0FF" : "#FFFFFF";
      ctx.fillRect(x, (i * 47) % 250, 2, 2);
    }
  }
  if (tema.sol) {
    ctx.fillStyle = "rgba(255,250,200,0.9)";
    ctx.beginPath();
    ctx.arc(620, 90 - cy * 0.02, 45, 0, Math.PI * 2);
    ctx.fill();
  }
  if (tema.terra) {
    ctx.fillStyle = "#2A7AE8";
    ctx.beginPath();
    ctx.arc(620, 90, 40, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#3AC85A";
    ctx.fillRect(600, 75, 22, 14);
    ctx.fillRect(628, 95, 16, 12);
  }
  // camada de longe
  const base = 330 - cy * 0.1;
  ctx.fillStyle = tema.longe;
  for (let i = -1; i < 7; i++) {
    const x = i * 160 - (cx * 0.12) % 160;
    if (tema.predios) {
      const h = 90 + (Math.abs(i * 53 + Math.floor(cx * 0.12 / 160) * 31) % 120);
      ctx.fillRect(x + 10, base - h, 70, h + 200);
      ctx.fillRect(x + 90, base - h * 0.7, 55, h + 200);
    } else {
      ctx.beginPath();
      ctx.moveTo(x, base + 40);
      ctx.lineTo(x + 80, base - 100 - (Math.abs(i + Math.floor(cx * 0.12 / 160)) % 3) * 30);
      ctx.lineTo(x + 160, base + 40);
      ctx.fill();
      ctx.fillRect(x, base + 40, 160, 400);
    }
  }
  // janelas acesas da cidade
  if (tema.predios) {
    for (let i = -1; i < 7; i++) {
      const x = i * 160 - (cx * 0.12) % 160;
      for (let j = 0; j < 6; j++) {
        ctx.fillStyle = (i + j + Math.floor(relogio / 40)) % 4 ? "rgba(255,220,120,0.6)" : "rgba(90,232,255,0.6)";
        ctx.fillRect(x + 20 + (j % 3) * 18, base - 60 + Math.floor(j / 3) * 25, 8, 10);
      }
    }
  }
  // camada de perto
  const base2 = 380 - cy * 0.25;
  ctx.fillStyle = tema.perto;
  for (let i = -1; i < 6; i++) {
    const x = i * 220 - (cx * 0.3) % 220;
    ctx.beginPath();
    ctx.arc(x + 110, base2 + 40, 120, Math.PI, 0);
    ctx.fill();
    ctx.fillRect(x - 10, base2 + 40, 240, 400);
    if (tema.arvores) {
      ctx.fillStyle = "#2A6A3A";
      ctx.fillRect(x + 100, base2 - 110, 10, 40);
      ctx.beginPath();
      ctx.arc(x + 105, base2 - 120, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = tema.perto;
    }
  }
}

function desenharChao(tema, cx, cy) {
  const inicio = Math.floor(cx / PASSO) * PASSO - PASSO;
  // terra
  ctx.fillStyle = tema.chao;
  ctx.beginPath();
  ctx.moveTo(inicio - cx, tela.height + 10);
  for (let x = inicio; x <= cx + tela.width + PASSO; x += PASSO) {
    ctx.lineTo(x - cx, Math.min(chao(x) - cy, tela.height + 10));
  }
  ctx.lineTo(cx + tela.width + PASSO - cx, tela.height + 10);
  ctx.fill();
  // listras da terra
  ctx.strokeStyle = tema.linhas;
  ctx.lineWidth = 3;
  for (let camada = 1; camada <= 3; camada++) {
    ctx.beginPath();
    for (let x = inicio; x <= cx + tela.width + PASSO; x += PASSO * 2) {
      const y = chao(x) - cy + camada * 28;
      if (buracoEm(x)) { ctx.moveTo(x - cx, tela.height + 50); continue; }
      ctx.lineTo(x - cx, Math.min(y, tela.height + 10));
    }
    ctx.stroke();
  }
  // faixa de cima (grama, areia, neve...)
  ctx.strokeStyle = tema.topo;
  ctx.lineWidth = 8;
  ctx.beginPath();
  let desenhando = false;
  for (let x = inicio; x <= cx + tela.width + PASSO; x += PASSO) {
    if (buracoEm(x)) { desenhando = false; continue; }
    const y = chao(x) - cy + 3;
    if (!desenhando) { ctx.moveTo(x - cx, y); desenhando = true; } else ctx.lineTo(x - cx, y);
  }
  ctx.stroke();
  // lava e fundo dos buracos
  buracos.forEach(function (b) {
    if (b.x2 < cx || b.x1 > cx + tela.width) return;
    const topo = b.borda + 120 - cy;
    if (b.lava) {
      ctx.fillStyle = "#FF5A10";
      ctx.fillRect(b.x1 - cx, topo, b.x2 - b.x1, tela.height);
      ctx.fillStyle = "#FFC040";
      for (let x = b.x1; x < b.x2; x += 20) {
        ctx.fillRect(x - cx, topo + Math.sin(relogio * 0.1 + x * 0.05) * 4, 20, 6);
      }
    }
  });
}

function desenharMoto(m, cx, cy) {
  const c = { x: (m.tras.x + m.frente.x) / 2 - cx, y: (m.tras.y + m.frente.y) / 2 - cy };
  const ang = anguloMoto();
  const d = m.dados;
  // rodas
  [m.tras, m.frente].forEach(function (r) {
    const x = r.x - cx;
    const y = r.y - cy;
    ctx.fillStyle = "#1A1A22";
    ctx.beginPath();
    ctx.arc(x, y, RAIO, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#8A8A9A";
    ctx.beginPath();
    ctx.arc(x, y, RAIO - 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#2A2A33";
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      const a = m.roda + i * Math.PI / 3;
      ctx.beginPath();
      ctx.moveTo(x - Math.cos(a) * (RAIO - 5), y - Math.sin(a) * (RAIO - 5));
      ctx.lineTo(x + Math.cos(a) * (RAIO - 5), y + Math.sin(a) * (RAIO - 5));
      ctx.stroke();
    }
    ctx.fillStyle = d.cor;
    ctx.beginPath();
    ctx.arc(x, y, 3, 0, Math.PI * 2);
    ctx.fill();
  });
  // corpo da moto (desenhado "deitado" e depois girado)
  ctx.save();
  ctx.translate(c.x, c.y);
  ctx.rotate(ang);
  const L = ENTRE_RODAS / 2;
  ctx.strokeStyle = "#3A3A44";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-L, 0);
  ctx.lineTo(-6, -14);
  ctx.lineTo(L - 6, -22);
  ctx.lineTo(L, 0);
  ctx.stroke();
  ctx.fillStyle = d.cor;
  ctx.beginPath();
  ctx.moveTo(-22, -12);
  ctx.lineTo(-4, -26);
  ctx.lineTo(18, -26);
  ctx.lineTo(24, -16);
  ctx.lineTo(4, -8);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = d.cor2;
  ctx.fillRect(-30, -18, 18, 6);
  ctx.fillRect(-4, -14, 16, 8);
  ctx.fillStyle = "#AAAAB8";
  ctx.fillRect(-34, -8, 16, 5); // escapamento
  // piloto
  if (estado !== "queda") {
    ctx.fillStyle = "#2A2A55";
    ctx.fillRect(-10, -36, 14, 14);   // tronco
    ctx.fillRect(-6, -26, 16, 6);     // perna
    ctx.strokeStyle = "#2A2A55";
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(0, -34);
    ctx.lineTo(18, -28);              // braço
    ctx.stroke();
    ctx.fillStyle = d.cor;
    ctx.beginPath();
    ctx.arc(-2, -44, 9, 0, Math.PI * 2); // capacete
    ctx.fill();
    ctx.fillStyle = "#1A1A22";
    ctx.fillRect(1, -47, 8, 5);       // viseira
  }
  ctx.restore();
}

function desenharItens(cx, cy) {
  moedasPista.forEach(function (m) {
    if (m.pegou || m.x < cx - 20 || m.x > cx + tela.width + 20) return;
    const larg = Math.abs(Math.sin(relogio * 0.08 + m.x)) * 10 + 3;
    ctx.fillStyle = "#E0A100";
    ctx.beginPath();
    ctx.ellipse(m.x - cx, m.y - cy, larg + 1, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#FFE14D";
    ctx.beginPath();
    ctx.ellipse(m.x - cx, m.y - cy, larg, 10, 0, 0, Math.PI * 2);
    ctx.fill();
  });
  turbosPista.forEach(function (t) {
    if (t.pegou || t.x < cx - 30 || t.x > cx + tela.width + 30) return;
    const y = t.y - cy + Math.sin(relogio * 0.1) * 4;
    ctx.fillStyle = "#1A7AB8";
    ctx.fillRect(t.x - cx - 11, y - 16, 22, 30);
    ctx.fillStyle = "#5AE8FF";
    ctx.fillRect(t.x - cx - 8, y - 12, 16, 22);
    ctx.fillStyle = "#1A7AB8";
    ctx.fillRect(t.x - cx - 4, y - 20, 8, 5);
    ctx.fillStyle = "#FFFFFF";
    ctx.font = "10px 'Press Start 2P', monospace";
    ctx.textAlign = "center";
    ctx.fillText("T", t.x - cx, y + 5);
  });
  // checkpoints
  checkpoints.forEach(function (k) {
    const x = k.x - cx;
    if (x < -40 || x > tela.width + 40) return;
    const y = chao(k.x) - cy;
    ctx.fillStyle = "#EEEEEE";
    ctx.fillRect(x, y - 70, 4, 70);
    ctx.fillStyle = k.ativo ? "#7CFF6A" : "#888888";
    ctx.fillRect(x + 4, y - 70, 26, 16);
  });
  // chegada (quadriculada)
  const xc = chegadaX - cx;
  if (xc > -40 && xc < tela.width + 40) {
    const yc = chao(chegadaX) - cy;
    for (let j = 0; j < 12; j++) {
      for (let i = 0; i < 2; i++) {
        ctx.fillStyle = (i + j) % 2 ? "#FFFFFF" : "#1A1A22";
        ctx.fillRect(xc + i * 8, yc - 120 + j * 10, 8, 10);
      }
    }
    ctx.fillStyle = "#FFE14D";
    ctx.fillRect(xc - 4, yc - 124, 24, 6);
  }
}

function desenharHUD() {
  ctx.fillStyle = "rgba(0,0,0,0.4)";
  ctx.fillRect(0, 0, tela.width, 40);
  escrever(FASES[faseAtual].nome, 12, 25, 10, "#FFE14D", "left");
  escrever(formatarTempo(tempo), 400, 26, 14, "#FFFFFF");
  ctx.fillStyle = "#FFE14D";
  ctx.beginPath();
  ctx.arc(560, 20, 8, 0, Math.PI * 2);
  ctx.fill();
  escrever("x" + moedasCorrida, 574, 26, 11, "#FFFFFF", "left");
  // turbo
  ctx.fillStyle = "#1A1A2A";
  ctx.fillRect(660, 13, 126, 14);
  ctx.fillStyle = usandoTurbo ? "#FFFFFF" : "#5AE8FF";
  ctx.fillRect(662, 15, 122 * moto.turbo / 100, 10);
  escrever("TURBO", 723, 24, 7, "#1A1A2A");
  // progresso da pista
  const p = Math.min(1, Math.max(0, centroMoto().x / chegadaX));
  ctx.fillStyle = "rgba(0,0,0,0.4)";
  ctx.fillRect(200, 438, 400, 6);
  ctx.fillStyle = "#FFE14D";
  ctx.fillRect(200, 438, 400 * p, 6);
  ctx.fillStyle = MOTOS[dados.moto].cor;
  ctx.fillRect(196 + 400 * p, 434, 8, 14);
}

function formatarTempo(t) {
  const min = Math.floor(t / 60);
  const seg = Math.floor(t % 60);
  const dec = Math.floor((t * 10) % 10);
  return min + ":" + String(seg).padStart(2, "0") + "." + dec;
}

// ---------- Botões clicáveis dos menus ----------
function botao(texto, x, y, w, h, acao, ativo) {
  const indice = botoes.length;
  botoes.push({ x: x, y: y, w: w, h: h, acao: acao, ativo: ativo !== false });
  const escolhido = indice === selecao;
  ctx.fillStyle = ativo === false ? "rgba(40,40,60,0.8)" : (escolhido ? "#FFE14D" : "rgba(20,10,40,0.85)");
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = escolhido ? "#FFFFFF" : "#FFE14D";
  ctx.lineWidth = 3;
  ctx.strokeRect(x, y, w, h);
  ctx.font = "12px 'Press Start 2P', monospace";
  ctx.textAlign = "center";
  ctx.fillStyle = escolhido ? "#1A0A30" : (ativo === false ? "#777788" : "#FFFFFF");
  ctx.fillText(texto, x + w / 2, y + h / 2 + 6);
}

function desenharMenu() {
  desenharCeu(TEMAS.cidade, relogio * 2, 0);
  escrever("MOTO TURBO", 400, 120, 40, "#FFE14D");
  escrever("MOEDAS: " + dados.moedas, 400, 165, 12, "#FFFFFF");
  botao("JOGAR", 300, 210, 200, 46, function () { estado = "fases"; selecao = Math.min(dados.liberada, FASES.length - 1); });
  botao("GARAGEM", 300, 272, 200, 46, function () { estado = "garagem"; motoVista = dados.moto; selecao = 1; });
  escrever("SETAS + ENTER OU CLIQUE  -  M: SOM " + (mudo ? "OFF" : "ON"), 400, 360, 9, "#C8B8FF");
}

function desenharFases() {
  desenharCeu(TEMAS.cidade, relogio, 0);
  escrever("ESCOLHA A PISTA", 400, 50, 18, "#FFE14D");
  FASES.forEach(function (f, i) {
    const x = 40 + (i % 4) * 185;
    const y = 80 + Math.floor(i / 4) * 150;
    const liberada = i <= dados.liberada;
    const info = dados.fases[i];
    botao("", x, y, 165, 130, function () { if (liberada) { comecarFase(i); } else som.erro(); }, liberada);
    const escolhido = i === selecao;
    const cor = escolhido ? "#1A0A30" : "#FFFFFF";
    ctx.textAlign = "center";
    ctx.font = "9px 'Press Start 2P', monospace";
    ctx.fillStyle = cor;
    ctx.fillText((i + 1) + "", x + 82, y + 24);
    const partes = f.nome.split(" ");
    ctx.fillText(partes.slice(0, Math.ceil(partes.length / 2)).join(" "), x + 82, y + 48);
    ctx.fillText(partes.slice(Math.ceil(partes.length / 2)).join(" "), x + 82, y + 64);
    if (!liberada) {
      ctx.fillText("BLOQUEADA", x + 82, y + 100);
    } else {
      const est = info ? info.estrelas : 0;
      for (let s = 0; s < 3; s++) {
        ctx.fillStyle = s < est ? "#FFB800" : "rgba(128,128,128,0.6)";
        desenharEstrela(x + 52 + s * 30, y + 92, 10);
      }
      ctx.fillStyle = cor;
      if (info && info.tempo) ctx.fillText(formatarTempo(info.tempo), x + 82, y + 120);
    }
  });
  botao("VOLTAR", 20, 395, 140, 40, function () { estado = "menu"; selecao = 0; });
}

function desenharEstrela(x, y, r) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + i * Math.PI / 5;
    const rr = i % 2 ? r * 0.45 : r;
    ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  ctx.fill();
}

function desenharGaragem() {
  desenharCeu(TEMAS.cidade, 0, 0);
  ctx.fillStyle = "#2C2C3C";
  ctx.fillRect(0, 300, 800, 150);
  ctx.fillStyle = "#FF3AC8";
  ctx.fillRect(0, 300, 800, 6);
  escrever("GARAGEM", 400, 45, 20, "#FFE14D");
  escrever("MOEDAS: " + dados.moedas, 400, 75, 11, "#FFFFFF");
  const m = MOTOS[motoVista];
  // moto em destaque
  const vista = {
    tras: { x: 330, y: 285 }, frente: { x: 330 + ENTRE_RODAS, y: 285 },
    roda: relogio * 0.1, dados: m
  };
  const estadoAntes = estado;
  ctx.save();
  ctx.translate(400, 270);
  ctx.scale(2, 2);
  ctx.translate(-359, -285);
  const motoAntes = moto;
  moto = vista;
  desenharMoto(vista, 0, 0);
  moto = motoAntes;
  ctx.restore();
  estado = estadoAntes;
  escrever(m.nome, 400, 340, 16, m.cor);
  // atributos
  const barras = [["VELOCIDADE", m.velocidade / 15], ["ACELERACAO", m.aceleracao / 0.58], ["GIRO NO AR", m.giro / 0.082], ["TURBO", m.turbo / 1.6]];
  barras.forEach(function (b, i) {
    const y = 110 + i * 26;
    ctx.font = "8px 'Press Start 2P', monospace";
    ctx.textAlign = "right";
    ctx.fillStyle = "#FFFFFF";
    ctx.fillText(b[0], 640, y + 8);
    ctx.fillStyle = "#1A1A2A";
    ctx.fillRect(650, y, 120, 10);
    ctx.fillStyle = m.cor;
    ctx.fillRect(650, y, 120 * b[1], 10);
  });
  botao("<", 40, 200, 60, 60, function () { motoVista = (motoVista + MOTOS.length - 1) % MOTOS.length; });
  botao(">", 700, 200, 60, 60, function () { motoVista = (motoVista + 1) % MOTOS.length; });
  const tem = dados.motos.includes(motoVista);
  let texto;
  if (dados.moto === motoVista) texto = "EQUIPADA";
  else if (tem) texto = "EQUIPAR";
  else texto = "COMPRAR " + m.preco;
  botao(texto, 280, 365, 240, 44, function () {
    if (tem) {
      dados.moto = motoVista;
      salvar();
      som.clique();
    } else if (dados.moedas >= m.preco) {
      dados.moedas -= m.preco;
      dados.motos.push(motoVista);
      dados.moto = motoVista;
      salvar();
      som.chegada();
    } else {
      som.erro();
    }
  }, tem || dados.moedas >= m.preco);
  botao("VOLTAR", 20, 395, 140, 40, function () { estado = "menu"; selecao = 0; });
}

function desenharCorrida() {
  const tema = TEMAS[FASES[faseAtual].tema];
  const cx = Math.round(camX);
  const cy = Math.round(camY);
  desenharCeu(tema, cx, cy);
  desenharChao(tema, cx, cy);
  desenharItens(cx, cy);
  particulas.forEach(function (p) {
    ctx.globalAlpha = Math.min(1, p.vida / 20);
    ctx.fillStyle = p.cor;
    ctx.fillRect(p.x - cx, p.y - cy, p.tam, p.tam);
  });
  ctx.globalAlpha = 1;
  desenharMoto(moto, cx, cy);
  if (usandoTurbo) {
    ctx.strokeStyle = "rgba(90,232,255,0.5)";
    ctx.lineWidth = 2;
    for (let i = 0; i < 8; i++) {
      const y = (i * 61 + relogio * 13) % 450;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(120 + (i * 37) % 80, y);
      ctx.stroke();
    }
  }
  if (tema.brasas || tema.flocos) {
    for (let i = 0; i < 40; i++) {
      const x = ((i * 97 - cx * 0.6) % 800 + 800) % 800;
      const y = tema.flocos ? (i * 53 + relogio * (1 + i % 3)) % 450 : 450 - ((i * 53 + relogio * (1 + i % 3)) % 450);
      ctx.fillStyle = tema.flocos ? "#FFFFFF" : (i % 2 ? "#FF8A30" : "#FFD040");
      ctx.fillRect(x, y, 3, 3);
    }
  }
  textos.forEach(function (t) { escrever(t.texto, t.x - cx, t.y - cy, 12, t.cor); });
  desenharHUD();

  if (estado === "corrida" && tempo < 2.5) {
    escrever("SETA DIREITA ACELERA  -  ESPACO TURBO", 400, 90, 9, "#FFFFFF");
    escrever("NO AR: SETAS GIRAM A MOTO (FACA MORTAIS!)", 400, 112, 9, "#FFFFFF");
  }
  if (estado === "queda") {
    escrever("QUEDA!", 400, 200, 32, "#FF5A3A");
  }
  if (estado === "pausa") {
    ctx.fillStyle = "rgba(0,0,0,0.6)";
    ctx.fillRect(0, 0, 800, 450);
    escrever("PAUSA", 400, 140, 28, "#FFE14D");
    botao("CONTINUAR", 290, 180, 220, 44, function () { estado = "corrida"; });
    botao("RECOMECAR", 290, 236, 220, 44, function () { comecarFase(faseAtual); });
    botao("SAIR", 290, 292, 220, 44, function () { estado = "fases"; selecao = faseAtual; });
  }
  if (estado === "chegada") {
    ctx.fillStyle = "rgba(0,0,0,0.65)";
    ctx.fillRect(0, 0, 800, 450);
    escrever("CHEGADA!", 400, 90, 28, "#FFE14D");
    for (let s = 0; s < 3; s++) {
      const aparece = timer > 30 + s * 20;
      ctx.fillStyle = s < resultado.estrelas && aparece ? "#FFB800" : "rgba(128,128,128,0.6)";
      desenharEstrela(340 + s * 60, 140, aparece && s < resultado.estrelas ? 24 : 20);
    }
    escrever("TEMPO " + formatarTempo(tempo) + (resultado.recorde ? "  RECORDE!" : ""), 400, 200, 12, "#FFFFFF");
    escrever("3 ESTRELAS: ATE " + formatarTempo(resultado.tempo3), 400, 226, 8, "#C8B8FF");
    escrever("MORTAIS " + mortaisCorrida + "   MOEDAS GANHAS +" + resultado.ganho, 400, 252, 10, "#FFE14D");
    const temProxima = faseAtual + 1 < FASES.length;
    if (temProxima) botao("PROXIMA", 100, 300, 180, 44, function () { comecarFase(faseAtual + 1); });
    botao("REPETIR", 310, 300, 180, 44, function () { comecarFase(faseAtual); });
    botao("PISTAS", temProxima ? 520 : 310, temProxima ? 300 : 356, 180, 44, function () { estado = "fases"; selecao = faseAtual; });
  }
}

function desenhar() {
  botoes = [];
  if (estado === "menu") desenharMenu();
  else if (estado === "fases") desenharFases();
  else if (estado === "garagem") desenharGaragem();
  else desenharCorrida();
  if (selecao >= botoes.length) selecao = Math.max(0, botoes.length - 1);
}

// =====================================================
// CONTROLES
// =====================================================
function apertarBotao(i) {
  const b = botoes[i];
  if (!b) return;
  som.clique();
  b.acao();
}

document.addEventListener("keydown", function (evento) {
  const k = evento.key;
  if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", " "].includes(k)) evento.preventDefault();
  iniciarAudio();
  if (k === "m" || k === "M") mudo = !mudo;

  if (estado === "corrida" || estado === "queda") {
    if (k === "Escape" || k === "p" || k === "P") {
      if (estado === "corrida") { estado = "pausa"; selecao = 0; }
      return;
    }
    if (k === "r" || k === "R") { comecarFase(faseAtual); return; }
    teclas[k] = true;
    return;
  }
  // menus: setas escolhem, enter/espaço confirma
  if (k === "ArrowRight" || k === "ArrowDown") selecao = (selecao + 1) % Math.max(1, botoes.length);
  if (k === "ArrowLeft" || k === "ArrowUp") selecao = (selecao - 1 + botoes.length) % Math.max(1, botoes.length);
  if (k === "Enter" || k === " ") apertarBotao(selecao);
  if (k === "Escape") {
    if (estado === "pausa") estado = "corrida";
    else if (estado === "fases" || estado === "garagem") { estado = "menu"; selecao = 0; }
  }
});

document.addEventListener("keyup", function (evento) {
  teclas[evento.key] = false;
});

// Clique ou toque nos botões dos menus
tela.addEventListener("pointerdown", function (evento) {
  iniciarAudio();
  const r = tela.getBoundingClientRect();
  const x = (evento.clientX - r.left) * tela.width / r.width;
  const y = (evento.clientY - r.top) * tela.height / r.height;
  for (let i = 0; i < botoes.length; i++) {
    const b = botoes[i];
    if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) {
      selecao = i;
      apertarBotao(i);
      return;
    }
  }
});

// Botões de toque (celular): cada botão segura uma "tecla"
document.querySelectorAll("[data-tecla]").forEach(function (b) {
  const tecla = b.dataset.tecla;
  function soltar() { teclas[tecla] = false; }
  b.addEventListener("pointerdown", function (e) {
    e.preventDefault();
    iniciarAudio();
    teclas[tecla] = true;
  });
  b.addEventListener("pointerup", soltar);
  b.addEventListener("pointerleave", soltar);
  b.addEventListener("pointercancel", soltar);
});

// =====================================================
// LOOP: lógica sempre a 60 passos por segundo
// =====================================================
let ultimoTempo = performance.now();
let acumulado = 0;
function loop(agora) {
  acumulado += Math.min(agora - ultimoTempo, 100);
  ultimoTempo = agora;
  while (acumulado >= 1000 / 60) {
    if (estado !== "pausa") atualizar();
    acumulado -= 1000 / 60;
  }
  desenhar();
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
