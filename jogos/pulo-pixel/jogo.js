// =====================================================
// PULO PIXEL - jogo de plataforma
// As fases ficam no arquivo fases.js (desenhadas com letras)
// =====================================================
const tela = document.getElementById("tela");
const ctx = tela.getContext("2d");
ctx.imageSmoothingEnabled = false;

const T = 30;              // tamanho de cada quadradinho do mapa
const GRAVIDADE = 0.6;
const QUEDA_MAX = 12;
const VELOCIDADE = 3.8;
const FORCA_PULO = 12.6;
const TEMPO_FASE = 300;    // segundos para terminar cada fase

// =====================================================
// CORES DE CADA TEMA (o jogo tem cores próprias)
// =====================================================
const TEMAS = {
  campo: {
    ceu: ["#5EC8FF", "#C8F0FF"], montanha: "#8CB8E8", colina: "#5FCB5A", colina2: "#47B046",
    terra: "#B86E30", terraEsc: "#8E4F1C", grama: "#62DE4C", gramaEsc: "#3EAE32",
    bloco: "#E08A30", blocoEsc: "#A85E18", tabua: "#C99B5B", tabuaEsc: "#8E6630", nuvens: true
  },
  colinas: {
    ceu: ["#FF9A66", "#FFE2A6"], montanha: "#D97A5C", colina: "#9BCB4A", colina2: "#7DAE3A",
    terra: "#A45A2C", terraEsc: "#7A3E1A", grama: "#A6D84A", gramaEsc: "#7DAE30",
    bloco: "#D46A3A", blocoEsc: "#9A4420", tabua: "#C99B5B", tabuaEsc: "#8E6630", nuvens: true
  },
  caverna: {
    ceu: ["#120C1E", "#2A1E3C"], montanha: "#241A34", colina: "#33264A", colina2: "#2A1F3E",
    terra: "#56466E", terraEsc: "#3E3252", grama: "#8E7AC0", gramaEsc: "#6A5898",
    bloco: "#6E5E96", blocoEsc: "#4A3E6A", tabua: "#8A7A5A", tabuaEsc: "#5E5238", escuro: true, estalactites: true
  },
  nuvens: {
    ceu: ["#0C1240", "#3B3F92"], montanha: "#262C6A", colina: "#323A80", colina2: "#2A3070",
    terra: "#8A8AC0", terraEsc: "#6A6AA0", grama: "#E8ECFF", gramaEsc: "#B8C0F0",
    bloco: "#9A9AD0", blocoEsc: "#6E6EA8", tabua: "#F4F6FF", tabuaEsc: "#B8C0F0", estrelas: true, nuvemPlataforma: true
  },
  lava: {
    ceu: ["#2A0808", "#7E1C0A"], montanha: "#4A1010", colina: "#5E1A12", colina2: "#4E140E",
    terra: "#4E4246", terraEsc: "#362C30", grama: "#6E6064", gramaEsc: "#56494C",
    bloco: "#7A6A70", blocoEsc: "#54484C", tabua: "#8A5A3A", tabuaEsc: "#5E3A22", brasas: true
  },
  castelo: {
    ceu: ["#140A1C", "#3A1630"], montanha: "#2A1428", colina: "#3A1C34", colina2: "#30172C",
    terra: "#5A5266", terraEsc: "#423C4E", grama: "#7A7088", gramaEsc: "#625A72",
    bloco: "#807690", blocoEsc: "#5A526A", tabua: "#8A5A3A", tabuaEsc: "#5E3A22", tijolos: true, brasas: true
  }
};

// =====================================================
// SPRITES EM PIXEL ART (cada letra é uma cor)
// =====================================================
const PALETA = {
  k: "#19B5C9", h: "#5A3418", s: "#FFCB94", e: "#1A1020", y: "#FFD23A", b: "#6A3FC8", w: "#FFFFFF", o: "#4A2A14",
  r: "#9C4DCC", R: "#7A2FA8", g: "#2FA84F", G: "#1E7A36", p: "#3A2A5A", P: "#5A4A8A", v: "#FF3A3A",
  f: "#3FBF5F", F: "#2A8A40", c: "#C8F0A0", x: "#E8402A", X: "#A82A1A", z: "#2A0A0A", d: "#D93030", n: "#F2D6B0"
};

const HEROI_CIMA = [
  "....kkkkkk....",
  "...kkkkkkkkkk.",
  "...hhssseess..",
  "..hhssssesss..",
  "..hhsssssssss.",
  "...hsssssss...",
  "....sssssss...",
  "...yybbbyy....",
  "..yyybwbyyy...",
  ".yyyybbbbyyy..",
  ".ssybbbbbbyss.",
  ".ss.bbbbbb.ss."
];
const PERNAS = {
  parado: ["....bbbbbb....", "....bb..bb....", "...ooo..ooo...", "..oooo..oooo.."],
  passo1: ["...bbbb.bbb...", "..bbb....bb...", ".ooo.....ooo..", "oooo......ooo."],
  passo2: ["....bbbbbb....", ".....bbbb.....", ".....oooo.....", "....ooooo....."],
  pulo: ["...bbbbbbbb...", "..bbb....bbb..", "..oo......ooo.", ".ooo.........."]
};

const SPRITES_MAPAS = {
  fungo1: ["....rrrr....", "..rrwrrrrr..", ".rrwwrrrrwr.", "rrrrrrrwwrrr", "rrrrrrrrrrrr", ".RRRRRRRRRR.", "..nnnnnnnn..", "..neennneen.", "..neennneen.", "..nnnnnnnn..", ".oo......oo.", "ooo......ooo"],
  fungo2: ["....rrrr....", "..rrwrrrrr..", ".rrwwrrrrwr.", "rrrrrrrwwrrr", "rrrrrrrrrrrr", ".RRRRRRRRRR.", "..nnnnnnnn..", "..neennneen.", "..neennneen.", "..nnnnnnnn..", "..ooo..ooo..", "...oo..oo..."],
  besouro1: ["............", "...gggggg...", "..gGggggGg..", ".ggGggggGgg.", ".gggGggGgggn", "gggggGGgggnn", "GGGGGGGGGnne", "yyyyyyyyynn.", ".yyyyyyyy...", "..oo...oo...", ".oo...oo....", "............"],
  besouro2: ["............", "...gggggg...", "..gGggggGg..", ".ggGggggGgg.", ".gggGggGgggn", "gggggGGgggnn", "GGGGGGGGGnne", "yyyyyyyyynn.", ".yyyyyyyy...", "...oo...oo..", "....oo...oo.", "............"],
  casco: ["............", "............", "............", "...gggggg...", "..gGggggGg..", ".ggGggggGgg.", ".gggGggGggg.", "gggggGGggggg", "GGGGGGGGGGGG", "yyyyyyyyyyyy", ".yyyyyyyyyy.", "............"],
  morcego1: ["p..........p", "pp........pp", "ppp.PPPP.ppp", ".ppPPPPPPpp.", "..PPvPPvPP..", "...PPPPPP...", "....P..P....", "............"],
  morcego2: ["............", "....PPPP....", "..pPPPPPPp..", ".ppPvPPvPpp.", "ppp.PPPP.ppp", "pp...PP...pp", "p..........p", "............"],
  sapo1: ["..ww....ww..", ".wew....wew.", ".ffff..ffff.", "ffffffffffff", "ffccccccccff", "ffccccccccff", ".fccccccccf.", "FFffffffffFF", "FF........FF", "............"],
  sapo2: ["..ww....ww..", ".wew....wew.", ".ffff..ffff.", "ffffffffffff", "ffccccccccff", ".fccccccccf.", "..ffffffff..", ".FF......FF.", "FF........FF", "F..........F"],
  planta1: ["..xxxxxxxx..", ".xxwxxxxwxx.", "xxxxxxxxxxxx", "xxzzzzzzzzxx", "xxxzzzzzzxxx", ".xxxxxxxxxx.", "..xxwxxwxx..", ".....ff.....", "..FF.ff.FF..", ".FFFffffFFF.", "..FFfffFFF..", ".....ff.....", ".....ff.....", ".....ff....."],
  planta2: ["..xxxxxxxx..", ".xxwxxxxwxx.", "xxxxxxxxxxxx", "xxxxxxxxxxxx", "xxXXXXXXXXxx", ".xxxxxxxxxx.", "..xxwxxwxx..", ".....ff.....", "..FF.ff.FF..", ".FFFffffFFF.", "..FFfffFFF..", ".....ff.....", ".....ff.....", ".....ff....."],
  espinho1: ["..w..w..w...", "..dwddwddw..", ".dddddddddd.", "wddddddddddw", "dddwddddwddd", "dddddddddnnn", "wddddddddnen", ".ddddddddnn.", "..oo...oo...", ".oo...oo...."],
  espinho2: ["..w..w..w...", "..dwddwddw..", ".dddddddddd.", "wddddddddddw", "dddwddddwddd", "dddddddddnnn", "wddddddddnen", ".ddddddddnn.", "...oo...oo..", "....oo...oo."]
};

// Desenha um sprite uma vez numa telinha separada (fica rápido depois)
const spritesProntos = {};
function sprite(nome, escala) {
  const chave = nome + escala;
  if (spritesProntos[chave]) return spritesProntos[chave];
  let mapa = SPRITES_MAPAS[nome];
  if (nome.startsWith("heroi_")) mapa = HEROI_CIMA.concat(PERNAS[nome.slice(6)]);
  const c = document.createElement("canvas");
  c.width = mapa[0].length * escala;
  c.height = mapa.length * escala;
  const x = c.getContext("2d");
  mapa.forEach(function (linha, j) {
    for (let i = 0; i < linha.length; i++) {
      const cor = PALETA[linha[i]];
      if (cor) {
        x.fillStyle = cor;
        x.fillRect(Math.floor(i * escala), Math.floor(j * escala), Math.ceil(escala), Math.ceil(escala));
      }
    }
  });
  spritesProntos[chave] = c;
  return c;
}

// Desenha virado para a esquerda (-1) ou direita (1)
function desenharSprite(img, x, y, direcao) {
  if (direcao < 0) {
    ctx.save();
    ctx.translate(Math.round(x + img.width), Math.round(y));
    ctx.scale(-1, 1);
    ctx.drawImage(img, 0, 0);
    ctx.restore();
  } else {
    ctx.drawImage(img, Math.round(x), Math.round(y));
  }
}

// =====================================================
// SONS (feitos por código)
// =====================================================
let audio = null;
let mudo = false;
function iniciarAudio() {
  if (!audio) {
    const C = window.AudioContext || window.webkitAudioContext;
    if (C) audio = new C();
  }
  if (audio && audio.state === "suspended") audio.resume();
}

function tom(tipo, f1, f2, dur, vol, atraso) {
  if (!audio || mudo) return;
  const t = audio.currentTime + (atraso || 0);
  const o = audio.createOscillator();
  const g = audio.createGain();
  o.type = tipo;
  o.frequency.setValueAtTime(f1, t);
  o.frequency.exponentialRampToValueAtTime(Math.max(f2, 1), t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g);
  g.connect(audio.destination);
  o.start(t);
  o.stop(t + dur + 0.02);
}

const som = {
  pulo: function () { tom("square", 300, 700, 0.15, 0.08); },
  moeda: function () { tom("square", 988, 988, 0.06, 0.07); tom("square", 1319, 1319, 0.2, 0.07, 0.06); },
  pisar: function () { tom("square", 500, 120, 0.12, 0.1); },
  chute: function () { tom("triangle", 200, 600, 0.1, 0.15); },
  dano: function () { tom("sawtooth", 400, 60, 0.6, 0.12); },
  fogo: function () { tom("sawtooth", 600, 200, 0.15, 0.05); },
  vida: function () { [523, 659, 784, 1047, 1319].forEach(function (f, i) { tom("square", f, f, 0.1, 0.06, i * 0.07); }); },
  bandeira: function () { [392, 523, 659, 784, 1047, 784, 1047].forEach(function (f, i) { tom("square", f, f, 0.14, 0.07, i * 0.11); }); },
  checkpoint: function () { tom("square", 659, 659, 0.08, 0.07); tom("square", 988, 988, 0.15, 0.07, 0.08); },
  chefe: function () { tom("sawtooth", 120, 40, 0.5, 0.18); },
  fimDeJogo: function () { [392, 330, 262, 196].forEach(function (f, i) { tom("triangle", f, f * 0.98, 0.3, 0.12, i * 0.25); }); }
};

// =====================================================
// ESTADO DO JOGO
// =====================================================
let estado = "menu"; // "menu", "intro", "jogando", "morrendo", "bandeira", "fim", "venceu"
let faseAtual = 0;
let mapa = [];
let larguraMapa = 0;
let jogador;
let inimigos = [];
let tiros = [];
let particulas = [];
let textos = [];
let moedasAnim = [];
let checkpoint = null;
let bandeira = null;
let bandeiraAtiva = true;
let camera = 0;
let tremor = 0;
let pontos = 0;
let moedas = 0;
let vidas = 3;
let tempo = TEMPO_FASE;
let relogio = 0;     // contador de quadros (animações)
let timer = 0;       // tempo do estado atual
let opcaoMenu = 0;

let faseSalva = Number(localStorage.getItem("pulo-pixel-fase")) || 0;
let recorde = Number(localStorage.getItem("pulo-pixel-recorde")) || 0;

const teclas = {};
let puloApertado = false;

// =====================================================
// MAPA
// =====================================================
function tile(cx, cy) {
  if (cx < 0 || cx >= larguraMapa) return "#"; // bordas da fase são paredes
  if (cy < 0 || cy >= mapa.length) return " ";
  return mapa[cy][cx];
}

function solido(c) {
  return c === "#" || c === "B";
}

function carregarFase(indice, usarCheckpoint) {
  faseAtual = indice;
  const dados = FASES[indice];
  larguraMapa = Math.max.apply(null, dados.mapa.map(function (l) { return l.length; }));
  mapa = dados.mapa.map(function (l) { return l.padEnd(larguraMapa, " ").split(""); });
  inimigos = [];
  tiros = [];
  particulas = [];
  textos = [];
  bandeiraAtiva = true;
  let inicio = { x: 2 * T, y: 11 * T };
  const novoCheckpoint = usarCheckpoint && checkpoint && checkpoint.ativo ? checkpoint : null;
  checkpoint = null;

  for (let y = 0; y < mapa.length; y++) {
    for (let x = 0; x < larguraMapa; x++) {
      const c = mapa[y][x];
      const px = x * T;
      const py = y * T;
      if (c === "P") inicio = { x: px, y: py };
      else if (c === "K") checkpoint = { x: px, y: py, ativo: false };
      else if (c === "F") bandeira = { x: px + 12, topo: 4 * T, base: (y + 1) * T, descer: 0 };
      else if ("gcmste".includes(c)) inimigos.push(criarInimigo(c, px, py));
      else if (c === "C") {
        inimigos.push(criarInimigo(c, px, py));
        bandeiraAtiva = false; // a bandeira só aparece depois do chefão
      } else continue;
      mapa[y][x] = " ";
    }
  }
  if (novoCheckpoint && checkpoint) {
    checkpoint.ativo = true;
    inicio = { x: checkpoint.x, y: checkpoint.y };
  }
  jogador = {
    x: inicio.x + 3, y: inicio.y - 2, w: 24, h: 32, vx: 0, vy: 0, noChao: false, direcao: 1,
    coyote: 0, bufferPulo: 0, invencivel: 60, passo: 0
  };
  camera = Math.max(0, jogador.x - 300);
  tempo = TEMPO_FASE;
  estado = "intro";
  timer = 0;
}

// =====================================================
// INIMIGOS
// =====================================================
function criarInimigo(tipo, x, y) {
  const base = { tipo: tipo, x: x, y: y, w: 26, h: 26, vx: -1, vy: 0, vivo: true, noChao: false, t: Math.random() * 60, direcao: -1 };
  if (tipo === "g") { base.y = y + 4; }
  if (tipo === "c") { base.estado = "andando"; base.vx = -0.9; base.y = y + 4; }
  if (tipo === "m") { base.baseY = y; base.baseX = x; base.vx = 0; base.h = 18; base.w = 28; }
  if (tipo === "s") { base.vx = 0; base.h = 24; base.y = y + 6; }
  if (tipo === "t") { base.vx = 0; base.h = 40; base.y = y - 10; base.w = 28; }
  if (tipo === "e") { base.vx = -0.8; base.h = 24; base.y = y + 6; }
  if (tipo === "C") {
    base.w = 64; base.h = 64; base.y = y - 34; base.vx = -1.4; base.vidas = 3; base.invencivel = 0;
    base.proxPulo = 120; base.proxTiro = 200; base.minX = 37 * T; base.maxX = 73 * T;
  }
  return base;
}

// Move qualquer coisa pelo mapa batendo nos blocos
function moverX(o) {
  o.x += o.vx;
  o.bateuParede = false;
  const topo = Math.floor(o.y / T);
  const base = Math.floor((o.y + o.h - 1) / T);
  if (o.vx > 0) {
    const cx = Math.floor((o.x + o.w - 1) / T);
    for (let cy = topo; cy <= base; cy++) {
      if (solido(tile(cx, cy))) { o.x = cx * T - o.w; o.bateuParede = true; break; }
    }
  } else if (o.vx < 0) {
    const cx = Math.floor(o.x / T);
    for (let cy = topo; cy <= base; cy++) {
      if (solido(tile(cx, cy))) { o.x = (cx + 1) * T; o.bateuParede = true; break; }
    }
  }
}

function moverY(o) {
  const baseAntes = o.y + o.h;
  o.y += o.vy;
  o.noChao = false;
  const esq = Math.floor(o.x / T);
  const dir = Math.floor((o.x + o.w - 1) / T);
  if (o.vy > 0) {
    const cy = Math.floor((o.y + o.h - 1) / T);
    for (let cx = esq; cx <= dir; cx++) {
      const c = tile(cx, cy);
      // "=" só segura quem vem de cima
      if (solido(c) || (c === "=" && baseAntes <= cy * T + 1)) {
        o.y = cy * T - o.h;
        o.vy = 0;
        o.noChao = true;
        return;
      }
    }
  } else if (o.vy < 0) {
    const cy = Math.floor(o.y / T);
    for (let cx = esq; cx <= dir; cx++) {
      if (solido(tile(cx, cy))) {
        o.y = (cy + 1) * T;
        o.vy = 0;
        return;
      }
    }
  }
}

// Tem chão na frente? (para os inimigos não caírem dos buracos)
function temChaoNaFrente(o) {
  const frenteX = o.vx > 0 ? o.x + o.w + 2 : o.x - 2;
  const c = tile(Math.floor(frenteX / T), Math.floor((o.y + o.h + 2) / T));
  return solido(c) || c === "=";
}

function colide(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

function atirar(x, y, vx, vy) {
  tiros.push({ x: x, y: y, w: 12, h: 12, vx: vx, vy: vy, vida: 240 });
  som.fogo();
}

function atualizarInimigo(o) {
  o.t++;
  if (o.y > tela.height + 60) { o.vivo = false; return; } // caiu no buraco
  const perto = Math.abs(o.x - jogador.x) < 520;
  if (!perto && o.tipo !== "C") return;

  if (o.tipo === "g" || o.tipo === "e" || (o.tipo === "c" && o.estado === "andando")) {
    // andam e viram na parede ou na beira do buraco
    o.vy = Math.min(o.vy + GRAVIDADE, QUEDA_MAX);
    moverX(o);
    if (o.bateuParede || (o.noChao && !temChaoNaFrente(o))) o.vx = -o.vx;
    moverY(o);
    o.direcao = o.vx > 0 ? 1 : -1;
  } else if (o.tipo === "c" && o.estado === "casco") {
    o.vy = Math.min(o.vy + GRAVIDADE, QUEDA_MAX);
    moverX(o);
    if (o.bateuParede) { o.vx = -o.vx; som.chute(); }
    moverY(o);
    // casco chutado derruba os outros inimigos
    if (o.vx !== 0) {
      for (const outro of inimigos) {
        if (outro !== o && outro.vivo && outro.tipo !== "C" && colide(o, outro)) {
          derrotar(outro, 200);
        }
      }
    }
  } else if (o.tipo === "m") {
    // morcego voa em onda
    o.x = o.baseX + Math.sin(o.t * 0.02) * 70;
    o.y = o.baseY + Math.sin(o.t * 0.07) * 28;
    o.direcao = Math.cos(o.t * 0.02) > 0 ? 1 : -1;
  } else if (o.tipo === "s") {
    // sapo pula na direção do jogador
    o.vy = Math.min(o.vy + GRAVIDADE, QUEDA_MAX);
    if (o.noChao) {
      o.vx = 0;
      if (o.t > 80 && Math.abs(o.x - jogador.x) < 330) {
        o.direcao = jogador.x > o.x ? 1 : -1;
        o.vx = 2.6 * o.direcao;
        o.vy = -9.5;
        o.t = 0;
      }
    }
    moverX(o);
    moverY(o);
  } else if (o.tipo === "t") {
    // planta cospe fogo de tempos em tempos
    o.direcao = jogador.x > o.x ? 1 : -1;
    if (o.t > 150 && Math.abs(o.x - jogador.x) < 420) {
      o.t = 0;
      const dx = jogador.x - o.x;
      const dy = jogador.y - o.y;
      const d = Math.hypot(dx, dy) || 1;
      atirar(o.x + 8, o.y + 6, dx / d * 3.3, dy / d * 3.3);
    }
  } else if (o.tipo === "C") {
    atualizarChefe(o);
  }
}

function atualizarChefe(o) {
  if (o.invencivel > 0) o.invencivel--;
  const raiva = 4 - o.vidas; // fica mais rápido a cada vida perdida
  o.vy = Math.min(o.vy + GRAVIDADE, QUEDA_MAX);
  o.direcao = jogador.x > o.x ? 1 : -1;
  if (o.noChao) o.vx = o.direcao * (1.2 + raiva * 0.5);
  moverX(o);
  if (o.x < o.minX) o.x = o.minX;
  if (o.x + o.w > o.maxX) o.x = o.maxX - o.w;
  moverY(o);
  o.proxPulo--;
  if (o.proxPulo <= 0 && o.noChao) {
    o.vy = -11 - raiva;
    o.proxPulo = 140 - raiva * 25;
  }
  o.proxTiro--;
  if (o.proxTiro <= 0) {
    o.proxTiro = 200 - raiva * 40;
    for (let i = -1; i <= 1; i++) atirar(o.x + o.w / 2, o.y + 20, o.direcao * 3.2, i * 1.3 - 0.5);
  }
  // cai pesado: treme a tela
  if (o.noChao && o.caindo) {
    tremor = 8;
    poeira(o.x + o.w / 2, o.y + o.h, 10);
  }
  o.caindo = !o.noChao && o.vy > 4;
}

function derrotar(o, valor) {
  o.vivo = false;
  ganharPontos(valor, o.x + o.w / 2, o.y);
  estrelas(o.x + o.w / 2, o.y + o.h / 2);
}

// =====================================================
// JOGADOR
// =====================================================
function atualizarJogador() {
  const j = jogador;
  if (j.invencivel > 0) j.invencivel--;

  // andar
  let alvo = 0;
  if (teclas["ArrowLeft"] || teclas["a"] || teclas["A"]) alvo -= VELOCIDADE;
  if (teclas["ArrowRight"] || teclas["d"] || teclas["D"]) alvo += VELOCIDADE;
  j.vx += (alvo - j.vx) * (j.noChao ? 0.25 : 0.12);
  if (Math.abs(j.vx) < 0.05) j.vx = 0;
  if (alvo !== 0) j.direcao = alvo > 0 ? 1 : -1;

  // pulo (com uma folguinha depois de sair da beira e antes de tocar o chão)
  const segurando = teclas["ArrowUp"] || teclas["w"] || teclas["W"] || teclas[" "];
  if (segurando && !puloApertado) j.bufferPulo = 7;
  puloApertado = segurando;
  if (j.noChao) j.coyote = 6; else j.coyote--;
  if (j.bufferPulo > 0) j.bufferPulo--;
  if (j.bufferPulo > 0 && j.coyote > 0) {
    j.vy = -FORCA_PULO;
    j.bufferPulo = 0;
    j.coyote = 0;
    som.pulo();
    poeira(j.x + j.w / 2, j.y + j.h, 4);
  }
  // soltou o botão cedo: pulo mais baixo
  if (!segurando && j.vy < -4) j.vy = -4;

  j.vy = Math.min(j.vy + GRAVIDADE, QUEDA_MAX);
  const estavaNoAr = !j.noChao;
  moverX(j);
  moverY(j);
  if (j.noChao && estavaNoAr) poeira(j.x + j.w / 2, j.y + j.h, 5);
  if (j.noChao && j.vx !== 0) j.passo += Math.abs(j.vx);

  // espinhos e lava
  const esq = Math.floor((j.x + 4) / T);
  const dir = Math.floor((j.x + j.w - 4) / T);
  const pe = Math.floor((j.y + j.h + 1) / T);
  for (let cx = esq; cx <= dir; cx++) {
    const c = tile(cx, Math.floor((j.y + j.h - 6) / T));
    const c2 = tile(cx, pe);
    if (c === "^" || c === "L" || c2 === "L") { morrer(); return; }
  }

  // caiu no buraco
  if (j.y > tela.height + 40) { morrer(); return; }

  // checkpoint
  if (checkpoint && !checkpoint.ativo && j.x > checkpoint.x) {
    checkpoint.ativo = true;
    som.checkpoint();
    textoFlutuante("CHECKPOINT!", checkpoint.x + 15, checkpoint.y - 20, "#FFE14D");
  }

  // moedas
  const cy1 = Math.floor(j.y / T);
  const cy2 = Math.floor((j.y + j.h - 1) / T);
  for (let cy = cy1; cy <= cy2; cy++) {
    for (let cx = esq; cx <= dir; cx++) {
      if (tile(cx, cy) === "o") {
        mapa[cy][cx] = " ";
        pegarMoeda(cx * T + 15, cy * T + 15);
      }
    }
  }

  // inimigos
  for (const o of inimigos) {
    if (!o.vivo || !colide(j, o)) continue;
    const pisou = j.vy > 0 && j.y + j.h - j.vy <= o.y + 10;
    if (o.tipo === "C") {
      if (pisou && o.invencivel <= 0) {
        o.vidas--;
        o.invencivel = 90;
        j.vy = -12;
        tremor = 12;
        som.chefe();
        estrelas(o.x + o.w / 2, o.y);
        ganharPontos(1000, o.x + o.w / 2, o.y);
        if (o.vidas <= 0) derrotarChefe(o);
      } else if (!pisou && j.invencivel <= 0) {
        morrer();
        return;
      } else {
        j.vy = -8;
      }
    } else if (o.tipo === "c" && o.estado === "casco" && o.vx === 0) {
      // casco parado: chuta
      o.vx = j.x + j.w / 2 < o.x + o.w / 2 ? 7 : -7;
      o.x += o.vx * 2;
      som.chute();
      ganharPontos(100, o.x, o.y);
    } else if (pisou && o.tipo !== "e" && o.tipo !== "t") {
      j.vy = segurando ? -11 : -7;
      som.pisar();
      if (o.tipo === "c") {
        if (o.estado === "andando") {
          o.estado = "casco";
          o.vx = 0;
          ganharPontos(100, o.x, o.y);
        } else {
          o.vx = 0; // pisou no casco andando: para
        }
      } else {
        derrotar(o, 100);
      }
    } else if (pisou && o.tipo === "t") {
      j.vy = -7;
      som.pisar();
      derrotar(o, 200);
    } else if (j.invencivel <= 0) {
      morrer();
      return;
    }
  }

  // tiros de fogo
  for (const tiro of tiros) {
    if (tiro.vida > 0 && j.invencivel <= 0 && colide(j, tiro)) {
      morrer();
      return;
    }
  }

  // bandeira
  if (bandeira && bandeiraAtiva && j.x + j.w > bandeira.x) {
    estado = "bandeira";
    timer = 0;
    j.x = bandeira.x - j.w + 4;
    j.vx = 0;
    const altura = Math.max(0, bandeira.base - (j.y + j.h));
    const bonus = Math.round(altura / 10) * 100 + 100;
    ganharPontos(bonus, j.x, j.y);
    som.bandeira();
  }
}

function derrotarChefe(o) {
  o.vivo = false;
  tremor = 20;
  for (let i = 0; i < 6; i++) estrelas(o.x + Math.random() * o.w, o.y + Math.random() * o.h);
  ganharPontos(5000, o.x + o.w / 2, o.y - 20);
  textoFlutuante("REI BOLHA DERROTADO!", o.x + o.w / 2, o.y - 50, "#FFE14D");
  bandeiraAtiva = true;
  tiros = [];
}

function morrer() {
  if (estado !== "jogando") return;
  estado = "morrendo";
  timer = 0;
  jogador.vy = -10;
  jogador.vx = 0;
  som.dano();
}

function pegarMoeda(x, y) {
  moedas++;
  pontos += 10;
  som.moeda();
  moedasAnim.push({ x: x, y: y, vida: 20 });
  if (moedas % 100 === 0) {
    vidas++;
    som.vida();
    textoFlutuante("+1 VIDA", x, y - 20, "#7CFF6A");
  }
}

function ganharPontos(valor, x, y) {
  pontos += valor;
  textoFlutuante(String(valor), x, y, "#FFFFFF");
}

// =====================================================
// EFEITOS
// =====================================================
function poeira(x, y, qtd) {
  for (let i = 0; i < qtd; i++) {
    particulas.push({ x: x, y: y, vx: (Math.random() - 0.5) * 3, vy: -Math.random() * 1.5, vida: 20 + Math.random() * 10, cor: "rgba(255,255,255,0.7)", tam: 3 + Math.random() * 3 });
  }
}

function estrelas(x, y) {
  for (let i = 0; i < 10; i++) {
    const a = Math.random() * Math.PI * 2;
    particulas.push({ x: x, y: y, vx: Math.cos(a) * 3, vy: Math.sin(a) * 3 - 1, vida: 30, cor: i % 2 ? "#FFE14D" : "#FFFFFF", tam: 4 });
  }
}

function textoFlutuante(texto, x, y, cor) {
  textos.push({ texto: texto, x: x, y: y, vida: 50, cor: cor });
}

function atualizarEfeitos() {
  particulas.forEach(function (p) { p.x += p.vx; p.y += p.vy; p.vy += 0.15; p.vida--; });
  particulas = particulas.filter(function (p) { return p.vida > 0; });
  textos.forEach(function (t) { t.y -= 0.8; t.vida--; });
  textos = textos.filter(function (t) { return t.vida > 0; });
  moedasAnim.forEach(function (m) { m.y -= 3; m.vida--; });
  moedasAnim = moedasAnim.filter(function (m) { return m.vida > 0; });
  if (tremor > 0) tremor *= 0.85;
  if (tremor < 0.3) tremor = 0;
}

// =====================================================
// ATUALIZAR (60 vezes por segundo)
// =====================================================
function atualizar() {
  relogio++;
  timer++;
  atualizarEfeitos();
  if (estado === "menu" || estado === "fim" || estado === "venceu") return;

  if (estado === "intro") {
    if (timer > 120) { estado = "jogando"; timer = 0; }
    return;
  }

  if (estado === "jogando") {
    atualizarJogador();
    if (estado !== "jogando") return;
    inimigos.forEach(function (o) { if (o.vivo) atualizarInimigo(o); });
    tiros.forEach(function (tiro) {
      tiro.x += tiro.vx;
      tiro.y += tiro.vy;
      tiro.vida--;
      if (solido(tile(Math.floor((tiro.x + 6) / T), Math.floor((tiro.y + 6) / T)))) tiro.vida = 0;
    });
    tiros = tiros.filter(function (tiro) { return tiro.vida > 0; });
    // relógio da fase
    if (relogio % 60 === 0) {
      tempo--;
      if (tempo <= 0) morrer();
    }
  } else if (estado === "morrendo") {
    jogador.vy += 0.5;
    jogador.y += jogador.vy;
    if (timer > 100) {
      vidas--;
      if (vidas <= 0) {
        estado = "fim";
        timer = 0;
        som.fimDeJogo();
        salvarRecorde();
      } else {
        carregarFase(faseAtual, true);
      }
    }
    return;
  } else if (estado === "bandeira") {
    const j = jogador;
    // escorrega no mastro e depois anda para a direita
    if (j.y + j.h < bandeira.base) {
      j.y = Math.min(j.y + 4, bandeira.base - j.h);
    } else if (timer > 40) {
      j.direcao = 1;
      j.x += 2;
      j.passo += 2;
    }
    if (tempo > 0 && timer > 60 && relogio % 2 === 0) {
      tempo = Math.max(0, tempo - 3);
      pontos += 30;
    }
    if (timer > 200) {
      if (faseAtual + 1 < FASES.length) {
        faseSalva = Math.max(faseSalva, faseAtual + 1);
        localStorage.setItem("pulo-pixel-fase", faseSalva);
        carregarFase(faseAtual + 1, false);
      } else {
        estado = "venceu";
        timer = 0;
        salvarRecorde();
      }
    }
  }

  // câmera segue o jogador
  const alvo = jogador.x - 320 + jogador.direcao * 40;
  camera += (alvo - camera) * 0.1;
  camera = Math.max(0, Math.min(camera, larguraMapa * T - tela.width));
}

function salvarRecorde() {
  if (pontos > recorde) {
    recorde = pontos;
    localStorage.setItem("pulo-pixel-recorde", recorde);
  }
}

// =====================================================
// DESENHO
// =====================================================
function escrever(texto, x, y, tamanho, cor, alinhar) {
  ctx.font = tamanho + "px 'Press Start 2P', monospace";
  ctx.textAlign = alinhar || "center";
  ctx.fillStyle = "rgba(0,0,0,0.6)";
  ctx.fillText(texto, x + 2, y + 2);
  ctx.fillStyle = cor;
  ctx.fillText(texto, x, y);
}

function desenharFundo(tema, cam) {
  const g = ctx.createLinearGradient(0, 0, 0, tela.height);
  g.addColorStop(0, tema.ceu[0]);
  g.addColorStop(1, tema.ceu[1]);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, tela.width, tela.height);

  if (tema.estrelas) {
    for (let i = 0; i < 60; i++) {
      const x = ((i * 137 - cam * 0.05) % tela.width + tela.width) % tela.width;
      const y = (i * 53) % 260;
      ctx.fillStyle = (relogio + i * 7) % 90 < 45 ? "#FFFFFF" : "#9AA0FF";
      ctx.fillRect(x, y, 2, 2);
    }
    ctx.fillStyle = "#FFF6C0";
    ctx.beginPath();
    ctx.arc(640 - cam * 0.02, 80, 34, 0, Math.PI * 2);
    ctx.fill();
  }

  if (tema.tijolos) {
    // parede do castelo com janelas
    const desloca = -(cam * 0.3) % 60;
    ctx.fillStyle = tema.colina2;
    for (let y = 0; y < tela.height; y += 30) {
      for (let x = desloca - 60 + (y % 60 === 0 ? 0 : 30); x < tela.width + 60; x += 60) {
        ctx.fillRect(x + 2, y + 2, 56, 26);
      }
    }
    for (let i = 0; i < 6; i++) {
      const x = ((i * 220 - cam * 0.3) % 1320 + 1320) % 1320 - 100;
      ctx.fillStyle = "#1A0A14";
      ctx.fillRect(x, 120, 50, 80);
      ctx.fillStyle = "rgba(255,120,40," + (0.4 + Math.sin(relogio * 0.1 + i) * 0.15) + ")";
      ctx.fillRect(x + 6, 130, 38, 66);
    }
  } else {
    // montanhas ao fundo (andam devagar)
    ctx.fillStyle = tema.montanha;
    for (let i = -1; i < 8; i++) {
      const x = i * 260 - (cam * 0.2) % 260;
      ctx.beginPath();
      ctx.moveTo(x, 390);
      ctx.lineTo(x + 130, 170 + (i % 3) * 30);
      ctx.lineTo(x + 260, 390);
      ctx.fill();
    }
    if (tema.estalactites) {
      ctx.fillStyle = tema.colina;
      for (let i = -1; i < 20; i++) {
        const x = i * 60 - (cam * 0.4) % 60;
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x + 30, 60 + (i * 37) % 70);
        ctx.lineTo(x + 60, 0);
        ctx.fill();
      }
    }
    if (tema.nuvens) {
      ctx.fillStyle = "rgba(255,255,255,0.85)";
      for (let i = 0; i < 6; i++) {
        const x = ((i * 190 - cam * 0.3 - relogio * 0.2) % 1140 + 1140) % 1140 - 120;
        const y = 50 + (i * 47) % 110;
        ctx.fillRect(x, y, 90, 20);
        ctx.fillRect(x + 15, y - 12, 55, 14);
        ctx.fillRect(x + 30, y - 20, 25, 10);
      }
    }
    // colinas na frente (andam mais rápido)
    for (let i = -1; i < 9; i++) {
      const x = i * 180 - (cam * 0.5) % 180;
      ctx.fillStyle = i % 2 ? tema.colina : tema.colina2;
      ctx.beginPath();
      ctx.arc(x + 90, 420, 110, Math.PI, 0);
      ctx.fill();
    }
  }

  if (tema.brasas) {
    for (let i = 0; i < 30; i++) {
      const x = ((i * 97 - cam * 0.6) % tela.width + tela.width) % tela.width;
      const y = tela.height - ((relogio * (0.5 + (i % 5) * 0.2) + i * 60) % tela.height);
      ctx.fillStyle = i % 2 ? "#FF8A30" : "#FFD040";
      ctx.fillRect(x, y, 3, 3);
    }
  }
}

function desenharTiles(tema, cam) {
  const primeira = Math.floor(cam / T);
  const ultima = Math.min(larguraMapa - 1, primeira + Math.ceil(tela.width / T) + 1);
  for (let cy = 0; cy < mapa.length; cy++) {
    for (let cx = primeira; cx <= ultima; cx++) {
      const c = mapa[cy][cx];
      if (c === " ") continue;
      const x = Math.round(cx * T - cam);
      const y = cy * T;
      if (c === "#") {
        ctx.fillStyle = tema.terra;
        ctx.fillRect(x, y, T, T);
        ctx.fillStyle = tema.terraEsc;
        ctx.fillRect(x + ((cx * 7 + cy * 3) % 20), y + ((cx * 5 + cy * 11) % 20) + 4, 5, 5);
        ctx.fillRect(x + ((cx * 13 + cy * 7) % 22) + 3, y + ((cx * 3 + cy * 5) % 18) + 8, 4, 4);
        if (!solido(tile(cx, cy - 1))) {
          ctx.fillStyle = tema.grama;
          ctx.fillRect(x, y, T, 8);
          ctx.fillStyle = tema.gramaEsc;
          ctx.fillRect(x, y + 8, T, 3);
          for (let i = 0; i < 3; i++) ctx.fillRect(x + 4 + i * 10, y + 11, 4, 3);
        }
      } else if (c === "B") {
        ctx.fillStyle = tema.bloco;
        ctx.fillRect(x, y, T, T);
        ctx.fillStyle = tema.blocoEsc;
        ctx.fillRect(x, y + 14, T, 2);
        ctx.fillRect(x + 14, y, 2, 14);
        ctx.fillRect(x + 6, y + 16, 2, 14);
        ctx.fillRect(x + 22, y + 16, 2, 14);
        ctx.fillRect(x, y + T - 2, T, 2);
        ctx.fillStyle = "rgba(255,255,255,0.25)";
        ctx.fillRect(x, y, T, 2);
      } else if (c === "=") {
        if (tema.nuvemPlataforma) {
          ctx.fillStyle = tema.tabuaEsc;
          ctx.fillRect(x - 2, y + 6, T + 4, 12);
          ctx.fillStyle = tema.tabua;
          ctx.fillRect(x, y, T, 12);
          ctx.fillRect(x + 6, y - 4, 18, 6);
        } else {
          ctx.fillStyle = tema.tabua;
          ctx.fillRect(x, y, T, 10);
          ctx.fillStyle = tema.tabuaEsc;
          ctx.fillRect(x, y + 10, T, 3);
          ctx.fillRect(x + 28, y, 2, 10);
        }
      } else if (c === "^") {
        ctx.fillStyle = "#D8DCE8";
        for (let i = 0; i < 3; i++) {
          ctx.beginPath();
          ctx.moveTo(x + i * 10, y + T);
          ctx.lineTo(x + i * 10 + 5, y + 10);
          ctx.lineTo(x + i * 10 + 10, y + T);
          ctx.fill();
        }
      } else if (c === "L") {
        ctx.fillStyle = "#FF5A10";
        ctx.fillRect(x, y + 6, T, T - 6);
        ctx.fillStyle = "#FFC040";
        const onda = Math.sin(relogio * 0.1 + cx) * 3;
        ctx.fillRect(x, y + 6 + onda, T, 5);
      } else if (c === "o") {
        // moeda girando
        const largura = Math.abs(Math.sin(relogio * 0.08 + cx * 0.5)) * 14 + 2;
        ctx.fillStyle = "#E0A100";
        ctx.fillRect(x + 15 - largura / 2 - 1, y + 4, largura + 2, 22);
        ctx.fillStyle = "#FFE14D";
        ctx.fillRect(x + 15 - largura / 2, y + 5, largura, 20);
        ctx.fillStyle = "#FFFFFF";
        if (largura > 6) ctx.fillRect(x + 13, y + 9, 3, 12);
      }
    }
  }
}

function desenharJogador(cam) {
  const j = jogador;
  if (j.invencivel > 0 && Math.floor(relogio / 4) % 2 === 0 && estado === "jogando") return;
  let quadro = "parado";
  if (!j.noChao && estado !== "bandeira") quadro = "pulo";
  else if (Math.abs(j.vx) > 0.3 || (estado === "bandeira" && j.passo > 0)) quadro = Math.floor(j.passo / 14) % 2 ? "passo1" : "passo2";
  if (estado === "morrendo") quadro = "pulo";
  const img = sprite("heroi_" + quadro, 2);
  desenharSprite(img, j.x - cam - 2, j.y, j.direcao);
}

function desenharInimigo(o, cam) {
  const x = o.x - cam;
  if (x < -80 || x > tela.width + 80) return;
  const anda = Math.floor(o.t / 10) % 2 ? 1 : 2;
  if (o.tipo === "g") desenharSprite(sprite("fungo" + anda, 2.5), x - 2, o.y - 4, o.direcao);
  else if (o.tipo === "c") {
    if (o.estado === "casco") desenharSprite(sprite("casco", 2.5), x - 2, o.y - 4, 1);
    else desenharSprite(sprite("besouro" + anda, 2.5), x - 2, o.y - 4, o.direcao);
  } else if (o.tipo === "m") desenharSprite(sprite("morcego" + (Math.floor(o.t / 8) % 2 ? 1 : 2), 2.5), x - 1, o.y, o.direcao);
  else if (o.tipo === "s") desenharSprite(sprite(o.noChao ? "sapo1" : "sapo2", 2.5), x - 2, o.y - 1, o.direcao);
  else if (o.tipo === "t") desenharSprite(sprite(o.t > 120 ? "planta1" : "planta2", 2.5), x - 1, o.y - 5, o.direcao);
  else if (o.tipo === "e") desenharSprite(sprite("espinho" + anda, 2.5), x - 2, o.y - 1, o.direcao);
  else if (o.tipo === "C") desenharChefe(o, x);
}

function desenharChefe(o, x) {
  if (o.invencivel > 0 && Math.floor(relogio / 4) % 2 === 0) return;
  const cx = x + o.w / 2;
  const estica = Math.sin(relogio * 0.15) * 3;
  // corpo de geleia
  ctx.fillStyle = "#7A2FB8";
  ctx.beginPath();
  ctx.ellipse(cx, o.y + 38 - estica / 2, 36 + estica, 28 - estica / 2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#A45AE0";
  ctx.beginPath();
  ctx.ellipse(cx - 10, o.y + 28, 14, 9, -0.4, 0, Math.PI * 2);
  ctx.fill();
  // olhos bravos
  const olho = o.direcao * 6;
  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(cx - 18 + olho, o.y + 30, 12, 12);
  ctx.fillRect(cx + 6 + olho, o.y + 30, 12, 12);
  ctx.fillStyle = "#1A0A20";
  ctx.fillRect(cx - 14 + olho + o.direcao * 2, o.y + 34, 6, 6);
  ctx.fillRect(cx + 10 + olho + o.direcao * 2, o.y + 34, 6, 6);
  ctx.fillRect(cx - 20 + olho, o.y + 26, 14, 3);
  ctx.fillRect(cx + 6 + olho, o.y + 26, 14, 3);
  // coroa
  ctx.fillStyle = "#FFD23A";
  ctx.fillRect(cx - 20, o.y + 4, 40, 10);
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.moveTo(cx - 20 + i * 14, o.y + 6);
    ctx.lineTo(cx - 13 + i * 14, o.y - 8);
    ctx.lineTo(cx - 6 + i * 14, o.y + 6);
    ctx.fill();
  }
  ctx.fillStyle = "#FF3A5A";
  ctx.fillRect(cx - 3, o.y + 6, 6, 6);
}

function desenharHUD() {
  ctx.fillStyle = "rgba(0,0,0,0.35)";
  ctx.fillRect(0, 0, tela.width, 34);
  escrever("PONTOS " + String(pontos).padStart(6, "0"), 12, 23, 11, "#FFFFFF", "left");
  // moedinha
  ctx.fillStyle = "#FFE14D";
  ctx.fillRect(250, 10, 10, 15);
  escrever("x" + String(moedas % 100).padStart(2, "0"), 266, 23, 11, "#FFFFFF", "left");
  escrever("FASE " + (faseAtual + 1), 420, 23, 11, "#FFE14D", "center");
  escrever("TEMPO " + tempo, 580, 23, 11, tempo < 60 ? "#FF6A6A" : "#FFFFFF", "center");
  desenharSprite(sprite("heroi_parado", 1), 712, 7, 1);
  escrever("x" + vidas, 730, 23, 11, "#FFFFFF", "left");
}

function desenhar() {
  if (estado === "menu") {
    desenharMenu();
    return;
  }
  const tema = TEMAS[FASES[faseAtual].tema];
  const cam = Math.round(camera + (tremor ? (Math.random() - 0.5) * tremor : 0));
  desenharFundo(tema, cam);
  ctx.save();
  if (tremor) ctx.translate(0, (Math.random() - 0.5) * tremor);
  desenharTiles(tema, cam);

  // checkpoint
  if (checkpoint) {
    const x = checkpoint.x - cam + 12;
    ctx.fillStyle = "#EEEEEE";
    ctx.fillRect(x, checkpoint.y - 30, 4, 60);
    ctx.fillStyle = checkpoint.ativo ? "#7CFF6A" : "#888888";
    ctx.fillRect(x + 4, checkpoint.y - 30, 22, 14);
  }

  // bandeira
  if (bandeira && bandeiraAtiva) {
    const x = bandeira.x - cam;
    ctx.fillStyle = "#F0F0F0";
    ctx.fillRect(x, bandeira.topo, 6, bandeira.base - bandeira.topo);
    ctx.fillStyle = "#FFE14D";
    ctx.beginPath();
    ctx.arc(x + 3, bandeira.topo, 7, 0, Math.PI * 2);
    ctx.fill();
    let bandY = bandeira.topo + 8;
    if (estado === "bandeira") bandY = Math.min(bandeira.base - 40, bandeira.topo + 8 + timer * 4);
    ctx.fillStyle = "#19B5C9";
    ctx.beginPath();
    ctx.moveTo(x + 6, bandY);
    ctx.lineTo(x + 50, bandY + 15);
    ctx.lineTo(x + 6, bandY + 30);
    ctx.fill();
    ctx.fillStyle = "#4A2A14";
    ctx.fillRect(x - 9, bandeira.base - 30, 24, 30);
  }

  inimigos.forEach(function (o) { if (o.vivo) desenharInimigo(o, cam); });

  // bolas de fogo
  tiros.forEach(function (tiro) {
    const x = tiro.x - cam;
    ctx.fillStyle = "#FF5A10";
    ctx.beginPath();
    ctx.arc(x + 6, tiro.y + 6, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#FFE14D";
    ctx.beginPath();
    ctx.arc(x + 6, tiro.y + 6, 3.5, 0, Math.PI * 2);
    ctx.fill();
  });

  desenharJogador(cam);

  particulas.forEach(function (p) {
    ctx.fillStyle = p.cor;
    ctx.fillRect(p.x - cam, p.y, p.tam, p.tam);
  });
  moedasAnim.forEach(function (m) {
    ctx.fillStyle = "#FFE14D";
    ctx.fillRect(m.x - cam - 5, m.y - 8, 10, 16);
  });
  textos.forEach(function (t) {
    escrever(t.texto, t.x - cam, t.y, 9, t.cor);
  });
  ctx.restore();

  // caverna: escurece em volta do jogador
  if (tema.escuro) {
    const jx = jogador.x - cam + 12;
    const jy = jogador.y + 16;
    const luz = ctx.createRadialGradient(jx, jy, 60, jx, jy, 330);
    luz.addColorStop(0, "rgba(0,0,0,0)");
    luz.addColorStop(1, "rgba(0,0,0,0.75)");
    ctx.fillStyle = luz;
    ctx.fillRect(0, 0, tela.width, tela.height);
  }

  desenharHUD();

  if (estado === "intro") {
    ctx.fillStyle = "rgba(0,0,0,0.7)";
    ctx.fillRect(0, 0, tela.width, tela.height);
    escrever("FASE " + (faseAtual + 1), 400, 180, 28, "#FFE14D");
    escrever(FASES[faseAtual].nome, 400, 230, 14, "#FFFFFF");
    desenharSprite(sprite("heroi_parado", 3), 355, 270, 1);
    escrever("x " + vidas, 430, 310, 14, "#FFFFFF");
  }

  if (estado === "fim" || estado === "venceu") {
    ctx.fillStyle = "rgba(0,0,0,0.7)";
    ctx.fillRect(0, 0, tela.width, tela.height);
    if (estado === "venceu") {
      escrever("VOCE SALVOU", 400, 150, 24, "#FFE14D");
      escrever("O MUNDO PIXEL!", 400, 190, 24, "#FFE14D");
    } else {
      escrever("FIM DE JOGO", 400, 170, 28, "#FF6A6A");
    }
    escrever("PONTOS: " + pontos, 400, 250, 14, "#FFFFFF");
    escrever("RECORDE: " + recorde, 400, 280, 12, "#19B5C9");
    if (timer > 60) escrever("ESPACO PARA VOLTAR AO MENU", 400, 340, 11, "#FFFFFF");
  }
}

function desenharMenu() {
  const tema = TEMAS.campo;
  desenharFundo(tema, relogio * 0.8);
  ctx.fillStyle = tema.terra;
  ctx.fillRect(0, 390, tela.width, 60);
  ctx.fillStyle = tema.grama;
  ctx.fillRect(0, 390, tela.width, 8);
  escrever("PULO PIXEL", 400, 110, 40, "#FFE14D");
  const quadro = Math.floor(relogio / 10) % 2 ? "passo1" : "passo2";
  desenharSprite(sprite("heroi_" + quadro, 3), 200 + Math.sin(relogio * 0.02) * 20, 342, 1);
  desenharSprite(sprite("fungo" + (Math.floor(relogio / 10) % 2 ? 1 : 2), 2.5), 560, 360, -1);
  const opcoes = ["NOVO JOGO"];
  if (faseSalva > 0) opcoes.push("CONTINUAR (FASE " + (faseSalva + 1) + ")");
  if (opcaoMenu >= opcoes.length) opcaoMenu = 0;
  opcoes.forEach(function (texto, i) {
    const escolhido = i === opcaoMenu;
    escrever((escolhido ? "> " : "  ") + texto, 400, 200 + i * 40, 14, escolhido ? "#FFFFFF" : "#2A2A60");
  });
  escrever("SETAS ESCOLHEM  -  ESPACO CONFIRMA", 400, 300, 9, "#2A2A60");
  if (recorde > 0) escrever("RECORDE " + recorde, 400, 330, 10, "#2A2A60");
  escrever("M: SOM " + (mudo ? "DESLIGADO" : "LIGADO"), 790, 440, 8, "#FFFFFF", "right");
}

// =====================================================
// TECLADO
// =====================================================
document.addEventListener("keydown", function (evento) {
  if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", " "].includes(evento.key)) evento.preventDefault();
  iniciarAudio();
  if (evento.key === "m" || evento.key === "M") mudo = !mudo;

  if (estado === "menu") {
    const totalOpcoes = faseSalva > 0 ? 2 : 1;
    if (evento.key === "ArrowUp" || evento.key === "ArrowDown") opcaoMenu = (opcaoMenu + 1) % totalOpcoes;
    if (evento.key === " " || evento.key === "Enter") {
      pontos = 0;
      moedas = 0;
      vidas = 3;
      carregarFase(opcaoMenu === 1 ? faseSalva : 0, false);
      puloApertado = true; // não pula sozinho ao começar
    }
    return;
  }
  if ((estado === "fim" || estado === "venceu") && timer > 60 && (evento.key === " " || evento.key === "Enter")) {
    estado = "menu";
    return;
  }
  teclas[evento.key] = true;
});

document.addEventListener("keyup", function (evento) {
  teclas[evento.key] = false;
});

// =====================================================
// CELULAR: os botões de toque "apertam" as teclas
// =====================================================
function apertarTecla(tecla, tipo) {
  document.dispatchEvent(new KeyboardEvent(tipo, { key: tecla }));
}

document.querySelectorAll("[data-tecla]").forEach(function (botao) {
  const tecla = botao.dataset.tecla;
  function soltar() { apertarTecla(tecla, "keyup"); }
  botao.addEventListener("pointerdown", function (evento) {
    evento.preventDefault();
    apertarTecla(tecla, "keydown");
  });
  botao.addEventListener("pointerup", soltar);
  botao.addEventListener("pointerleave", soltar);
  botao.addEventListener("pointercancel", soltar);
});

// Tocar no jogo funciona como apertar ESPAÇO nos menus
tela.addEventListener("pointerdown", function () {
  if (estado === "menu" || estado === "fim" || estado === "venceu") {
    apertarTecla(" ", "keydown");
    apertarTecla(" ", "keyup");
  }
});

// =====================================================
// LOOP: a lógica roda sempre a 60 passos por segundo,
// mesmo em telas de 120 ou 144 Hz
// =====================================================
let ultimoTempo = performance.now();
let acumulado = 0;
function loop(agora) {
  acumulado += Math.min(agora - ultimoTempo, 100);
  ultimoTempo = agora;
  while (acumulado >= 1000 / 60) {
    atualizar();
    acumulado -= 1000 / 60;
  }
  desenhar();
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
