// PIXEL DEUS - simulador de deus no estilo sandbox
// Crie o mundo, coloque povos e animais, solte chefões e desastres.
// Os povos formam vilas e reinos, guerreiam, se rebelam e colonizam ilhas.

const tela = document.getElementById("tela");
const ctx = tela.getContext("2d");

const LARGURA = 800;
const ALTURA = 450;
const T = 8;               // pixels de arte de cada quadradinho do mapa
const W = 160;             // colunas do mapa
const H = 80;              // linhas do mapa
const ALTURA_MAPA = 400;   // parte de cima da tela é o mapa, embaixo fica a barra
const TICKS_POR_ANO = 200;

// ---------------- TERRENO ----------------
const AGUA_FUNDA = 0, AGUA = 1, AREIA = 2, GRAMA = 3, FLORESTA = 4,
  MONTANHA = 5, NEVE = 6, LAVA = 7, CINZA = 8;

const CORES_TERRENO = [
  [30, 70, 150],   // água funda
  [50, 110, 200],  // água rasa
  [225, 205, 140], // areia
  [95, 170, 60],   // grama
  [40, 115, 45],   // floresta
  [120, 110, 100], // montanha
  [240, 245, 250], // neve
  [240, 90, 20],   // lava
  [70, 65, 60]     // cinza (queimado)
];

let terreno = new Uint8Array(W * H);
let sombra = new Float32Array(W * H);   // variação de cor de cada quadradinho
let fogo = new Uint16Array(W * H);      // quanto tempo ainda vai queimar
let lavaVida = new Uint16Array(W * H);  // quanto tempo a lava ainda dura
let dono = new Int16Array(W * H);       // qual vila é dona do lugar (-1 = ninguém)
let construcao = new Uint8Array(W * H); // 0 nada, 1 casa, 2 centro da vila
let construcaoVida = new Uint8Array(W * H);
let ilha = new Int16Array(W * H);       // número da ilha (para saber se dá para andar até lá)

let queimando = [];  // lista de lugares pegando fogo
let comLava = [];    // lista de lugares com lava

function idx(x, y) { return y * W + x; }
function dentro(x, y) { return x >= 0 && y >= 0 && x < W && y < H; }

function eAgua(t) { return t === AGUA_FUNDA || t === AGUA; }
function eTerra(t) { return !eAgua(t) && t !== LAVA; }
function podeConstruir(t) { return t === GRAMA || t === AREIA || t === FLORESTA || t === CINZA; }

// Ruído simples: grade de números aleatórios suavizada
function criarRuido(tamanho) {
  const grade = [];
  const gw = Math.ceil(W / tamanho) + 2;
  const gh = Math.ceil(H / tamanho) + 2;
  for (let i = 0; i < gw * gh; i++) grade.push(Math.random());
  return function (x, y) {
    const fx = x / tamanho;
    const fy = y / tamanho;
    const x0 = Math.floor(fx);
    const y0 = Math.floor(fy);
    const sx = (fx - x0) * (fx - x0) * (3 - 2 * (fx - x0));
    const sy = (fy - y0) * (fy - y0) * (3 - 2 * (fy - y0));
    const a = grade[y0 * gw + x0];
    const b = grade[y0 * gw + x0 + 1];
    const c = grade[(y0 + 1) * gw + x0];
    const d = grade[(y0 + 1) * gw + x0 + 1];
    return (a + (b - a) * sx) * (1 - sy) + (c + (d - c) * sx) * sy;
  };
}

function gerarMundo() {
  const r1 = criarRuido(24);
  const r2 = criarRuido(10);
  const r3 = criarRuido(4);
  const umidade = criarRuido(14);
  // alguns centros de continentes
  const centros = [];
  const quantos = 3 + Math.floor(Math.random() * 3);
  for (let i = 0; i < quantos; i++) {
    centros.push([20 + Math.random() * (W - 40), 12 + Math.random() * (H - 24), 18 + Math.random() * 22]);
  }
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      let altura = r1(x, y) * 0.55 + r2(x, y) * 0.3 + r3(x, y) * 0.15;
      // perto de um centro de continente fica mais alto
      let perto = 0;
      for (const c of centros) {
        const d = Math.hypot((x - c[0]) / 1.6, y - c[1]) / c[2];
        perto = Math.max(perto, 1 - d);
      }
      altura = altura * 0.55 + perto * 0.55;
      // bordas do mapa viram mar
      const borda = Math.min(x, y, W - 1 - x, H - 1 - y);
      if (borda < 6) altura -= (6 - borda) * 0.06;

      let t;
      if (altura < 0.36) t = AGUA_FUNDA;
      else if (altura < 0.44) t = AGUA;
      else if (altura < 0.47) t = AREIA;
      else if (altura < 0.7) t = umidade(x, y) > 0.55 ? FLORESTA : GRAMA;
      else if (altura < 0.76) t = MONTANHA;
      else if (altura < 0.84) t = Math.random() < 0.7 ? MONTANHA : NEVE;
      else t = NEVE;
      terreno[idx(x, y)] = t;
      sombra[idx(x, y)] = Math.random() * 0.12 - 0.06;
    }
  }
  fogo.fill(0);
  lavaVida.fill(0);
  dono.fill(-1);
  construcao.fill(0);
  construcaoVida.fill(0);
  queimando = [];
  comLava = [];
  calcularIlhas();
  terrenoMudou = true;
}

// Dá um número para cada pedaço de terra separado pela água
function calcularIlhas() {
  ilha.fill(-1);
  let numero = 0;
  for (let i = 0; i < W * H; i++) {
    if (ilha[i] !== -1 || !eTerra(terreno[i])) continue;
    const pilha = [i];
    ilha[i] = numero;
    while (pilha.length > 0) {
      const j = pilha.pop();
      const x = j % W;
      const y = Math.floor(j / W);
      const viz = [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]];
      for (const v of viz) {
        if (!dentro(v[0], v[1])) continue;
        const k = idx(v[0], v[1]);
        if (ilha[k] === -1 && eTerra(terreno[k])) {
          ilha[k] = numero;
          pilha.push(k);
        }
      }
    }
    numero++;
  }
  ilhasMudaram = false;
}

let terrenoMudou = true;
let ilhasMudaram = false;

function mudarTerreno(x, y, t) {
  if (!dentro(x, y)) return;
  const i = idx(x, y);
  if (terreno[i] === t) return;
  const eraTerra = eTerra(terreno[i]);
  terreno[i] = t;
  if (eraTerra !== eTerra(t)) ilhasMudaram = true;
  if (eAgua(t) || t === LAVA || t === MONTANHA || t === NEVE) {
    if (construcao[i]) destruirConstrucao(x, y);
    if (eAgua(t)) dono[i] = -1;
  }
  if (t !== LAVA) lavaVida[i] = 0;
  sujos.push(i);
}

// ---------------- FOGO E LAVA ----------------
function acenderFogo(x, y) {
  if (!dentro(x, y)) return;
  const i = idx(x, y);
  const t = terreno[i];
  if (fogo[i] > 0 || eAgua(t) || t === NEVE) return;
  if (t === MONTANHA || t === AREIA || t === CINZA) {
    if (!construcao[i]) return; // pedra e areia não queimam
  }
  fogo[i] = 40 + Math.floor(Math.random() * 40);
  queimando.push(i);
}

function atualizarFogo() {
  const novos = [];
  for (const i of queimando) {
    if (fogo[i] === 0) continue;
    fogo[i]--;
    const x = i % W;
    const y = Math.floor(i / W);
    // espalha para os vizinhos
    if (Math.random() < 0.25) {
      const vx = x + Math.floor(Math.random() * 3) - 1;
      const vy = y + Math.floor(Math.random() * 3) - 1;
      if (dentro(vx, vy)) {
        const j = idx(vx, vy);
        const t = terreno[j];
        let chance = 0;
        if (t === FLORESTA) chance = 0.5;
        if (t === GRAMA) chance = 0.25;
        if (construcao[j]) chance = 0.5;
        if (Math.random() < chance) acenderFogo(vx, vy);
      }
    }
    if (construcao[i] && Math.random() < 0.05) destruirConstrucao(x, y);
    if (fogo[i] === 0) {
      if (terreno[i] === GRAMA || terreno[i] === FLORESTA) mudarTerreno(x, y, CINZA);
      if (construcao[i]) destruirConstrucao(x, y);
    } else {
      novos.push(i);
    }
  }
  queimando = novos.concat(queimando.filter(function (i) { return fogo[i] > 0 && novos.indexOf(i) === -1; }));
}

function colocarLava(x, y, vida) {
  if (!dentro(x, y)) return;
  const i = idx(x, y);
  if (eAgua(terreno[i])) { mudarTerreno(x, y, MONTANHA); return; }
  mudarTerreno(x, y, LAVA);
  lavaVida[i] = vida;
  comLava.push(i);
  acenderFogo(x, y);
}

function atualizarLava() {
  const ainda = [];
  for (const i of comLava) {
    if (terreno[i] !== LAVA) continue;
    const x = i % W;
    const y = Math.floor(i / W);
    lavaVida[i]--;
    // lava forte escorre para o lado
    if (lavaVida[i] > 60 && Math.random() < 0.04) {
      const vx = x + Math.floor(Math.random() * 3) - 1;
      const vy = y + Math.floor(Math.random() * 3) - 1;
      if (dentro(vx, vy) && terreno[idx(vx, vy)] !== LAVA) colocarLava(vx, vy, lavaVida[i] - 40);
    }
    if (Math.random() < 0.05) acenderFogo(x + Math.floor(Math.random() * 3) - 1, y + Math.floor(Math.random() * 3) - 1);
    if (lavaVida[i] <= 0) {
      mudarTerreno(x, y, MONTANHA); // lava esfria e vira pedra
    } else {
      ainda.push(i);
    }
  }
  comLava = ainda;
}

// A natureza se recupera aos poucos
function natureza() {
  for (let k = 0; k < 40; k++) {
    const x = Math.floor(Math.random() * W);
    const y = Math.floor(Math.random() * H);
    const i = idx(x, y);
    if (terreno[i] === CINZA && fogo[i] === 0 && Math.random() < 0.3) mudarTerreno(x, y, GRAMA);
    else if (terreno[i] === GRAMA && !construcao[i] && dono[i] === -1 && Math.random() < 0.02) mudarTerreno(x, y, FLORESTA);
  }
}

// ---------------- POVOS ----------------
const RACAS = {
  humano: { nome: "Humanos", pele: "#f0c8a0", parede: "#e0d0b0", forca: 3, vida: 60, filhos: 1.0, guerra: 0.35,
    silabas: ["al", "ber", "to", "ma", "ri", "ca", "sa", "lo", "vi", "ne", "dor", "ia"] },
  orc: { nome: "Orcs", pele: "#5a9a3a", parede: "#6a5040", forca: 5, vida: 80, filhos: 0.75, guerra: 0.8,
    silabas: ["gor", "ruk", "ma", "zug", "dak", "ur", "gash", "ka", "thar", "om"] },
  anao: { nome: "Anões", pele: "#e0a080", parede: "#9a9aa8", forca: 6, vida: 90, filhos: 0.5, guerra: 0.4,
    silabas: ["dur", "bal", "in", "khaz", "grim", "or", "thor", "bur", "dun", "ak"] },
  elfo: { nome: "Elfos", pele: "#f5e6c0", parede: "#b8d890", forca: 3, vida: 55, filhos: 0.6, guerra: 0.15,
    silabas: ["el", "lin", "da", "riel", "a", "ith", "lor", "wen", "sil", "na", "thi"] }
};

const CORES_REINO = ["#e03a3a", "#3a6ae0", "#e0c020", "#a040e0", "#20c0c0", "#ff8a20",
  "#e040a0", "#80e040", "#ffffff", "#2a2a2a", "#8a5a2a", "#40e0a0"];

let reinos = [];
let vilas = [];
let seres = [];
let proximoId = 1;
let tick = 0;
let eventos = [];

function nomeAleatorio(raca) {
  const s = RACAS[raca].silabas;
  let nome = "";
  const partes = 2 + Math.floor(Math.random() * 2);
  for (let i = 0; i < partes; i++) nome += s[Math.floor(Math.random() * s.length)];
  return nome.charAt(0).toUpperCase() + nome.slice(1);
}

function avisar(texto, cor) {
  eventos.push({ texto: texto, cor: cor || "#fff", t: 0 });
  if (eventos.length > 6) eventos.shift();
}

// ---------------- CONQUISTAS (progressão do jogador) ----------------
const CONQUISTAS = [
  { id: "primeiraVila", nome: "Gênesis", texto: "Um povo fundou sua primeira vila" },
  { id: "cidade", nome: "Metrópole", texto: "Uma vila virou Cidade" },
  { id: "alianca", nome: "Diplomacia", texto: "Dois reinos fizeram uma aliança" },
  { id: "rebeliao", nome: "Revolução", texto: "Uma cidade se rebelou" },
  { id: "navegantes", nome: "Navegantes", texto: "Um barco colonizou terra nova" },
  { id: "ferro", nome: "Idade do Ferro", texto: "Um reino chegou à Era do Ferro" },
  { id: "guerraMundial", nome: "Guerra Mundial", texto: "5 guerras ao mesmo tempo" },
  { id: "imperio", nome: "Império", texto: "Um reino com 6 vilas" },
  { id: "dragao", nome: "Matador de Dragão", texto: "Um povo derrotou o Dragão" },
  { id: "populacao", nome: "Formigueiro", texto: "500 pessoas no mundo" },
  { id: "apocalipse", nome: "Apocalipse", texto: "Usou meteoro, vulcão e terremoto" }
];
let ganhas = [];
try { ganhas = JSON.parse(localStorage.getItem("pixel-deus-conquistas")) || []; } catch (e) { ganhas = []; }
let avisoConquista = null;
let desastresUsados = [];

function ganharConquista(id) {
  if (ganhas.indexOf(id) !== -1) return;
  ganhas.push(id);
  try { localStorage.setItem("pixel-deus-conquistas", JSON.stringify(ganhas)); } catch (e) {}
  const c = CONQUISTAS.find(function (c) { return c.id === id; });
  avisoConquista = { c: c, t: 240 };
}

function criarReino(raca) {
  const usadas = reinos.filter(function (r) { return r.vivo; }).map(function (r) { return r.cor; });
  const livres = CORES_REINO.filter(function (c) { return usadas.indexOf(c) === -1; });
  const cor = livres.length > 0 ? livres[0] : CORES_REINO[reinos.length % CORES_REINO.length];
  const reino = { id: reinos.length, nome: "Reino de " + nomeAleatorio(raca), raca: raca, cor: cor,
    vivo: true, guerras: [], aliados: [], pop: 0, rei: null, era: 0, nasceu: tick, capital: -1 };
  reinos.push(reino);
  return reino;
}

function emGuerra(a, b) {
  if (a < 0 || b < 0 || a === b) return false;
  return reinos[a].guerras.indexOf(b) !== -1;
}

function aliados(a, b) {
  if (a < 0 || b < 0 || a === b) return false;
  return reinos[a].aliados.indexOf(b) !== -1;
}

function declararGuerra(a, b) {
  if (emGuerra(a, b) || a === b) return;
  if (aliados(a, b)) desfazerAlianca(a, b);
  reinos[a].guerras.push(b);
  reinos[b].guerras.push(a);
  avisar("⚔ " + reinos[a].nome + " declarou guerra a " + reinos[b].nome, "#ff8a6a");
  // os aliados de quem foi atacado entram na guerra
  reinos[b].aliados.slice().forEach(function (amigo) {
    if (reinos[amigo].vivo && amigo !== a && !aliados(amigo, a) && !emGuerra(amigo, a)) {
      reinos[amigo].guerras.push(a);
      reinos[a].guerras.push(amigo);
      avisar("🛡 " + reinos[amigo].nome + " entrou na guerra para ajudar o aliado", "#ffb36a");
    }
  });
  const totalGuerras = reinos.reduce(function (soma, r) { return soma + r.guerras.length; }, 0) / 2;
  if (totalGuerras >= 5) ganharConquista("guerraMundial");
}

function fazerAlianca(a, b) {
  if (a === b || aliados(a, b)) return;
  if (emGuerra(a, b)) fazerPaz(a, b);
  reinos[a].aliados.push(b);
  reinos[b].aliados.push(a);
  avisar("🤝 " + reinos[a].nome + " e " + reinos[b].nome + " fizeram uma aliança", "#9fe0ff");
  ganharConquista("alianca");
}

function desfazerAlianca(a, b) {
  reinos[a].aliados = reinos[a].aliados.filter(function (r) { return r !== b; });
  reinos[b].aliados = reinos[b].aliados.filter(function (r) { return r !== a; });
  avisar("💔 A aliança entre " + reinos[a].nome + " e " + reinos[b].nome + " acabou", "#ffb36a");
}

function fazerPaz(a, b) {
  reinos[a].guerras = reinos[a].guerras.filter(function (r) { return r !== b; });
  reinos[b].guerras = reinos[b].guerras.filter(function (r) { return r !== a; });
  avisar("☮ " + reinos[a].nome + " e " + reinos[b].nome + " fizeram as pazes", "#9fe08a");
}

function criarSer(tipo, x, y, raca, reino, vila) {
  const ser = { id: proximoId++, tipo: tipo, x: x, y: y, raca: raca || null, reino: reino === undefined ? -1 : reino,
    vila: vila === undefined ? -1 : vila, idade: 0, alvo: null, tarefa: "", espera: 0, fome: 0,
    infectado: 0, imune: false, carga: null, ataque: 0 };
  if (tipo === "pessoa") {
    const r = RACAS[raca];
    ser.vida = r.vida;
    ser.forca = r.forca;
    ser.idadeMax = 1500 + Math.random() * 1000;
  } else if (tipo === "ovelha") {
    ser.vida = 15; ser.forca = 0; ser.idadeMax = 1500 + Math.random() * 800;
  } else if (tipo === "lobo") {
    ser.vida = 35; ser.forca = 4; ser.idadeMax = 1800 + Math.random() * 800;
  } else if (tipo === "dragao") {
    ser.vida = 500; ser.forca = 12; ser.idadeMax = Infinity;
  } else if (tipo === "demonio") {
    ser.vida = 700; ser.forca = 20; ser.idadeMax = Infinity;
  } else if (tipo === "barco") {
    ser.vida = 30; ser.forca = 0; ser.idadeMax = Infinity;
  }
  ser.vidaMax = ser.vida;
  seres.push(ser);
  return ser;
}

// ---------------- VILAS ----------------
function fundarVila(x, y, raca, reinoId) {
  x = Math.round(x);
  y = Math.round(y);
  if (!dentro(x, y) || !podeConstruir(terreno[idx(x, y)])) return null;
  // não pode ser colado em outra vila
  for (const v of vilas) {
    if (v.viva && Math.hypot(v.x - x, v.y - y) < 7) return null;
  }
  if (reinoId < 0 || !reinos[reinoId].vivo) reinoId = criarReino(raca).id;
  const vila = { id: vilas.length, nome: nomeAleatorio(raca), x: x, y: y, reino: reinoId, raca: raca,
    comida: 12, madeira: 6, casas: 0, fazendas: 0, torres: 0, pop: 0, raio: 3, viva: true,
    esperaColono: 300, lealdade: 100, nivel: 0 };
  vilas.push(vila);
  if (reinos[reinoId].capital < 0 || !vilas[reinos[reinoId].capital].viva) reinos[reinoId].capital = vila.id;
  ganharConquista("primeiraVila");
  construcao[idx(x, y)] = 2;
  construcaoVida[idx(x, y)] = 120;
  dono[idx(x, y)] = vila.id;
  tomarTerritorio(vila);
  avisar("🏠 Nova vila: " + vila.nome + " (" + reinos[reinoId].nome + ")", reinos[reinoId].cor);
  return vila;
}

function tomarTerritorio(vila) {
  for (let dy = -vila.raio; dy <= vila.raio; dy++) {
    for (let dx = -vila.raio; dx <= vila.raio; dx++) {
      const x = vila.x + dx;
      const y = vila.y + dy;
      if (!dentro(x, y) || dx * dx + dy * dy > vila.raio * vila.raio) continue;
      const i = idx(x, y);
      if (dono[i] === -1 && eTerra(terreno[i])) dono[i] = vila.id;
    }
  }
  territorioMudou = true;
}

let territorioMudou = true;

function destruirConstrucao(x, y) {
  const i = idx(x, y);
  const tipo = construcao[i];
  if (!tipo) return;
  construcao[i] = 0;
  construcaoVida[i] = 0;
  const vila = vilas[dono[i]];
  if (!vila) return;
  if (tipo === 1) vila.casas = Math.max(0, vila.casas - 1);
  if (tipo === 3) vila.fazendas = Math.max(0, vila.fazendas - 1);
  if (tipo === 4) vila.torres = Math.max(0, vila.torres - 1);
  if (tipo === 2 && vila.viva) destruirVila(vila, "foi destruída");
}

function destruirVila(vila, motivo) {
  vila.viva = false;
  for (let i = 0; i < W * H; i++) {
    if (dono[i] === vila.id) {
      dono[i] = -1;
      construcao[i] = 0;
    }
  }
  territorioMudou = true;
  avisar("💥 A vila " + vila.nome + " " + motivo, "#ff8a6a");
  seres.forEach(function (s) { if (s.vila === vila.id) s.vila = -1; });
  verificarReino(vila.reino);
}

function verificarReino(reinoId) {
  const reino = reinos[reinoId];
  if (!reino || !reino.vivo) return;
  const temVila = vilas.some(function (v) { return v.viva && v.reino === reinoId; });
  if (!temVila) {
    reino.vivo = false;
    reino.guerras.forEach(function (outro) {
      reinos[outro].guerras = reinos[outro].guerras.filter(function (r) { return r !== reinoId; });
    });
    reino.guerras = [];
    reino.aliados.forEach(function (outro) {
      reinos[outro].aliados = reinos[outro].aliados.filter(function (r) { return r !== reinoId; });
    });
    reino.aliados = [];
    avisar("👑 O " + reino.nome + " caiu!", "#ffd23a");
    seres.forEach(function (s) { if (s.reino === reinoId) s.reino = -1; });
  }
}

const NIVEIS = ["Aldeia", "Vila", "Cidade"];

// Decide o que construir: casa, fazenda (a partir de Vila) ou torre (Cidade)
function construirCasa(vila) {
  let tipo = 1;
  const limite = 4 + vila.casas * 3;
  if (vila.pop < limite - 4) {
    // ainda sobra moradia: constrói fazenda ou torre, se a vila já for grande
    if (vila.nivel >= 1 && vila.fazendas < Math.floor(vila.casas / 3)) tipo = 3;
    else if (vila.nivel >= 2 && vila.torres < 2) tipo = 4;
    else return false;
  }
  // procura um lugar livre dentro do território
  for (let tentativa = 0; tentativa < 15; tentativa++) {
    const x = vila.x + Math.floor(Math.random() * (vila.raio * 2 + 1)) - vila.raio;
    const y = vila.y + Math.floor(Math.random() * (vila.raio * 2 + 1)) - vila.raio;
    if (!dentro(x, y)) continue;
    const i = idx(x, y);
    if (dono[i] !== vila.id || construcao[i] || !podeConstruir(terreno[i]) || fogo[i]) continue;
    if (Math.abs(x - vila.x) + Math.abs(y - vila.y) < 2) continue; // deixa a praça livre
    construcao[i] = tipo;
    construcaoVida[i] = tipo === 4 ? 150 : 60;
    if (terreno[i] === FLORESTA || terreno[i] === CINZA) mudarTerreno(x, y, GRAMA);
    if (tipo === 1) vila.casas++;
    if (tipo === 3) vila.fazendas++;
    if (tipo === 4) vila.torres++;
    return true;
  }
  return false;
}

function atualizarVilas() {
  vilas.forEach(function (v) { v.pop = 0; });
  reinos.forEach(function (r) { r.pop = 0; });
  seres.forEach(function (s) {
    if (s.tipo === "pessoa" && s.vila >= 0 && vilas[s.vila].viva) vilas[s.vila].pop++;
    if (s.tipo === "pessoa" && s.reino >= 0) reinos[s.reino].pop++;
  });

  const populacao = contar("pessoa");
  if (populacao >= 500) ganharConquista("populacao");
  reinos.forEach(function (r) {
    if (r.vivo && vilas.filter(function (v) { return v.viva && v.reino === r.id; }).length >= 6) ganharConquista("imperio");
  });
  vilas.forEach(function (v) {
    if (!v.viva) return;
    // a vila pode ter perdido o centro (ex.: virou água)
    if (construcao[idx(v.x, v.y)] !== 2) { destruirVila(v, "foi destruída"); return; }
    const limite = 4 + v.casas * 3;
    // nível da vila
    const nivelAntes = v.nivel;
    v.nivel = v.casas >= 14 ? 2 : v.casas >= 6 ? 1 : 0;
    if (v.nivel > nivelAntes) {
      avisar("🏙 " + v.nome + " virou " + NIVEIS[v.nivel] + "!", reinos[v.reino].cor);
      if (v.nivel === 2) ganharConquista("cidade");
    }
    v.comida = Math.min(300, v.comida + v.fazendas * 0.5);
    v.madeira = Math.min(300, v.madeira);
    if (v.torres > 0) torresAtiram(v);
    // consumo de comida
    v.comida -= v.pop * 0.04;
    if (v.comida < 0) {
      v.comida = 0;
      const faminto = seres.find(function (s) { return s.vila === v.id && s.tipo === "pessoa"; });
      if (faminto) faminto.vida -= 8;
    }
    // nascimento
    if (v.comida >= 5 && v.pop < limite && populacao < 1200 && Math.random() < 0.8 * RACAS[v.raca].filhos) {
      criarSer("pessoa", v.x + Math.random() - 0.5, v.y + Math.random() - 0.5, v.raca, v.reino, v.id);
      v.comida -= 5;
    }
    // território cresce com as casas
    const novoRaio = Math.min(12, 3 + Math.floor(Math.sqrt(v.casas) * 2));
    if (novoRaio !== v.raio || tick % 200 === 0) {
      v.raio = novoRaio;
      tomarTerritorio(v);
    }
    // vila cheia manda colonos
    v.esperaColono--;
    if (v.esperaColono <= 0 && v.pop >= 18 && v.casas >= 5) {
      v.esperaColono = 500;
      mandarColonos(v);
    }
    if (v.pop === 0 && tick > 50) {
      v.vazia = (v.vazia || 0) + 1;
      if (v.vazia > 20) destruirVila(v, "ficou abandonada");
    } else {
      v.vazia = 0;
    }
  });
}

// Procura terra livre para uma vila nova
function acharTerraLivre(origem, mesmaIlha) {
  let melhor = null;
  let menor = Infinity;
  const ilhaOrigem = ilha[idx(origem.x, origem.y)];
  for (let k = 0; k < 400; k++) {
    const x = 3 + Math.floor(Math.random() * (W - 6));
    const y = 3 + Math.floor(Math.random() * (H - 6));
    const i = idx(x, y);
    if (!podeConstruir(terreno[i]) || dono[i] !== -1) continue;
    if ((ilha[i] === ilhaOrigem) !== mesmaIlha) continue;
    let longe = true;
    for (const v of vilas) {
      if (v.viva && Math.hypot(v.x - x, v.y - y) < 9) { longe = false; break; }
    }
    if (!longe) continue;
    const d = Math.hypot(x - origem.x, y - origem.y);
    if (d < menor) { menor = d; melhor = [x, y]; }
  }
  return melhor;
}

function mandarColonos(v) {
  const moradores = seres.filter(function (s) { return s.vila === v.id && s.tipo === "pessoa" && s.tarefa !== "lutar" && !s.rei; });
  if (moradores.length < 4) return;
  const lugar = acharTerraLivre(v, true);
  if (lugar && Math.hypot(lugar[0] - v.x, lugar[1] - v.y) < 45) {
    for (let i = 0; i < 3; i++) {
      const s = moradores[i];
      s.vila = -1;
      s.tarefa = "colonizar";
      s.alvo = { x: lugar[0], y: lugar[1] };
    }
    return;
  }
  // sem terra na mesma ilha: vai de barco
  const longe = acharTerraLivre(v, false);
  const costa = acharCosta(v);
  if (!longe || !costa) return;
  const barco = criarSer("barco", costa[0], costa[1], v.raca, v.reino, -1);
  barco.alvo = { x: longe[0], y: longe[1] };
  barco.carga = { raca: v.raca, reino: v.reino, quantos: 3 };
  for (let i = 0; i < 3; i++) moradores[i].vida = 0; // embarcaram
  avisar("⛵ " + v.nome + " mandou um barco para colonizar", reinos[v.reino].cor);
}

// As torres flecham inimigos por perto
function torresAtiram(v) {
  for (let dy = -v.raio; dy <= v.raio; dy++) {
    for (let dx = -v.raio; dx <= v.raio; dx++) {
      const x = v.x + dx;
      const y = v.y + dy;
      if (!dentro(x, y) || construcao[idx(x, y)] !== 4 || dono[idx(x, y)] !== v.id) continue;
      const vigia = { tipo: "pessoa", reino: v.reino, x: x + 0.5, y: y + 0.5, id: -1, vida: 1 };
      const alvo = acharInimigo(vigia, 7);
      if (alvo) {
        alvo.vida -= 10;
        flechas.push({ x1: x + 0.5, y1: y, x2: alvo.x, y2: alvo.y, t: 5 });
      }
    }
  }
}

let flechas = [];

function acharCosta(v) {
  for (let k = 0; k < 200; k++) {
    const x = v.x + Math.floor(Math.random() * 25) - 12;
    const y = v.y + Math.floor(Math.random() * 25) - 12;
    if (!dentro(x, y) || !eAgua(terreno[idx(x, y)])) continue;
    const vizinhos = [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]];
    for (const n of vizinhos) {
      if (dentro(n[0], n[1]) && dono[idx(n[0], n[1])] === v.id) return [x, y];
    }
  }
  return null;
}

// ---------------- DIPLOMACIA E REBELIÕES ----------------
function diplomacia() {
  const vivos = reinos.filter(function (r) { return r.vivo; });
  for (let a = 0; a < vivos.length; a++) {
    for (let b = a + 1; b < vivos.length; b++) {
      const ra = vivos[a];
      const rb = vivos[b];
      if (emGuerra(ra.id, rb.id)) {
        if (Math.random() < 0.03) fazerPaz(ra.id, rb.id);
        continue;
      }
      if (!vizinhos(ra.id, rb.id)) continue;
      if (aliados(ra.id, rb.id)) {
        if (Math.random() < 0.01) desfazerAlianca(ra.id, rb.id);
        continue;
      }
      let chance = (RACAS[ra.raca].guerra + RACAS[rb.raca].guerra) / 2 * 0.06;
      if (ra.raca !== rb.raca) chance *= 1.8;
      if (Math.random() < chance) declararGuerra(ra.id, rb.id);
      else if (ra.raca === rb.raca && Math.random() < 0.02) fazerAlianca(ra.id, rb.id);
    }
  }
  vivos.forEach(function (reino) {
    avancarEra(reino);
    escolherRei(reino);
    cuidarLealdade(reino);
  });
}

// ---------------- POLÍTICA ----------------
const ERAS = ["Pedra", "Bronze", "Ferro"];

function avancarEra(reino) {
  const anos = (tick - reino.nasceu) / TICKS_POR_ANO;
  let nova = reino.era;
  if (reino.era === 0 && anos >= 8 && reino.pop >= 25) nova = 1;
  if (reino.era === 1 && anos >= 20 && reino.pop >= 50) nova = 2;
  if (nova !== reino.era) {
    reino.era = nova;
    avisar("🏛 " + reino.nome + " entrou na Era do " + ERAS[nova], reino.cor);
    if (nova === 2) ganharConquista("ferro");
  }
}

// Todo reino tem um rei. Quando ele morre, a coroa passa para outro e o reino fica instável.
function escolherRei(reino) {
  const reiVivo = seres.some(function (s) { return s.rei && s.reino === reino.id && s.vida > 0; });
  if (reiVivo) return;
  const capital = vilas[reino.capital];
  const candidatos = seres.filter(function (s) { return s.tipo === "pessoa" && s.reino === reino.id && s.vila >= 0; });
  if (candidatos.length === 0) return;
  // o mais jovem da capital vira rei
  candidatos.sort(function (a, b) {
    const ca = capital && a.vila === capital.id ? 0 : 1;
    const cb = capital && b.vila === capital.id ? 0 : 1;
    return ca - cb || a.idade - b.idade;
  });
  const novo = candidatos[0];
  novo.rei = true;
  novo.idadeMax += 1500; // reis vivem mais
  novo.nome = nomeAleatorio(reino.raca);
  const antigo = reino.rei;
  reino.rei = novo.nome;
  const vilasDoReino = vilas.filter(function (v) { return v.viva && v.reino === reino.id; }).length;
  if (antigo && vilasDoReino >= 2) {
    avisar("👑 O rei " + antigo + " morreu. " + novo.nome + " é o novo rei do " + reino.nome, reino.cor);
    vilas.forEach(function (v) { if (v.viva && v.reino === reino.id) v.lealdade -= 15; });
  }
}

// Lealdade das cidades: cai com reino grande, cidade longe da capital e guerra.
// Cidade com lealdade baixa pode se rebelar.
function cuidarLealdade(reino) {
  const suas = vilas.filter(function (v) { return v.viva && v.reino === reino.id; });
  let capital = vilas[reino.capital];
  if (!capital || !capital.viva || capital.reino !== reino.id) {
    capital = suas[0];
    reino.capital = capital ? capital.id : -1;
  }
  suas.forEach(function (v) {
    if (v === capital) { v.lealdade = 100; return; }
    const distancia = Math.hypot(v.x - capital.x, v.y - capital.y);
    let muda = 3 - (suas.length - 2) * 1.2 - distancia / 25;
    if (reino.guerras.length > 0) muda -= 2;
    if (v.comida < 3) muda -= 2;
    v.lealdade = Math.max(0, Math.min(100, v.lealdade + muda));
    if (v.lealdade < 20 && Math.random() < 0.25) rebelar(v, reino);
  });
}

function rebelar(v, reino) {
  const novo = criarReino(reino.raca);
  novo.era = reino.era;
  novo.capital = v.id;
  v.reino = novo.id;
  v.lealdade = 100;
  seres.forEach(function (s) { if (s.vila === v.id) { s.reino = novo.id; s.rei = false; } });
  territorioMudou = true;
  avisar("🔥 A cidade " + v.nome + " se rebelou contra o " + reino.nome + "!", "#ffd23a");
  ganharConquista("rebeliao");
  declararGuerra(novo.id, reino.id);
}

function vizinhos(a, b) {
  for (const va of vilas) {
    if (!va.viva || va.reino !== a) continue;
    for (const vb of vilas) {
      if (vb.viva && vb.reino === b && Math.hypot(va.x - vb.x, va.y - vb.y) < 32) return true;
    }
  }
  return false;
}

// ---------------- MOVIMENTO ----------------
function podePisar(ser, x, y) {
  if (!dentro(Math.floor(x), Math.floor(y))) return false;
  const t = terreno[idx(Math.floor(x), Math.floor(y))];
  if (ser.tipo === "dragao") return true;
  if (ser.tipo === "barco") return eAgua(t) || t === AREIA;
  if (ser.tipo === "demonio") return true;
  return eTerra(t);
}

function andar(ser, ax, ay, velocidade) {
  const dx = ax - ser.x;
  const dy = ay - ser.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 0.3) return true;
  let vel = velocidade;
  const aqui = terreno[idx(Math.floor(ser.x), Math.floor(ser.y))];
  if ((aqui === MONTANHA || aqui === NEVE) && ser.tipo !== "dragao") vel *= 0.5;
  const nx = ser.x + dx / dist * vel;
  const ny = ser.y + dy / dist * vel;
  if (podePisar(ser, nx, ny)) {
    ser.x = nx;
    ser.y = ny;
  } else {
    // tenta desviar para o lado
    const lado = Math.random() < 0.5 ? 1 : -1;
    const sx = ser.x + (-dy / dist) * vel * lado;
    const sy = ser.y + (dx / dist) * vel * lado;
    if (podePisar(ser, sx, sy)) {
      ser.x = sx;
      ser.y = sy;
    } else {
      ser.travado = (ser.travado || 0) + 1;
      if (ser.travado > 20) { ser.alvo = null; ser.travado = 0; }
    }
  }
  return false;
}

function lugarAleatorioPerto(ser, raio) {
  for (let k = 0; k < 10; k++) {
    const x = ser.x + (Math.random() * 2 - 1) * raio;
    const y = ser.y + (Math.random() * 2 - 1) * raio;
    if (podePisar(ser, x, y)) return { x: x, y: y };
  }
  return null;
}

// ---------------- INIMIGOS ----------------
function inimigos(a, b) {
  if (a === b || b.vida <= 0) return false;
  if (a.tipo === "dragao" || a.tipo === "demonio") return b.tipo === "pessoa" || b.tipo === "ovelha" || b.tipo === "lobo";
  if (b.tipo === "dragao" || b.tipo === "demonio") return a.tipo === "pessoa";
  if (a.tipo === "pessoa" && b.tipo === "pessoa") return emGuerra(a.reino, b.reino);
  if (a.tipo === "pessoa" && b.tipo === "lobo") return true;
  if (a.tipo === "lobo" && (b.tipo === "pessoa" || b.tipo === "ovelha")) return true;
  return false;
}

// O mapa é dividido em quadrantes de 8x8. Cada ser só procura inimigos
// nos quadrantes perto dele, em vez de olhar o mundo inteiro.
const QUADRANTE = 8;
const QW = Math.ceil(W / QUADRANTE);
const QH = Math.ceil(H / QUADRANTE);
const quadrantes = [];

for (let i = 0; i < QW * QH; i++) quadrantes.push([]);

function montarQuadrantes() {
  for (const q of quadrantes) q.length = 0; // esvazia sem criar listas novas
  for (const s of seres) {
    const qx = Math.min(QW - 1, Math.max(0, Math.floor(s.x / QUADRANTE)));
    const qy = Math.min(QH - 1, Math.max(0, Math.floor(s.y / QUADRANTE)));
    quadrantes[qy * QW + qx].push(s);
  }
}

function acharInimigo(ser, raio) {
  let melhor = null;
  let menor = raio;
  const qx1 = Math.max(0, Math.floor((ser.x - raio) / QUADRANTE));
  const qx2 = Math.min(QW - 1, Math.floor((ser.x + raio) / QUADRANTE));
  const qy1 = Math.max(0, Math.floor((ser.y - raio) / QUADRANTE));
  const qy2 = Math.min(QH - 1, Math.floor((ser.y + raio) / QUADRANTE));
  for (let qy = qy1; qy <= qy2; qy++) {
    for (let qx = qx1; qx <= qx2; qx++) {
      for (const outro of quadrantes[qy * QW + qx]) {
        if (outro.tipo === "barco" || !inimigos(ser, outro)) continue;
        const d = Math.abs(outro.x - ser.x) + Math.abs(outro.y - ser.y);
        if (d < menor) { menor = d; melhor = outro; }
      }
    }
  }
  return melhor;
}

function atacar(ser, alvo) {
  ser.ataque = 4;
  let forca = ser.forca;
  if (ser.tipo === "pessoa" && ser.reino >= 0) forca *= 1 + reinos[ser.reino].era * 0.35;
  alvo.vida -= forca * (0.5 + Math.random());
}

// ---------------- CÉREBRO DE CADA SER ----------------
function pensarPessoa(s) {
  const vila = s.vila >= 0 ? vilas[s.vila] : null;
  if (vila && !vila.viva) s.vila = -1;

  // a cada tanto tempo olha em volta procurando perigo
  if ((tick + s.id) % 10 === 0) {
    const inimigo = acharInimigo(s, 8);
    if (inimigo) { s.tarefa = "lutar"; s.alvo = inimigo; }
  }

  if (s.tarefa === "lutar") {
    const alvo = s.alvo;
    if (!alvo || alvo.vida <= 0) { s.tarefa = ""; s.alvo = null; return; }
    const d = Math.hypot(alvo.x - s.x, alvo.y - s.y);
    if (d > 14) { s.tarefa = ""; s.alvo = null; return; }
    if (d < 1.3) { if (tick % 4 === 0) atacar(s, alvo); }
    else andar(s, alvo.x, alvo.y, 0.12);
    return;
  }

  if (s.tarefa === "colonizar") {
    const destino = s.alvo;
    if (!destino) { s.tarefa = ""; return; }
    if (andar(s, destino.x, destino.y, 0.12) || !s.alvo) {
      const nova = fundarVila(s.x, s.y, s.raca, s.reino);
      if (nova) {
        seres.forEach(function (o) {
          if (o.tarefa === "colonizar" && o.alvo && o.reino === s.reino && Math.hypot(o.alvo.x - destino.x, o.alvo.y - destino.y) < 2) {
            o.tarefa = ""; o.vila = nova.id; o.reino = nova.reino; o.alvo = null;
          }
        });
        s.vila = nova.id;
        s.reino = nova.reino;
      }
      s.tarefa = "";
      s.alvo = null;
    }
    return;
  }

  // sem vila: tenta fundar uma
  if (s.vila < 0) {
    s.tarefa = "";
    if (Math.random() < 0.02) {
      const perto = vilas.find(function (v) {
        const mesmoPovo = s.reino >= 0 ? v.reino === s.reino : v.raca === s.raca;
        return v.viva && mesmoPovo && Math.hypot(v.x - s.x, v.y - s.y) < 14;
      });
      if (perto) { s.vila = perto.id; s.reino = perto.reino; return; }
      const nova = fundarVila(s.x, s.y, s.raca, s.reino);
      if (nova) { s.vila = nova.id; s.reino = nova.reino; return; }
    }
    if (!s.alvo || andar(s, s.alvo.x, s.alvo.y, 0.1)) s.alvo = lugarAleatorioPerto(s, 8);
    return;
  }

  // em guerra: alguns vão invadir a vila inimiga mais perto
  if (s.tarefa === "" && reinos[s.reino] && reinos[s.reino].guerras.length > 0 && Math.random() < 0.004) {
    let alvoVila = null;
    let menor = 45;
    vilas.forEach(function (v) {
      if (v.viva && emGuerra(s.reino, v.reino)) {
        const d = Math.hypot(v.x - s.x, v.y - s.y);
        if (d < menor && ilha[idx(v.x, v.y)] === ilha[idx(Math.floor(s.x), Math.floor(s.y))]) { menor = d; alvoVila = v; }
      }
    });
    if (alvoVila) { s.tarefa = "invadir"; s.alvo = { x: alvoVila.x, y: alvoVila.y, vila: alvoVila.id }; }
  }

  if (s.tarefa === "invadir") {
    if (!s.alvo || !vilas[s.alvo.vila]) { s.tarefa = ""; s.alvo = null; return; }
    const v = vilas[s.alvo.vila];
    if (!v.viva || !emGuerra(s.reino, v.reino)) { s.tarefa = ""; s.alvo = null; return; }
    if (andar(s, v.x, v.y, 0.12) || Math.hypot(v.x - s.x, v.y - s.y) < 2) {
      // estraga construções em volta
      if (tick % 6 === 0) {
        const x = v.x + Math.floor(Math.random() * 3) - 1;
        const y = v.y + Math.floor(Math.random() * 3) - 1;
        const i = idx(x, y);
        if (construcao[i] && dono[i] === v.id) {
          if (construcao[i] === 2) {
            const defensores = seres.some(function (o) {
              return o.tipo === "pessoa" && o.reino === v.reino && Math.hypot(o.x - v.x, o.y - v.y) < 4;
            });
            if (!defensores) { conquistar(v, s.reino); s.tarefa = ""; s.alvo = null; return; }
          } else if (construcaoVida[i] > 10) {
            construcaoVida[i] -= 10;
          } else {
            destruirConstrucao(x, y);
          }
        }
      }
    }
    return;
  }

  // trabalho do dia a dia
  if (!s.alvo) {
    const sorteio = Math.random();
    if (sorteio < 0.6) {
      s.tarefa = "coletar";
      s.alvo = lugarDaVila(vila, function (t) {
        return t === GRAMA || t === FLORESTA || (s.raca === "anao" && t === MONTANHA);
      });
    } else if (sorteio < 0.8 && vila.madeira >= 3) {
      s.tarefa = "construir";
      s.alvo = { x: vila.x + Math.random() * 2 - 1, y: vila.y + Math.random() * 2 - 1 };
    } else {
      s.tarefa = "passear";
      s.alvo = lugarDaVila(vila, function (t) { return eTerra(t); });
    }
    if (!s.alvo) s.alvo = { x: vila.x, y: vila.y };
  }
  if (andar(s, s.alvo.x, s.alvo.y, 0.1)) {
    const x = Math.floor(s.x);
    const y = Math.floor(s.y);
    const t = terreno[idx(x, y)];
    if (s.tarefa === "coletar") {
      vila.comida += t === FLORESTA ? 1.2 : 1.5;
      if (t === FLORESTA) {
        vila.madeira += 1;
        // elfos não cortam árvores
        if (s.raca !== "elfo" && Math.random() < 0.1) mudarTerreno(x, y, GRAMA);
      } else if (t === MONTANHA) {
        vila.madeira += 1.5; // pedra dos anões
      } else if (Math.random() < 0.3) {
        vila.madeira += 0.5;
      }
    }
    if (s.tarefa === "construir" && vila.madeira >= 3) {
      if (construirCasa(vila)) vila.madeira -= 3;
    }
    s.tarefa = "";
    s.alvo = null;
  }
}

function lugarDaVila(vila, condicao) {
  for (let k = 0; k < 12; k++) {
    const x = vila.x + Math.floor(Math.random() * (vila.raio * 2 + 1)) - vila.raio;
    const y = vila.y + Math.floor(Math.random() * (vila.raio * 2 + 1)) - vila.raio;
    if (!dentro(x, y)) continue;
    const i = idx(x, y);
    if (dono[i] === vila.id && condicao(terreno[i])) return { x: x + 0.5, y: y + 0.5 };
  }
  return null;
}

function conquistar(vila, reinoId) {
  const antigo = vila.reino;
  vila.reino = reinoId;
  vila.lealdade = 40;
  seres.forEach(function (o) { if (o.vila === vila.id) { o.vila = -1; } });
  territorioMudou = true;
  avisar("🚩 " + reinos[reinoId].nome + " conquistou a vila " + vila.nome, reinos[reinoId].cor);
  verificarReino(antigo);
}

function pensarOvelha(s) {
  if (!s.alvo || andar(s, s.alvo.x, s.alvo.y, 0.05)) s.alvo = lugarAleatorioPerto(s, 5);
  if (tick % 150 === s.id % 150 && Math.random() < 0.25 && contar("ovelha") < 150) {
    criarSer("ovelha", s.x, s.y);
  }
}

function pensarLobo(s) {
  s.fome++;
  if (s.fome > 900) { s.vida = 0; return; }
  if ((tick + s.id) % 15 === 0 && (!s.alvo || !s.alvo.vida)) {
    const presa = acharInimigo(s, 12);
    s.alvo = presa;
  }
  if (s.alvo && s.alvo.vida !== undefined) {
    if (s.alvo.vida <= 0) {
      s.alvo = null;
      return;
    }
    const d = Math.hypot(s.alvo.x - s.x, s.alvo.y - s.y);
    if (d < 1.1) {
      if (tick % 5 === 0) {
        atacar(s, s.alvo);
        if (s.alvo.vida <= 0) {
          s.fome = 0;
          if (Math.random() < 0.3 && contar("lobo") < 40) criarSer("lobo", s.x, s.y);
        }
      }
    } else {
      andar(s, s.alvo.x, s.alvo.y, 0.13);
    }
    return;
  }
  if (!s.alvo || andar(s, s.alvo.x, s.alvo.y, 0.07)) s.alvo = lugarAleatorioPerto(s, 8);
}

function pensarDragao(s) {
  // escolhe a vila mais perto como alvo
  if (tick % 60 === s.id % 60 || !s.alvo) {
    let melhor = null;
    let menor = Infinity;
    vilas.forEach(function (v) {
      if (!v.viva) return;
      const d = Math.hypot(v.x - s.x, v.y - s.y);
      if (d < menor) { menor = d; melhor = v; }
    });
    s.alvo = melhor ? { x: melhor.x + Math.random() * 6 - 3, y: melhor.y + Math.random() * 6 - 3 }
      : { x: Math.random() * W, y: Math.random() * H };
  }
  andar(s, s.alvo.x, s.alvo.y, 0.22);
  // cospe fogo quando está sobre uma vila
  if (tick % 8 === 0 && dono[idx(Math.floor(s.x), Math.floor(s.y))] >= 0) {
    for (let k = 0; k < 3; k++) acenderFogo(Math.floor(s.x + Math.random() * 6 - 3), Math.floor(s.y + Math.random() * 6 - 3));
    s.cuspindo = 6;
  }
  if (tick % 5 === 0) {
    const vitima = acharInimigo(s, 2);
    if (vitima) atacar(s, vitima);
  }
}

function pensarDemonio(s) {
  if (tick % 80 === s.id % 80 || !s.alvo) {
    let melhor = null;
    let menor = Infinity;
    vilas.forEach(function (v) {
      if (!v.viva) return;
      const d = Math.hypot(v.x - s.x, v.y - s.y);
      if (d < menor) { menor = d; melhor = v; }
    });
    s.alvo = melhor ? { x: melhor.x, y: melhor.y } : lugarAleatorioPerto(s, 20);
  }
  if (s.alvo) andar(s, s.alvo.x, s.alvo.y, 0.07);
  // pisoteia tudo em volta
  if (tick % 12 === 0) {
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const x = Math.floor(s.x) + dx;
        const y = Math.floor(s.y) + dy;
        if (dentro(x, y) && construcao[idx(x, y)]) destruirConstrucao(x, y);
      }
    }
    seres.forEach(function (o) {
      if (inimigos(s, o) && Math.hypot(o.x - s.x, o.y - s.y) < 2) atacar(s, o);
    });
    if (Math.random() < 0.3) acenderFogo(Math.floor(s.x), Math.floor(s.y));
  }
}

function pensarBarco(s) {
  if (!s.alvo) { s.vida = 0; return; }
  const chegou = andar(s, s.alvo.x, s.alvo.y, 0.12);
  // encostou em terra livre?
  const x = Math.floor(s.x);
  const y = Math.floor(s.y);
  const vizinhos = [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]];
  for (const v of vizinhos) {
    if (!dentro(v[0], v[1])) continue;
    const i = idx(v[0], v[1]);
    if (podeConstruir(terreno[i]) && dono[i] === -1) {
      desembarcar(s, v[0], v[1]);
      return;
    }
  }
  if (chegou) desembarcar(s, s.alvo.x, s.alvo.y);
}

function desembarcar(barco, x, y) {
  const c = barco.carga;
  barco.vida = 0;
  if (!c) return;
  const reino = c.reino >= 0 && reinos[c.reino].vivo ? c.reino : -1;
  for (let i = 0; i < c.quantos; i++) {
    const p = criarSer("pessoa", x + 0.5, y + 0.5, c.raca, reino, -1);
    p.alvo = null;
  }
  avisar("⛵ Um barco chegou em terra nova!", "#9fe0ff");
  ganharConquista("navegantes");
}

function contar(tipo) {
  let n = 0;
  for (const s of seres) if (s.tipo === tipo) n++;
  return n;
}

// ---------------- PASSO DA SIMULAÇÃO ----------------
function passo() {
  tick++;
  montarQuadrantes();
  for (let k = 0; k < seres.length; k++) {
    const s = seres[k];
    if (s.vida <= 0) continue;
    s.idade++;
    if (s.ataque > 0) s.ataque--;
    if (s.cuspindo > 0) s.cuspindo--;
    if (s.idade > s.idadeMax) { s.vida = 0; continue; }

    const i = idx(Math.floor(s.x), Math.floor(s.y));
    // fogo e lava machucam
    if (s.tipo !== "dragao" && (fogo[i] > 0 || terreno[i] === LAVA)) s.vida -= s.tipo === "demonio" ? 0 : 2;
    // afogar
    if (eAgua(terreno[i]) && (s.tipo === "pessoa" || s.tipo === "ovelha" || s.tipo === "lobo")) s.vida -= 3;
    // praga
    if (s.infectado > 0) {
      s.infectado--;
      s.vida -= 0.06;
      if (s.infectado === 0) s.imune = true;
      if (tick % 10 === 0) {
        const qx = Math.min(QW - 1, Math.max(0, Math.floor(s.x / QUADRANTE)));
        const qy = Math.min(QH - 1, Math.max(0, Math.floor(s.y / QUADRANTE)));
        for (const o of quadrantes[qy * QW + qx]) {
          if (o.tipo === "pessoa" && !o.imune && o.infectado === 0 && Math.abs(o.x - s.x) < 1.5 && Math.abs(o.y - s.y) < 1.5 && Math.random() < 0.3) {
            o.infectado = 500;
          }
        }
      }
    }

    if (s.tipo === "pessoa") pensarPessoa(s);
    else if (s.tipo === "ovelha") pensarOvelha(s);
    else if (s.tipo === "lobo") pensarLobo(s);
    else if (s.tipo === "dragao") pensarDragao(s);
    else if (s.tipo === "demonio") pensarDemonio(s);
    else if (s.tipo === "barco") pensarBarco(s);
  }
  // quem morreu sai da lista
  const vivos = [];
  for (const s of seres) {
    if (s.vida > 0) vivos.push(s);
    else if (s.tipo === "dragao" || s.tipo === "demonio") {
      avisar("🗡 O " + (s.tipo === "dragao" ? "Dragão" : "Demônio") + " foi derrotado!", "#ffd23a");
      if (s.tipo === "dragao" && s.idade > 30) ganharConquista("dragao");
    }
  }
  seres = vivos;

  atualizarFogo();
  atualizarLava();
  if (tick % 5 === 0) natureza();
  if (tick % 20 === 0) atualizarVilas();
  if (tick % 120 === 0) diplomacia();
  if (ilhasMudaram && tick % 30 === 0) calcularIlhas();
  if (tremor > 0) tremor--;
  meteoros.forEach(function (m) {
    m.t--;
    if (m.t === 0) explodirMeteoro(m.x, m.y);
  });
  meteoros = meteoros.filter(function (m) { return m.t > 0; });
}

// ---------------- PODERES ----------------
let tremor = 0;
let meteoros = [];
let raios = [];

function pincel(cx, cy, raio, funcao) {
  for (let dy = -raio; dy <= raio; dy++) {
    for (let dx = -raio; dx <= raio; dx++) {
      if (dx * dx + dy * dy > raio * raio + 1) continue;
      const x = cx + dx;
      const y = cy + dy;
      if (dentro(x, y)) funcao(x, y);
    }
  }
}

function matarEm(cx, cy, raio) {
  seres.forEach(function (s) {
    if (Math.hypot(s.x - cx, s.y - cy) <= raio && s.tipo !== "dragao" && s.tipo !== "demonio") s.vida = 0;
    else if (Math.hypot(s.x - cx, s.y - cy) <= raio) s.vida -= 150;
  });
}

function explodirMeteoro(cx, cy) {
  tremor = 25;
  pincel(cx, cy, 5, function (x, y) {
    const d = Math.hypot(x - cx, y - cy);
    if (construcao[idx(x, y)]) destruirConstrucao(x, y);
    if (d < 1.5) colocarLava(x, y, 150);
    else if (d < 3.5) mudarTerreno(x, y, eAgua(terreno[idx(x, y)]) ? AGUA : CINZA);
    else if (Math.random() < 0.5) acenderFogo(x, y);
  });
  matarEm(cx, cy, 4.5);
  explosoes.push({ x: cx + 0.5, y: cy + 0.5, t: 0 });
  avisar("☄ Um meteoro caiu!", "#ff8a6a");
}

function terremoto(cx, cy) {
  tremor = 70;
  pincel(cx, cy, 22, function (x, y) {
    if (construcao[idx(x, y)] && Math.random() < 0.35) destruirConstrucao(x, y);
  });
  // abre uma rachadura que vira água
  for (let r = 0; r < 2; r++) {
    let x = cx;
    let y = cy;
    let ang = Math.random() * Math.PI * 2;
    for (let k = 0; k < 30; k++) {
      ang += Math.random() - 0.5;
      x += Math.cos(ang);
      y += Math.sin(ang);
      const tx = Math.round(x);
      const ty = Math.round(y);
      if (dentro(tx, ty) && eTerra(terreno[idx(tx, ty)])) mudarTerreno(tx, ty, AGUA);
    }
  }
  avisar("🌋 Terremoto!", "#ff8a6a");
}

function vulcao(cx, cy) {
  pincel(cx, cy, 4, function (x, y) {
    if (Math.hypot(x - cx, y - cy) > 1.5) mudarTerreno(x, y, MONTANHA);
  });
  pincel(cx, cy, 1, function (x, y) { colocarLava(x, y, 400); });
  tremor = 30;
  avisar("🌋 Um vulcão entrou em erupção!", "#ff8a6a");
}

const FERRAMENTAS = {
  TERRA: [
    { nome: "Terra", icone: "🟩" }, { nome: "Água", icone: "🟦" },
    { nome: "Montanha", icone: "⛰" }, { nome: "Floresta", icone: "🌲" }, { nome: "Areia", icone: "🟨" }
  ],
  VIDA: [
    { nome: "Humano", icone: "🧑" }, { nome: "Orc", icone: "👹" }, { nome: "Elfo", icone: "🧝" },
    { nome: "Anão", icone: "⛏" }, { nome: "Ovelha", icone: "🐑" }, { nome: "Lobo", icone: "🐺" }
  ],
  CHEFÃO: [
    { nome: "Dragão", icone: "🐉" }, { nome: "Demônio", icone: "😈" }
  ],
  DESASTRE: [
    { nome: "Meteoro", icone: "☄" }, { nome: "Raio", icone: "⚡" }, { nome: "Fogo", icone: "🔥" },
    { nome: "Vulcão", icone: "🌋" }, { nome: "Terremoto", icone: "💥" }, { nome: "Praga", icone: "🦠" },
    { nome: "Chuva", icone: "🌧" }
  ],
  OLHAR: [
    { nome: "Ver vila", icone: "🔍" }, { nome: "Guerra", icone: "⚔" }, { nome: "Paz", icone: "🕊" },
    { nome: "Aliança", icone: "🤝" }, { nome: "Rebelião", icone: "🔥" }
  ]
};
const ABAS = ["TERRA", "VIDA", "CHEFÃO", "DESASTRE", "OLHAR"];

let aba = "VIDA";
let ferramenta = "Humano";
let infoVila = null;
let infoTempo = 0;
let escolhaGuerra = null; // primeiro reino escolhido para a guerra

// Usa a ferramenta escolhida num lugar do mapa. "primeiro" = clique novo (não arrastando)
function usarFerramenta(x, y, primeiro) {
  if (!dentro(x, y)) return;
  if (primeiro && ["Meteoro", "Vulcão", "Terremoto"].indexOf(ferramenta) !== -1) {
    if (desastresUsados.indexOf(ferramenta) === -1) desastresUsados.push(ferramenta);
    if (desastresUsados.length === 3) ganharConquista("apocalipse");
  }
  const i = idx(x, y);
  const t = terreno[i];
  switch (ferramenta) {
    case "Terra": pincel(x, y, 2, function (a, b) { mudarTerreno(a, b, GRAMA); }); break;
    case "Água": pincel(x, y, 2, function (a, b) { mudarTerreno(a, b, Math.hypot(a - x, b - y) < 1.5 ? AGUA_FUNDA : AGUA); }); break;
    case "Montanha": pincel(x, y, 2, function (a, b) { mudarTerreno(a, b, Math.hypot(a - x, b - y) < 1 ? NEVE : MONTANHA); }); break;
    case "Floresta": pincel(x, y, 2, function (a, b) { if (eTerra(terreno[idx(a, b)])) mudarTerreno(a, b, FLORESTA); }); break;
    case "Areia": pincel(x, y, 2, function (a, b) { mudarTerreno(a, b, AREIA); }); break;
    case "Humano": case "Orc": case "Elfo": case "Anão":
      if (eTerra(t) && (primeiro || tick % 3 === 0)) {
        const raca = { "Humano": "humano", "Orc": "orc", "Elfo": "elfo", "Anão": "anao" }[ferramenta];
        // perto de uma vila da mesma raça entra nela
        const v = vilas.find(function (v) { return v.viva && v.raca === raca && Math.hypot(v.x - x, v.y - y) < 10; });
        criarSer("pessoa", x + 0.5, y + 0.5, raca, v ? v.reino : -1, v ? v.id : -1);
      }
      break;
    case "Ovelha": if (eTerra(t) && (primeiro || tick % 3 === 0)) criarSer("ovelha", x + 0.5, y + 0.5); break;
    case "Lobo": if (eTerra(t) && (primeiro || tick % 3 === 0)) criarSer("lobo", x + 0.5, y + 0.5); break;
    case "Dragão":
      if (primeiro) { criarSer("dragao", x + 0.5, y + 0.5); avisar("🐉 Um Dragão apareceu!", "#ff6a4a"); }
      break;
    case "Demônio":
      if (primeiro) { criarSer("demonio", x + 0.5, y + 0.5); avisar("😈 Um Demônio surgiu das profundezas!", "#ff6a4a"); }
      break;
    case "Meteoro": if (primeiro) meteoros.push({ x: x, y: y, t: 20 }); break;
    case "Raio":
      if (primeiro || tick % 4 === 0) {
        raios.push({ x: x, y: y, t: 6 });
        matarEm(x + 0.5, y + 0.5, 1.2);
        if (construcao[i]) destruirConstrucao(x, y);
        acenderFogo(x, y);
      }
      break;
    case "Fogo": acenderFogo(x, y); acenderFogo(x + 1, y); acenderFogo(x, y + 1); break;
    case "Vulcão": if (primeiro) vulcao(x, y); break;
    case "Terremoto": if (primeiro) terremoto(x, y); break;
    case "Praga":
      seres.forEach(function (s) {
        if (s.tipo === "pessoa" && !s.imune && Math.hypot(s.x - x, s.y - y) < 3) s.infectado = 500;
      });
      if (primeiro) avisar("🦠 Uma praga começou a se espalhar", "#9fe08a");
      break;
    case "Chuva":
      pincel(x, y, 6, function (a, b) {
        const j = idx(a, b);
        fogo[j] = 0;
        if (terreno[j] === LAVA) mudarTerreno(a, b, MONTANHA);
        if (terreno[j] === CINZA && Math.random() < 0.3) mudarTerreno(a, b, GRAMA);
      });
      chuva.push({ x: x, y: y, t: 20 });
      break;
    case "Ver vila":
      if (primeiro && dono[i] >= 0) { infoVila = vilas[dono[i]]; infoTempo = 400; }
      break;
    case "Rebelião":
      if (primeiro && dono[i] >= 0) {
        const v = vilas[dono[i]];
        const suas = vilas.filter(function (o) { return o.viva && o.reino === v.reino; });
        if (suas.length >= 2 && reinos[v.reino].capital !== v.id) rebelar(v, reinos[v.reino]);
        else avisar("A capital não pode se rebelar contra ela mesma", "#aaa");
      }
      break;
    case "Paz":
    case "Guerra":
    case "Aliança":
      if (primeiro && dono[i] >= 0) {
        const reino = vilas[dono[i]].reino;
        if (escolhaGuerra !== null && !reinos[escolhaGuerra].vivo) escolhaGuerra = null;
        if (escolhaGuerra === null) {
          escolhaGuerra = reino;
          avisar("Agora clique em outro reino", "#ffd23a");
        } else {
          if (escolhaGuerra !== reino) {
            if (ferramenta === "Guerra") declararGuerra(escolhaGuerra, reino);
            else if (ferramenta === "Aliança") fazerAlianca(escolhaGuerra, reino);
            else if (emGuerra(escolhaGuerra, reino)) fazerPaz(escolhaGuerra, reino);
          }
          escolhaGuerra = null;
        }
      }
      break;
  }
}

let chuva = [];

// ---------------- DESENHO ----------------
// O mundo é desenhado com 8 pixels de arte por quadradinho (T = 8)
// e mostrado por uma câmera que pode dar zoom e andar pelo mapa.
const MUNDO_L = W * T;
const MUNDO_A = H * T;
const ZOOMS = [LARGURA / MUNDO_L, 1.25, 2.5];
const camera = { x: 0, y: 0, nivel: 0, zoom: ZOOMS[0] };

function limitarCamera() {
  camera.zoom = ZOOMS[camera.nivel];
  const visivelL = LARGURA / camera.zoom;
  const visivelA = ALTURA_MAPA / camera.zoom;
  camera.x = Math.max(0, Math.min(MUNDO_L - visivelL, camera.x));
  camera.y = Math.max(0, Math.min(MUNDO_A - visivelA, camera.y));
}

// muda o zoom mantendo o ponto (sx, sy) da tela no mesmo lugar
function mudarZoom(passo, sx, sy) {
  const novo = Math.max(0, Math.min(ZOOMS.length - 1, camera.nivel + passo));
  if (novo === camera.nivel) return;
  const mundoX = camera.x + sx / camera.zoom;
  const mundoY = camera.y + sy / camera.zoom;
  camera.nivel = novo;
  camera.zoom = ZOOMS[novo];
  camera.x = mundoX - sx / camera.zoom;
  camera.y = mundoY - sy / camera.zoom;
  limitarCamera();
}

function telaParaTile(sx, sy) {
  return [Math.floor((camera.x + sx / camera.zoom) / T), Math.floor((camera.y + sy / camera.zoom) / T)];
}

function mundoParaTela(mx, my) {
  return [(mx - camera.x) * camera.zoom, (my - camera.y) * camera.zoom];
}

// número "aleatório" fixo para cada quadradinho (o mesmo lugar sempre desenha igual)
function sorteFixa(x, y, k) {
  let n = (x * 73856093) ^ (y * 19349663) ^ (k * 83492791);
  n = (n ^ (n >>> 13)) * 1274126177;
  return ((n ^ (n >>> 16)) >>> 0) % 1000 / 1000;
}

// ---------- terreno pixel a pixel ----------
const fundoTerreno = document.createElement("canvas");
fundoTerreno.width = MUNDO_L;
fundoTerreno.height = MUNDO_A;
const ctxTerreno = fundoTerreno.getContext("2d");
const pixels = ctxTerreno.createImageData(MUNDO_L, MUNDO_A);
let sujos = []; // quadradinhos que mudaram e precisam ser redesenhados

function pintar(px, py, cor, luz) {
  if (px < 0 || py < 0 || px >= MUNDO_L || py >= MUNDO_A) return;
  const p = (py * MUNDO_L + px) * 4;
  const l = luz === undefined ? 1 : luz;
  pixels.data[p] = Math.min(255, cor[0] * l);
  pixels.data[p + 1] = Math.min(255, cor[1] * l);
  pixels.data[p + 2] = Math.min(255, cor[2] * l);
  pixels.data[p + 3] = 255;
}

function terrenoEm(x, y) {
  if (!dentro(x, y)) return AGUA_FUNDA;
  return terreno[idx(x, y)];
}

// distância até a terra mais perto (para a água clarear perto da costa)
function pertoDaTerra(x, y) {
  for (let r = 1; r <= 3; r++) {
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        if (Math.abs(dx) !== r && Math.abs(dy) !== r) continue;
        if (eTerra(terrenoEm(x + dx, y + dy))) return r;
      }
    }
  }
  return 4;
}

const COR = {
  fundo: [38, 92, 180], medio: [52, 122, 214], raso: [84, 160, 236], costa: [120, 196, 246],
  areia: [232, 214, 150], areiaEscura: [214, 192, 128],
  grama: [112, 178, 62], gramaClara: [138, 200, 76], gramaEscura: [88, 150, 52],
  copaEscura: [34, 96, 44], copa: [52, 128, 52], copaClara: [96, 170, 70], tronco: [110, 74, 44],
  pinho: [36, 88, 74], pinhoClaro: [56, 120, 92],
  pedra: [118, 112, 106], pedraClara: [150, 144, 136], pedraEscura: [84, 80, 76],
  neve: [236, 242, 248], neveSombra: [200, 212, 226],
  lava: [236, 96, 24], lavaClara: [255, 200, 60],
  cinza: [74, 70, 66], cinzaEscura: [54, 50, 48],
  flor1: [255, 110, 140], flor2: [255, 236, 110], flor3: [255, 255, 255]
};

function desenharTile(x, y) {
  const t = terreno[idx(x, y)];
  const X = x * T;
  const Y = y * T;
  const luzTile = 1 + sombra[idx(x, y)] * 0.6;
  const distanciaTerra = eAgua(t) ? pertoDaTerra(x, y) : 0; // calcula uma vez só por quadradinho
  for (let py = 0; py < T; py++) {
    for (let px = 0; px < T; px++) {
      const xadrez = (px + py) % 2 === 0 ? 1.03 : 0.97; // textura em xadrez bem fraca
      let cor;
      if (eAgua(t)) {
        const d = distanciaTerra;
        cor = d === 1 ? COR.costa : d === 2 ? COR.raso : (t === AGUA || d === 3) ? COR.medio : COR.fundo;
        // brilho de ondinhas
        if (sorteFixa(X + px, Y + py, 1) < 0.015) cor = COR.costa;
      } else if (t === AREIA) {
        cor = sorteFixa(X + px, Y + py, 2) < 0.1 ? COR.areiaEscura : COR.areia;
      } else if (t === GRAMA || t === FLORESTA) {
        cor = sombra[idx(x, y)] > 0.02 ? COR.gramaClara : COR.grama;
        if (t === FLORESTA) cor = COR.gramaEscura;
      } else if (t === MONTANHA) {
        cor = COR.pedra;
        if (terrenoEm(x, y - 1) !== MONTANHA && terrenoEm(x, y - 1) !== NEVE && py < 2) cor = COR.pedraClara;
        if (terrenoEm(x, y + 1) !== MONTANHA && terrenoEm(x, y + 1) !== NEVE && py > 5) cor = COR.pedraEscura;
        if (sorteFixa(X + px, Y + py, 3) < 0.08) cor = COR.pedraEscura;
      } else if (t === NEVE) {
        cor = sorteFixa(X + px, Y + py, 4) < 0.12 ? COR.neveSombra : COR.neve;
      } else if (t === LAVA) {
        cor = sorteFixa(X + px, Y + py, 5) < 0.25 ? COR.lavaClara : COR.lava;
      } else {
        cor = sorteFixa(X + px, Y + py, 6) < 0.2 ? COR.cinzaEscura : COR.cinza;
      }
      pintar(X + px, Y + py, cor, luzTile * xadrez);
    }
  }
  // terra encostada na água ganha uma beirada de areia clara
  if (t === GRAMA || t === FLORESTA) {
    if (eAgua(terrenoEm(x, y - 1))) for (let i = 0; i < T; i++) pintar(X + i, Y, COR.areia);
    if (eAgua(terrenoEm(x, y + 1))) for (let i = 0; i < T; i++) pintar(X + i, Y + T - 1, COR.areia);
    if (eAgua(terrenoEm(x - 1, y))) for (let i = 0; i < T; i++) pintar(X, Y + i, COR.areia);
    if (eAgua(terrenoEm(x + 1, y))) for (let i = 0; i < T; i++) pintar(X + T - 1, Y + i, COR.areia);
  }
  // detalhes da grama: tufos e florzinhas
  if (t === GRAMA) {
    if (sorteFixa(x, y, 7) < 0.35) {
      const fx = X + 1 + Math.floor(sorteFixa(x, y, 8) * 6);
      const fy = Y + 2 + Math.floor(sorteFixa(x, y, 9) * 5);
      pintar(fx, fy, COR.gramaEscura);
      pintar(fx + 1, fy - 1, COR.gramaEscura);
    }
    if (sorteFixa(x, y, 10) < 0.08) {
      const flor = [COR.flor1, COR.flor2, COR.flor3][Math.floor(sorteFixa(x, y, 11) * 3)];
      pintar(X + 2 + Math.floor(sorteFixa(x, y, 12) * 4), Y + 2 + Math.floor(sorteFixa(x, y, 13) * 4), flor);
    }
  }
  if (t === FLORESTA) desenharArvore(x, y, X, Y);
  if (t === AREIA && sorteFixa(x, y, 14) < 0.05 && eAgua(terrenoEm(x, y + 1)) === false) desenharPalmeira(X, Y);
  if (t === MONTANHA && sorteFixa(x, y, 15) < 0.12) {
    // pedrinha
    pintar(X + 3, Y + 4, COR.pedraClara); pintar(X + 4, Y + 4, COR.pedraClara);
    pintar(X + 3, Y + 5, COR.pedraEscura); pintar(X + 4, Y + 5, COR.pedraEscura);
  }
}

function desenharArvore(x, y, X, Y) {
  const frio = terrenoEm(x, y - 1) === NEVE || terrenoEm(x, y + 1) === MONTANHA || terrenoEm(x, y - 1) === MONTANHA || y < 12;
  // sombra
  pintar(X + 4, Y + 7, COR.copaEscura, 0.6); pintar(X + 5, Y + 7, COR.copaEscura, 0.6);
  if (frio || sorteFixa(x, y, 16) < 0.2) {
    // pinheiro
    pintar(X + 3, Y + 6, COR.tronco); pintar(X + 4, Y + 6, COR.tronco);
    const camadas = [[3, 0, 2], [2, 1, 4], [2, 2, 4], [1, 3, 6], [1, 4, 6], [0, 5, 8]];
    for (const c of camadas) {
      for (let i = 0; i < c[2]; i++) pintar(X + c[0] + i, Y + c[1], i < c[2] / 2 ? COR.pinhoClaro : COR.pinho);
    }
  } else {
    // árvore redonda
    pintar(X + 3, Y + 6, COR.tronco); pintar(X + 4, Y + 6, COR.tronco); pintar(X + 4, Y + 7, COR.tronco);
    const copa = ["..####..", ".######.", "########", "########", ".######.", "..####.."];
    const outono = sorteFixa(x, y, 17) < 0.12;
    copa.forEach(function (linha, j) {
      for (let i = 0; i < 8; i++) {
        if (linha[i] !== "#") continue;
        let cor = COR.copa;
        if (i + j < 5) cor = COR.copaClara;
        if (i + j > 9 || j === 5) cor = COR.copaEscura;
        if (outono) cor = [cor[0] + 90, cor[1] + 30, cor[2] - 10];
        pintar(X + i, Y + j, cor);
      }
    });
  }
}

function desenharPalmeira(X, Y) {
  for (let j = 2; j < 8; j++) pintar(X + 4 - Math.floor(j / 4), Y + j, COR.tronco);
  const folhas = [[1, 1], [2, 0], [3, 1], [4, 1], [5, 0], [6, 1], [2, 2], [6, 2], [1, 3], [7, 3]];
  folhas.forEach(function (f) { pintar(X + f[0], Y + f[1], COR.copa); });
}

function redesenharTerreno() {
  if (terrenoMudou) {
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) desenharTile(x, y);
    ctxTerreno.putImageData(pixels, 0, 0);
    terrenoMudou = false;
    sujos = [];
    return;
  }
  if (sujos.length === 0) return;
  // redesenha só o que mudou (e os vizinhos, por causa da costa)
  let x1 = W, y1 = H, x2 = 0, y2 = 0;
  const feitos = {};
  for (const i of sujos) {
    const cx = i % W;
    const cy = Math.floor(i / W);
    for (let dy = -3; dy <= 3; dy++) {
      for (let dx = -3; dx <= 3; dx++) {
        const x = cx + dx;
        const y = cy + dy;
        if (!dentro(x, y) || feitos[idx(x, y)]) continue;
        feitos[idx(x, y)] = true;
        desenharTile(x, y);
        x1 = Math.min(x1, x); y1 = Math.min(y1, y); x2 = Math.max(x2, x); y2 = Math.max(y2, y);
      }
    }
  }
  ctxTerreno.putImageData(pixels, 0, 0, x1 * T, y1 * T, (x2 - x1 + 1) * T, (y2 - y1 + 1) * T);
  sujos = [];
}

// ---------- território ----------
const fundoTerritorio = document.createElement("canvas");
fundoTerritorio.width = MUNDO_L;
fundoTerritorio.height = MUNDO_A;
const ctxTerritorio = fundoTerritorio.getContext("2d");

function desenharTerritorio() {
  ctxTerritorio.clearRect(0, 0, MUNDO_L, MUNDO_A);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const v = dono[idx(x, y)];
      if (v < 0 || !vilas[v].viva) continue;
      const reino = vilas[v].reino;
      const cor = reinos[reino].cor;
      ctxTerritorio.globalAlpha = 0.13;
      ctxTerritorio.fillStyle = cor;
      ctxTerritorio.fillRect(x * T, y * T, T, T);
      ctxTerritorio.globalAlpha = 0.85;
      function outro(a, b) {
        if (!dentro(a, b)) return true;
        const o = dono[idx(a, b)];
        return o < 0 || !vilas[o].viva || vilas[o].reino !== reino;
      }
      if (outro(x - 1, y)) ctxTerritorio.fillRect(x * T, y * T, 2, T);
      if (outro(x + 1, y)) ctxTerritorio.fillRect(x * T + T - 2, y * T, 2, T);
      if (outro(x, y - 1)) ctxTerritorio.fillRect(x * T, y * T, T, 2);
      if (outro(x, y + 1)) ctxTerritorio.fillRect(x * T, y * T + T - 2, T, 2);
    }
  }
  ctxTerritorio.globalAlpha = 1;
  territorioMudou = false;
}

// ---------- ajudantes de pixel art ----------
function ret(x, y, l, a, cor) {
  ctx.fillStyle = cor;
  ctx.fillRect(x, y, l, a);
}

function escurecer(cor, f) {
  const n = parseInt(cor.slice(1), 16);
  const r = Math.floor(((n >> 16) & 255) * f);
  const g = Math.floor(((n >> 8) & 255) * f);
  const b = Math.floor((n & 255) * f);
  return "rgb(" + r + "," + g + "," + b + ")";
}

// ---------- construções (cada raça tem seu estilo) ----------
function casaHumano(X, Y, cor) {
  const esc = escurecer(cor, 0.65);
  ret(X + 7, Y + 2, 1, 6, "rgba(0,0,0,0.25)");
  ret(X + 3, Y - 3, 2, 1, cor);
  ret(X + 2, Y - 2, 4, 1, cor);
  ret(X + 1, Y - 1, 6, 1, cor);
  ret(X, Y, 8, 2, cor);
  ret(X + 4, Y - 2, 2, 1, esc); ret(X + 4, Y - 1, 3, 1, esc); ret(X + 4, Y, 4, 2, esc);
  ret(X + 1, Y + 2, 6, 5, "#ece0c4");
  ret(X + 1, Y + 6, 6, 1, "#bca88a");
  ret(X + 3, Y + 4, 2, 3, "#6a4428");
  ret(X + 5, Y + 3, 1, 1, "#3a3a50");
  ret(X + 5, Y - 3, 1, 2, "#8a8a8a"); // chaminé
}

function casaOrc(X, Y, cor) {
  ret(X + 7, Y + 3, 1, 5, "rgba(0,0,0,0.25)");
  ret(X + 3, Y - 2, 2, 1, "#8a6a4a");
  ret(X + 2, Y - 1, 4, 2, "#7a5a3a");
  ret(X + 1, Y + 1, 6, 2, "#6a4a30");
  ret(X, Y + 3, 8, 4, "#5a3e28");
  ret(X, Y + 3, 8, 1, cor);
  ret(X + 3, Y + 4, 2, 3, "#1a1010");
  ret(X + 2, Y - 3, 1, 2, "#f0ece0"); ret(X + 5, Y - 3, 1, 2, "#f0ece0"); // chifres/ossos
}

function casaElfo(X, Y, cor) {
  ret(X + 7, Y + 3, 1, 5, "rgba(0,0,0,0.25)");
  ret(X + 2, Y + 3, 4, 4, "#e8e0c8");
  ret(X + 3, Y + 4, 2, 3, "#5a4a30");
  ret(X + 1, Y - 2, 6, 1, "#5ab048");
  ret(X, Y - 1, 8, 3, "#4a9a3a");
  ret(X + 1, Y + 2, 6, 1, "#3a7a2e");
  ret(X + 1, Y - 1, 2, 1, "#8ad060");
  ret(X + 5, Y, 1, 1, cor); ret(X + 2, Y + 1, 1, 1, cor);
}

function casaAnao(X, Y, cor) {
  ret(X + 7, Y + 3, 1, 5, "rgba(0,0,0,0.25)");
  ret(X + 2, Y - 1, 4, 1, "#9a9aa4");
  ret(X + 1, Y, 6, 2, "#8a8a94");
  ret(X, Y + 2, 8, 5, "#76767e");
  ret(X + 1, Y, 2, 1, "#b4b4bc");
  ret(X + 3, Y + 3, 2, 4, "#7a4a2a");
  ret(X + 3, Y + 3, 2, 1, "#5a3a1a");
  ret(X + 6, Y - 3, 1, 4, "#4a3a2a"); ret(X + 6, Y - 3, 2, 1, cor);
}

const DESENHO_CASA = { humano: casaHumano, orc: casaOrc, elfo: casaElfo, anao: casaAnao };

function centroVila(X, Y, cor, v) {
  const parede = v.raca === "anao" ? "#80808a" : v.raca === "orc" ? "#5a3e28" : v.raca === "elfo" ? "#e8e0c8" : "#8a5a34";
  const esc = escurecer(cor, 0.65);
  ret(X - 2, Y + 8, 13, 1, "rgba(0,0,0,0.25)");
  // muro quando vira Vila
  if (v.nivel >= 1) {
    ret(X - 4, Y + 8, 17, 2, "#8a8a92");
    ret(X - 4, Y - 1, 2, 10, "#8a8a92");
    ret(X + 11, Y - 1, 2, 10, "#8a8a92");
    ret(X - 4, Y - 2, 2, 1, "#a8a8b0"); ret(X + 11, Y - 2, 2, 1, "#a8a8b0");
  }
  ret(X - 1, Y + 1, 10, 7, parede);
  ret(X - 1, Y + 1, 10, 1, escurecer(parede.length === 7 ? parede : "#8a5a34", 1.2));
  ret(X - 2, Y - 3, 12, 4, cor);
  ret(X + 4, Y - 3, 6, 4, esc);
  ret(X, Y - 5, 8, 2, cor);
  ret(X + 3, Y + 4, 3, 4, "#2a1a10");
  ret(X, Y + 3, 1, 1, "#ffe08a"); ret(X + 7, Y + 3, 1, 1, "#ffe08a");
  // segundo andar quando vira Cidade
  if (v.nivel >= 2) {
    ret(X + 1, Y - 10, 6, 5, parede);
    ret(X, Y - 12, 8, 2, cor);
    ret(X + 3, Y - 8, 2, 2, "#ffe08a");
  }
  // bandeira
  const topo = v.nivel >= 2 ? Y - 18 : Y - 11;
  ret(X + 9, topo, 1, Y - topo - 2, "#4a3a2a");
  ret(X + 10, topo, 4, 3, cor);
  ret(X + 10, topo + 2, 4, 1, esc);
}

function fazenda(X, Y, x, y) {
  ret(X, Y, 8, 8, "#8a5a32");
  ret(X, Y, 8, 1, "#9a6a3a");
  const maduro = sorteFixa(x, y, 20) < 0.5;
  for (let i = 0; i < 4; i++) {
    ret(X + 1 + i * 2, Y + 1, 1, 6, maduro ? "#e0c050" : "#6ab040");
    ret(X + 1 + i * 2, Y + 1, 1, 1, maduro ? "#f0e080" : "#8ad060");
  }
}

function torre(X, Y, cor) {
  ret(X + 6, Y - 4, 1, 12, "rgba(0,0,0,0.25)");
  ret(X + 2, Y - 4, 4, 12, "#9a9aa4");
  ret(X + 2, Y - 4, 1, 12, "#b8b8c0");
  ret(X + 1, Y - 7, 6, 3, cor);
  ret(X + 3, Y - 9, 2, 2, cor);
  ret(X + 3, Y - 1, 2, 2, "#ffd23a");
  ret(X + 3, Y + 4, 2, 4, "#4a3a2a");
}

function desenharConstrucoes(x1, y1, x2, y2) {
  for (let y = y1; y <= y2; y++) {
    for (let x = x1; x <= x2; x++) {
      const i = idx(x, y);
      const tipo = construcao[i];
      if (!tipo) continue;
      const v = vilas[dono[i]];
      const cor = v && v.viva ? reinos[v.reino].cor : "#888888";
      const X = x * T;
      const Y = y * T;
      if (tipo === 1) (DESENHO_CASA[v ? v.raca : "humano"])(X, Y, cor);
      else if (tipo === 2 && v) centroVila(X, Y, cor, v);
      else if (tipo === 3) fazenda(X, Y, x, y);
      else if (tipo === 4) torre(X, Y, cor);
    }
  }
}

function desenharEstradas() {
  ctx.strokeStyle = "#a8875a";
  ctx.lineWidth = 2;
  ctx.setLineDash([3, 1]);
  for (let a = 0; a < vilas.length; a++) {
    const va = vilas[a];
    if (!va.viva) continue;
    for (let b = a + 1; b < vilas.length; b++) {
      const vb = vilas[b];
      if (!vb.viva || vb.reino !== va.reino) continue;
      if (Math.hypot(va.x - vb.x, va.y - vb.y) > 30) continue;
      if (ilha[idx(va.x, va.y)] !== ilha[idx(vb.x, vb.y)]) continue;
      ctx.beginPath();
      ctx.moveTo(va.x * T + 4, va.y * T + 8);
      ctx.lineTo(vb.x * T + 4, vb.y * T + 8);
      ctx.stroke();
    }
  }
  ctx.setLineDash([]);
}

// ---------- seres ----------
function desenharPessoa(s, X, Y) {
  const cor = s.reino >= 0 ? reinos[s.reino].cor : "#cccccc";
  const passo = Math.floor((quadro + s.id * 7) / 8) % 2;
  const pulo = s.ataque > 0 ? -1 : 0;
  ret(X - 1, Y, 3, 1, "rgba(0,0,0,0.3)");
  ret(X - 1, Y - 2 + pulo, 1, 2 - passo, "#3a3040");
  ret(X + 1, Y - 2 + pulo, 1, 1 + passo, "#3a3040");
  ret(X - 1, Y - 4 + pulo, 3, 2, cor);
  ret(X - 1, Y - 6 + pulo, 3, 2, s.infectado > 0 ? "#7ad04a" : RACAS[s.raca].pele);
  if (s.raca === "elfo") ret(X - 2, Y - 6 + pulo, 1, 1, RACAS[s.raca].pele); // orelha
  if (s.raca === "anao") ret(X - 1, Y - 4 + pulo, 3, 1, "#b86a30"); // barba
  if (s.tarefa === "lutar" || s.tarefa === "invadir") {
    const era = s.reino >= 0 ? reinos[s.reino].era : 0;
    ret(X + 2, Y - 6 + pulo, 1, 4, ["#9a7a5a", "#d08a3a", "#e8e8f8"][era]);
  }
  if (s.rei) {
    ret(X - 1, Y - 7 + pulo, 3, 1, "#ffd23a");
    ret(X - 1, Y - 8 + pulo, 1, 1, "#ffd23a");
    ret(X + 1, Y - 8 + pulo, 1, 1, "#ffd23a");
  }
}

function desenharDragao(s, X, Y) {
  const asa = Math.floor(quadro / 8) % 2 === 0;
  ret(X - 8, Y + 6, 16, 3, "rgba(0,0,0,0.25)");
  // asas
  if (asa) {
    ret(X - 9, Y - 12, 6, 2, "#e04a2a"); ret(X - 7, Y - 10, 5, 3, "#c0301a");
    ret(X + 3, Y - 12, 6, 2, "#e04a2a"); ret(X + 2, Y - 10, 5, 3, "#c0301a");
  } else {
    ret(X - 10, Y - 6, 7, 3, "#c0301a"); ret(X + 3, Y - 6, 7, 3, "#c0301a");
  }
  ret(X - 4, Y - 7, 8, 6, "#b0201a");
  ret(X - 3, Y - 4, 6, 3, "#f0b040"); // barriga
  ret(X - 7, Y - 3, 4, 2, "#b0201a"); ret(X - 9, Y - 2, 3, 1, "#b0201a"); // cauda
  ret(X + 3, Y - 11, 4, 4, "#c0301a"); // cabeça
  ret(X + 7, Y - 9, 2, 2, "#c0301a");
  ret(X + 5, Y - 10, 1, 1, "#ffe040");
  ret(X + 3, Y - 12, 1, 1, "#f0e0c0");
  if (s.cuspindo > 0) {
    for (let k = 0; k < 6; k++) {
      ret(X + 9 + k * 2, Y - 9 + Math.random() * 3, 2, 2, Math.random() < 0.5 ? "#ff8a1a" : "#ffe04a");
    }
  }
  desenharBarraVida(s, X, Y - 16);
}

function desenharDemonio(s, X, Y) {
  const passo = Math.floor(quadro / 10) % 2;
  ret(X - 6, Y, 12, 3, "rgba(0,0,0,0.3)");
  ret(X - 4, Y - 4, 3, 4 + passo, "#3a0808");
  ret(X + 1, Y - 4, 3, 5 - passo, "#3a0808");
  ret(X - 5, Y - 14, 10, 10, "#6a1010");
  ret(X - 4, Y - 12, 8, 4, "#9a1a1a");
  ret(X - 7, Y - 13, 2, 7, "#5a0c0c"); ret(X + 5, Y - 13, 2, 7, "#5a0c0c"); // braços
  ret(X - 3, Y - 19, 6, 5, "#7a1212");
  ret(X - 2, Y - 17, 1, 1, "#ffe040"); ret(X + 1, Y - 17, 1, 1, "#ffe040");
  ret(X - 4, Y - 22, 1, 3, "#e8e0d0"); ret(X + 3, Y - 22, 1, 3, "#e8e0d0");
  if (Math.random() < 0.3) ret(X - 2 + Math.random() * 4, Y - 24, 1, 2, "#ff8a1a");
  desenharBarraVida(s, X, Y - 27);
}

function desenharBarraVida(s, X, Y) {
  ret(X - 7, Y, 14, 2, "#300808");
  ret(X - 7, Y, 14 * Math.max(0, s.vida / s.vidaMax), 2, "#e03a3a");
}

function desenharSeres(x1, y1, x2, y2) {
  const lista = seres.filter(function (s) { return s.x >= x1 - 2 && s.x <= x2 + 2 && s.y >= y1 - 2 && s.y <= y2 + 3; });
  lista.sort(function (a, b) { return a.y - b.y; });
  for (const s of lista) {
    const X = Math.round(s.x * T);
    const Y = Math.round(s.y * T);
    if (s.tipo === "pessoa") desenharPessoa(s, X, Y);
    else if (s.tipo === "ovelha") {
      ret(X - 2, Y, 5, 1, "rgba(0,0,0,0.25)");
      ret(X - 2, Y - 3, 4, 3, "#f4f4f0");
      ret(X - 2, Y - 3, 4, 1, "#ffffff");
      ret(X + 2, Y - 3, 2, 2, "#3a3a3a");
      ret(X - 1, Y, 1, 1, "#3a3a3a"); ret(X + 1, Y, 1, 1, "#3a3a3a");
    } else if (s.tipo === "lobo") {
      ret(X - 3, Y, 6, 1, "rgba(0,0,0,0.25)");
      ret(X - 3, Y - 3, 5, 3, "#7a7a80");
      ret(X - 3, Y - 3, 5, 1, "#9a9aa0");
      ret(X + 2, Y - 5, 2, 3, "#7a7a80");
      ret(X + 2, Y - 6, 1, 1, "#5a5a60");
      ret(X + 3, Y - 4, 1, 1, "#ffd23a");
      ret(X - 4, Y - 3, 1, 2, "#5a5a60");
    } else if (s.tipo === "barco") {
      const cor = s.reino >= 0 && reinos[s.reino] ? reinos[s.reino].cor : "#ffffff";
      ret(X - 5, Y + 1, 10, 1, "rgba(255,255,255,0.5)");
      ret(X - 4, Y - 2, 8, 3, "#7a4a2a");
      ret(X - 3, Y - 2, 6, 1, "#9a6a3a");
      ret(X, Y - 9, 1, 7, "#4a3a2a");
      ret(X - 3, Y - 8, 3, 5, "#f4f0e8");
      ret(X + 1, Y - 9, 3, 2, cor);
    } else if (s.tipo === "dragao") desenharDragao(s, X, Y);
    else if (s.tipo === "demonio") desenharDemonio(s, X, Y);
  }
}

function desenharFogoELava() {
  for (const i of queimando) {
    if (fogo[i] === 0) continue;
    const X = (i % W) * T;
    const Y = Math.floor(i / W) * T;
    ret(X, Y, T, T, "rgba(255,90,0,0.25)");
    const alt = 3 + Math.floor(Math.random() * 3);
    ret(X + 2, Y + 7 - alt, 4, alt, "#ff6a1a");
    ret(X + 3, Y + 6 - alt, 2, alt, "#ffd23a");
    if (Math.random() < 0.3) ret(X + 3 + Math.random() * 2, Y - 1 - Math.random() * 3, 1, 1, "#9a9a9a");
  }
  for (const i of comLava) {
    if (Math.random() < 0.25) {
      ret((i % W) * T + Math.random() * 7, Math.floor(i / W) * T + Math.random() * 7, 1, 1, "#fff08a");
    }
  }
}

let explosoes = [];

function desenharEfeitos() {
  flechas = flechas.filter(function (f) {
    f.t--;
    ctx.strokeStyle = "#f8f0c8";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(f.x1 * T, f.y1 * T);
    ctx.lineTo(f.x2 * T, f.y2 * T - 3);
    ctx.stroke();
    return f.t > 0;
  });
  meteoros.forEach(function (m) {
    const X = m.x * T + 4 + m.t * 10;
    const Y = m.y * T + 4 - m.t * 18;
    for (let k = 1; k < 6; k++) ret(X + k * 4, Y - k * 7, 6 - k, 6 - k, k < 3 ? "#ff8a1a" : "#ffd23a");
    ret(X - 4, Y - 4, 8, 8, "#5a3a2a");
    ret(X - 3, Y - 3, 3, 3, "#8a6a4a");
  });
  // explosão em blocos de pixels, como uma bola de fogo
  explosoes = explosoes.filter(function (e) {
    e.t++;
    const raio = e.t * 3;
    const passoBloco = 4;
    for (let dy = -raio; dy <= raio; dy += passoBloco) {
      for (let dx = -raio; dx <= raio; dx += passoBloco) {
        const d = Math.hypot(dx, dy);
        if (d > raio) continue;
        const f = d / raio;
        const cor = f < 0.35 ? "#fff6b0" : f < 0.6 ? "#ffd23a" : f < 0.85 ? "#ff8a1a" : "#c04a1a";
        ctx.globalAlpha = Math.max(0, 1 - e.t / 22);
        ret(e.x * T + dx, e.y * T + dy, passoBloco, passoBloco, cor);
      }
    }
    ctx.globalAlpha = 1;
    return e.t < 22;
  });
  raios = raios.filter(function (r) {
    r.t--;
    let x = r.x * T + 4;
    const topo = camera.y;
    for (let y = topo; y < r.y * T; y += 6) {
      const nx = x + Math.random() * 8 - 4;
      ret(Math.min(x, nx), y, Math.abs(nx - x) + 2, 6, "rgba(255,255,220,0.95)");
      x = nx;
    }
    ret(r.x * T - 6, r.y * T - 6, 20, 20, "rgba(255,255,200,0.35)");
    return r.t > 0;
  });
  chuva = chuva.filter(function (c) {
    c.t--;
    for (let k = 0; k < 40; k++) {
      ret(c.x * T + (Math.random() * 14 - 7) * T, c.y * T + (Math.random() * 14 - 7) * T, 1, 5, "rgba(170,210,255,0.8)");
    }
    return c.t > 0;
  });
}

// ---------- nomes das vilas (desenhados na tela, sem zoom) ----------
function desenharNomes() {
  ctx.font = "8px " + FONTE;
  ctx.textAlign = "center";
  vilas.forEach(function (v) {
    if (!v.viva) return;
    const p = mundoParaTela(v.x * T + 4, v.y * T - (v.nivel >= 2 ? 20 : 12));
    if (p[0] < -40 || p[0] > LARGURA + 40 || p[1] < 0 || p[1] > ALTURA_MAPA) return;
    const texto = v.nome + "  " + v.pop;
    const largura = ctx.measureText(texto).width + 12;
    ret(p[0] - largura / 2, p[1] - 9, largura, 11, "rgba(30,28,22,0.8)");
    ret(p[0] - largura / 2, p[1] - 9, 4, 11, reinos[v.reino].cor);
    ctx.fillStyle = "#fff";
    ctx.fillText(texto, p[0] + 2, p[1]);
  });
  ctx.textAlign = "left";
}

// ---------- interface ----------
const FONTE = "'Silkscreen', monospace";
const UI = { fundo: "#45473a", borda: "#26271f", botao: "#33352b", botaoClaro: "#55584a", vermelho: "#c8463a", texto: "#f0ead8", dourado: "#ffc94a" };
let botoes = [];

function moldura(x, y, l, a, cor) {
  ret(x, y, l, a, UI.borda);
  ret(x + 2, y + 2, l - 4, a - 4, cor || UI.fundo);
  ret(x + 2, y + 2, l - 4, 1, "rgba(255,255,255,0.12)");
}

function desenharBarra() {
  const y0 = ALTURA_MAPA;
  botoes = [];
  // abas em cima da barra, como pastas
  const icones = { "TERRA": "⛰", "VIDA": "🧑", "CHEFÃO": "🐉", "DESASTRE": "☄", "OLHAR": "🔍" };
  ABAS.forEach(function (a, i) {
    const b = { x: 8 + i * 74, y: y0 - 16, l: 70, a: 17, tipo: "aba", valor: a };
    botoes.push(b);
    const cor = a === aba ? UI.vermelho : UI.fundo;
    ret(b.x + 3, b.y, b.l - 6, 2, UI.borda);
    ret(b.x + 1, b.y + 2, b.l - 2, b.a - 2, UI.borda);
    ret(b.x + 4, b.y + 2, b.l - 8, b.a - 1, cor);
    ret(b.x + 2, b.y + 4, b.l - 4, b.a - 3, cor);
    ctx.font = "9px sans-serif";
    ctx.fillStyle = UI.texto;
    ctx.fillText(icones[a], b.x + 7, b.y + 13);
    ctx.font = "7px " + FONTE;
    ctx.fillText(a, b.x + 20, b.y + 12);
  });
  // barra
  ret(0, y0, LARGURA, ALTURA - y0, UI.borda);
  ret(0, y0 + 2, LARGURA, ALTURA - y0 - 2, UI.fundo);
  ret(0, y0 + 2, LARGURA, 1, "rgba(255,255,255,0.1)");
  // botões das ferramentas
  FERRAMENTAS[aba].forEach(function (f, i) {
    const b = { x: 8 + i * 46, y: y0 + 5, l: 42, a: 42, tipo: "ferramenta", valor: f.nome };
    botoes.push(b);
    const escolhido = f.nome === ferramenta;
    ret(b.x, b.y, b.l, b.a, escolhido ? UI.vermelho : UI.borda);
    ret(b.x + 3, b.y + 3, b.l - 6, b.a - 6, escolhido ? "#a8382e" : UI.botao);
    ret(b.x + 3, b.y + 3, b.l - 6, 2, "rgba(255,255,255,0.1)");
    ctx.font = "20px sans-serif";
    ctx.textAlign = "center";
    ctx.fillStyle = "#fff";
    ctx.fillText(f.icone, b.x + b.l / 2, b.y + 29);
    ctx.textAlign = "left";
  });
  // nome da ferramenta e números do mundo
  const xInfo = 8 + 7 * 46 + 6;
  ctx.font = "10px " + FONTE;
  ctx.fillStyle = UI.dourado;
  ctx.fillText(ferramenta, xInfo, y0 + 20);
  ctx.font = "8px " + FONTE;
  ctx.fillStyle = UI.texto;
  ctx.fillText("Ano " + Math.floor(tick / TICKS_POR_ANO) + " · Pop " + contar("pessoa"), xInfo, y0 + 33);
  ctx.fillText("Reinos " + reinos.filter(function (r) { return r.vivo; }).length +
    " · 🏆 " + ganhas.length + "/" + CONQUISTAS.length, xInfo, y0 + 44);
  // velocidade
  const vels = [["II", 0], ["1x", 1], ["2x", 2], ["4x", 4]];
  vels.forEach(function (v, i) {
    const b = { x: 530 + i * 33, y: y0 + 5, l: 31, a: 19, tipo: "vel", valor: v[1] };
    botoes.push(b);
    ret(b.x, b.y, b.l, b.a, UI.borda);
    ret(b.x + 2, b.y + 2, b.l - 4, b.a - 4, velocidade === v[1] ? UI.vermelho : UI.botao);
    ctx.font = "9px " + FONTE;
    ctx.fillStyle = UI.texto;
    ctx.textAlign = "center";
    ctx.fillText(v[0], b.x + b.l / 2, b.y + 13);
    ctx.textAlign = "left";
  });
  // zoom e mover
  const extras = [["−", "zoomMenos"], ["+", "zoomMais"], ["✋", "mover"]];
  extras.forEach(function (e, i) {
    const b = { x: 530 + i * 44, y: y0 + 27, l: 42, a: 19, tipo: e[1] };
    botoes.push(b);
    ret(b.x, b.y, b.l, b.a, UI.borda);
    ret(b.x + 2, b.y + 2, b.l - 4, b.a - 4, e[1] === "mover" && modoMover ? UI.vermelho : UI.botao);
    ctx.font = "12px sans-serif";
    ctx.fillStyle = UI.texto;
    ctx.textAlign = "center";
    ctx.fillText(e[0], b.x + b.l / 2, b.y + 14);
    ctx.textAlign = "left";
  });
  const novo = { x: 668, y: y0 + 5, l: 124, a: 41, tipo: "novo" };
  botoes.push(novo);
  ret(novo.x, novo.y, novo.l, novo.a, UI.borda);
  ret(novo.x + 3, novo.y + 3, novo.l - 6, novo.a - 6, "#3a6a8a");
  ret(novo.x + 3, novo.y + 3, novo.l - 6, 2, "rgba(255,255,255,0.15)");
  ctx.font = "10px " + FONTE;
  ctx.fillStyle = "#fff";
  ctx.textAlign = "center";
  ctx.fillText("🌍 NOVO MUNDO", novo.x + novo.l / 2, novo.y + 25);
  ctx.textAlign = "left";
}

function desenharPainelReinos() {
  const vivos = reinos.filter(function (r) { return r.vivo; }).sort(function (a, b) { return b.pop - a.pop; }).slice(0, 7);
  if (vivos.length === 0) return;
  const x = LARGURA - 178;
  moldura(x, 6, 172, 22 + vivos.length * 13);
  ctx.font = "8px " + FONTE;
  ctx.fillStyle = UI.dourado;
  ctx.fillText("REINOS", x + 8, 19);
  vivos.forEach(function (r, i) {
    const y = 32 + i * 13;
    ret(x + 7, y - 7, 8, 8, UI.borda);
    ret(x + 8, y - 6, 6, 6, r.cor);
    ctx.fillStyle = UI.texto;
    ctx.fillText(r.nome.replace("Reino de ", "").slice(0, 11), x + 19, y);
    ctx.fillStyle = "#c8c2b0";
    ctx.fillText(RACAS[r.raca].nome.slice(0, 4) + " " + r.pop, x + 100, y);
    if (r.guerras.length > 0) {
      ctx.fillStyle = "#ff6a4a";
      ctx.fillText("⚔", x + 156, y);
    } else if (r.aliados.length > 0) {
      ctx.fillStyle = "#9fe0ff";
      ctx.fillText("🤝", x + 153, y);
    }
  });
}

function desenharEventos() {
  ctx.font = "8px " + FONTE;
  eventos.forEach(function (e, i) {
    e.t++;
    const alfa = e.t > 500 ? Math.max(0, 1 - (e.t - 500) / 100) : 1;
    if (alfa <= 0) return;
    const y = ALTURA_MAPA - 24 - (eventos.length - 1 - i) * 13;
    const largura = ctx.measureText(e.texto).width + 10;
    ctx.globalAlpha = alfa;
    ret(6, y - 9, largura, 12, "rgba(30,28,22,0.8)");
    ctx.fillStyle = e.cor;
    ctx.fillText(e.texto, 11, y);
    ctx.globalAlpha = 1;
  });
}

function desenharInfoVila() {
  if (!infoVila || infoTempo <= 0) return;
  infoTempo--;
  const v = infoVila;
  if (!v.viva) { infoVila = null; return; }
  const r = reinos[v.reino];
  const x = 8;
  const y = 8;
  moldura(x, y, 230, 150);
  // título como uma plaquinha
  ret(x + 8, y + 6, 214, 18, UI.borda);
  ctx.font = "10px " + FONTE;
  ctx.fillStyle = UI.dourado;
  ctx.textAlign = "center";
  ctx.fillText(v.nome + (r.capital === v.id ? " ★" : ""), x + 115, y + 19);
  ctx.textAlign = "left";
  ret(x + 10, y + 30, 10, 10, r.cor);
  ctx.font = "8px " + FONTE;
  ctx.fillStyle = UI.texto;
  ctx.fillText(r.nome + " · " + RACAS[r.raca].nome, x + 26, y + 39);
  const linhas = [
    NIVEIS[v.nivel] + " · Era do " + ERAS[r.era],
    "Moradores " + v.pop + " · Casas " + v.casas,
    "Comida " + Math.floor(v.comida) + " · Madeira " + Math.floor(v.madeira),
    "Fazendas " + v.fazendas + " · Torres " + v.torres,
    "Rei: " + (r.rei || "-")
  ];
  linhas.forEach(function (l, i) { ctx.fillText(l, x + 10, y + 54 + i * 12); });
  // barra de lealdade
  ctx.fillText("Lealdade", x + 10, y + 116);
  ret(x + 78, y + 109, 140, 8, UI.borda);
  ret(x + 79, y + 110, 138 * v.lealdade / 100, 6, v.lealdade < 30 ? "#e04a3a" : v.lealdade < 60 ? "#e0b03a" : "#6ac04a");
  const inimigos = r.guerras.map(function (g) { return reinos[g].nome.replace("Reino de ", ""); });
  const amigos = r.aliados.map(function (g) { return reinos[g].nome.replace("Reino de ", ""); });
  ctx.fillStyle = inimigos.length ? "#ff8a6a" : "#9fe08a";
  ctx.fillText(inimigos.length ? "Guerra: " + inimigos.join(", ").slice(0, 32) : "Em paz", x + 10, y + 132);
  ctx.fillStyle = "#9fe0ff";
  ctx.fillText(amigos.length ? "Aliados: " + amigos.join(", ").slice(0, 30) : "Sem aliados", x + 10, y + 144);
}

function desenharAvisoConquista() {
  if (!avisoConquista) return;
  avisoConquista.t--;
  if (avisoConquista.t <= 0) { avisoConquista = null; return; }
  moldura(240, 30, 320, 46);
  ctx.textAlign = "center";
  ctx.font = "11px " + FONTE;
  ctx.fillStyle = UI.dourado;
  ctx.fillText("🏆 CONQUISTA: " + avisoConquista.c.nome, 400, 50);
  ctx.font = "8px " + FONTE;
  ctx.fillStyle = UI.texto;
  ctx.fillText(avisoConquista.c.texto, 400, 66);
  ctx.textAlign = "left";
}

let ajuda = 1;
function desenharAjuda() {
  moldura(160, 90, 480, 190);
  ret(170, 98, 460, 26, UI.borda);
  ctx.textAlign = "center";
  ctx.font = "16px " + FONTE;
  ctx.fillStyle = UI.dourado;
  ctx.fillText("PIXEL DEUS", 400, 117);
  ctx.font = "9px " + FONTE;
  ctx.fillStyle = UI.texto;
  const linhas = [
    "Você é o deus deste mundo.",
    "VIDA: coloque Humanos, Orcs, Elfos ou Anões na terra.",
    "Eles formam vilas e reinos, guerreiam, se rebelam e navegam.",
    "TERRA molda o mundo. CHEFÃO e DESASTRE destroem.",
    "OLHAR: veja uma vila, declare guerra, paz ou aliança.",
    "Roda do mouse ou + e − dão zoom. ✋ ou botão direito movem.",
    "",
    "Clique para começar"
  ];
  linhas.forEach(function (l, i) { ctx.fillText(l, 400, 146 + i * 16); });
  ctx.textAlign = "left";
}

let vinheta = null;
let quadro = 0;

function desenhar() {
  quadro++;
  redesenharTerreno();
  if (territorioMudou) desenharTerritorio();
  limitarCamera();

  ctx.imageSmoothingEnabled = false;
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, LARGURA, ALTURA_MAPA);
  ctx.clip();
  let tremeX = 0;
  let tremeY = 0;
  if (tremor > 0) { tremeX = Math.random() * 6 - 3; tremeY = Math.random() * 6 - 3; }
  ctx.setTransform(camera.zoom, 0, 0, camera.zoom, -camera.x * camera.zoom + tremeX, -camera.y * camera.zoom + tremeY);
  ctx.drawImage(fundoTerreno, 0, 0);
  ctx.drawImage(fundoTerritorio, 0, 0);
  // só desenha o que aparece na tela
  const x1 = Math.max(0, Math.floor(camera.x / T) - 2);
  const y1 = Math.max(0, Math.floor(camera.y / T) - 2);
  const x2 = Math.min(W - 1, Math.ceil((camera.x + LARGURA / camera.zoom) / T) + 2);
  const y2 = Math.min(H - 1, Math.ceil((camera.y + ALTURA_MAPA / camera.zoom) / T) + 3);
  desenharEstradas();
  desenharConstrucoes(x1, y1, x2, y2);
  desenharFogoELava();
  desenharSeres(x1, y1, x2, y2);
  desenharEfeitos();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  // vinheta escura nas bordas
  if (!vinheta) {
    vinheta = ctx.createRadialGradient(LARGURA / 2, ALTURA_MAPA / 2, 180, LARGURA / 2, ALTURA_MAPA / 2, 520);
    vinheta.addColorStop(0, "rgba(0,0,20,0)");
    vinheta.addColorStop(1, "rgba(0,0,20,0.45)");
  }
  ctx.fillStyle = vinheta;
  ctx.fillRect(0, 0, LARGURA, ALTURA_MAPA);
  desenharNomes();
  ctx.restore();

  desenharPainelReinos();
  desenharEventos();
  desenharInfoVila();
  desenharBarra();
  desenharAvisoConquista();
  if (ajuda > 0) desenharAjuda();
}

// ---------------- CONTROLES ----------------
let velocidade = 1;
let segurando = false;
let ultimoTile = null;
let modoMover = false;
let arrastando = null; // { x, y } de onde começou a mover a câmera

function posicaoNoJogo(e) {
  const caixa = tela.getBoundingClientRect();
  return {
    x: (e.clientX - caixa.left) * LARGURA / caixa.width,
    y: (e.clientY - caixa.top) * ALTURA / caixa.height
  };
}

function cliqueEmBotao(p) {
  for (const b of botoes) {
    if (p.x >= b.x && p.x <= b.x + b.l && p.y >= b.y && p.y <= b.y + b.a) {
      if (b.tipo === "aba") { aba = b.valor; ferramenta = FERRAMENTAS[aba][0].nome; escolhaGuerra = null; }
      if (b.tipo === "ferramenta") { ferramenta = b.valor; escolhaGuerra = null; modoMover = false; }
      if (b.tipo === "vel") velocidade = b.valor;
      if (b.tipo === "novo") novoMundo();
      if (b.tipo === "zoomMais") mudarZoom(1, LARGURA / 2, ALTURA_MAPA / 2);
      if (b.tipo === "zoomMenos") mudarZoom(-1, LARGURA / 2, ALTURA_MAPA / 2);
      if (b.tipo === "mover") modoMover = !modoMover;
      return true;
    }
  }
  return false;
}

tela.addEventListener("contextmenu", function (e) { e.preventDefault(); });

tela.addEventListener("pointerdown", function (e) {
  e.preventDefault();
  if (ajuda > 0) { ajuda = 0; return; }
  const p = posicaoNoJogo(e);
  if (cliqueEmBotao(p) || p.y >= ALTURA_MAPA) return;
  tela.setPointerCapture(e.pointerId);
  // botão direito, do meio ou modo mover: arrasta a câmera
  if (e.button === 1 || e.button === 2 || modoMover) {
    arrastando = { x: p.x, y: p.y };
    return;
  }
  segurando = true;
  ultimoTile = telaParaTile(p.x, p.y);
  usarFerramenta(ultimoTile[0], ultimoTile[1], true);
});

tela.addEventListener("pointermove", function (e) {
  const p = posicaoNoJogo(e);
  if (arrastando) {
    camera.x -= (p.x - arrastando.x) / camera.zoom;
    camera.y -= (p.y - arrastando.y) / camera.zoom;
    arrastando = { x: p.x, y: p.y };
    limitarCamera();
    return;
  }
  if (!segurando || p.y >= ALTURA_MAPA) return;
  ultimoTile = telaParaTile(p.x, p.y);
});

function soltar() { segurando = false; arrastando = null; }
tela.addEventListener("pointerup", soltar);
tela.addEventListener("pointercancel", soltar);

tela.addEventListener("wheel", function (e) {
  e.preventDefault();
  const p = posicaoNoJogo(e);
  if (p.y < ALTURA_MAPA) mudarZoom(e.deltaY < 0 ? 1 : -1, p.x, p.y);
}, { passive: false });

const teclas = {};
document.addEventListener("keydown", function (e) {
  if (e.key === " ") {
    e.preventDefault();
    velocidade = velocidade === 0 ? 1 : 0;
  }
  if (e.key >= "1" && e.key <= "5") {
    aba = ABAS[Number(e.key) - 1];
    ferramenta = FERRAMENTAS[aba][0].nome;
  }
  if (e.key === "+" || e.key === "=") mudarZoom(1, LARGURA / 2, ALTURA_MAPA / 2);
  if (e.key === "-") mudarZoom(-1, LARGURA / 2, ALTURA_MAPA / 2);
  if (e.key.indexOf("Arrow") === 0) e.preventDefault();
  teclas[e.key.toLowerCase()] = true;
});
document.addEventListener("keyup", function (e) { teclas[e.key.toLowerCase()] = false; });

function moverCameraTeclado() {
  const vel = 6 / camera.zoom;
  if (teclas["arrowleft"] || teclas["a"]) camera.x -= vel;
  if (teclas["arrowright"] || teclas["d"]) camera.x += vel;
  if (teclas["arrowup"] || teclas["w"]) camera.y -= vel;
  if (teclas["arrowdown"] || teclas["s"]) camera.y += vel;
}

// Ferramentas de pincel continuam enquanto o dedo/mouse está apertado
const DE_ARRASTAR = ["Terra", "Água", "Montanha", "Floresta", "Areia", "Humano", "Orc", "Elfo", "Anão",
  "Ovelha", "Lobo", "Raio", "Fogo", "Praga", "Chuva"];

function novoMundo() {
  reinos = [];
  vilas = [];
  seres = [];
  eventos = [];
  explosoes = [];
  tick = 0;
  infoVila = null;
  escolhaGuerra = null;
  gerarMundo();
  // alguns animais para começar
  for (let k = 0; k < 400 && contar("ovelha") < 30; k++) {
    const x = Math.floor(Math.random() * W);
    const y = Math.floor(Math.random() * H);
    if (terreno[idx(x, y)] === GRAMA) criarSer("ovelha", x + 0.5, y + 0.5);
  }
  for (let k = 0; k < 400 && contar("lobo") < 5; k++) {
    const x = Math.floor(Math.random() * W);
    const y = Math.floor(Math.random() * H);
    if (terreno[idx(x, y)] === FLORESTA) criarSer("lobo", x + 0.5, y + 0.5);
  }
}

// ---------------- LOOP ----------------
let ultimoTempo = performance.now();
let acumulado = 0;
let ticksGuardados = 0;

function atualizar() {
  moverCameraTeclado();
  if (segurando && ultimoTile && DE_ARRASTAR.indexOf(ferramenta) !== -1 && quadro % 2 === 0) {
    usarFerramenta(ultimoTile[0], ultimoTile[1], false);
  }
  // 1x = 20 passos por segundo (1 a cada 3 quadros)
  ticksGuardados += velocidade / 3;
  while (ticksGuardados >= 1) {
    passo();
    ticksGuardados--;
  }
}

function loop(agoraMs) {
  acumulado += Math.min(agoraMs - ultimoTempo, 100);
  ultimoTempo = agoraMs;
  while (acumulado >= 1000 / 60) {
    atualizar();
    acumulado -= 1000 / 60;
  }
  desenhar();
  requestAnimationFrame(loop);
}

novoMundo();
requestAnimationFrame(loop);
