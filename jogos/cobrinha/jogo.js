// ===== Jogo da Cobrinha =====
const tela = document.getElementById("tela");
const ctx = tela.getContext("2d");

// Cores do site
const ROXO_ESCURO = "#3B2A86";
const ROXO_GRADE = "#4E3A9E";
const AMARELO = "#FFE14D";
const ROSA = "#FF6FB5";
const BRANCO = "#FFFFFF";

// O campo é dividido em quadradinhos de 25 pixels
const TAMANHO = 25;
const COLUNAS = tela.width / TAMANHO;  // 32
const LINHAS = tela.height / TAMANHO;  // 18

let cobra;          // lista de partes da cobra: { x, y }
let direcao;        // para onde a cobra está indo
let proximaDirecao; // direção escolhida no teclado
let comida;         // posição da comida
let pontos;
let estado = "inicio"; // "inicio", "jogando" ou "fim"

// Recorde salvo no navegador
let recorde = Number(localStorage.getItem("recorde-cobrinha")) || 0;

function iniciar() {
  cobra = [
    { x: 10, y: 9 },
    { x: 9, y: 9 },
    { x: 8, y: 9 }
  ];
  direcao = { x: 1, y: 0 };
  proximaDirecao = direcao;
  pontos = 0;
  novaComida();
  estado = "jogando";
}

// Coloca a comida num lugar aleatório que não esteja em cima da cobra
function novaComida() {
  do {
    comida = {
      x: Math.floor(Math.random() * COLUNAS),
      y: Math.floor(Math.random() * LINHAS)
    };
  } while (cobra.some(function (parte) {
    return parte.x === comida.x && parte.y === comida.y;
  }));
}

function atualizar() {
  if (estado !== "jogando") return;

  direcao = proximaDirecao;
  const cabeca = { x: cobra[0].x + direcao.x, y: cobra[0].y + direcao.y };

  // Bateu na parede?
  const bateuParede = cabeca.x < 0 || cabeca.x >= COLUNAS || cabeca.y < 0 || cabeca.y >= LINHAS;

  // Bateu nela mesma?
  const bateuCorpo = cobra.some(function (parte) {
    return parte.x === cabeca.x && parte.y === cabeca.y;
  });

  if (bateuParede || bateuCorpo) {
    estado = "fim";
    if (pontos > recorde) {
      recorde = pontos;
      localStorage.setItem("recorde-cobrinha", recorde);
    }
    return;
  }

  // Coloca a nova cabeça na frente
  cobra.unshift(cabeca);

  if (cabeca.x === comida.x && cabeca.y === comida.y) {
    pontos++;          // comeu: cresce (não tira o rabo)
    novaComida();
  } else {
    cobra.pop();       // não comeu: tira o rabo para andar
  }
}

function desenharQuadrado(x, y, cor) {
  ctx.fillStyle = cor;
  ctx.fillRect(x * TAMANHO + 1, y * TAMANHO + 1, TAMANHO - 2, TAMANHO - 2);
}

function escreverNoCentro(texto, y, tamanhoFonte, cor) {
  ctx.fillStyle = cor;
  ctx.font = tamanhoFonte + "px 'Press Start 2P', monospace";
  ctx.textAlign = "center";
  ctx.fillText(texto, tela.width / 2, y);
}

function desenhar() {
  // Fundo
  ctx.fillStyle = ROXO_ESCURO;
  ctx.fillRect(0, 0, tela.width, tela.height);

  // Grade
  ctx.strokeStyle = ROXO_GRADE;
  for (let x = 0; x <= tela.width; x += TAMANHO) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, tela.height);
    ctx.stroke();
  }
  for (let y = 0; y <= tela.height; y += TAMANHO) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(tela.width, y);
    ctx.stroke();
  }

  if (estado === "inicio") {
    escreverNoCentro("COBRINHA", 180, 32, AMARELO);
    escreverNoCentro("APERTE ESPACO PARA JOGAR", 260, 14, BRANCO);
    escreverNoCentro("RECORDE: " + recorde, 310, 12, ROSA);
    return;
  }

  // Comida
  desenharQuadrado(comida.x, comida.y, ROSA);

  // Cobra (a cabeça é amarela, o corpo é branco)
  cobra.forEach(function (parte, i) {
    desenharQuadrado(parte.x, parte.y, i === 0 ? AMARELO : BRANCO);
  });

  // Placar
  ctx.fillStyle = AMARELO;
  ctx.font = "12px 'Press Start 2P', monospace";
  ctx.textAlign = "left";
  ctx.fillText("PONTOS: " + pontos, 12, 24);
  ctx.textAlign = "right";
  ctx.fillText("RECORDE: " + recorde, tela.width - 12, 24);

  if (estado === "fim") {
    ctx.fillStyle = "rgba(0, 0, 0, 0.6)";
    ctx.fillRect(0, 0, tela.width, tela.height);
    escreverNoCentro("FIM DE JOGO", 190, 28, AMARELO);
    escreverNoCentro("PONTOS: " + pontos, 240, 14, BRANCO);
    escreverNoCentro("ESPACO PARA JOGAR DE NOVO", 290, 12, ROSA);
  }
}

// Teclado
document.addEventListener("keydown", function (evento) {
  const tecla = evento.key;

  // Impede a página de rolar com as setas e o espaço
  if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", " "].includes(tecla)) {
    evento.preventDefault();
  }

  if (tecla === " " && estado !== "jogando") {
    iniciar();
    return;
  }

  // A cobra não pode voltar para trás em cima dela mesma
  if ((tecla === "ArrowUp" || tecla === "w") && direcao.y !== 1) proximaDirecao = { x: 0, y: -1 };
  if ((tecla === "ArrowDown" || tecla === "s") && direcao.y !== -1) proximaDirecao = { x: 0, y: 1 };
  if ((tecla === "ArrowLeft" || tecla === "a") && direcao.x !== 1) proximaDirecao = { x: -1, y: 0 };
  if ((tecla === "ArrowRight" || tecla === "d") && direcao.x !== -1) proximaDirecao = { x: 1, y: 0 };
});

// Repete a cada 120 milissegundos
setInterval(function () {
  atualizar();
  desenhar();
}, 120);
