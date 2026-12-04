// DADOS: carros, corridas e campeonato
import { pontoAnel, liberarCorredor, gerarObstaculos, caminhoPorNome } from "./mundo.js";

// vmax em metros por segundo (x 3,6 = km/h), acel em m/s²
export const CARROS = [
  { id: "faisca", nome: "FAÍSCA 1.0", tipo: "compacto", arquivo: "carro-faisca", preco: 0, vmax: 44, acel: 9, grip: 1.0, virar: 2.3, offroad: 0.2,
    cor: "#e8442a", comprimento: 4.0, largura: 2.0, altura: 1.75,
    descricao: "Pequeno e fácil de controlar. Bom para aprender." },
  { id: "coiote", nome: "COIOTE GT", tipo: "muscle", arquivo: "carro-coiote", preco: 6000, vmax: 55, acel: 11, grip: 0.9, virar: 2.0, offroad: 0.15,
    cor: "#2a6ae0", comprimento: 4.8, largura: 2.0, altura: 1.4,
    descricao: "Motor forte e traseira solta. Ótimo para drift." },
  { id: "duna", nome: "DUNA X4", tipo: "jipe", arquivo: "carro-duna", preco: 9000, vmax: 49, acel: 10, grip: 1.0, virar: 2.1, offroad: 0.85,
    cor: "#d89a2a", comprimento: 4.6, largura: 2.2, altura: 2.1,
    descricao: "Tração nas 4 rodas. Quase não perde velocidade na terra, areia e neve." },
  { id: "raio", nome: "RAIO S", tipo: "esportivo", arquivo: "carro-raio", preco: 16000, vmax: 64, acel: 13, grip: 1.12, virar: 2.2, offroad: 0.1,
    cor: "#f0d020", comprimento: 4.4, largura: 1.7, altura: 1.3,
    descricao: "Esportivo leve e grudado no chão." },
  { id: "fantasma", nome: "FANTASMA V12", tipo: "super", arquivo: "carro-fantasma", preco: 32000, vmax: 74, acel: 15, grip: 1.15, virar: 2.15, offroad: 0.1,
    cor: "#f4f4f4", comprimento: 4.6, largura: 2.1, altura: 1.2,
    descricao: "O carro mais rápido da cidade." }
];

// PERSONALIZAÇÃO: cada peça serve em todos os carros (o jogo encaixa no lugar certo de cada modelo)
export const PERSONALIZACAO = [
  { id: "aro", nome: "RODAS", opcoes: ["ESPORTIVA", "RAIOS FINOS", "DISCO", "OFF-ROAD"] },
  { id: "corAro", nome: "COR DA RODA", cores: ["#d0d0d8", "#1c1c20", "#e8c040", "#e8442a", "#2a6ae0"] },
  { id: "aerofolio", nome: "AEROFÓLIO", opcoes: ["NENHUM", "LÂMINA", "GT", "ALTO"] },
  { id: "kit", nome: "PARA-CHOQUES E SAIAS", opcoes: ["ORIGINAL", "ESPORTIVO", "RALLY"] },
  { id: "adesivo", nome: "ADESIVOS", opcoes: ["NENHUM", "FAIXAS", "NÚMERO", "CORRIDA"] },
  { id: "corAdesivo", nome: "COR DO ADESIVO", cores: ["#f4f4f4", "#1a1a22", "#f0d020", "#e8442a", "#2a6ae0"] },
  { id: "vidro", nome: "VIDRO", opcoes: ["NORMAL", "ESCURO"] },
  { id: "neon", nome: "NEON", opcoes: ["DESLIGADO", "AZUL", "ROSA", "VERDE", "ROXO"] }
];
export const CORES_NEON = ["", "#20a0ff", "#ff3ab0", "#30ff80", "#a040ff"];
export const VISUAL_PADRAO = {
  aro: 0, corAro: "#d0d0d8", aerofolio: 0, kit: 0, adesivo: 0, corAdesivo: "#f4f4f4", vidro: 0, neon: 0
};

// visual sorteado para os carros do computador
export function visualAleatorio() {
  const v = {};
  PERSONALIZACAO.forEach(function (p) {
    const lista = p.opcoes || p.cores;
    const k = Math.floor(Math.random() * lista.length);
    v[p.id] = p.cores ? lista[k] : k;
  });
  return v;
}

export const CORES_PINTURA = ["#e8442a", "#2a6ae0", "#f0d020", "#2ab060", "#f4f4f4", "#1a1a22", "#ff6ab0", "#8a3ae0", "#ff8a1a", "#20c0d0"];

// Melhorias: cada nível aumenta 6% (motor: velocidade e aceleração, pneus: aderência, nitro: força e duração)
export const MELHORIAS = [
  { id: "motor", nome: "MOTOR", precos: [1500, 3500, 7000] },
  { id: "pneus", nome: "PNEUS", precos: [1000, 2500, 5000] },
  { id: "nitro", nome: "NITRO", precos: [1200, 3000, 6000] }
];

// Junta os números do carro com as melhorias compradas
export function statsDoCarro(carro, niveis) {
  const n = niveis || { motor: 0, pneus: 0, nitro: 0 };
  return {
    vmax: carro.vmax * (1 + n.motor * 0.06),
    acel: carro.acel * (1 + n.motor * 0.06),
    grip: carro.grip * (1 + n.pneus * 0.06),
    virar: carro.virar,
    offroad: carro.offroad,
    nitroForca: 1 + n.nitro * 0.15,
    nitroTanque: 4 + n.nitro * 1
  };
}

// ---------------- CORRIDAS ----------------
function arco(de, ate, passo) {
  const pts = [];
  const sinal = ate > de ? 1 : -1;
  for (let g = de; sinal > 0 ? g <= ate : g >= ate; g += passo * sinal) pts.push(pontoAnel(g));
  return pts;
}

function linha(a, b, passo) {
  const pts = [];
  const comp = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const n = Math.max(1, Math.round(comp / passo));
  for (let i = 0; i <= n; i++) pts.push([a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n]);
  return pts;
}

// junta trechos sem repetir o ponto da emenda
function rota() {
  const pts = [];
  for (const trecho of arguments) {
    for (const p of trecho) {
      const ult = pts[pts.length - 1];
      if (!ult || Math.hypot(ult[0] - p[0], ult[1] - p[1]) > 1) pts.push(p);
    }
  }
  return pts;
}

// medalhas = tempos (em segundos) para ouro, prata e bronze no modo contra o tempo
export const CORRIDAS = [
  {
    id: "centro", nome: "CIRCUITO DO CENTRO", regiao: "cidade", horario: "dia", voltas: 2, premio: 1500,
    medalhas: [131, 145, 160],
    pontos: rota(
      linha([-160, -160], [160, -160], 80), linha([160, -160], [160, -80], 80), linha([160, -80], [240, -80], 80),
      linha([240, -80], [240, 80], 80), linha([240, 80], [160, 80], 80), linha([160, 80], [160, 160], 80),
      linha([160, 160], [-160, 160], 80), linha([-160, 160], [-160, -80], 80)
    )
  },
  {
    id: "dunas", nome: "RALI DAS DUNAS", regiao: "deserto", horario: "dia", voltas: 2, premio: 2000, foraDeEstrada: true,
    medalhas: [142, 156, 172],
    pontos: [[460, 0], [520, -170], [640, -320], [800, -320], [880, -120], [870, 120], [780, 300], [600, 330], [500, 180]]
  },
  {
    id: "serra", nome: "ESTRADA DO CAMPO", regiao: "campo", horario: "tarde", voltas: 2, premio: 2000,
    medalhas: [124, 137, 152],
    pontos: rota(
      linha([-240, 400], [-240, 0], 80), linha([-240, 0], [-700, 0], 75),
      arco(180, 135, 9), [[-450, 580], [-330, 500]]
    )
  },
  {
    id: "neve", nome: "NEVE NOTURNA", regiao: "neve", horario: "noite", voltas: 2, premio: 2500,
    medalhas: [115, 127, 140],
    // sobe a avenida, pega a rodovia e volta pela serra e pelo morro do mirante
    pontos: rota(
      linha([0, -240], [0, -700], 75), arco(-90, -40, 8), caminhoPorNome("serra").slice().reverse(),
      caminhoPorNome("subida").slice().reverse(), linha([240, -240], [0, -240], 80)
    )
  },
  {
    id: "anel", nome: "ANEL EXPRESSO", regiao: "rodovia", horario: "dia", voltas: 1, premio: 3000,
    medalhas: [115, 127, 140],
    pontos: arco(90, 450, 10).slice(0, 36)
  },
  {
    id: "avenida", nome: "ARRANCADA DA AVENIDA", regiao: "cidade", horario: "noite", voltas: 0, premio: 1200,
    medalhas: [35, 39, 43],
    pontos: linha([-700, 0], [700, 0], 100)
  }
];

export const CAMPEONATO = {
  nome: "COPA ASFALTO LIVRE",
  corridas: ["centro", "dunas", "serra", "neve", "anel"],
  pontos: [10, 8, 6, 5, 4, 3],
  premio: 12000
};

export function corridaPorId(id) {
  return CORRIDAS.find(function (c) { return c.id === id; });
}

// Os trechos das corridas fora do asfalto ficam livres de árvores e pedras
for (const c of CORRIDAS) liberarCorredor(c.pontos, 14, c.voltas > 0);
gerarObstaculos();
