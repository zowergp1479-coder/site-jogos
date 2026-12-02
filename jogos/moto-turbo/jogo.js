// ===== Moto Turbo (pular obstáculos) =====
const tela = document.getElementById("tela");
const ctx = tela.getContext("2d");

// Cores
const CEU = "#7B5CD6";
const PREDIOS = "#4E3A9E";
const ROXO_ESCURO = "#3B2A86";
const AMARELO = "#FFE14D";
const ROSA = "#FF6FB5";
const BRANCO = "#FFFFFF";

const CHAO = 380;          // altura onde fica a pista
const GRAVIDADE = 0.7;
const FORCA_PULO = 13;

let moto;
let obstaculos;
let velocidade;
let distancia;
let tempoProximo;      // quantos quadros faltam para o próximo obstáculo
let deslocamento = 0;  // usado para mexer as faixas da pista e os prédios
let estado = "inicio"; // "inicio", "jogando" ou "fim"

let recorde = Number(localStorage.getItem("recorde-moto")) || 0;

function iniciar() {
  moto = { x: 120, y: CHAO - 40, w: 70, h: 40, vy: 0, noChao: true };
  obstaculos = [];
  velocidade = 6;
  distancia = 0;
  tempoProximo = 60;
  estado = "jogando";
}

function pular() {
  if (estado !== "jogando") {
    iniciar();
    return;
  }
  if (moto.noChao) {
    moto.vy = -FORCA_PULO;
    moto.noChao = false;
  }
}

function criarObstaculo() {
  // Sorteia entre um cone baixo e um barril mais alto
  if (Math.random() < 0.5) {
    obstaculos.push({ tipo: "cone", x: tela.width, y: CHAO - 34, w: 30, h: 34 });
  } else {
    obstaculos.push({ tipo: "barril", x: tela.width, y: CHAO - 46, w: 36, h: 46 });
  }
}

function colide(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

function atualizar() {
  if (estado !== "jogando") return;

  // A moto cai com a gravidade até a pista
  moto.vy += GRAVIDADE;
  moto.y += moto.vy;
  if (moto.y >= CHAO - moto.h) {
    moto.y = CHAO - moto.h;
    moto.vy = 0;
    moto.noChao = true;
  }

  // O jogo fica mais rápido aos poucos
  velocidade += 0.002;
  distancia += velocidade / 10;
  deslocamento += velocidade;

  // Cria obstáculos de tempos em tempos
  tempoProximo--;
  if (tempoProximo <= 0) {
    criarObstaculo();
    tempoProximo = 50 + Math.random() * 60;
  }

  // Move os obstáculos para a esquerda
  obstaculos.forEach(function (o) {
    o.x -= velocidade;
  });
  // Remove os que já saíram da tela
  obstaculos = obstaculos.filter(function (o) {
    return o.x + o.w > 0;
  });

  // Bateu? A caixa de colisão é um pouco menor que o desenho, para ser mais justo
  const caixaMoto = { x: moto.x + 8, y: moto.y + 6, w: moto.w - 16, h: moto.h - 6 };
  for (const o of obstaculos) {
    if (colide(caixaMoto, o)) {
      estado = "fim";
      const pontos = Math.floor(distancia);
      if (pontos > recorde) {
        recorde = pontos;
        localStorage.setItem("recorde-moto", recorde);
      }
    }
  }
}

function escreverNoCentro(texto, y, tamanhoFonte, cor) {
  ctx.fillStyle = cor;
  ctx.font = tamanhoFonte + "px 'Press Start 2P', monospace";
  ctx.textAlign = "center";
  ctx.fillText(texto, tela.width / 2, y);
}

function desenharCenario() {
  // Céu
  ctx.fillStyle = CEU;
  ctx.fillRect(0, 0, tela.width, tela.height);

  // Prédios ao fundo (andam mais devagar que a pista)
  ctx.fillStyle = PREDIOS;
  const alturas = [140, 200, 120, 240, 170, 210, 150, 190];
  for (let i = 0; i < 10; i++) {
    const largura = 100;
    let x = i * largura - ((deslocamento * 0.3) % largura);
    ctx.fillRect(x, CHAO - alturas[i % alturas.length], largura - 10, alturas[i % alturas.length]);
  }

  // Pista
  ctx.fillStyle = ROXO_ESCURO;
  ctx.fillRect(0, CHAO, tela.width, tela.height - CHAO);
  ctx.fillStyle = AMARELO;
  ctx.fillRect(0, CHAO, tela.width, 4);

  // Faixas da pista
  ctx.fillStyle = BRANCO;
  for (let i = 0; i < 12; i++) {
    let x = i * 80 - (deslocamento % 80);
    ctx.fillRect(x, CHAO + 34, 40, 6);
  }
}

function desenharMoto() {
  const x = moto.x;
  const y = moto.y;
  // rodas
  ctx.fillStyle = BRANCO;
  ctx.fillRect(x, y + 24, 18, 16);
  ctx.fillRect(x + 52, y + 24, 18, 16);
  ctx.fillStyle = ROXO_ESCURO;
  ctx.fillRect(x + 5, y + 29, 8, 6);
  ctx.fillRect(x + 57, y + 29, 8, 6);
  // corpo da moto
  ctx.fillStyle = ROSA;
  ctx.fillRect(x + 10, y + 18, 50, 10);
  ctx.fillRect(x + 50, y + 10, 14, 10);
  // piloto
  ctx.fillStyle = AMARELO;
  ctx.fillRect(x + 22, y, 16, 18);
  // capacete
  ctx.fillStyle = BRANCO;
  ctx.fillRect(x + 24, y - 12, 14, 12);
  ctx.fillStyle = ROXO_ESCURO;
  ctx.fillRect(x + 32, y - 8, 6, 4);
}

function desenharObstaculo(o) {
  if (o.tipo === "cone") {
    ctx.fillStyle = AMARELO;
    ctx.fillRect(o.x + 10, o.y, 10, 10);
    ctx.fillRect(o.x + 5, o.y + 10, 20, 12);
    ctx.fillRect(o.x, o.y + 22, 30, 12);
    ctx.fillStyle = BRANCO;
    ctx.fillRect(o.x + 5, o.y + 14, 20, 4);
  } else {
    ctx.fillStyle = BRANCO;
    ctx.fillRect(o.x, o.y, o.w, o.h);
    ctx.fillStyle = ROSA;
    ctx.fillRect(o.x, o.y + 10, o.w, 6);
    ctx.fillRect(o.x, o.y + 30, o.w, 6);
  }
}

function desenhar() {
  desenharCenario();

  if (estado === "inicio") {
    escreverNoCentro("MOTO TURBO", 150, 32, AMARELO);
    escreverNoCentro("ESPACO OU CLIQUE PARA PULAR", 215, 12, BRANCO);
    escreverNoCentro("RECORDE: " + recorde, 250, 12, BRANCO);
    escreverNoCentro("APERTE ESPACO PARA JOGAR", 300, 14, AMARELO);
    return;
  }

  obstaculos.forEach(desenharObstaculo);
  desenharMoto();

  // Placar
  ctx.fillStyle = BRANCO;
  ctx.font = "12px 'Press Start 2P', monospace";
  ctx.textAlign = "left";
  ctx.fillText("DISTANCIA: " + Math.floor(distancia) + "m", 12, 24);
  ctx.textAlign = "right";
  ctx.fillText("RECORDE: " + recorde + "m", tela.width - 12, 24);

  if (estado === "fim") {
    ctx.fillStyle = "rgba(0, 0, 0, 0.6)";
    ctx.fillRect(0, 0, tela.width, tela.height);
    escreverNoCentro("BATEU!", 180, 32, AMARELO);
    escreverNoCentro("DISTANCIA: " + Math.floor(distancia) + "m", 235, 14, BRANCO);
    escreverNoCentro("ESPACO PARA JOGAR DE NOVO", 285, 12, ROSA);
  }
}

// Teclado: espaço ou seta para cima
document.addEventListener("keydown", function (evento) {
  if (evento.key === " " || evento.key === "ArrowUp") {
    evento.preventDefault();
    pular();
  }
});

// Clique ou toque na tela também pula (funciona no celular)
tela.addEventListener("pointerdown", pular);

function loop() {
  atualizar();
  desenhar();
  requestAnimationFrame(loop);
}
loop();
