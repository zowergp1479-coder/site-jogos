// =====================================================
// CELLS GAME - o jogo em si
// Coma bolinhas para crescer, divida-se para atacar
// e fuja das células maiores. Contra bots.
// Modos: Todos contra todos e Equipes
// (o menu fica em menu.js; perfil e níveis em progresso.js)
// =====================================================

const tela = document.getElementById("tela");
const ctx = tela.getContext("2d");

// Mundo visível de 800 x 450, desenhado com o dobro de pixels (fica nítido)
const LARGURA = 800;
const ALTURA = 450;
const ESCALA = 2;
tela.width = LARGURA * ESCALA;
tela.height = ALTURA * ESCALA;
ctx.scale(ESCALA, ESCALA);

// Elementos da página
const menu = document.getElementById("menu");

// ---------- Cores do jogo ----------
const FUNDO = "#F2F4F8";
const LINHA_GRADE = "#E1E5EE";
const BORDA_MUNDO = "#B8C0D0";
const TEXTO_ESCURO = "#2D3047";
const COR_VIRUS = "#1E3D36";
const COR_VIRUS_MEIO = "#2F5D52";
const CORES = ["#FF6B6B", "#4ECDC4", "#FFD93D", "#6C5CE7", "#FF9F43", "#54A0FF", "#1DD1A1", "#F368E0", "#A3CB38", "#FD7272"];

const TIMES = [
  { nome: "CORAL", cor: "#FF6B6B" },
  { nome: "MENTA", cor: "#1DD1A1" },
  { nome: "SOL", cor: "#FFB400" }
];

// ---------- Regras ----------
const MUNDO = 3000;            // tamanho do mapa (3000 x 3000)
const QTD_COMIDA = 700;
const QTD_VIRUS = 20;
const QTD_BOTS = 14;
const MASSA_INICIAL = 15;
const MASSA_VIRUS = 120;
const MAX_CELULAS = 16;        // máximo de pedaços de um jogador
const TEMPO_JUNTAR = 10000;    // depois de dividir, os pedaços juntam em 10 segundos
const META_EQUIPES = 2500;     // no modo equipes, o primeiro time a chegar vence
const TEMPO_PROTECAO = 4000;   // ao nascer, ninguém pode te comer por 4 segundos

const NOMES_BOTS = [
  "Bolota", "Gelatina", "Pipoca", "Mingau", "Sardinha", "Tufão", "Ameba", "Pudim",
  "Jujuba", "Fofinho", "Trovão", "Bolha", "Neblina", "Cometa", "Pingo", "Tsunami"
];

// ---------- Estado ----------
let estado = "menu";   // "menu", "jogando" ou "fim"
let modo = "todos";    // "todos" ou "equipes"
let jogadores = [];
let voce = null;
let comidas = [];
let virus = [];
let massasSoltas = [];
let camera = { x: MUNDO / 2, y: MUNDO / 2, zoom: 1 };
let mouse = { x: LARGURA / 2, y: ALTURA / 2 };
let massaMaxima = 0;
let inicioPartida = 0;
let audio = null;

// Partida atual
let comidosNaPartida = 0;
let efeitos = efeitosEquipados(); // bônus dos equipamentos (loja.js)
let poderAtivoAte = 0;            // até quando o poder está ligado
let poderProntoEm = 0;            // quando o poder pode ser usado de novo

// =====================================================
// FUNÇÕES DE AJUDA
// =====================================================
function raio(massa) {
  return Math.sqrt(massa) * 4;
}

// Quanto maior a célula, mais devagar ela anda
function velocidade(massa) {
  return 5.5 * Math.pow(massa, -0.18);
}

function aleatorio(min, max) {
  return min + Math.random() * (max - min);
}

function distancia(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function limitar(valor, min, max) {
  return Math.max(min, Math.min(max, valor));
}

// Deixa uma cor (#RRGGBB) mais escura, para a borda das células
function escurecer(cor, fator) {
  const r = Math.round(parseInt(cor.substr(1, 2), 16) * fator);
  const g = Math.round(parseInt(cor.substr(3, 2), 16) * fator);
  const b = Math.round(parseInt(cor.substr(5, 2), 16) * fator);
  return "rgb(" + r + "," + g + "," + b + ")";
}

function corAleatoria() {
  return CORES[Math.floor(Math.random() * CORES.length)];
}

// =====================================================
// SONS
// =====================================================
function tocar(frequencia, duracao, tipo, atraso) {
  if (!progresso.som) return;
  if (!audio) audio = new AudioContext();
  const inicio = audio.currentTime + (atraso || 0);
  const oscilador = audio.createOscillator();
  const volume = audio.createGain();
  oscilador.type = tipo || "sine";
  oscilador.frequency.value = frequencia;
  volume.gain.setValueAtTime(0.08, inicio);
  volume.gain.exponentialRampToValueAtTime(0.001, inicio + duracao);
  oscilador.connect(volume);
  volume.connect(audio.destination);
  oscilador.start(inicio);
  oscilador.stop(inicio + duracao);
}

const sons = {
  dividir: function () { tocar(500, 0.08); tocar(750, 0.1, "sine", 0.05); },
  soltar: function () { tocar(300, 0.05); },
  comer: function () { tocar(600, 0.08, "triangle"); tocar(900, 0.12, "triangle", 0.06); },
  estourar: function () { tocar(150, 0.25, "sawtooth"); },
  morte: function () { tocar(300, 0.15, "triangle"); tocar(150, 0.4, "triangle", 0.12); }
};

// =====================================================
// CRIAR COISAS NO MUNDO
// =====================================================
function criarComida() {
  return { x: aleatorio(20, MUNDO - 20), y: aleatorio(20, MUNDO - 20), cor: corAleatoria() };
}

function criarVirus() {
  return { x: aleatorio(150, MUNDO - 150), y: aleatorio(150, MUNDO - 150), massa: MASSA_VIRUS };
}

function criarJogador(nome, cor, time, ehBot) {
  const jogador = {
    nome: nome,
    cor: cor,
    time: time,           // número do time (só no modo equipes)
    ehBot: ehBot,
    celulas: [],
    vivo: true,
    alvo: { x: 0, y: 0 }, // para onde as células estão indo
    proximaDecisao: 0,    // quando o bot pensa de novo
    renascerEm: 0,
    protegidoAte: 0       // até quando ninguém pode comer este jogador
  };
  nascer(jogador);
  return jogador;
}

// Procura um lugar longe das outras células (para ninguém nascer em cima de alguém)
function lugarSeguro() {
  let melhor = null;
  let maiorFolga = -Infinity;
  for (let tentativa = 0; tentativa < 30; tentativa++) {
    const ponto = { x: aleatorio(200, MUNDO - 200), y: aleatorio(200, MUNDO - 200) };
    let folga = Infinity;
    jogadores.forEach(function (j) {
      if (!j.vivo) return;
      j.celulas.forEach(function (c) {
        folga = Math.min(folga, distancia(ponto, c) - raio(c.massa));
      });
    });
    if (folga > 300) return ponto;
    if (folga > maiorFolga) {
      maiorFolga = folga;
      melhor = ponto;
    }
  }
  return melhor;
}

function nascer(jogador) {
  const lugar = lugarSeguro();
  const x = lugar.x;
  const y = lugar.y;
  jogador.celulas = [{ x: x, y: y, massa: MASSA_INICIAL, vx: 0, vy: 0, juntarEm: 0 }];
  jogador.alvo = { x: x, y: y };
  jogador.vivo = true;
  jogador.protegidoAte = performance.now() + TEMPO_PROTECAO;
}

function massaTotal(jogador) {
  let total = 0;
  jogador.celulas.forEach(function (c) { total += c.massa; });
  return total;
}

function maiorCelula(jogador) {
  let maior = jogador.celulas[0];
  jogador.celulas.forEach(function (c) { if (c.massa > maior.massa) maior = c; });
  return maior;
}

// Centro do jogador (média das células, pesada pela massa)
function centroDe(jogador) {
  let x = 0, y = 0, total = 0;
  jogador.celulas.forEach(function (c) {
    x += c.x * c.massa;
    y += c.y * c.massa;
    total += c.massa;
  });
  return { x: x / total, y: y / total };
}

// Prepara o mundo. Se "comVoce" for falso, só os bots jogam (fundo do menu)
function prepararMundo(modoEscolhido, comVoce) {
  modo = modoEscolhido;
  jogadores = [];
  comidas = [];
  virus = [];
  massasSoltas = [];

  for (let i = 0; i < QTD_COMIDA; i++) comidas.push(criarComida());
  for (let i = 0; i < QTD_VIRUS; i++) virus.push(criarVirus());

  const nomes = NOMES_BOTS.slice().sort(function () { return Math.random() - 0.5; });
  for (let i = 0; i < QTD_BOTS; i++) {
    const time = modo === "equipes" ? i % TIMES.length : null;
    const cor = modo === "equipes" ? TIMES[time].cor : corAleatoria();
    const bot = criarJogador(nomes[i], cor, time, true);
    // Bots começam com tamanhos variados
    bot.celulas[0].massa = aleatorio(15, 60);
    jogadores.push(bot);
  }

  voce = null;
  if (comVoce) {
    const nome = progresso.temPerfil ? progresso.nome : "Visitante";
    const time = modo === "equipes" ? Math.floor(Math.random() * TIMES.length) : null;
    const cor = modo === "equipes" ? TIMES[time].cor : progresso.cor;
    voce = criarJogador(nome, cor, time, false);
    // Bônus dos equipamentos
    efeitos = efeitosEquipados();
    voce.celulas[0].massa += efeitos.massaInicial;
    voce.protegidoAte += efeitos.protecao;
    jogadores.push(voce);
    camera.x = voce.celulas[0].x;
    camera.y = voce.celulas[0].y;
  }
}

function iniciar(modoEscolhido) {
  prepararMundo(modoEscolhido, true);
  massaMaxima = massaTotal(voce);
  inicioPartida = performance.now();
  comidosNaPartida = 0;
  poderAtivoAte = 0;
  poderProntoEm = 0;
  estado = "jogando";
  menu.classList.add("escondido");
}

// =====================================================
// AÇÕES: DIVIDIR E SOLTAR MASSA
// =====================================================
function dividir(jogador) {
  const agora = performance.now();
  const novas = [];
  jogador.celulas.forEach(function (c) {
    if (c.massa < 30) return;
    if (jogador.celulas.length + novas.length >= MAX_CELULAS) return;

    const angulo = Math.atan2(jogador.alvo.y - c.y, jogador.alvo.x - c.x);
    c.massa = c.massa / 2;
    c.juntarEm = agora + TEMPO_JUNTAR;
    // A metade nova é "lançada" na direção do alvo
    novas.push({
      x: c.x + Math.cos(angulo) * raio(c.massa),
      y: c.y + Math.sin(angulo) * raio(c.massa),
      massa: c.massa,
      vx: Math.cos(angulo) * 20,
      vy: Math.sin(angulo) * 20,
      juntarEm: agora + TEMPO_JUNTAR
    });
  });
  jogador.celulas = jogador.celulas.concat(novas);
  if (novas.length > 0 && jogador === voce) {
    sons.dividir();
    progresso.estatisticas.divisoes++;
  }
}

function soltarMassa(jogador) {
  let soltou = false;
  jogador.celulas.forEach(function (c) {
    if (c.massa < 30) return;
    const angulo = Math.atan2(jogador.alvo.y - c.y, jogador.alvo.x - c.x);
    c.massa -= 14;
    massasSoltas.push({
      x: c.x + Math.cos(angulo) * raio(c.massa),
      y: c.y + Math.sin(angulo) * raio(c.massa),
      massa: 12,
      vx: Math.cos(angulo) * 16,
      vy: Math.sin(angulo) * 16,
      cor: jogador.cor,
      criadaEm: performance.now()
    });
    soltou = true;
  });
  if (soltou && jogador === voce) sons.soltar();
}

// =====================================================
// PODERES E BÔNUS (só valem para você)
// =====================================================
function poderLigado(id) {
  return progresso.poder === id && performance.now() < poderAtivoAte;
}

function bonusVelocidade(jogador) {
  if (jogador !== voce) return 1;
  let bonus = 1 + efeitos.velocidade;
  if (poderLigado("turbo")) bonus *= 1.7;
  return bonus;
}

function alcanceDoIma(jogador) {
  if (jogador !== voce) return 0;
  if (poderLigado("superima")) return 250;
  return efeitos.ima;
}

function usarPoder() {
  if (estado !== "jogando" || !voce || !voce.vivo || !progresso.poder) return;
  const agora = performance.now();
  if (agora < poderProntoEm) return;
  const poder = buscarPoder(progresso.poder);
  poderAtivoAte = agora + poder.duracao;
  poderProntoEm = agora + poder.recarga;
  if (poder.id === "escudo") voce.protegidoAte = Math.max(voce.protegidoAte, poderAtivoAte);
  tocar(400, 0.1, "square");
  tocar(800, 0.15, "square", 0.08);
}

// =====================================================
// MOVIMENTO
// =====================================================
function moverJogador(jogador, f) {
  const agora = performance.now();

  jogador.celulas.forEach(function (c) {
    // Anda em direção ao alvo
    const dx = jogador.alvo.x - c.x;
    const dy = jogador.alvo.y - c.y;
    const d = Math.hypot(dx, dy);
    if (d > 1) {
      const passo = Math.min(velocidade(c.massa) * f * bonusVelocidade(jogador), d);
      c.x += (dx / d) * passo;
      c.y += (dy / d) * passo;
    }

    // Impulso (depois de dividir ou estourar), que vai diminuindo
    c.x += c.vx * f;
    c.y += c.vy * f;
    c.vx *= Math.pow(0.88, f);
    c.vy *= Math.pow(0.88, f);

    // Não sai do mapa
    c.x = limitar(c.x, 0, MUNDO);
    c.y = limitar(c.y, 0, MUNDO);

    // Células muito grandes perdem massa aos pouquinhos
    if (c.massa > 200) c.massa -= c.massa * 0.00004 * f;
  });

  // Pedaços do mesmo jogador: se empurram ou se juntam
  const celulas = jogador.celulas;
  for (let i = 0; i < celulas.length; i++) {
    for (let j = i + 1; j < celulas.length; j++) {
      const a = celulas[i];
      const b = celulas[j];
      if (a.massa === 0 || b.massa === 0) continue;
      const d = distancia(a, b);
      const ra = raio(a.massa);
      const rb = raio(b.massa);
      const podemJuntar = agora > a.juntarEm && agora > b.juntarEm;

      if (podemJuntar) {
        if (d < Math.max(ra, rb) * 0.8) {
          const maior = a.massa >= b.massa ? a : b;
          const menor = maior === a ? b : a;
          maior.massa += menor.massa;
          menor.massa = 0;
        }
      } else if (d < ra + rb && d > 0) {
        // Só empurra quando os dois já pararam de voar
        const parados = Math.hypot(a.vx, a.vy) < 3 && Math.hypot(b.vx, b.vy) < 3;
        if (parados) {
          const sobra = (ra + rb - d) / 2;
          const nx = (b.x - a.x) / d;
          const ny = (b.y - a.y) / d;
          a.x -= nx * sobra * 0.5;
          a.y -= ny * sobra * 0.5;
          b.x += nx * sobra * 0.5;
          b.y += ny * sobra * 0.5;
        }
      }
    }
  }
  jogador.celulas = celulas.filter(function (c) { return c.massa > 0; });
}

function moverMassasSoltas(f) {
  massasSoltas.forEach(function (m) {
    m.x = limitar(m.x + m.vx * f, 0, MUNDO);
    m.y = limitar(m.y + m.vy * f, 0, MUNDO);
    m.vx *= Math.pow(0.9, f);
    m.vy *= Math.pow(0.9, f);
  });
}

// =====================================================
// COMER
// =====================================================
function comerComidas(jogador) {
  const agora = performance.now();
  const ima = alcanceDoIma(jogador);
  jogador.celulas.forEach(function (c) {
    const r = raio(c.massa);

    // Ímã: puxa as bolinhas que estão perto
    if (ima > 0) {
      comidas.forEach(function (comida) {
        if (Math.abs(comida.x - c.x) > r + ima || Math.abs(comida.y - c.y) > r + ima) return;
        const d = distancia(comida, c);
        if (d < r + ima && d > 0) {
          comida.x += ((c.x - comida.x) / d) * 4;
          comida.y += ((c.y - comida.y) / d) * 4;
        }
      });
    }

    comidas.forEach(function (comida) {
      // Primeiro uma checagem rápida (quadrado), depois a distância de verdade
      if (Math.abs(comida.x - c.x) > r || Math.abs(comida.y - c.y) > r) return;
      if (distancia(comida, c) < r) {
        c.massa += 1;
        // A comida "renasce" em outro lugar
        comida.x = aleatorio(20, MUNDO - 20);
        comida.y = aleatorio(20, MUNDO - 20);
      }
    });

    massasSoltas.forEach(function (m) {
      if (m.massa === 0) return;
      // Espera um pouquinho para quem soltou não comer de volta na hora
      if (agora - m.criadaEm < 400) return;
      if (distancia(m, c) < r && c.massa > 20) {
        c.massa += m.massa;
        m.massa = 0;
      }
    });
  });
  massasSoltas = massasSoltas.filter(function (m) { return m.massa > 0; });
}

// Mesmo time não se come (modo equipes)
function saoAliados(a, b) {
  return modo === "equipes" && a.time === b.time;
}

function comerCelulas() {
  // Junta todas as células numa lista, lembrando de quem é cada uma
  const todas = [];
  jogadores.forEach(function (j) {
    if (!j.vivo) return;
    j.celulas.forEach(function (c) { todas.push({ celula: c, dono: j }); });
  });

  todas.forEach(function (a) {
    todas.forEach(function (b) {
      if (a.dono === b.dono || saoAliados(a.dono, b.dono)) return;
      if (b.dono.protegidoAte > performance.now()) return; // recém-nascido está protegido
      if (a.celula.massa === 0 || b.celula.massa === 0) return;
      // Precisa ser 25% maior e cobrir boa parte da outra
      // Membrana (equipamento) deixa você mais difícil de ser comido
      const precisa = b.dono === voce ? 1.25 + efeitos.membrana : 1.25;
      if (a.celula.massa > b.celula.massa * precisa) {
        const d = distancia(a.celula, b.celula);
        if (d < raio(a.celula.massa) - raio(b.celula.massa) * 0.4) {
          a.celula.massa += b.celula.massa;
          if (a.dono === voce) {
            a.celula.massa += b.celula.massa * efeitos.enzima; // Enzima: bônus ao comer
            comidosNaPartida++;
            sons.comer();
          }
          b.celula.massa = 0;
        }
      }
    });
  });

  jogadores.forEach(function (j) {
    if (!j.vivo) return;
    j.celulas = j.celulas.filter(function (c) { return c.massa > 0; });
    if (j.celulas.length === 0) morrer(j);
  });
}

// =====================================================
// VÍRUS: quem é grande e encosta, estoura em pedaços
// =====================================================
function verificarVirus(jogador) {
  const agora = performance.now();
  for (let i = 0; i < virus.length; i++) {
    const v = virus[i];
    for (const c of jogador.celulas) {
      if (c.massa < MASSA_VIRUS * 1.15) continue;
      if (distancia(c, v) > raio(c.massa)) continue;

      const pedacos = Math.min(MAX_CELULAS - jogador.celulas.length, 7);
      if (pedacos > 0) {
        const massaPedaco = c.massa / (pedacos + 1);
        c.massa = massaPedaco;
        c.juntarEm = agora + TEMPO_JUNTAR;
        for (let k = 0; k < pedacos; k++) {
          const angulo = (k / pedacos) * Math.PI * 2;
          jogador.celulas.push({
            x: c.x, y: c.y, massa: massaPedaco,
            vx: Math.cos(angulo) * 14, vy: Math.sin(angulo) * 14,
            juntarEm: agora + TEMPO_JUNTAR
          });
        }
      } else {
        c.massa += 40; // já está todo dividido: só come o vírus
      }
      if (jogador === voce) {
        sons.estourar();
        progresso.estatisticas.estouros++;
      }
      virus[i] = criarVirus(); // o vírus some e outro aparece em outro lugar
      return;
    }
  }
}

// =====================================================
// MORTE E FIM DE PARTIDA
// =====================================================
function morrer(jogador) {
  jogador.vivo = false;
  if (jogador.ehBot) {
    jogador.renascerEm = performance.now() + 3000;
    return;
  }
  // Foi você
  sons.morte();
  terminar({ motivo: "Você foi comido!", venceu: false });
}

// Espera um pouquinho e volta para o menu (fimDePartida fica em menu.js)
function terminar(dados) {
  estado = "fim";
  dados.massaMaxima = massaMaxima;
  dados.segundos = Math.round((performance.now() - inicioPartida) / 1000);
  dados.comidos = comidosNaPartida;
  dados.modo = modo;
  setTimeout(function () { fimDePartida(dados); }, 1200);
}

function massaDoTime(time) {
  let total = 0;
  jogadores.forEach(function (j) {
    if (j.vivo && j.time === time) total += massaTotal(j);
  });
  return total;
}

// =====================================================
// INTELIGÊNCIA DOS BOTS
// =====================================================
function pensarBot(bot, agora) {
  if (agora < bot.proximaDecisao) return;
  bot.proximaDecisao = agora + aleatorio(150, 350);

  const maior = maiorCelula(bot);
  let perigo = null, distPerigo = Infinity;
  let presa = null, distPresa = Infinity;

  jogadores.forEach(function (outro) {
    if (outro === bot || !outro.vivo || saoAliados(bot, outro)) return;
    const protegido = outro.protegidoAte > agora;
    outro.celulas.forEach(function (c) {
      const d = distancia(c, maior) - raio(c.massa);
      if (c.massa > maior.massa * 1.25 && d < 300 && d < distPerigo) {
        perigo = c;
        distPerigo = d;
      } else if (!protegido && maior.massa > c.massa * 1.25 && d < 400 && d < distPresa) {
        presa = c;
        distPresa = d;
      }
    });
  });

  // 1) Fugir de quem é maior
  if (perigo) {
    bot.alvo = { x: maior.x + (maior.x - perigo.x) * 3, y: maior.y + (maior.y - perigo.y) * 3 };
    return;
  }

  // 2) Perseguir quem é menor (e às vezes dividir para pegar)
  if (presa) {
    bot.alvo = { x: presa.x, y: presa.y };
    const vale = maior.massa / 2 > presa.massa * 1.25 && distPresa < 200;
    if (vale && bot.celulas.length < 4 && Math.random() < 0.15) dividir(bot);
    return;
  }

  // 3) Se for grande, desvia dos vírus
  if (maior.massa > MASSA_VIRUS * 1.15) {
    for (const v of virus) {
      if (distancia(v, maior) < raio(maior.massa) + 80) {
        bot.alvo = { x: maior.x + (maior.x - v.x) * 2, y: maior.y + (maior.y - v.y) * 2 };
        return;
      }
    }
  }

  // 4) Comer a comida mais perto (olha só uma parte para ser rápido)
  let melhor = null, menorDist = Infinity;
  for (let i = Math.floor(Math.random() * 3); i < comidas.length; i += 3) {
    const d = distancia(comidas[i], maior);
    if (d < menorDist) {
      menorDist = d;
      melhor = comidas[i];
    }
  }
  if (melhor) bot.alvo = { x: melhor.x, y: melhor.y };
}

// =====================================================
// ATUALIZAR TUDO (a cada quadro)
// =====================================================
function atualizar(f) {
  const agora = performance.now();

  // Bots renascem
  jogadores.forEach(function (j) {
    if (!j.vivo && j.ehBot && agora > j.renascerEm) {
      nascer(j);
      j.celulas[0].massa = aleatorio(15, 60);
    }
  });

  // Seu alvo é a posição do mouse no mundo
  if (voce && voce.vivo && estado === "jogando") {
    voce.alvo = {
      x: camera.x + (mouse.x - LARGURA / 2) / camera.zoom,
      y: camera.y + (mouse.y - ALTURA / 2) / camera.zoom
    };
  }

  jogadores.forEach(function (j) {
    if (!j.vivo) return;
    if (j.ehBot) pensarBot(j, agora);
    moverJogador(j, f);
    comerComidas(j);
    verificarVirus(j);
  });

  moverMassasSoltas(f);
  comerCelulas();

  if (voce && voce.vivo) {
    massaMaxima = Math.max(massaMaxima, massaTotal(voce));
  }

  // Modo equipes: algum time chegou na meta?
  if (estado === "jogando" && modo === "equipes") {
    for (let t = 0; t < TIMES.length; t++) {
      if (massaDoTime(t) >= META_EQUIPES) {
        const ganhou = voce && voce.time === t;
        terminar({ motivo: ganhou ? "Seu time venceu!" : "O time " + TIMES[t].nome + " venceu!", venceu: ganhou });
        break;
      }
    }
  }

  atualizarCamera(f);
}

function atualizarCamera(f) {
  let alvo, massa;
  if (voce && voce.vivo) {
    alvo = centroDe(voce);
    massa = massaTotal(voce);
  } else {
    // Sem você no jogo: a câmera segue o bot maior
    const vivos = jogadores.filter(function (j) { return j.vivo; });
    vivos.sort(function (a, b) { return massaTotal(b) - massaTotal(a); });
    if (vivos.length === 0) return;
    alvo = centroDe(vivos[0]);
    massa = massaTotal(vivos[0]);
  }
  // Quanto maior, mais a câmera se afasta
  const zoomAlvo = Math.min(1.2, 1.4 / Math.pow(Math.max(1, raio(massa) / 20), 0.45));
  const suave = 1 - Math.pow(0.9, f);
  camera.x += (alvo.x - camera.x) * suave;
  camera.y += (alvo.y - camera.y) * suave;
  camera.zoom += (zoomAlvo - camera.zoom) * suave * 0.5;
}

// =====================================================
// DESENHO
// =====================================================

// Converte uma posição do mundo para a tela
function telaX(x) { return (x - camera.x) * camera.zoom + LARGURA / 2; }
function telaY(y) { return (y - camera.y) * camera.zoom + ALTURA / 2; }

function visivel(x, y, r) {
  const sx = telaX(x), sy = telaY(y), sr = r * camera.zoom;
  return sx + sr > 0 && sx - sr < LARGURA && sy + sr > 0 && sy - sr < ALTURA;
}

function circulo(x, y, r, cor) {
  ctx.fillStyle = cor;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

function desenharFundo() {
  ctx.fillStyle = FUNDO;
  ctx.fillRect(0, 0, LARGURA, ALTURA);

  // Grade de 50 em 50
  ctx.strokeStyle = LINHA_GRADE;
  ctx.lineWidth = 1;
  const passo = 50;
  const inicioX = Math.floor((camera.x - LARGURA / 2 / camera.zoom) / passo) * passo;
  const inicioY = Math.floor((camera.y - ALTURA / 2 / camera.zoom) / passo) * passo;
  const fimX = camera.x + LARGURA / 2 / camera.zoom;
  const fimY = camera.y + ALTURA / 2 / camera.zoom;
  ctx.beginPath();
  for (let x = inicioX; x <= fimX; x += passo) {
    ctx.moveTo(telaX(x), 0);
    ctx.lineTo(telaX(x), ALTURA);
  }
  for (let y = inicioY; y <= fimY; y += passo) {
    ctx.moveTo(0, telaY(y));
    ctx.lineTo(LARGURA, telaY(y));
  }
  ctx.stroke();

  // Borda do mundo
  ctx.strokeStyle = BORDA_MUNDO;
  ctx.lineWidth = 4;
  ctx.strokeRect(telaX(0), telaY(0), MUNDO * camera.zoom, MUNDO * camera.zoom);
}

function desenharCelula(c, dono) {
  const x = telaX(c.x);
  const y = telaY(c.y);
  const r = raio(c.massa) * camera.zoom;

  // Anel brilhante enquanto está protegido
  if (dono.protegidoAte > performance.now()) {
    ctx.strokeStyle = "rgba(84, 160, 255, 0.6)";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(x, y, r + 6 + Math.sin(performance.now() / 120) * 2, 0, Math.PI * 2);
    ctx.stroke();
  }

  if (dono === voce) {
    // Você é desenhado com a sua skin (skins.js)
    desenharSkin(ctx, x, y, r, progresso.skin, dono.cor, { x: voce.alvo.x - c.x, y: voce.alvo.y - c.y });
  } else {
    circulo(x, y, r, dono.cor);
    ctx.strokeStyle = escurecer(dono.cor, 0.8);
    ctx.lineWidth = Math.max(2, r * 0.08);
    ctx.stroke();
  }

  // Nome no meio (só se a célula for grande o suficiente)
  if (r > 14) {
    const tamanho = Math.max(10, Math.min(40, r * 0.45));
    ctx.font = "bold " + tamanho + "px 'Trebuchet MS', Arial, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineWidth = tamanho * 0.18;
    ctx.strokeStyle = TEXTO_ESCURO;
    ctx.strokeText(dono.nome, x, y);
    ctx.fillStyle = "#FFFFFF";
    ctx.fillText(dono.nome, x, y);
    ctx.textBaseline = "alphabetic";
  }
}

function desenharVirus(v) {
  const x = telaX(v.x);
  const y = telaY(v.y);
  const r = raio(v.massa) * camera.zoom;
  const pontas = 22;

  // Estrela com muitas pontas
  ctx.fillStyle = COR_VIRUS;
  ctx.beginPath();
  for (let i = 0; i <= pontas * 2; i++) {
    const angulo = (i / (pontas * 2)) * Math.PI * 2;
    const distanciaPonta = i % 2 === 0 ? r * 1.12 : r * 0.92;
    const px = x + Math.cos(angulo) * distanciaPonta;
    const py = y + Math.sin(angulo) * distanciaPonta;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.fill();
  circulo(x, y, r * 0.45, COR_VIRUS_MEIO);
}

function desenharMundo() {
  // Comidas
  comidas.forEach(function (c) {
    if (visivel(c.x, c.y, 6)) circulo(telaX(c.x), telaY(c.y), 5 * camera.zoom, c.cor);
  });

  // Massa solta
  massasSoltas.forEach(function (m) {
    if (visivel(m.x, m.y, raio(m.massa))) circulo(telaX(m.x), telaY(m.y), raio(m.massa) * camera.zoom, m.cor);
  });

  // Células e vírus, do menor para o maior (o maior fica por cima)
  const coisas = [];
  jogadores.forEach(function (j) {
    if (!j.vivo) return;
    j.celulas.forEach(function (c) { coisas.push({ tipo: "celula", obj: c, dono: j }); });
  });
  virus.forEach(function (v) { coisas.push({ tipo: "virus", obj: v }); });
  coisas.sort(function (a, b) { return a.obj.massa - b.obj.massa; });

  coisas.forEach(function (coisa) {
    if (!visivel(coisa.obj.x, coisa.obj.y, raio(coisa.obj.massa) * 1.2)) return;
    if (coisa.tipo === "virus") desenharVirus(coisa.obj);
    else desenharCelula(coisa.obj, coisa.dono);
  });
}

function textoHud(conteudo, x, y, tamanho, cor, alinhamento) {
  ctx.font = "bold " + tamanho + "px 'Trebuchet MS', Arial, sans-serif";
  ctx.textAlign = alinhamento || "left";
  ctx.fillStyle = cor;
  ctx.fillText(conteudo, x, y);
}

function desenharMinimapa() {
  const tamanho = 110;
  const x0 = 12;
  const y0 = ALTURA - tamanho - 12;
  ctx.fillStyle = "rgba(45, 48, 71, 0.15)";
  ctx.fillRect(x0, y0, tamanho, tamanho);

  jogadores.forEach(function (j) {
    if (!j.vivo) return;
    // No modo todos contra todos, só você aparece no mapa
    if (modo === "todos" && j !== voce) return;
    const centro = centroDe(j);
    const px = x0 + (centro.x / MUNDO) * tamanho;
    const py = y0 + (centro.y / MUNDO) * tamanho;
    circulo(px, py, j === voce ? 4 : 2.5, j === voce ? TEXTO_ESCURO : j.cor);
  });
}

function desenharPlacar() {
  if (modo === "todos") {
    // Top 8 maiores
    const lista = jogadores.filter(function (j) { return j.vivo; });
    lista.sort(function (a, b) { return massaTotal(b) - massaTotal(a); });

    ctx.fillStyle = "rgba(45, 48, 71, 0.15)";
    ctx.fillRect(LARGURA - 172, 10, 162, 182);
    textoHud("PLACAR", LARGURA - 91, 32, 15, TEXTO_ESCURO, "center");
    lista.slice(0, 8).forEach(function (j, i) {
      const cor = j === voce ? "#E8505B" : TEXTO_ESCURO;
      textoHud((i + 1) + ". " + j.nome, LARGURA - 162, 54 + i * 18, 13, cor);
    });
  } else {
    // Barra dos times
    const largura = 300;
    const x0 = LARGURA - largura - 12;
    let x = x0;
    const totais = TIMES.map(function (t, i) { return massaDoTime(i); });
    const soma = Math.max(1, totais[0] + totais[1] + totais[2]);
    TIMES.forEach(function (time, i) {
      const pedaco = (totais[i] / soma) * largura;
      ctx.fillStyle = time.cor;
      ctx.fillRect(x, 12, pedaco, 24);
      if (pedaco > 40) textoHud(Math.round(totais[i]), x + pedaco / 2, 29, 13, "#FFFFFF", "center");
      x += pedaco;
    });
    ctx.strokeStyle = TEXTO_ESCURO;
    ctx.lineWidth = 2;
    ctx.strokeRect(x0, 12, largura, 24);
    textoHud("O time que chegar a " + META_EQUIPES + " vence", x0 + largura / 2, 54, 12, TEXTO_ESCURO, "center");
  }
}

function desenharHud() {
  if (voce && voce.vivo) {
    textoHud("MASSA: " + Math.round(massaTotal(voce)), 12, 28, 18, TEXTO_ESCURO);
    if (modo === "equipes") {
      textoHud("TIME " + TIMES[voce.time].nome, 12, 50, 14, TIMES[voce.time].cor);
    }
  }
  desenharMinimapa();
  desenharPlacar();
  desenharPoder();
}

// Mostra o poder equipado e quanto falta para usar de novo
function desenharPoder() {
  if (!voce || !voce.vivo || !progresso.poder) return;
  const poder = buscarPoder(progresso.poder);
  const agora = performance.now();
  let texto, cor;
  if (agora < poderAtivoAte) {
    texto = poder.nome.toUpperCase() + " ATIVO";
    cor = "#1DA89F";
  } else if (agora < poderProntoEm) {
    texto = poder.nome.toUpperCase() + " " + Math.ceil((poderProntoEm - agora) / 1000) + "s";
    cor = "#8A90A6";
  } else {
    texto = "E: " + poder.nome.toUpperCase();
    cor = "#E84A5F";
  }
  ctx.font = "bold 14px 'Trebuchet MS', Arial, sans-serif";
  const largura = ctx.measureText(texto).width + 24;
  ctx.fillStyle = cor;
  ctx.beginPath();
  ctx.roundRect(LARGURA / 2 - largura / 2, ALTURA - 38, largura, 26, 13);
  ctx.fill();
  ctx.fillStyle = "#FFFFFF";
  ctx.textAlign = "center";
  ctx.fillText(texto, LARGURA / 2, ALTURA - 20);
}

function desenhar() {
  desenharFundo();
  desenharMundo();
  if (estado !== "menu") desenharHud();
}

// =====================================================
// CONTROLES
// =====================================================

// Mouse: guarda a posição em coordenadas do jogo (800 x 450)
function atualizarMouse(clienteX, clienteY) {
  const caixa = tela.getBoundingClientRect();
  mouse.x = (clienteX - caixa.left) * (LARGURA / caixa.width);
  mouse.y = (clienteY - caixa.top) * (ALTURA / caixa.height);
}

tela.addEventListener("mousemove", function (evento) {
  atualizarMouse(evento.clientX, evento.clientY);
});

// Celular: o dedo na tela é o alvo
tela.addEventListener("touchstart", function (evento) {
  atualizarMouse(evento.touches[0].clientX, evento.touches[0].clientY);
  evento.preventDefault();
}, { passive: false });

tela.addEventListener("touchmove", function (evento) {
  atualizarMouse(evento.touches[0].clientX, evento.touches[0].clientY);
  evento.preventDefault();
}, { passive: false });

document.addEventListener("keydown", function (evento) {
  if (estado !== "jogando" || !voce || !voce.vivo) return;
  const tecla = evento.key.toLowerCase();
  if (tecla === " ") {
    evento.preventDefault();
    dividir(voce);
  }
  if (tecla === "w") soltarMassa(voce);
  if (tecla === "e") usarPoder();
  if (tecla === "m") {
    progresso.som = !progresso.som;
    salvarProgresso();
  }
});

// Botões de toque (dividir e soltar)
document.querySelectorAll("[data-acao]").forEach(function (botao) {
  botao.addEventListener("pointerdown", function (evento) {
    evento.preventDefault();
    if (estado !== "jogando" || !voce || !voce.vivo) return;
    if (botao.dataset.acao === "dividir") dividir(voce);
    else if (botao.dataset.acao === "poder") usarPoder();
    else soltarMassa(voce);
  });
});

// =====================================================
// LOOP PRINCIPAL
// =====================================================
let ultimoTempo = performance.now();

function loop(agora) {
  // "f" corrige a velocidade se o computador estiver mais lento ou mais rápido
  const f = Math.min(3, (agora - ultimoTempo) / (1000 / 60));
  ultimoTempo = agora;

  atualizar(f);
  desenhar();
  requestAnimationFrame(loop);
}

// No menu, os bots ficam jogando no fundo
prepararMundo("todos", false);
requestAnimationFrame(loop);
