// =====================================================
// COBRINHA - versão completa
// Modos: Clássico (parede mata) e Sem Paredes (atravessa)
// Fases com obstáculos, comidas especiais, sons e efeitos
// =====================================================

const tela = document.getElementById("tela");
const ctx = tela.getContext("2d");

// O jogo usa um "mundo" de 800 x 450, mas desenha com o dobro de pixels
// para ficar nítido (inclusive em tela cheia)
const LARGURA = 800;
const ALTURA = 450;
const ESCALA = 2;
tela.width = LARGURA * ESCALA;
tela.height = ALTURA * ESCALA;
ctx.scale(ESCALA, ESCALA);

// ---------- Cores do jogo (próprias, não são as do site) ----------
const GRAMA_CLARA = "#8BC34A";
const GRAMA_ESCURA = "#7CB342";
const PEDRA = "#757575";
const PEDRA_BORDA = "#424242";
const COBRA_CABECA = "#1565C0";
const COBRA_CORPO_1 = "#1E88E5";
const COBRA_CORPO_2 = "#42A5F5";
const MACA = "#E53935";
const FOLHA = "#2E7D32";
const OURO = "#FFD600";
const LENTO = "#00E5FF";
const FAIXA_PLACAR = "rgba(27, 67, 30, 0.5)";
const BRANCO = "#FFFFFF";
const AMARELO = "#FFEB3B";
const VERMELHO_CLARO = "#FF8A80";
const AZUL_CLARO = "#80DEEA";

// ---------- Campo ----------
const TAMANHO = 25;
const COLUNAS = LARGURA / TAMANHO;  // 32
const LINHAS = ALTURA / TAMANHO;  // 18

// ---------- Regras ----------
const COMIDAS_POR_NIVEL = 5;   // quantas comidas para passar de nível
const TEMPO_ESPECIAL = 6000;   // comida especial some depois de 6 segundos
const TEMPO_LENTO = 5000;      // efeito da comida azul dura 5 segundos

const MODOS = [
  { id: "classico", nome: "CLASSICO", dica: "BATER NA PAREDE PERDE" },
  { id: "livre", nome: "SEM PAREDES", dica: "ATRAVESSA AS BORDAS" }
];

// ---------- Estado do jogo ----------
let estado = "menu";      // "menu", "jogando", "pausado", "fim"
let modoEscolhido = 0;    // posição na lista MODOS

let cobra, direcao, filaDirecoes;
let cobraAnterior;        // onde cada parte da cobra estava no passo anterior
let comida, especial, obstaculos;
let pontos, nivel, comidasNoNivel;
let lentoAte = 0;         // momento em que o efeito lento acaba
let avisoNivelAte = 0;    // momento em que o aviso "NÍVEL X" some
let particulas = [];
let tremor = 0;           // força da tremida da tela
let novoRecorde = false;

let somLigado = true;
let audio = null;

// =====================================================
// RECORDES (salvos no navegador, um para cada modo)
// =====================================================
function lerRecorde(modo) {
  return Number(localStorage.getItem("recorde-cobrinha-" + modo)) || 0;
}

function salvarRecorde(modo, valor) {
  localStorage.setItem("recorde-cobrinha-" + modo, valor);
}

// =====================================================
// SONS (gerados pelo próprio navegador, sem arquivos)
// =====================================================
function tocar(frequencia, duracao, tipo, atraso) {
  if (!somLigado) return;
  if (!audio) audio = new AudioContext();

  const inicio = audio.currentTime + (atraso || 0);
  const oscilador = audio.createOscillator();
  const volume = audio.createGain();

  oscilador.type = tipo || "square";
  oscilador.frequency.value = frequencia;
  volume.gain.setValueAtTime(0.06, inicio);
  volume.gain.exponentialRampToValueAtTime(0.001, inicio + duracao);

  oscilador.connect(volume);
  volume.connect(audio.destination);
  oscilador.start(inicio);
  oscilador.stop(inicio + duracao);
}

const sons = {
  comer: function () { tocar(660, 0.08); },
  ouro: function () { tocar(880, 0.08); tocar(1320, 0.12, "square", 0.08); },
  lento: function () { tocar(500, 0.1, "triangle"); tocar(350, 0.15, "triangle", 0.1); },
  nivel: function () { tocar(440, 0.1); tocar(660, 0.1, "square", 0.1); tocar(880, 0.18, "square", 0.2); },
  menu: function () { tocar(330, 0.05); },
  morte: function () { tocar(220, 0.15, "sawtooth"); tocar(110, 0.35, "sawtooth", 0.15); }
};

// =====================================================
// COMEÇAR UMA PARTIDA
// =====================================================
function iniciar() {
  cobra = [
    { x: 8, y: 9 },
    { x: 7, y: 9 },
    { x: 6, y: 9 }
  ];
  cobraAnterior = copiarCobra();
  direcao = { x: 1, y: 0 };
  filaDirecoes = [];
  obstaculos = [];
  especial = null;
  pontos = 0;
  nivel = 1;
  comidasNoNivel = 0;
  lentoAte = 0;
  particulas = [];
  novoRecorde = false;
  comida = { x: 0, y: 0 };
  comida = posicaoLivre();
  avisoNivelAte = performance.now() + 1500;
  estado = "jogando";
}

function copiarCobra() {
  return cobra.map(function (p) { return { x: p.x, y: p.y }; });
}

// =====================================================
// POSIÇÕES
// =====================================================

// Verifica se uma casa já tem alguma coisa
function ocupado(x, y) {
  const naCobra = cobra.some(function (p) { return p.x === x && p.y === y; });
  const noObstaculo = obstaculos.some(function (o) { return o.x === x && o.y === y; });
  const naComida = comida && comida.x === x && comida.y === y;
  const noEspecial = especial && especial.x === x && especial.y === y;
  return naCobra || noObstaculo || naComida || noEspecial;
}

// Sorteia uma casa vazia e longe da cabeça da cobra
function posicaoLivre() {
  let x, y, distancia;
  do {
    x = Math.floor(Math.random() * COLUNAS);
    y = Math.floor(Math.random() * LINHAS);
    distancia = Math.abs(x - cobra[0].x) + Math.abs(y - cobra[0].y);
  } while (ocupado(x, y) || distancia < 4);
  return { x: x, y: y };
}

// Coloca um obstáculo novo: uma linha de 3 blocos
function criarObstaculo() {
  const deitado = Math.random() < 0.5;
  for (let tentativa = 0; tentativa < 50; tentativa++) {
    const inicio = posicaoLivre();
    const blocos = [];
    for (let i = 0; i < 3; i++) {
      blocos.push({
        x: inicio.x + (deitado ? i : 0),
        y: inicio.y + (deitado ? 0 : i)
      });
    }
    // Só aceita se os 3 blocos couberem no campo e estiverem livres
    const valido = blocos.every(function (b) {
      return b.x < COLUNAS && b.y < LINHAS && !ocupado(b.x, b.y);
    });
    if (valido) {
      obstaculos = obstaculos.concat(blocos);
      return;
    }
  }
}

// =====================================================
// EFEITOS VISUAIS
// =====================================================
function explosao(casaX, casaY, cor, quantidade) {
  const centroX = casaX * TAMANHO + TAMANHO / 2;
  const centroY = casaY * TAMANHO + TAMANHO / 2;
  for (let i = 0; i < quantidade; i++) {
    particulas.push({
      x: centroX,
      y: centroY,
      vx: (Math.random() - 0.5) * 6,
      vy: (Math.random() - 0.5) * 6,
      vida: 30 + Math.random() * 20,
      cor: cor
    });
  }
}

function atualizarParticulas() {
  particulas.forEach(function (p) {
    p.x += p.vx;
    p.y += p.vy;
    p.vx *= 0.94;
    p.vy *= 0.94;
    p.vida--;
  });
  particulas = particulas.filter(function (p) { return p.vida > 0; });
  if (tremor > 0) tremor *= 0.85;
  if (tremor < 0.5) tremor = 0;
}

// =====================================================
// UM PASSO DA COBRA
// =====================================================
function passo() {
  // Pega a próxima direção da fila (permite apertar duas setas rápido)
  if (filaDirecoes.length > 0) {
    direcao = filaDirecoes.shift();
  }

  const cabeca = { x: cobra[0].x + direcao.x, y: cobra[0].y + direcao.y };

  // Modo sem paredes: sai de um lado e aparece do outro
  if (MODOS[modoEscolhido].id === "livre") {
    cabeca.x = (cabeca.x + COLUNAS) % COLUNAS;
    cabeca.y = (cabeca.y + LINHAS) % LINHAS;
  }

  const bateuParede = cabeca.x < 0 || cabeca.x >= COLUNAS || cabeca.y < 0 || cabeca.y >= LINHAS;
  const bateuObstaculo = obstaculos.some(function (o) { return o.x === cabeca.x && o.y === cabeca.y; });
  // O último pedaço sai do lugar neste passo, então não conta
  const bateuCorpo = cobra.slice(0, -1).some(function (p) { return p.x === cabeca.x && p.y === cabeca.y; });

  if (bateuParede || bateuObstaculo || bateuCorpo) {
    perder();
    return;
  }

  // Guarda onde a cobra estava, para desenhar o deslize entre as casas
  cobraAnterior = copiarCobra();
  cobra.unshift(cabeca);
  let cresceu = false;

  // Comida normal
  if (cabeca.x === comida.x && cabeca.y === comida.y) {
    pontos += 10;
    cresceu = true;
    sons.comer();
    explosao(cabeca.x, cabeca.y, MACA, 12);
    comida = posicaoLivre();
    contarComida();

    // Às vezes aparece uma comida especial
    if (!especial && Math.random() < 0.3) {
      especial = posicaoLivre();
      especial.tipo = Math.random() < 0.65 ? "ouro" : "lento";
      especial.someEm = performance.now() + TEMPO_ESPECIAL;
    }
  }

  // Comida especial
  if (especial && cabeca.x === especial.x && cabeca.y === especial.y) {
    if (especial.tipo === "ouro") {
      pontos += 50;
      sons.ouro();
      explosao(cabeca.x, cabeca.y, OURO, 25);
    } else {
      pontos += 10;
      lentoAte = performance.now() + TEMPO_LENTO;
      sons.lento();
      explosao(cabeca.x, cabeca.y, LENTO, 20);
    }
    cresceu = true;
    especial = null;
    contarComida();
  }

  // Se não comeu nada, tira o rabo para a cobra andar
  if (!cresceu) {
    cobra.pop();
  } else {
    // Cresceu: o pedaço novo do rabo começa parado no lugar do rabo antigo
    const rabo = cobraAnterior[cobraAnterior.length - 1];
    cobraAnterior.push({ x: rabo.x, y: rabo.y });
  }
}

function contarComida() {
  comidasNoNivel++;
  if (comidasNoNivel >= COMIDAS_POR_NIVEL) {
    nivel++;
    comidasNoNivel = 0;
    criarObstaculo();
    if (nivel >= 4) criarObstaculo(); // a partir do nível 4, dois obstáculos por vez
    avisoNivelAte = performance.now() + 1500;
    sons.nivel();
  }
}

function perder() {
  estado = "fim";
  tremor = 12;
  sons.morte();
  cobra.forEach(function (p) { explosao(p.x, p.y, COBRA_CORPO_2, 2); });

  const modo = MODOS[modoEscolhido].id;
  if (pontos > lerRecorde(modo)) {
    salvarRecorde(modo, pontos);
    novoRecorde = true;
  }
}

// Velocidade: quanto maior o nível, menos tempo entre os passos
function intervaloAtual() {
  let intervalo = Math.max(65, 140 - (nivel - 1) * 10);
  if (performance.now() < lentoAte) intervalo *= 1.7;
  return intervalo;
}

// =====================================================
// DESENHO
// =====================================================
function texto(conteudo, x, y, tamanho, cor, alinhamento) {
  ctx.fillStyle = cor;
  ctx.font = "bold " + Math.round(tamanho * 1.6) + "px 'Trebuchet MS', Arial, sans-serif";
  ctx.textAlign = alinhamento || "center";
  ctx.fillText(conteudo, x, y);
}

// Desenha um retângulo com cantos arredondados
function retanguloArredondado(x, y, largura, altura, raio) {
  ctx.beginPath();
  ctx.moveTo(x + raio, y);
  ctx.arcTo(x + largura, y, x + largura, y + altura, raio);
  ctx.arcTo(x + largura, y + altura, x, y + altura, raio);
  ctx.arcTo(x, y + altura, x, y, raio);
  ctx.arcTo(x, y, x + largura, y, raio);
  ctx.closePath();
}

function circulo(x, y, raio, cor) {
  ctx.fillStyle = cor;
  ctx.beginPath();
  ctx.arc(x, y, raio, 0, Math.PI * 2);
  ctx.fill();
}

// Centro de uma casa da grade, em pixels
function centro(casa) {
  return casa * TAMANHO + TAMANHO / 2;
}

function desenharFundo() {
  // Grama em xadrez (duas cores de verde alternando)
  for (let x = 0; x < COLUNAS; x++) {
    for (let y = 0; y < LINHAS; y++) {
      ctx.fillStyle = (x + y) % 2 === 0 ? GRAMA_CLARA : GRAMA_ESCURA;
      ctx.fillRect(x * TAMANHO, y * TAMANHO, TAMANHO, TAMANHO);
    }
  }
}

function desenharObstaculos() {
  obstaculos.forEach(function (o) {
    const x = o.x * TAMANHO;
    const y = o.y * TAMANHO;
    // Pedra arredondada com sombra e brilho
    ctx.fillStyle = "rgba(0, 0, 0, 0.2)";
    retanguloArredondado(x + 3, y + 5, TAMANHO - 4, TAMANHO - 5, 8);
    ctx.fill();
    ctx.fillStyle = PEDRA_BORDA;
    retanguloArredondado(x + 1, y + 1, TAMANHO - 2, TAMANHO - 3, 8);
    ctx.fill();
    ctx.fillStyle = PEDRA;
    retanguloArredondado(x + 3, y + 2, TAMANHO - 7, TAMANHO - 8, 6);
    ctx.fill();
  });
}

function desenharMaca(x, y, tamanho) {
  // sombra
  ctx.fillStyle = "rgba(0, 0, 0, 0.2)";
  ctx.beginPath();
  ctx.ellipse(x, y + tamanho * 0.85, tamanho * 0.7, tamanho * 0.25, 0, 0, Math.PI * 2);
  ctx.fill();
  // maçã
  circulo(x, y + 1, tamanho, MACA);
  // brilho
  circulo(x - tamanho * 0.35, y - tamanho * 0.25, tamanho * 0.25, "rgba(255, 255, 255, 0.6)");
  // cabinho e folha
  ctx.fillStyle = "#5D4037";
  ctx.fillRect(x - 1, y - tamanho - 3, 2, 5);
  ctx.fillStyle = FOLHA;
  ctx.beginPath();
  ctx.ellipse(x + 4, y - tamanho - 1, 4, 2, -0.5, 0, Math.PI * 2);
  ctx.fill();
}

function desenharComidas(agora) {
  // Maçã "pulsando"
  const pulso = Math.sin(agora / 150) * 0.8;
  desenharMaca(centro(comida.x), centro(comida.y), 8 + pulso);

  if (!especial) return;

  // Comida especial: pisca quando está quase sumindo
  const restante = especial.someEm - agora;
  if (restante <= 0) {
    especial = null;
    return;
  }
  const piscando = restante < 2000 && Math.floor(agora / 120) % 2 === 0;
  if (piscando) return;

  const x = centro(especial.x);
  const y = centro(especial.y);
  const cor = especial.tipo === "ouro" ? OURO : LENTO;
  const brilho = 9 + Math.sin(agora / 100) * 1.5;

  // Brilho em volta
  ctx.shadowColor = cor;
  ctx.shadowBlur = 15;
  circulo(x, y, brilho, cor);
  ctx.shadowBlur = 0;
  circulo(x - 3, y - 3, 3, "rgba(255, 255, 255, 0.8)");
}

// Mistura dois números: t = 0 dá "a", t = 1 dá "b"
function misturar(a, b, t) {
  return a + (b - a) * t;
}

// Calcula onde cada parte da cobra está desenhada agora (entre a casa antiga e a nova)
function pontosDaCobra(t) {
  return cobra.map(function (parte, i) {
    const antes = cobraAnterior[i] || parte;
    // Se atravessou a borda (modo sem paredes), não faz o deslize
    const atravessou = Math.abs(parte.x - antes.x) > 1 || Math.abs(parte.y - antes.y) > 1;
    const progresso = atravessou ? 1 : t;
    return {
      x: centro(misturar(antes.x, parte.x, progresso)),
      y: centro(misturar(antes.y, parte.y, progresso))
    };
  });
}

function desenharCobra(t) {
  const pontos = pontosDaCobra(t);
  const total = pontos.length;

  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  // Desenha o corpo duas vezes: primeiro a cor principal, depois uma faixa clara por cima
  const camadas = [
    { cor: "rgba(0, 0, 0, 0.18)", largura: 22, desvio: 3 },  // sombra
    { cor: COBRA_CORPO_1, largura: 22, desvio: 0 },
    { cor: COBRA_CORPO_2, largura: 9, desvio: -2 }            // brilho
  ];

  camadas.forEach(function (camada) {
    for (let i = total - 1; i > 0; i--) {
      const a = pontos[i];
      const b = pontos[i - 1];
      // Não liga dois pontos que estão em lados opostos da tela
      if (Math.abs(a.x - b.x) > TAMANHO * 1.5 || Math.abs(a.y - b.y) > TAMANHO * 1.5) continue;

      // O corpo vai afinando até o rabo
      const afinar = 1 - (i / total) * 0.55;
      ctx.strokeStyle = camada.cor;
      ctx.lineWidth = camada.largura * afinar;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y + camada.desvio);
      ctx.lineTo(b.x, b.y + camada.desvio);
      ctx.stroke();
    }
  });

  // Cabeça
  const cabeca = pontos[0];
  circulo(cabeca.x, cabeca.y + 3, 13, "rgba(0, 0, 0, 0.18)");
  circulo(cabeca.x, cabeca.y, 13, COBRA_CABECA);

  // Olhos virados para onde a cobra está indo
  const frenteX = direcao.x * 5;
  const frenteY = direcao.y * 5;
  const ladoX = -direcao.y * 6;
  const ladoY = direcao.x * 6;
  [1, -1].forEach(function (lado) {
    const olhoX = cabeca.x + frenteX + ladoX * lado;
    const olhoY = cabeca.y + frenteY + ladoY * lado;
    circulo(olhoX, olhoY, 4.5, BRANCO);
    circulo(olhoX + direcao.x * 1.5, olhoY + direcao.y * 1.5, 2.2, "#0D1B2A");
  });
}

function desenharParticulas() {
  particulas.forEach(function (p) {
    ctx.globalAlpha = Math.min(1, p.vida / 20);
    ctx.fillStyle = p.cor;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  });
}

function desenharPlacar(agora) {
  ctx.fillStyle = FAIXA_PLACAR;
  ctx.fillRect(0, 0, LARGURA, 30);
  texto("PONTOS " + pontos, 12, 20, 11, AMARELO, "left");
  texto("NIVEL " + nivel, LARGURA / 2, 20, 11, BRANCO);
  texto("RECORDE " + lerRecorde(MODOS[modoEscolhido].id), LARGURA - 12, 20, 11, VERMELHO_CLARO, "right");

  if (agora < lentoAte) {
    texto("LENTO", LARGURA / 2 + 120, 20, 11, AZUL_CLARO);
  }
}

function desenharMenu(agora) {
  ctx.fillStyle = "rgba(0, 0, 0, 0.45)";
  ctx.fillRect(0, 0, LARGURA, ALTURA);
  texto("COBRINHA", LARGURA / 2, 120, 40, AMARELO);

  MODOS.forEach(function (modo, i) {
    const y = 210 + i * 50;
    const selecionado = i === modoEscolhido;
    const cor = selecionado ? AMARELO : BRANCO;
    texto((selecionado ? "> " : "  ") + modo.nome, LARGURA / 2, y, 16, cor);
    texto("RECORDE " + lerRecorde(modo.id), LARGURA / 2, y + 20, 9, VERMELHO_CLARO);
  });

  if (Math.floor(agora / 500) % 2 === 0) {
    texto("ENTER OU ESPACO PARA JOGAR", LARGURA / 2, 350, 12, BRANCO);
  }
  texto("SETAS: MOVER   P: PAUSAR   M: SOM " + (somLigado ? "LIGADO" : "DESLIGADO"), LARGURA / 2, 400, 9, AZUL_CLARO);
  texto("MACA +10   OURO +50   AZUL DEIXA LENTO", LARGURA / 2, 425, 9, BRANCO);
}

function desenharCaixaCentral(titulo, linha1, linha2) {
  ctx.fillStyle = "rgba(0, 0, 0, 0.6)";
  ctx.fillRect(0, 0, LARGURA, ALTURA);
  texto(titulo, LARGURA / 2, 180, 28, AMARELO);
  if (linha1) texto(linha1, LARGURA / 2, 230, 13, BRANCO);
  if (linha2) texto(linha2, LARGURA / 2, 280, 11, VERMELHO_CLARO);
}

function desenhar(agora) {
  ctx.save();

  // Tremida da tela quando a cobra bate
  if (tremor > 0) {
    ctx.translate((Math.random() - 0.5) * tremor, (Math.random() - 0.5) * tremor);
  }

  desenharFundo();

  if (estado === "menu") {
    desenharMenu(agora);
    ctx.restore();
    return;
  }

  desenharObstaculos();
  desenharComidas(agora);
  // Progresso entre um passo e outro (0 = acabou de andar, 1 = vai andar)
  const t = estado === "jogando" ? Math.min(acumulado / intervaloAtual(), 1) : 1;
  desenharCobra(t);
  desenharParticulas();
  desenharPlacar(agora);

  if (estado === "jogando" && agora < avisoNivelAte) {
    texto("NIVEL " + nivel, LARGURA / 2, ALTURA / 2, 30, AMARELO);
  }

  if (estado === "pausado") {
    desenharCaixaCentral("PAUSADO", "P PARA CONTINUAR", "M: SOM " + (somLigado ? "LIGADO" : "DESLIGADO"));
  }

  if (estado === "fim") {
    desenharCaixaCentral(
      novoRecorde ? "NOVO RECORDE!" : "FIM DE JOGO",
      "PONTOS " + pontos + "   NIVEL " + nivel,
      "ESPACO: DE NOVO   ESC: MENU"
    );
  }

  ctx.restore();
}

// =====================================================
// CONTROLES
// =====================================================
function mudarDirecao(nova) {
  if (estado !== "jogando") return;
  // Compara com a última direção da fila (ou a atual, se a fila estiver vazia)
  const ultima = filaDirecoes.length > 0 ? filaDirecoes[filaDirecoes.length - 1] : direcao;
  const mesmaDirecao = nova.x === ultima.x && nova.y === ultima.y;
  const voltarParaTras = nova.x === -ultima.x && nova.y === -ultima.y;
  if (!mesmaDirecao && !voltarParaTras && filaDirecoes.length < 2) {
    filaDirecoes.push(nova);
  }
}

const DIRECOES = {
  cima: { x: 0, y: -1 },
  baixo: { x: 0, y: 1 },
  esquerda: { x: -1, y: 0 },
  direita: { x: 1, y: 0 }
};

function acaoPrincipal() {
  if (estado === "menu" || estado === "fim") iniciar();
}

function pausar() {
  if (estado === "jogando") estado = "pausado";
  else if (estado === "pausado") estado = "jogando";
}

document.addEventListener("keydown", function (evento) {
  const tecla = evento.key.toLowerCase();

  if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(tecla)) {
    evento.preventDefault();
  }

  // Menu: escolher o modo
  if (estado === "menu" && (tecla === "arrowup" || tecla === "arrowdown" || tecla === "w" || tecla === "s")) {
    modoEscolhido = (modoEscolhido + 1) % MODOS.length;
    sons.menu();
    return;
  }

  if (tecla === " " || tecla === "enter") acaoPrincipal();
  if (tecla === "p") pausar();
  if (tecla === "m") somLigado = !somLigado;
  if (tecla === "escape") {
    if (estado === "fim" || estado === "pausado") estado = "menu";
  }

  if (tecla === "arrowup" || tecla === "w") mudarDirecao(DIRECOES.cima);
  if (tecla === "arrowdown" || tecla === "s") mudarDirecao(DIRECOES.baixo);
  if (tecla === "arrowleft" || tecla === "a") mudarDirecao(DIRECOES.esquerda);
  if (tecla === "arrowright" || tecla === "d") mudarDirecao(DIRECOES.direita);
});

// ---------- Celular: deslizar o dedo na tela ----------
let toqueInicio = null;

tela.addEventListener("touchstart", function (evento) {
  const t = evento.touches[0];
  toqueInicio = { x: t.clientX, y: t.clientY };
  evento.preventDefault();
}, { passive: false });

tela.addEventListener("touchend", function (evento) {
  if (!toqueInicio) return;
  const t = evento.changedTouches[0];
  const dx = t.clientX - toqueInicio.x;
  const dy = t.clientY - toqueInicio.y;
  toqueInicio = null;

  // Toque rápido (sem deslizar)
  if (Math.abs(dx) < 20 && Math.abs(dy) < 20) {
    if (estado === "menu") {
      // Descobre em qual modo a pessoa tocou
      const caixa = tela.getBoundingClientRect();
      const y = (t.clientY - caixa.top) * (ALTURA / caixa.height);
      if (y > 185 && y < 290) modoEscolhido = y < 240 ? 0 : 1;
    }
    acaoPrincipal();
    return;
  }

  // Deslizou: vê se foi mais na horizontal ou na vertical
  if (Math.abs(dx) > Math.abs(dy)) {
    mudarDirecao(dx > 0 ? DIRECOES.direita : DIRECOES.esquerda);
  } else {
    mudarDirecao(dy > 0 ? DIRECOES.baixo : DIRECOES.cima);
  }
});

// ---------- Celular: botões embaixo da tela ----------
document.querySelectorAll("[data-direcao]").forEach(function (botao) {
  botao.addEventListener("pointerdown", function (evento) {
    evento.preventDefault();
    if (estado === "menu" || estado === "fim") {
      acaoPrincipal();
      return;
    }
    mudarDirecao(DIRECOES[botao.dataset.direcao]);
  });
});

const botaoPausa = document.getElementById("botao-pausa");
if (botaoPausa) {
  botaoPausa.addEventListener("pointerdown", function (evento) {
    evento.preventDefault();
    pausar();
  });
}

// =====================================================
// LOOP PRINCIPAL
// =====================================================
let ultimoTempo = performance.now();
let acumulado = 0;

function loop(agora) {
  const passou = agora - ultimoTempo;
  ultimoTempo = agora;

  if (estado === "jogando") {
    acumulado += passou;
    // A cobra anda em "passos"; o desenho continua a 60 quadros por segundo
    if (acumulado >= intervaloAtual()) {
      acumulado -= intervaloAtual();
      if (acumulado > intervaloAtual()) acumulado = 0; // evita "pulos" se a aba ficou parada
      passo();
    }
  }

  atualizarParticulas();
  desenhar(agora);
  requestAnimationFrame(loop);
}

requestAnimationFrame(loop);
