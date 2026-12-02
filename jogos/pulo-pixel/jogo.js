// ===== Pulo Pixel (jogo de plataforma) =====
const tela = document.getElementById("tela");
const ctx = tela.getContext("2d");

// Cores
const CEU = "#7B5CD6";
const ROXO_ESCURO = "#3B2A86";
const AMARELO = "#FFE14D";
const ROSA = "#FF6FB5";
const BRANCO = "#FFFFFF";

// Física
const GRAVIDADE = 0.6;
const VELOCIDADE = 4;
const FORCA_PULO = 12;

// Tamanho total da fase (em pixels)
const FIM_DA_FASE = 3420;

// Chão e plataformas: { x, y, largura, altura }
const blocos = [
  // chão (os espaços entre eles são buracos)
  { x: 0, y: 400, w: 900, h: 50 },
  { x: 1000, y: 400, w: 700, h: 50 },
  { x: 1820, y: 400, w: 600, h: 50 },
  { x: 2520, y: 400, w: 900, h: 50 },
  // plataformas no ar
  { x: 300, y: 300, w: 120, h: 20 },
  { x: 520, y: 230, w: 120, h: 20 },
  { x: 1150, y: 310, w: 100, h: 20 },
  { x: 1330, y: 250, w: 100, h: 20 },
  { x: 1500, y: 190, w: 120, h: 20 },
  { x: 2000, y: 300, w: 150, h: 20 },
  { x: 2250, y: 230, w: 100, h: 20 },
  { x: 2700, y: 310, w: 120, h: 20 }
];

// Posições iniciais das moedas e dos inimigos (usadas para recomeçar)
const MOEDAS_INICIAIS = [
  { x: 350, y: 260 }, { x: 570, y: 190 }, { x: 950, y: 330 },
  { x: 1190, y: 270 }, { x: 1370, y: 210 }, { x: 1550, y: 150 },
  { x: 2060, y: 260 }, { x: 2290, y: 190 }, { x: 2750, y: 270 },
  { x: 3000, y: 360 }, { x: 3100, y: 360 }
];

const INIMIGOS_INICIAIS = [
  { x: 650, min: 600, max: 860 },
  { x: 1200, min: 1050, max: 1650 },
  { x: 1900, min: 1850, max: 2380 },
  { x: 2600, min: 2550, max: 3050 },
  { x: 2900, min: 2800, max: 3200 }
];

const BANDEIRA_X = 3300;

let jogador, moedas, inimigos;
let camera = 0;
let pontos = 0;
let vidas = 3;
let estado = "inicio"; // "inicio", "jogando", "fim" ou "venceu"

// Teclas que estão apertadas
const teclas = {};

function novoJogo() {
  pontos = 0;
  vidas = 3;
  recomecarFase();
  estado = "jogando";
}

// Volta o jogador e os inimigos para o começo (usado ao perder uma vida)
function recomecarFase() {
  jogador = { x: 50, y: 300, w: 28, h: 36, vx: 0, vy: 0, noChao: false };
  moedas = MOEDAS_INICIAIS.map(function (m) {
    return { x: m.x, y: m.y, pegou: false };
  });
  inimigos = INIMIGOS_INICIAIS.map(function (i) {
    return { x: i.x, y: 370, w: 30, h: 30, min: i.min, max: i.max, vel: 1.5, vivo: true };
  });
  camera = 0;
}

// Verifica se dois retângulos estão se encostando
function colide(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

function perderVida() {
  vidas--;
  if (vidas <= 0) {
    estado = "fim";
  } else {
    recomecarFase();
  }
}

function atualizar() {
  if (estado !== "jogando") return;

  // --- Andar para os lados ---
  jogador.vx = 0;
  if (teclas["ArrowLeft"] || teclas["a"]) jogador.vx = -VELOCIDADE;
  if (teclas["ArrowRight"] || teclas["d"]) jogador.vx = VELOCIDADE;

  // --- Pular (só se estiver no chão) ---
  if ((teclas["ArrowUp"] || teclas["w"] || teclas[" "]) && jogador.noChao) {
    jogador.vy = -FORCA_PULO;
  }

  // --- Mover no eixo X e corrigir se bater num bloco ---
  jogador.x += jogador.vx;
  if (jogador.x < 0) jogador.x = 0;
  blocos.forEach(function (b) {
    if (colide(jogador, b)) {
      if (jogador.vx > 0) jogador.x = b.x - jogador.w;
      if (jogador.vx < 0) jogador.x = b.x + b.w;
    }
  });

  // --- Gravidade e mover no eixo Y ---
  jogador.vy += GRAVIDADE;
  if (jogador.vy > 12) jogador.vy = 12;
  jogador.y += jogador.vy;
  jogador.noChao = false;
  blocos.forEach(function (b) {
    if (colide(jogador, b)) {
      if (jogador.vy > 0) {          // caindo: pisa em cima do bloco
        jogador.y = b.y - jogador.h;
        jogador.noChao = true;
      } else if (jogador.vy < 0) {   // subindo: bate a cabeça
        jogador.y = b.y + b.h;
      }
      jogador.vy = 0;
    }
  });

  // Caiu no buraco
  if (jogador.y > tela.height) {
    perderVida();
    return;
  }

  // --- Moedas ---
  moedas.forEach(function (m) {
    const caixaMoeda = { x: m.x - 10, y: m.y - 10, w: 20, h: 20 };
    if (!m.pegou && colide(jogador, caixaMoeda)) {
      m.pegou = true;
      pontos += 10;
    }
  });

  // --- Inimigos ---
  for (const inimigo of inimigos) {
    if (!inimigo.vivo) continue;

    // Anda de um lado para o outro
    inimigo.x += inimigo.vel;
    if (inimigo.x < inimigo.min || inimigo.x + inimigo.w > inimigo.max) {
      inimigo.vel = -inimigo.vel;
    }

    if (colide(jogador, inimigo)) {
      // Se o jogador está caindo em cima do inimigo, ele derrota o inimigo
      const caindoEmCima = jogador.vy > 0 && jogador.y + jogador.h - inimigo.y < 15;
      if (caindoEmCima) {
        inimigo.vivo = false;
        jogador.vy = -8;   // quiquezinho
        pontos += 50;
      } else {
        perderVida();
        return;
      }
    }
  }

  // --- Chegou na bandeira ---
  if (jogador.x + jogador.w > BANDEIRA_X) {
    pontos += 100;
    estado = "venceu";
  }

  // --- Câmera segue o jogador ---
  camera = jogador.x - 300;
  if (camera < 0) camera = 0;
  if (camera > FIM_DA_FASE - tela.width) camera = FIM_DA_FASE - tela.width;
}

function escreverNoCentro(texto, y, tamanhoFonte, cor) {
  ctx.fillStyle = cor;
  ctx.font = tamanhoFonte + "px 'Press Start 2P', monospace";
  ctx.textAlign = "center";
  ctx.fillText(texto, tela.width / 2, y);
}

function desenharJogador() {
  const x = jogador.x - camera;
  const y = jogador.y;
  // corpo
  ctx.fillStyle = AMARELO;
  ctx.fillRect(x, y + 12, jogador.w, jogador.h - 12);
  // cabeça
  ctx.fillStyle = BRANCO;
  ctx.fillRect(x + 4, y, 20, 14);
  // boné roxo
  ctx.fillStyle = ROXO_ESCURO;
  ctx.fillRect(x + 2, y, 24, 5);
  // olho
  ctx.fillRect(x + 16, y + 7, 4, 4);
}

function desenharInimigo(inimigo) {
  const x = inimigo.x - camera;
  ctx.fillStyle = ROSA;
  ctx.fillRect(x, inimigo.y, inimigo.w, inimigo.h);
  ctx.fillStyle = BRANCO;
  ctx.fillRect(x + 6, inimigo.y + 8, 6, 6);
  ctx.fillRect(x + 18, inimigo.y + 8, 6, 6);
  ctx.fillStyle = ROXO_ESCURO;
  ctx.fillRect(x + 8, inimigo.y + 10, 3, 3);
  ctx.fillRect(x + 20, inimigo.y + 10, 3, 3);
}

function desenhar() {
  // Céu
  ctx.fillStyle = CEU;
  ctx.fillRect(0, 0, tela.width, tela.height);

  if (estado === "inicio") {
    escreverNoCentro("PULO PIXEL", 170, 32, AMARELO);
    escreverNoCentro("SETAS PARA ANDAR E PULAR", 240, 12, BRANCO);
    escreverNoCentro("CHEGUE ATE A BANDEIRA!", 275, 12, BRANCO);
    escreverNoCentro("APERTE ESPACO PARA JOGAR", 340, 14, AMARELO);
    return;
  }

  // Blocos
  blocos.forEach(function (b) {
    ctx.fillStyle = ROXO_ESCURO;
    ctx.fillRect(b.x - camera, b.y, b.w, b.h);
    ctx.fillStyle = AMARELO;
    ctx.fillRect(b.x - camera, b.y, b.w, 4);
  });

  // Moedas
  moedas.forEach(function (m) {
    if (m.pegou) return;
    ctx.fillStyle = AMARELO;
    ctx.fillRect(m.x - camera - 7, m.y - 10, 14, 20);
    ctx.fillStyle = BRANCO;
    ctx.fillRect(m.x - camera - 2, m.y - 6, 4, 12);
  });

  // Inimigos
  inimigos.forEach(function (inimigo) {
    if (inimigo.vivo) desenharInimigo(inimigo);
  });

  // Bandeira
  ctx.fillStyle = BRANCO;
  ctx.fillRect(BANDEIRA_X - camera, 150, 6, 250);
  ctx.fillStyle = AMARELO;
  ctx.fillRect(BANDEIRA_X - camera + 6, 150, 50, 34);

  desenharJogador();

  // Placar
  ctx.fillStyle = BRANCO;
  ctx.font = "12px 'Press Start 2P', monospace";
  ctx.textAlign = "left";
  ctx.fillText("PONTOS: " + pontos, 12, 24);
  ctx.textAlign = "right";
  ctx.fillText("VIDAS: " + vidas, tela.width - 12, 24);

  if (estado === "fim" || estado === "venceu") {
    ctx.fillStyle = "rgba(0, 0, 0, 0.6)";
    ctx.fillRect(0, 0, tela.width, tela.height);
    escreverNoCentro(estado === "venceu" ? "VOCE VENCEU!" : "FIM DE JOGO", 190, 28, AMARELO);
    escreverNoCentro("PONTOS: " + pontos, 240, 14, BRANCO);
    escreverNoCentro("ESPACO PARA JOGAR DE NOVO", 290, 12, ROSA);
  }
}

// Teclado
document.addEventListener("keydown", function (evento) {
  if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", " "].includes(evento.key)) {
    evento.preventDefault();
  }
  if (evento.key === " " && estado !== "jogando") {
    novoJogo();
    return;
  }
  teclas[evento.key] = true;
});

document.addEventListener("keyup", function (evento) {
  teclas[evento.key] = false;
});

// Repete umas 60 vezes por segundo
function loop() {
  atualizar();
  desenhar();
  requestAnimationFrame(loop);
}
loop();
