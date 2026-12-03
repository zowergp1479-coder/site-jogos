// =====================================================
// FASES DO MOTO TURBO
// Cada pista é uma lista de trechos, um depois do outro:
//   ["plano", comprimento]
//   ["morro", comprimento, altura]        sobe e desce redondinho
//   ["vale", comprimento, profundidade]   desce e sobe
//   ["ondas", comprimento, quantas, altura]
//   ["subida", comprimento, altura]       fica mais alto depois
//   ["descida", comprimento, altura]      fica mais baixo depois
//   ["rampa", comprimento, altura]        sobe e termina num degrau (pulo!)
//   ["buraco", comprimento]               cair = queda
//   ["lava", comprimento]                 igual ao buraco, mas com lava
//   ["checkpoint"]                        bandeira para voltar depois de cair
// moedas: [posição na pista, quantidade]
// turbos: posições dos galões de turbo
// =====================================================
const FASES = [
  {
    nome: "AVENIDA NEON", tema: "cidade",
    trechos: [
      ["plano", 400], ["ondas", 600, 4, 14], ["morro", 400, 60], ["plano", 200], ["rampa", 220, 60],
      ["plano", 300], ["checkpoint"], ["vale", 400, 70], ["ondas", 500, 4, 18], ["morro", 500, 90], ["plano", 400]
    ],
    moedas: [[500, 6], [1100, 5], [1700, 6], [2300, 6], [2900, 6]],
    turbos: [1300, 2600]
  },
  {
    nome: "DESERTO DOURADO", tema: "deserto",
    trechos: [
      ["plano", 300], ["morro", 500, 110], ["plano", 150], ["rampa", 260, 80], ["buraco", 140], ["plano", 300],
      ["checkpoint"], ["ondas", 700, 5, 30], ["vale", 500, 120], ["rampa", 250, 90], ["plano", 200],
      ["morro", 600, 140], ["plano", 400]
    ],
    moedas: [[400, 6], [1000, 6], [1600, 8], [2300, 6], [3200, 8], [3800, 6]],
    turbos: [900, 2500, 3500]
  },
  {
    nome: "FLORESTA VERDE", tema: "floresta",
    trechos: [
      ["plano", 300], ["subida", 400, 120], ["ondas", 500, 4, 20], ["descida", 400, 160], ["plano", 200],
      ["rampa", 240, 70], ["buraco", 160], ["plano", 200], ["checkpoint"], ["subida", 500, 180],
      ["ondas", 400, 4, 25], ["rampa", 260, 60], ["descida", 500, 200], ["vale", 400, 90], ["plano", 400]
    ],
    moedas: [[400, 6], [900, 8], [1500, 6], [2200, 8], [2900, 6], [3600, 8], [4200, 6]],
    turbos: [1200, 2700, 3900]
  },
  {
    nome: "PICOS NEVADOS", tema: "neve", aderencia: 0.75,
    trechos: [
      ["plano", 300], ["subida", 700, 200], ["descida", 300, 120], ["rampa", 300, 80], ["buraco", 180],
      ["plano", 200], ["checkpoint"], ["morro", 700, 180], ["vale", 650, 160], ["subida", 600, 160],
      ["rampa", 260, 90], ["buraco", 200], ["descida", 500, 250], ["ondas", 600, 5, 24], ["plano", 400]
    ],
    moedas: [[500, 8], [1100, 6], [1800, 8], [2500, 8], [3200, 6], [3900, 8], [4500, 6]],
    turbos: [1000, 2300, 3700]
  },
  {
    nome: "SUPERFICIE DA LUA", tema: "lua", gravidade: 0.45,
    trechos: [
      ["plano", 300], ["rampa", 300, 100], ["buraco", 260], ["plano", 200], ["vale", 800, 200],
      ["checkpoint"], ["rampa", 320, 120], ["buraco", 300], ["plano", 200], ["morro", 800, 200],
      ["vale", 800, 200], ["rampa", 300, 130], ["buraco", 320], ["plano", 500]
    ],
    moedas: [[500, 8], [1200, 8], [1900, 10], [2700, 8], [3400, 10], [4100, 8]],
    turbos: [800, 2200, 3600]
  },
  {
    nome: "VULCAO FURIOSO", tema: "vulcao",
    trechos: [
      ["plano", 300], ["rampa", 260, 80], ["lava", 180], ["plano", 200], ["morro", 600, 140],
      ["rampa", 280, 90], ["lava", 220], ["plano", 200], ["checkpoint"], ["ondas", 600, 5, 26],
      ["subida", 400, 160], ["rampa", 300, 80], ["lava", 260], ["descida", 500, 220], ["rampa", 280, 100],
      ["lava", 240], ["plano", 400]
    ],
    moedas: [[400, 6], [1000, 8], [1800, 8], [2600, 8], [3400, 8], [4200, 8], [4800, 6]],
    turbos: [900, 2400, 3800, 4600]
  },
  {
    nome: "CANION GIGANTE", tema: "canion",
    trechos: [
      ["plano", 300], ["descida", 400, 150], ["rampa", 320, 110], ["buraco", 320], ["plano", 200],
      ["vale", 800, 200], ["checkpoint"], ["subida", 600, 260], ["rampa", 340, 120], ["buraco", 360],
      ["plano", 200], ["descida", 500, 260], ["ondas", 600, 5, 26], ["rampa", 340, 130], ["buraco", 380],
      ["plano", 500]
    ],
    moedas: [[600, 8], [1300, 8], [2000, 10], [2900, 8], [3700, 10], [4500, 8], [5200, 8]],
    turbos: [1000, 2500, 3900, 4900]
  },
  {
    nome: "PISTA INFERNAL", tema: "inferno",
    trechos: [
      ["plano", 250], ["rampa", 280, 100], ["lava", 240], ["plano", 150], ["ondas", 500, 4, 30],
      ["morro", 750, 200], ["rampa", 300, 110], ["buraco", 300], ["checkpoint"], ["subida", 500, 250],
      ["descida", 400, 200], ["rampa", 320, 120], ["lava", 320], ["vale", 900, 220], ["checkpoint"],
      ["ondas", 600, 5, 28], ["rampa", 340, 140], ["buraco", 380], ["descida", 600, 280], ["rampa", 340, 120],
      ["lava", 340], ["plano", 500]
    ],
    moedas: [[500, 8], [1200, 10], [2000, 10], [2800, 10], [3600, 10], [4400, 10], [5200, 10], [6000, 8]],
    turbos: [900, 2300, 3700, 5000, 5800]
  }
];

// Cores e cenário de cada tema
const TEMAS = {
  cidade: { ceu: ["#120A30", "#4A1A6A"], longe: "#2A1A50", perto: "#3A2266", chao: "#2C2C3C", topo: "#FF3AC8", linhas: "#44445A", predios: true, estrelas: true },
  deserto: { ceu: ["#FF9A4A", "#FFE2A0"], longe: "#E0A060", perto: "#D08A48", chao: "#D9A55A", topo: "#F4D08A", linhas: "#BF8A44", sol: true },
  floresta: { ceu: ["#58C8F0", "#D0F4FF"], longe: "#5AA06A", perto: "#3A8A4A", chao: "#7A4A26", topo: "#4ED04A", linhas: "#5E3818", arvores: true },
  neve: { ceu: ["#8AB4E8", "#EAF4FF"], longe: "#B8CCE8", perto: "#D8E4F4", chao: "#C8D4E4", topo: "#FFFFFF", linhas: "#A8B8D0", flocos: true },
  lua: { ceu: ["#000006", "#141428"], longe: "#2A2A3A", perto: "#3A3A4A", chao: "#8A8A96", topo: "#B8B8C4", linhas: "#6A6A76", estrelas: true, terra: true },
  vulcao: { ceu: ["#2A0606", "#8A2A0A"], longe: "#3A1010", perto: "#4A1612", chao: "#3A2A2A", topo: "#6A4A44", linhas: "#2A1A1A", lava: true, brasas: true },
  canion: { ceu: ["#F08A5A", "#FFD0A0"], longe: "#C0603A", perto: "#A84A2A", chao: "#B8582E", topo: "#E08A50", linhas: "#8A3A1A", sol: true },
  inferno: { ceu: ["#1A0010", "#5A0A1A"], longe: "#2A0A1A", perto: "#3A0E20", chao: "#2A1A20", topo: "#FF3A1A", linhas: "#1A0A10", lava: true, brasas: true }
};

// Motos da garagem
const MOTOS = [
  { nome: "SCOOTER PIXEL", preco: 0, velocidade: 9, aceleracao: 0.34, giro: 0.045, turbo: 1, cor: "#FFD23A", cor2: "#C89A10" },
  { nome: "TRILHA 250", preco: 150, velocidade: 10.5, aceleracao: 0.4, giro: 0.055, turbo: 1.1, cor: "#3AC8FF", cor2: "#1A7AB8" },
  { nome: "CROSS RAIO", preco: 400, velocidade: 12, aceleracao: 0.46, giro: 0.065, turbo: 1.2, cor: "#7CFF5A", cor2: "#3AA82A" },
  { nome: "TURBO FURIA", preco: 800, velocidade: 13.5, aceleracao: 0.52, giro: 0.072, turbo: 1.4, cor: "#FF4A3A", cor2: "#A81A10" },
  { nome: "FANTASMA X", preco: 1500, velocidade: 15, aceleracao: 0.58, giro: 0.082, turbo: 1.6, cor: "#B85AFF", cor2: "#6A1AC8" }
];
