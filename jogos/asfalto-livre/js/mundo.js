// MUNDO: estradas, regiões e obstáculos.
// Este arquivo não usa Three.js: só números. Assim dá para testar a física sem desenhar nada.

export const LIMITE = 960;       // raio máximo que o carro pode andar
export const RAIO_ANEL = 700;    // raio da rodovia em volta da cidade
export const CIDADE = 240;       // o centro vai de -240 a 240
export const QUADRA = 80;        // distância entre as ruas da cidade

// Gerador de números aleatórios com semente: o mundo sai sempre igual
export function criarSorte(semente) {
  let a = semente;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function pontoAnel(graus, raio) {
  const r = raio || RAIO_ANEL;
  const a = graus * Math.PI / 180;
  return [Math.cos(a) * r, Math.sin(a) * r];
}

function distanciaSegmento(px, pz, a, b) {
  const dx = b[0] - a[0];
  const dz = b[1] - a[1];
  const comp2 = dx * dx + dz * dz;
  let t = ((px - a[0]) * dx + (pz - a[1]) * dz) / comp2;
  t = Math.max(0, Math.min(1, t));
  const cx = a[0] + dx * t;
  const cz = a[1] + dz * t;
  return Math.hypot(px - cx, pz - cz);
}

// ---------------- ESTRADAS ----------------
// Cada estrada é um segmento reto: de [x, z] até [x, z], com uma largura.
export const estradas = [];

function estrada(a, b, largura, tipo) {
  estradas.push({ a: a, b: b, largura: largura, tipo: tipo });
}

// ruas da cidade em grade
for (let i = -3; i <= 3; i++) {
  const c = i * QUADRA;
  estrada([c, -CIDADE], [c, CIDADE], 14, "rua");
  estrada([-CIDADE, c], [CIDADE, c], 14, "rua");
}
// avenidas que saem da cidade até a rodovia
estrada([0, CIDADE], [0, RAIO_ANEL], 16, "avenida");
estrada([0, -CIDADE], [0, -RAIO_ANEL], 16, "avenida");
estrada([CIDADE, 0], [RAIO_ANEL, 0], 16, "avenida");
estrada([-CIDADE, 0], [-RAIO_ANEL, 0], 16, "avenida");
// rodovia circular (feita de pedaços retos)
const PEDACOS_ANEL = 72;
for (let i = 0; i < PEDACOS_ANEL; i++) {
  estrada(pontoAnel(i * 360 / PEDACOS_ANEL), pontoAnel((i + 1) * 360 / PEDACOS_ANEL), 18, "rodovia");
}

// ---------------- ESTRADAS COM CURVA ----------------
// A estrada passa por todos os pontos dados, fazendo curvas suaves.
// Para a física ela vira vários pedaços retos de uns 6 metros.
export const caminhos = [];

export function caminhoPorNome(nome) {
  return caminhos.find(function (c) { return c.nome === nome; }).pontos;
}

function suavizar(pontos, passo) {
  const saida = [];
  for (let i = 0; i < pontos.length - 1; i++) {
    const p0 = pontos[Math.max(0, i - 1)];
    const p1 = pontos[i];
    const p2 = pontos[i + 1];
    const p3 = pontos[Math.min(pontos.length - 1, i + 2)];
    const n = Math.max(2, Math.round(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / passo));
    for (let k = 0; k < n; k++) {
      const t = k / n;
      const ponto = [];
      for (let j = 0; j < 2; j++) {
        // curva Catmull-Rom: a fórmula que passa por todos os pontos
        ponto.push(0.5 * (2 * p1[j] + (p2[j] - p0[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t * t +
          (3 * p1[j] - p0[j] - 3 * p2[j] + p3[j]) * t * t * t));
      }
      saida.push(ponto);
    }
  }
  saida.push(pontos[pontos.length - 1]);
  return saida;
}

function estradaCurva(pontos, largura, tipo, nome) {
  const pts = suavizar(pontos, 6);
  caminhos.push({ pontos: pts, largura: largura, tipo: tipo, nome: nome });
  for (let i = 0; i < pts.length - 1; i++) {
    estradas.push({ a: pts[i], b: pts[i + 1], largura: largura, tipo: tipo, curva: true });
  }
}

// ruas retas que ligam o centro ao bairro
estrada([-CIDADE, CIDADE], [-CIDADE, 400], 12, "rua");
estrada([CIDADE, CIDADE], [CIDADE, 400], 12, "rua");
// rua do bairro: faz curvas entre as casas
estradaCurva([[-240, 400], [-235, 450], [-200, 500], [-140, 525], [-70, 505], [0, 520], [70, 540], [140, 515],
  [200, 500], [235, 450], [240, 400]], 12, "rua");
estradaCurva([[-140, 525], [-125, 472], [-80, 452], [-25, 458], [0, 470]], 10, "rua");
// rua que atravessa o rio por uma ponte e chega na rodovia
estradaCurva([[110, 524], [95, 565], [115, 615], pontoAnel(80)], 12, "rua");

// MORRO DO MIRANTE: a estrada sobe o morro dando voltas
export const MIRANTE = { x: 410, z: -370, raio: 230 };
estradaCurva([[CIDADE, -CIDADE], [320, -250], [430, -245], [530, -310], [545, -410]], 12, "rua", "subida");
estradaCurva([[545, -410], [470, -490], [360, -480]], 12, "rua");
estradaCurva([[360, -480], [320, -410], [360, -345], [430, -340], [455, -385], [415, -400]], 10, "rua", "topo");
// estrada da serra: liga o morro à rodovia
estradaCurva([[545, -410], [540, -432], pontoAnel(-40)], 12, "rua", "serra");

// DISTRITO INDUSTRIAL: ruas em grade, mas toda a grade é girada
export const INDUSTRIAL = { x: -400, z: -380, ang: 25 * Math.PI / 180, meio: 135 };
export function pontoIndustrial(u, v) {
  const c = Math.cos(INDUSTRIAL.ang);
  const s = Math.sin(INDUSTRIAL.ang);
  return [INDUSTRIAL.x + u * c - v * s, INDUSTRIAL.z + u * s + v * c];
}
for (const k of [-105, -35, 35, 105]) {
  estrada(pontoIndustrial(k, -105), pontoIndustrial(k, 105), 12, "rua");
  estrada(pontoIndustrial(-105, k), pontoIndustrial(105, k), 12, "rua");
}
estradaCurva([[-CIDADE, -CIDADE], [-290, -236], pontoIndustrial(105, 105)], 12, "rua");
estradaCurva([pontoIndustrial(-105, 105), [-575, -230], [-570, -110], [-560, 0]], 12, "rua");
estradaCurva([pontoIndustrial(105, -105), [-180, -460], [-80, -470], [0, -470]], 12, "rua");

// VILA ANTIGA: uma praça redonda e ruas saindo dela como raios
export const VILA = { x: 360, z: 300, raio: 170 };
function pontoVila(graus, raio) {
  const a = graus * Math.PI / 180;
  return [VILA.x + Math.cos(a) * raio, VILA.z + Math.sin(a) * raio];
}
{
  const rotatoria = [];
  for (let g = 0; g <= 360; g += 15) rotatoria.push(pontoVila(g, 40));
  estradaCurva(rotatoria, 12, "rua");
  for (let k = 0; k < 6; k++) {
    const g = 206 + k * 60;
    const fim = k === 0 ? [CIDADE, CIDADE] : pontoVila(g, 150);
    estradaCurva([pontoVila(g, 40), pontoVila(g + 8, 95), fim], 10, "rua");
  }
  const arco = [];
  for (let g = 266; g <= 446; g += 15) arco.push(pontoVila(g, 100));
  estradaCurva(arco, 9, "rua");
  estrada(pontoVila(266, 150), [350, 0], 12, "rua");
  estradaCurva([pontoVila(86, 150), [320, 470], [262, 440], [CIDADE, 400]], 10, "rua");
}

// estrada de terra no meio da selva
estradaCurva([pontoAnel(198), [-760, -230], [-850, -170], [-880, -60], [-830, 30], [-900, 120], [-840, 220],
  [-740, 250], pontoAnel(162)], 10, "terra");
// ruas que levam do centro até o morro da favela
estradaCurva([[-CIDADE, 80], [-320, 72], [-400, 60]], 12, "rua");
estradaCurva([[-CIDADE, CIDADE], [-320, 262], [-400, 280]], 12, "rua");
// becos da favela (estreitos e tortos)
estradaCurva([[-400, 60], [-450, 75], [-490, 110], [-520, 160], [-560, 210], [-590, 270], pontoAnel(153)], 7, "beco");
estradaCurva([[-560, 0], [-545, 60], [-505, 130], [-470, 200], [-430, 265], [-400, 280]], 7, "beco");
estradaCurva([[-605, 60], [-570, 120], [-520, 160]], 7, "beco");
estradaCurva([[-490, 110], [-450, 160], [-470, 200]], 7, "beco");

// becos da cidade: algumas quadras ganham uma passagem estreita no meio
export const becosDaCidade = {};
{
  const sorteBeco = criarSorte(77);
  for (let bx = -CIDADE; bx < CIDADE; bx += QUADRA) {
    for (let bz = -CIDADE; bz < CIDADE; bz += QUADRA) {
      if (sorteBeco() > 0.45 || (Math.abs(bx + 40) < 50 && Math.abs(bz + 40) < 50)) continue;
      const cx = bx + QUADRA / 2;
      const cz = bz + QUADRA / 2;
      if (sorteBeco() < 0.5) {
        becosDaCidade[bx + "," + bz] = "x";
        estrada([bx + 7, cz], [bx + QUADRA - 7, cz], 7, "beco");
      } else {
        becosDaCidade[bx + "," + bz] = "z";
        estrada([cx, bz + 7], [cx, bz + QUADRA - 7], 7, "beco");
      }
    }
  }
}

// ---------------- RIO ----------------
// O rio corta o sul do mapa. Onde ele cruza uma estrada, nasce uma ponte.
export const LARGURA_RIO = 34;
export const rio = suavizar([[-300, 1010], [-250, 800], [-150, 640], [0, 605], [150, 625], [300, 585], [420, 600],
  [560, 700], [700, 830], [800, 1010]], 10);

// distância até o meio do rio guardada numa grade de 4 em 4 metros (para ser rápido)
const PASSO_RIO = 4;
const LADO_RIO = 2000 / PASSO_RIO + 1;
const gradeRio = new Float32Array(LADO_RIO * LADO_RIO).fill(999);
for (let i = 0; i < rio.length - 1; i++) {
  const a = rio[i];
  const b = rio[i + 1];
  const x1 = Math.floor((Math.min(a[0], b[0]) - 50 + 1000) / PASSO_RIO);
  const x2 = Math.ceil((Math.max(a[0], b[0]) + 50 + 1000) / PASSO_RIO);
  const z1 = Math.floor((Math.min(a[1], b[1]) - 50 + 1000) / PASSO_RIO);
  const z2 = Math.ceil((Math.max(a[1], b[1]) + 50 + 1000) / PASSO_RIO);
  for (let gz = Math.max(0, z1); gz <= Math.min(LADO_RIO - 1, z2); gz++) {
    for (let gx = Math.max(0, x1); gx <= Math.min(LADO_RIO - 1, x2); gx++) {
      const d = distanciaSegmento(gx * PASSO_RIO - 1000, gz * PASSO_RIO - 1000, a, b);
      const k = gz * LADO_RIO + gx;
      if (d < gradeRio[k]) gradeRio[k] = d;
    }
  }
}

// distância até a margem do rio (negativa = dentro da água)
export function distanciaRio(x, z) {
  const fx = (x + 1000) / PASSO_RIO;
  const fz = (z + 1000) / PASSO_RIO;
  const gx = Math.floor(fx);
  const gz = Math.floor(fz);
  if (gx < 0 || gz < 0 || gx >= LADO_RIO - 1 || gz >= LADO_RIO - 1) return 999;
  const tx = fx - gx;
  const tz = fz - gz;
  const k = gz * LADO_RIO + gx;
  // mistura os 4 cantos da célula para a margem ficar lisa
  const d = gradeRio[k] * (1 - tx) * (1 - tz) + gradeRio[k + 1] * tx * (1 - tz) +
    gradeRio[k + LADO_RIO] * (1 - tx) * tz + gradeRio[k + LADO_RIO + 1] * tx * tz;
  return d - LARGURA_RIO / 2;
}

// ---------------- MORROS ----------------
// Cada morro é um "calombo": altura h no meio, sumindo até a borda (raio r)
export const morros = [
  { x: -530, z: 170, h: 30, r: 190 },   // morro da favela
  { x: 410, z: -370, h: 36, r: 220 },   // morro do mirante
  { x: 330, z: 330, h: 10, r: 170 },    // colina da vila antiga
  { x: -150, z: 520, h: 7, r: 110 },    // colinas do bairro
  { x: 170, z: 540, h: 9, r: 120 },
  { x: -820, z: -330, h: 28, r: 180 },  // selva
  { x: -860, z: 380, h: 24, r: 170 },
  { x: -640, z: -600, h: 20, r: 150 },
  { x: -260, z: -840, h: 55, r: 230 },  // montanhas nevadas
  { x: 220, z: -860, h: 50, r: 220 },
  { x: 0, z: -570, h: 12, r: 150 },
  { x: -420, z: -640, h: 14, r: 140 },  // campo
  { x: 720, z: -200, h: 8, r: 140 },    // dunas do deserto
  { x: 760, z: 160, h: 7, r: 130 },
  { x: 660, z: 470, h: 16, r: 150 }
];

// altura do terreno sem o rio (é a altura das estradas e das pontes)
export function alturaTerreno(x, z) {
  let h = 0;
  for (const m of morros) {
    const d = Math.hypot(x - m.x, z - m.z);
    if (d >= m.r) continue;
    const t = 1 - d / m.r;
    h += m.h * t * t * (3 - 2 * t);
  }
  // perto do rio o chão volta a ficar plano
  const margem = distanciaRio(x, z);
  if (margem < 40) {
    const t = Math.max(0, (margem - 10) / 30);
    h *= t * t * (3 - 2 * t);
  }
  return h;
}

// altura do chão de verdade: o terreno com o buraco do rio
export function alturaChao(x, z) {
  const meio = distanciaRio(x, z) + LARGURA_RIO / 2;
  const t = Math.max(0, Math.min(1, (meio - 11) / 16));
  return alturaTerreno(x, z) - 3.5 * (1 - t * t * (3 - 2 * t));
}

// ---------------- REGIÕES ----------------
// Ao sul da cidade a grama vai ganhando neve aos poucos até virar o bioma de neve
export const INICIO_NEVE = 410;  // a partir daqui (indo para o sul) é neve de verdade
const COMECO_TRANSICAO = 290;    // aqui começam as primeiras manchas de neve
export function fatorNeve(x, z) {
  if (!(z < 0 && Math.abs(x) <= -z)) return 0;
  return Math.max(0, Math.min(1, (-z - COMECO_TRANSICAO) / (INICIO_NEVE - COMECO_TRANSICAO + 50)));
}
// número "aleatório" fixo para cada lugar (o mesmo ponto sempre dá o mesmo número)
export function sorteDoLugar(x, z) {
  const v = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453;
  return v - Math.floor(v);
}
// na transição: quanto mais neve, mais pinheiros no lugar das árvores comuns
function arvoreDoLugar(x, z) {
  return sorteDoLugar(x, z) < fatorNeve(x, z) * 1.2 ? "pinheiro" : "arvore";
}

export function regiao(x, z) {
  if (Math.max(Math.abs(x), Math.abs(z)) <= CIDADE + 40) return "cidade";
  if (x >= -615 && x <= -450 && z >= 30 && z <= 310) return "favela";
  if (x >= -290 && x <= 290 && z >= 445 && z <= 580) return "bairro";
  const dx = x - INDUSTRIAL.x;
  const dz = z - INDUSTRIAL.z;
  const u = dx * Math.cos(INDUSTRIAL.ang) + dz * Math.sin(INDUSTRIAL.ang);
  const v = -dx * Math.sin(INDUSTRIAL.ang) + dz * Math.cos(INDUSTRIAL.ang);
  if (Math.abs(u) <= INDUSTRIAL.meio && Math.abs(v) <= INDUSTRIAL.meio) return "industrial";
  if (Math.hypot(x - MIRANTE.x, z - MIRANTE.z) < MIRANTE.raio) return "mirante";
  if (Math.hypot(x - VILA.x, z - VILA.z) < VILA.raio) return "vila";
  if (x > 0 && Math.abs(z) < x) return "deserto";
  if (z < 0 && Math.abs(x) <= -z) return -z > INICIO_NEVE ? "neve" : "campo";
  if (x < 0 && Math.hypot(x, z) > RAIO_ANEL + 20) return "selva";
  return "campo";
}

// ---------------- MAPA DE ESTRADAS EM GRADE ----------------
// Para saber rápido se um ponto está no asfalto, o mundo vira uma grade de 2 em 2 metros.
export const CELULA = 2;
export const LADO_GRADE = 1000; // 2000 metros / 2
const naEstradaGrade = new Uint8Array(LADO_GRADE * LADO_GRADE);

for (const e of estradas) {
  const meia = e.largura / 2;
  const x1 = Math.min(e.a[0], e.b[0]) - meia;
  const x2 = Math.max(e.a[0], e.b[0]) + meia;
  const z1 = Math.min(e.a[1], e.b[1]) - meia;
  const z2 = Math.max(e.a[1], e.b[1]) + meia;
  for (let gz = Math.floor((z1 + 1000) / CELULA); gz <= Math.floor((z2 + 1000) / CELULA); gz++) {
    for (let gx = Math.floor((x1 + 1000) / CELULA); gx <= Math.floor((x2 + 1000) / CELULA); gx++) {
      if (gx < 0 || gz < 0 || gx >= LADO_GRADE || gz >= LADO_GRADE) continue;
      const px = gx * CELULA - 1000 + 1;
      const pz = gz * CELULA - 1000 + 1;
      if (distanciaSegmento(px, pz, e.a, e.b) <= meia) naEstradaGrade[gz * LADO_GRADE + gx] = 1;
    }
  }
}

// ---------------- PONTES ----------------
// Cada trecho de estrada que passa por cima do rio vira uma ponte { a, b, largura }
export const pontes = [];
for (const e of estradas) {
  const dx = e.b[0] - e.a[0];
  const dz = e.b[1] - e.a[1];
  const comp = Math.hypot(dx, dz);
  let inicio = -1;
  for (let d = 0; d <= comp + 1; d += 1) {
    const dd = Math.min(d, comp);
    const sobre = d <= comp && distanciaRio(e.a[0] + dx * dd / comp, e.a[1] + dz * dd / comp) < 9;
    if (sobre && inicio < 0) inicio = dd;
    if (!sobre && inicio >= 0) {
      const ini = inicio - 3;
      const fim = dd + 3;
      pontes.push({
        a: [e.a[0] + dx * ini / comp, e.a[1] + dz * ini / comp],
        b: [e.a[0] + dx * fim / comp, e.a[1] + dz * fim / comp],
        largura: e.largura
      });
      inicio = -1;
    }
  }
}

export function naEstrada(x, z) {
  const gx = Math.floor((x + 1000) / CELULA);
  const gz = Math.floor((z + 1000) / CELULA);
  if (gx < 0 || gz < 0 || gx >= LADO_GRADE || gz >= LADO_GRADE) return false;
  return naEstradaGrade[gz * LADO_GRADE + gx] === 1;
}

// altura onde o carro fica: em cima da estrada (e das pontes) ou no chão
export function alturaDoCarro(x, z) {
  return naEstrada(x, z) ? alturaTerreno(x, z) : alturaChao(x, z);
}

// distância até a estrada mais perto (usado para não colocar árvore no meio da pista)
export function distanciaEstrada(x, z) {
  let menor = Infinity;
  for (const e of estradas) {
    const d = distanciaSegmento(x, z, e.a, e.b) - e.largura / 2;
    if (d < menor) menor = d;
  }
  return menor;
}

// Como o chão se comporta: aderência (grip) e velocidade máxima
export function superficie(x, z) {
  const r = regiao(x, z);
  if (naEstrada(x, z)) {
    if (r === "neve") return { nome: "gelo", grip: 0.82, maxima: 1, terra: false };
    if (r === "selva") return { nome: "terra", grip: 0.88, maxima: 0.95, terra: true };
    return { nome: "asfalto", grip: 1, maxima: 1, terra: false };
  }
  if (distanciaRio(x, z) < 2) return { nome: "água", grip: 0.5, maxima: 0.35, terra: true };
  if (r === "deserto") return { nome: "areia", grip: 0.72, maxima: 0.8, terra: true };
  if (r === "favela") return { nome: "terra", grip: 0.82, maxima: 0.8, terra: true };
  if (r === "selva") return { nome: "mato", grip: 0.7, maxima: 0.72, terra: true };
  if (r === "neve") return { nome: "neve", grip: 0.6, maxima: 0.82, terra: true };
  if (r === "cidade") return { nome: "calçada", grip: 0.9, maxima: 0.85, terra: false };
  return { nome: "grama", grip: 0.78, maxima: 0.78, terra: true };
}

// ---------------- OBSTÁCULOS ----------------
// caixas: prédios e rochas grandes { x, z, l, p, a } (centro, largura, profundidade, altura)
// circulos: árvores, cactos, postes { x, z, r, tipo }
export const caixas = [];
export const circulos = [];
export const enfeites = []; // coisas só para enfeitar (sem batida)

const corredores = []; // trechos fora da estrada usados pelas corridas (ficam livres)

export function liberarCorredor(pontos, raio, fechado) {
  for (let i = 0; i < pontos.length - (fechado ? 0 : 1); i++) {
    corredores.push({ a: pontos[i], b: pontos[(i + 1) % pontos.length], r: raio });
  }
}

function noCorredor(x, z, folga) {
  for (const c of corredores) {
    if (distanciaSegmento(x, z, c.a, c.b) < c.r + folga) return true;
  }
  return false;
}

export function gerarObstaculos() {
  const sorte = criarSorte(2026);
  // prédios da cidade
  for (let bx = -CIDADE; bx < CIDADE; bx += QUADRA) {
    for (let bz = -CIDADE; bz < CIDADE; bz += QUADRA) {
      const cx = bx + QUADRA / 2;
      const cz = bz + QUADRA / 2;
      const centro = Math.hypot(cx, cz);
      const beco = becosDaCidade[bx + "," + bz];
      // algumas quadras viram praça
      if ((sorte() < 0.12 && !beco) || (Math.abs(cx) < 50 && Math.abs(cz) < 50)) {
        for (let k = 0; k < 6; k++) {
          circulos.push({ x: cx + (sorte() - 0.5) * 50, z: cz + (sorte() - 0.5) * 50, r: 1.2, tipo: "arvore" });
        }
        enfeites.push({ tipo: "praca", x: cx, z: cz });
        continue;
      }
      const util = QUADRA - 14 - 8; // tira a rua e a calçada
      const partes = sorte() < 0.4 && !beco ? 1 : 2;
      const tam = util / partes;
      for (let i = 0; i < partes; i++) {
        for (let j = 0; j < partes; j++) {
          let l = tam - 4 - sorte() * 6;
          let p = tam - 4 - sorte() * 6;
          // deixa espaço para o beco passar no meio da quadra
          if (beco === "z") l = Math.min(l, 18);
          if (beco === "x") p = Math.min(p, 18);
          const alturaBase = Math.max(12, 90 - centro * 0.17);
          caixas.push({
            x: bx + 11 + tam * i + tam / 2, z: bz + 11 + tam * j + tam / 2,
            l: l, p: p, a: alturaBase * (0.5 + sorte() * 0.8), tipo: "predio", cor: Math.floor(sorte() * 6)
          });
        }
      }
    }
  }
  // natureza fora da cidade
  let tentativas = 0;
  while (tentativas < 9000) {
    tentativas++;
    const ang = sorte() * Math.PI * 2;
    const raio = CIDADE + 50 + sorte() * (LIMITE - CIDADE - 30);
    const x = Math.cos(ang) * raio;
    const z = Math.sin(ang) * raio;
    const reg = regiao(x, z);
    if (reg !== "deserto" && reg !== "neve" && reg !== "campo") continue;
    if (distanciaRio(x, z) < 6) continue;
    if (distanciaEstrada(x, z) < 8) continue;
    if (noCorredor(x, z, 8)) continue;
    const s = sorte();
    if (reg === "deserto") {
      if (s < 0.02) caixas.push({ x: x, z: z, l: 18 + sorte() * 20, p: 18 + sorte() * 20, a: 12 + sorte() * 20, tipo: "mesa" });
      else if (s < 0.25) circulos.push({ x: x, z: z, r: 0.6, tipo: "cacto" });
      else if (s < 0.33) circulos.push({ x: x, z: z, r: 1.6, tipo: "pedra" });
    } else if (reg === "neve" || fatorNeve(x, z) > 0) {
      if (s < 0.45) circulos.push({ x: x, z: z, r: 1.1, tipo: reg === "neve" ? "pinheiro" : arvoreDoLugar(x, z) });
      else if (s < 0.5) circulos.push({ x: x, z: z, r: 1.6, tipo: "pedra" });
    } else {
      if (s < 0.4) circulos.push({ x: x, z: z, r: 1.2, tipo: "arvore" });
      else if (s < 0.43) circulos.push({ x: x, z: z, r: 1.4, tipo: "pedra" });
      else if (s < 0.46 && distanciaEstrada(x, z) > 20) enfeites.push({ tipo: "fazenda", x: x, z: z, ang: sorte() * Math.PI });
    }
  }
  gerarSelva(sorte);
  gerarFavela(sorte);
  gerarBairro(sorte);
  gerarIndustrial(sorte);
  gerarVila(sorte);
  gerarMaisArvores();
  gerarBiomas();
  gerarParque();
  gerarDetalhesBecos();
  // torre de rádio no alto do morro do mirante
  circulos.push({ x: MIRANTE.x + 18, z: MIRANTE.z, r: 2, tipo: "torre" });
  gerarBarreirasDoRio();
  // postes de luz ao lado das ruas e da rodovia (só enfeite)
  for (const e of estradas) {
    if (e.curva || e.tipo === "beco") continue;
    const dx = e.b[0] - e.a[0];
    const dz = e.b[1] - e.a[1];
    const comp = Math.hypot(dx, dz);
    const nx = -dz / comp;
    const nz = dx / comp;
    const passo = e.tipo === "rodovia" ? comp : 40;
    for (let d = 20; d < comp; d += passo) {
      const px = e.a[0] + dx * d / comp + nx * (e.largura / 2 + 1.5);
      const pz = e.a[1] + dz * d / comp + nz * (e.largura / 2 + 1.5);
      if (naEstrada(px, pz)) continue;
      enfeites.push({ tipo: "poste", x: px, z: pz, ang: Math.atan2(-nx, -nz) });
    }
  }
  // postes nas ruas com curva (a cada 7 pontos, uns 40 metros)
  for (const c of caminhos) {
    if (c.tipo !== "rua") continue;
    for (let i = 3; i < c.pontos.length - 1; i += 7) {
      const a = c.pontos[i];
      const b = c.pontos[i + 1];
      const comp = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const nx = -(b[1] - a[1]) / comp;
      const nz = (b[0] - a[0]) / comp;
      const px = a[0] + nx * (c.largura / 2 + 1.5);
      const pz = a[1] + nz * (c.largura / 2 + 1.5);
      if (naEstrada(px, pz) || distanciaRio(px, pz) < 3) continue;
      enfeites.push({ tipo: "poste", x: px, z: pz, ang: Math.atan2(-nx, -nz) });
    }
  }
  montarGradeColisao();
}

// SELVA: árvores grandes, palmeiras e muito mato, bem fechado
function gerarSelva(sorte) {
  for (let k = 0; k < 22000; k++) {
    const ang = sorte() * Math.PI * 2;
    const raio = RAIO_ANEL + 20 + sorte() * (LIMITE - RAIO_ANEL - 20);
    const x = Math.cos(ang) * raio;
    const z = Math.sin(ang) * raio;
    if (regiao(x, z) !== "selva") continue;
    if (distanciaEstrada(x, z) < 5 || noCorredor(x, z, 6) || distanciaRio(x, z) < 4) continue;
    const s = sorte();
    if (s < 0.3) circulos.push({ x: x, z: z, r: 1.5, tipo: "arvoreSelva" });
    else if (s < 0.5) circulos.push({ x: x, z: z, r: 0.6, tipo: "palmeira" });
    else enfeites.push({ tipo: "arbusto", x: x, z: z });
  }
}

// FAVELA: muitas casinhas coloridas, coladas umas nas outras, com 1 a 3 andares
function gerarFavela(sorte) {
  for (let x = -612; x <= -452; x += 6.5) {
    for (let z = 32; z <= 308; z += 6.5) {
      const hx = x + (sorte() - 0.5) * 1.5;
      const hz = z + (sorte() - 0.5) * 1.5;
      const l = 4.2 + sorte() * 1.6;
      const p = 4.2 + sorte() * 1.6;
      const andares = 1 + Math.floor(sorte() * 3);
      const cor = Math.floor(sorte() * 6);
      const temCaixa = sorte() < 0.45;
      if (sorte() < 0.06) continue; // um terreno vazio de vez em quando
      if (regiao(hx, hz) !== "favela") continue;
      if (distanciaEstrada(hx, hz) < 4.5 || noCorredor(hx, hz, 4)) continue;
      caixas.push({ x: hx, z: hz, l: l, p: p, a: andares * 3, tipo: "casa", cor: cor, caixaDagua: temCaixa });
    }
  }
}

// BAIRRO e MORRO DO MIRANTE: casas com telhado dos dois lados das ruas com curva
function gerarBairro(sorte) {
  const casas = [];
  for (const c of caminhos) {
    if (c.tipo !== "rua") continue;
    for (let i = 1; i < c.pontos.length - 1; i += 2) {
      const a = c.pontos[i];
      const b = c.pontos[i + 1];
      const comp = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const nx = -(b[1] - a[1]) / comp;
      const nz = (b[0] - a[0]) / comp;
      for (const lado of [-1, 1]) {
        const x = a[0] + nx * lado * (c.largura / 2 + 8);
        const z = a[1] + nz * lado * (c.largura / 2 + 8);
        const reg = regiao(x, z);
        if (reg !== "bairro" && reg !== "mirante") continue;
        if (distanciaEstrada(x, z) < 6 || distanciaRio(x, z) < 8) continue;
        let perto = false;
        for (const o of casas) if (Math.hypot(o.x - x, o.z - z) < 13) perto = true;
        if (perto) continue;
        // a casa fica de frente para a rua
        const casa = { x: x, z: z, l: 8, p: 8, a: 4, tipo: "sobrado", cor: Math.floor(sorte() * 4),
          ang: Math.atan2(-nx * lado, -nz * lado) };
        casas.push(casa);
        caixas.push(casa);
        // uma árvore no quintal
        const ax = x + nx * lado * 8;
        const az = z + nz * lado * 8;
        if (sorte() < 0.6 && distanciaEstrada(ax, az) > 3 && distanciaRio(ax, az) > 4) {
          circulos.push({ x: ax, z: az, r: 1.2, tipo: "arvore" });
        }
      }
    }
  }
}

// DISTRITO INDUSTRIAL: galpões grandes, chaminés e pilhas de contêineres
// Como a grade é girada, os galpões batem com uma fila de círculos (as caixas de batida não giram)
function gerarIndustrial(sorte) {
  const cos = Math.cos(INDUSTRIAL.ang);
  const sen = Math.sin(INDUSTRIAL.ang);
  const giro = Math.atan2(cos, sen); // giro do desenho: o comprimento fica ao longo da grade
  for (const bu of [-70, 0, 70]) {
    for (const bv of [-70, 0, 70]) {
      const centro = pontoIndustrial(bu, bv);
      const s = sorte();
      if (s < 0.25) {
        // pátio de contêineres
        for (let i = -1; i <= 1; i++) {
          for (let j = -2; j <= 2; j++) {
            const p = pontoIndustrial(bu + i * 14, bv + j * 8);
            enfeites.push({ tipo: "conteiner", x: p[0], z: p[1], ang: giro, cor: Math.floor(sorte() * 4), andares: 1 + Math.floor(sorte() * 2) });
            circulos.push({ x: p[0], z: p[1], r: 3, tipo: "bloco" });
          }
        }
        continue;
      }
      const l = 40 + sorte() * 8; // comprimento (ao longo de u)
      const p = 22 + sorte() * 6; // largura (ao longo de v)
      const a = 9 + sorte() * 4;
      enfeites.push({ tipo: "galpao", x: centro[0], z: centro[1], ang: giro, l: l, p: p, a: a, cor: Math.floor(sorte() * 3) });
      const n = Math.ceil(l / p) + 1;
      for (let k = 0; k < n; k++) {
        const u = bu - (l / 2 - p / 2) + (l - p) * k / (n - 1);
        const q = pontoIndustrial(u, bv);
        circulos.push({ x: q[0], z: q[1], r: p / 2, tipo: "bloco" });
      }
      if (s > 0.6) {
        const c = pontoIndustrial(bu + l / 2 - 4, bv + p / 2 + 3);
        circulos.push({ x: c[0], z: c[1], r: 1.6, tipo: "chamine" });
      }
    }
  }
}

// VILA ANTIGA: casarões coloridos de frente para as ruas, e a praça no meio
function gerarVila(sorte) {
  enfeites.push({ tipo: "praca", x: VILA.x, z: VILA.z });
  for (let k = 0; k < 6; k++) {
    const a = k * Math.PI / 3;
    circulos.push({ x: VILA.x + Math.cos(a) * 16, z: VILA.z + Math.sin(a) * 16, r: 1.2, tipo: "arvore" });
  }
  const casas = [];
  for (let x = VILA.x - VILA.raio; x <= VILA.x + VILA.raio; x += 10) {
    for (let z = VILA.z - VILA.raio; z <= VILA.z + VILA.raio; z += 10) {
      if (regiao(x, z) !== "vila") continue;
      const d = distanciaEstrada(x, z);
      if (d < 5.5 || d > 12 || distanciaRio(x, z) < 8 || noCorredor(x, z, 6)) continue;
      let perto = false;
      for (const o of casas) if (Math.hypot(o.x - x, o.z - z) < 11) perto = true;
      if (perto) continue;
      const rua = estradaMaisPerto(x, z);
      const casa = {
        x: x, z: z, l: 9, p: 9, a: 5.5 + Math.floor(sorte() * 2) * 3, tipo: "casarao",
        cor: Math.floor(sorte() * 5), ang: Math.atan2(rua.x - x, rua.z - z)
      };
      casas.push(casa);
      caixas.push(casa);
    }
  }
}

// MAIS ÁRVORES onde tem grama: campo, bairro, morro do mirante e praças
// Usa uma semente própria para não mudar o resto do mundo
function gerarMaisArvores() {
  const sorte = criarSorte(4242);
  const casas = caixas.filter(function (c) { return c.tipo === "sobrado"; });
  const fazendas = enfeites.filter(function (e) { return e.tipo === "fazenda"; });
  function lugarLivre(x, z) {
    if (Math.hypot(x, z) > LIMITE - 10) return false;
    const reg = regiao(x, z);
    if (reg !== "campo" && reg !== "bairro" && reg !== "mirante") return false;
    if (naEstrada(x, z) || distanciaRio(x, z) < 6) return false;
    if (noCorredor(x, z, 6)) return false;
    if (Math.hypot(x - MIRANTE.x - 18, z - MIRANTE.z) < 8) return false; // torre de rádio
    for (const c of casas) if (Math.abs(c.x - x) < 8 && Math.abs(c.z - z) < 8) return false;
    for (const f of fazendas) if (Math.hypot(f.x - x, f.z - z) < 14) return false;
    return distanciaEstrada(x, z) > 5;
  }
  // bosques: um centro e várias árvores em volta
  for (let k = 0; k < 900; k++) {
    const cx = (sorte() * 2 - 1) * LIMITE;
    const cz = (sorte() * 2 - 1) * LIMITE;
    const quantas = 2 + Math.floor(sorte() * 6);
    for (let n = 0; n < quantas; n++) {
      const x = cx + (sorte() - 0.5) * 26;
      const z = cz + (sorte() - 0.5) * 26;
      if (lugarLivre(x, z)) circulos.push({ x: x, z: z, r: 1.2, tipo: arvoreDoLugar(x, z) });
    }
  }
  // praças: uma roda de árvores perto da borda da grama
  for (const p of enfeites.filter(function (e) { return e.tipo === "praca"; })) {
    for (let k = 0; k < 10; k++) {
      const a = k * Math.PI / 5 + 0.3;
      const x = p.x + Math.cos(a) * 24;
      const z = p.z + Math.sin(a) * 24;
      if (naEstrada(x, z) || noCorredor(x, z, 4)) continue;
      circulos.push({ x: x, z: z, r: 1.2, tipo: "arvore" });
    }
  }
}

// ---------------- CARACTERÍSTICAS DE CADA BIOMA ----------------
// neve: cabanas com chaminé e bonecos de neve · deserto: casas de adobe
// selva: ocas de palha · os animais ficam em "animais" (o desenho e o movimento estão em animais.js)
export const animais = [];

function gerarBiomas() {
  const sorte = criarSorte(777);
  const casas = [];
  const limite = { neve: 22, deserto: 18, selva: 12 };
  const contagem = { neve: 0, deserto: 0, selva: 0 };
  // casas na beira das estradas de cada bioma
  for (const e of estradas) {
    const dx = e.b[0] - e.a[0];
    const dz = e.b[1] - e.a[1];
    const comp = Math.hypot(dx, dz);
    const nx = -dz / comp;
    const nz = dx / comp;
    for (let d = 0; d < comp; d += 22) {
      if (sorte() > 0.35) continue;
      const lado = sorte() < 0.5 ? 1 : -1;
      const x = e.a[0] + dx * d / comp + nx * lado * (e.largura / 2 + 20);
      const z = e.a[1] + dz * d / comp + nz * lado * (e.largura / 2 + 20);
      const reg = regiao(x, z);
      if (limite[reg] === undefined || contagem[reg] >= limite[reg]) continue;
      if (naEstrada(x, z) || distanciaRio(x, z) < 10 || noCorredor(x, z, 5)) continue;
      if (distanciaEstrada(x, z) < 6.5) continue;
      if (casas.some(function (c) { return Math.hypot(c.x - x, c.z - z) < 30; })) continue;
      contagem[reg]++;
      const deitada = sorte() < 0.5; // casa virada de frente para x ou para z
      if (reg === "neve") {
        const casa = { x: x, z: z, l: deitada ? 8 : 6.5, p: deitada ? 6.5 : 8, a: 3.6, tipo: "cabana", ang: deitada ? Math.PI / 2 : 0 };
        caixas.push(casa); casas.push(casa);
        // boneco de neve no quintal
        if (sorte() < 0.7) {
          const bx = x + (sorte() < 0.5 ? -1 : 1) * 7;
          const bz = z + (sorte() - 0.5) * 6;
          if (!naEstrada(bx, bz)) circulos.push({ x: bx, z: bz, r: 0.8, tipo: "boneco" });
        }
      } else if (reg === "deserto") {
        const casa = { x: x, z: z, l: 7 + sorte() * 3, p: 7 + sorte() * 3, a: 3.2 + Math.floor(sorte() * 2) * 2.8, tipo: "adobe", cor: Math.floor(sorte() * 3), ang: 0 };
        caixas.push(casa); casas.push(casa);
      } else {
        const casa = { x: x, z: z, r: 3.6, tipo: "oca" };
        circulos.push(casa); casas.push(casa);
      }
    }
  }
  // tira árvores, pedras e mato que ficaram dentro das casas
  const ficam = circulos.filter(function (o) {
    if (o.tipo === "oca" || o.tipo === "boneco" || o.tipo === "agua" || o.tipo === "grade") return true;
    return !casas.some(function (c) { return Math.abs(c.x - o.x) < 7.5 && Math.abs(c.z - o.z) < 7.5; });
  });
  circulos.length = 0;
  for (const o of ficam) circulos.push(o);
  const enfeitesFicam = enfeites.filter(function (o) {
    return o.tipo !== "arbusto" || !casas.some(function (c) { return Math.abs(c.x - o.x) < 6 && Math.abs(c.z - o.z) < 6; });
  });
  enfeites.length = 0;
  for (const o of enfeitesFicam) enfeites.push(o);

  // ANIMAIS: ursos polares na neve, camelos no deserto e vacas perto das fazendas
  function bando(tipo, regioes, quantos, grupo) {
    let feitos = 0;
    for (let t = 0; t < 4000 && feitos < quantos; t++) {
      const x = (sorte() * 2 - 1) * LIMITE;
      const z = (sorte() * 2 - 1) * LIMITE;
      if (Math.hypot(x, z) > LIMITE - 30 || regioes.indexOf(regiao(x, z)) < 0) continue;
      if (naEstrada(x, z) || distanciaRio(x, z) < 15 || noCorredor(x, z, 10)) continue;
      const n = 1 + Math.floor(sorte() * grupo);
      for (let k = 0; k < n; k++) {
        animais.push({ tipo: tipo, casaX: x, casaZ: z, x: x + (sorte() - 0.5) * 8, z: z + (sorte() - 0.5) * 8, ang: sorte() * Math.PI * 2 });
      }
      feitos++;
    }
  }
  bando("urso", ["neve"], 10, 3);
  bando("camelo", ["deserto"], 10, 4);
  // vacas só em algumas fazendas (no máximo umas 45 no mapa)
  for (const f of enfeites.filter(function (e) { return e.tipo === "fazenda"; })) {
    if (sorte() > 0.3 || animais.filter(function (a) { return a.tipo === "vaca"; }).length > 45) continue;
    const n = 2 + Math.floor(sorte() * 3);
    for (let k = 0; k < n; k++) {
      const x = f.x + 16 + sorte() * 10;
      const z = f.z + (sorte() - 0.5) * 20;
      animais.push({ tipo: "vaca", casaX: x, casaZ: z, x: x, z: z, ang: sorte() * Math.PI * 2 });
    }
  }
}

// ---------------- PARQUE ----------------
// Fica do lado oeste da cidade. Tem pista de corrida, brinquedos, piquenique,
// barraquinhas de comida e área para os cachorros. (desenho em parque.js, pessoas em pedestres.js)
export const PARQUE = { x: -350, z: -140, l: 130, p: 110 };

// ponto do parque: u anda no eixo x e v no eixo z, a partir do meio
export function pontoParque(u, v) { return [PARQUE.x + u, PARQUE.z + v]; }

// pista de corrida: retângulo de cantos redondos
function pistaDoParque() {
  const pts = [];
  const a = PARQUE.l / 2 - 9;
  const b = PARQUE.p / 2 - 9;
  const r = 14;
  const cantos = [[a - r, b - r, 0], [-(a - r), b - r, 90], [-(a - r), -(b - r), 180], [a - r, -(b - r), 270]];
  for (const c of cantos) {
    for (let g = 0; g <= 90; g += 10) {
      const ang = (c[2] + g) * Math.PI / 180;
      pts.push(pontoParque(c[0] + Math.cos(ang) * r, c[1] + Math.sin(ang) * r));
    }
  }
  return pts;
}

// balanço: cada cadeira vai e volta (o mesmo ângulo para o desenho e para a criança sentada)
export function anguloBalanco(k, t) { return Math.sin(t * 2.1 + k * 1.7) * 0.55; }
export function anguloGangorra(t) { return Math.sin(t * 1.3) * 0.28; }

function gerarParque() {
  const P = PARQUE;
  const dentro = function (x, z, folga) { return Math.abs(x - P.x) < P.l / 2 + folga && Math.abs(z - P.z) < P.p / 2 + folga; };
  // limpa o terreno (árvores, pedras, fazendas, animais)
  const ficam = circulos.filter(function (o) { return !dentro(o.x, o.z, 4); });
  circulos.length = 0;
  for (const o of ficam) circulos.push(o);
  const enf = enfeites.filter(function (o) { return !dentro(o.x, o.z, 12); });
  enfeites.length = 0;
  for (const o of enf) enfeites.push(o);
  const bichos = animais.filter(function (o) { return !dentro(o.casaX, o.casaZ, 30); });
  animais.length = 0;
  for (const o of bichos) animais.push(o);

  P.pista = pistaDoParque();
  // árvores em volta do parque e alguns grupos lá dentro
  const sorte = criarSorte(555);
  for (let u = -P.l / 2 + 2; u <= P.l / 2 - 2; u += 11) {
    for (const v of [-P.p / 2 + 2.5, P.p / 2 - 2.5]) {
      const q = pontoParque(u + (sorte() - 0.5) * 3, v);
      circulos.push({ x: q[0], z: q[1], r: 1.2, tipo: "arvore" });
    }
  }
  for (let v = -P.p / 2 + 12; v <= P.p / 2 - 12; v += 11) {
    for (const u of [-P.l / 2 + 2.5, P.l / 2 - 2.5]) {
      const q = pontoParque(u, v + (sorte() - 0.5) * 3);
      circulos.push({ x: q[0], z: q[1], r: 1.2, tipo: "arvore" });
    }
  }
  for (const g of [[-5, 32], [5, -5], [-40, -15], [42, 30]]) {
    for (let k = 0; k < 3; k++) {
      const q = pontoParque(g[0] + (sorte() - 0.5) * 10, g[1] + (sorte() - 0.5) * 8);
      circulos.push({ x: q[0], z: q[1], r: 1.2, tipo: "arvore" });
    }
  }
  // PARQUINHO (canto nordeste)
  P.balancos = { x: pontoParque(26, 30)[0], z: pontoParque(26, 30)[1], cadeiras: 3 };
  P.escorregador = { x: pontoParque(40, 16)[0], z: pontoParque(40, 16)[1] };
  P.gangorra = { x: pontoParque(18, 12)[0], z: pontoParque(18, 12)[1] };
  P.trepa = { x: pontoParque(30, 6)[0], z: pontoParque(30, 6)[1] };
  P.areia = { x: pontoParque(28, 18)[0], z: pontoParque(28, 18)[1] };
  circulos.push({ x: P.balancos.x - 4, z: P.balancos.z, r: 0.5, tipo: "brinquedo" });
  circulos.push({ x: P.balancos.x + 4, z: P.balancos.z, r: 0.5, tipo: "brinquedo" });
  circulos.push({ x: P.escorregador.x, z: P.escorregador.z, r: 1.6, tipo: "brinquedo" });
  circulos.push({ x: P.trepa.x, z: P.trepa.z, r: 2, tipo: "brinquedo" });
  // PIQUENIQUE (canto noroeste): toalhas no chão e mesas
  P.toalhas = [];
  for (const t of [[-42, 30], [-30, 34], [-20, 24], [-36, 18], [-24, 10]]) {
    const q = pontoParque(t[0], t[1]);
    P.toalhas.push({ x: q[0], z: q[1], ang: sorte() * Math.PI, cor: Math.floor(sorte() * 4) });
  }
  P.mesas = [];
  for (const t of [[-46, 6], [-12, 36]]) {
    const q = pontoParque(t[0], t[1]);
    P.mesas.push({ x: q[0], z: q[1] });
    circulos.push({ x: q[0], z: q[1], r: 1.6, tipo: "mesa" });
  }
  // BARRAQUINHAS DE COMIDA (lado sul, viradas para o meio do parque)
  P.barracas = [];
  ["PIPOCA", "CACHORRO-QUENTE", "SORVETE", "PASTEL"].forEach(function (nome, k) {
    const q = pontoParque(-24 + k * 15, -32);
    const b = { x: q[0], z: q[1], nome: nome, cor: k };
    P.barracas.push(b);
    caixas.push({ x: q[0], z: q[1], l: 3.6, p: 2.4, a: 2.6, tipo: "barraca" });
  });
  // BANCOS em volta da pista
  P.bancos = [];
  for (const t of [[-20, -44], [10, -44], [-58, 0], [58, -10], [0, 44], [-30, 44]]) {
    const q = pontoParque(t[0], t[1]);
    const ang = Math.abs(t[0]) > 50 ? (t[0] > 0 ? -Math.PI / 2 : Math.PI / 2) : (t[1] > 0 ? Math.PI : 0);
    P.bancos.push({ x: q[0], z: q[1], ang: ang });
  }
  // ÁREA DOS CACHORROS (sudeste)
  const c = pontoParque(30, -14);
  P.cachorros = { x: c[0], z: c[1], raio: 16 };
}

// ---------------- DETALHES DOS BECOS ----------------
// Cada beco ganha lixo, caixas, sacos e grafites. Em alguns fica um grupo (gangue) em volta de um barril com fogo.
export const becos = [];
const CORES_GANGUE = ["#2e9e3a", "#7a2fb0", "#e8c21c", "#2a6fd0"];

function gerarDetalhesBecos() {
  const sorte = criarSorte(1992);
  for (const chave of Object.keys(becosDaCidade)) {
    const partes = chave.split(",");
    const bx = Number(partes[0]);
    const bz = Number(partes[1]);
    const tipo = becosDaCidade[chave];
    const b = {
      bx: bx, bz: bz, tipo: tipo, gangue: sorte() < 0.4, corGangue: CORES_GANGUE[Math.floor(sorte() * 4)],
      coisas: [], grafites: [], cobertas: []
    };
    // ponto do beco: "ao" = quanto andou ao longo do beco (0 a 80), "lado" = distância do meio (+/-)
    b.ponto = function (ao, lado) {
      return tipo === "x" ? [bx + ao, bz + QUADRA / 2 + lado] : [bx + QUADRA / 2 + lado, bz + ao];
    };
    // ângulo de quem está encostado na parede olhando para o meio do beco
    b.olhar = function (lado) {
      return tipo === "x" ? (lado > 0 ? Math.PI : 0) : (lado > 0 ? -Math.PI / 2 : Math.PI / 2);
    };
    const quantos = b.gangue ? 9 : 5;
    for (let k = 0; k < quantos; k++) {
      const ao = 14 + sorte() * 52;
      const lado = (sorte() < 0.5 ? -1 : 1) * 4.6;
      const q = b.ponto(ao, lado);
      const r = sorte();
      const coisa = r < 0.25 ? "lixeira" : r < 0.55 ? "sacos" : r < 0.8 ? "papelao" : "pneus";
      b.coisas.push({ x: q[0], z: q[1], tipo: coisa, giro: sorte() * Math.PI, ang: b.olhar(lado) });
      if (coisa === "lixeira") circulos.push({ x: q[0], z: q[1], r: 1, tipo: "lixeira" });
    }
    // lixo espalhado no chão e poças
    for (let k = 0; k < (b.gangue ? 26 : 12); k++) {
      const q = b.ponto(10 + sorte() * 60, (sorte() - 0.5) * 9);
      b.coisas.push({ x: q[0], z: q[1], tipo: sorte() < 0.8 ? "papel" : "poca", giro: sorte() * Math.PI, ang: 0 });
    }
    // grafites nas paredes
    for (let k = 0; k < (b.gangue ? 4 : 1); k++) {
      const lado = (sorte() < 0.5 ? -1 : 1) * 5.4;
      const q = b.ponto(16 + sorte() * 48, lado);
      b.grafites.push({ x: q[0], z: q[1], ang: b.olhar(lado), qual: Math.floor(sorte() * 6), gangue: b.gangue && k < 2 });
    }
    // coberturas de metal entre os prédios (deixam o beco mais fechado e escuro)
    for (let ao = 18; ao < 64; ao += 10 + sorte() * 8) {
      if (sorte() < 0.35) continue;
      const q = b.ponto(ao, 0);
      b.cobertas.push({ x: q[0], z: q[1], comp: 4 + sorte() * 4, altura: 5.5 + sorte() * 4 });
    }
    if (b.gangue) {
      const q = b.ponto(35 + sorte() * 10, 2.5 * (sorte() < 0.5 ? -1 : 1));
      b.barril = { x: q[0], z: q[1] };
      circulos.push({ x: q[0], z: q[1], r: 0.5, tipo: "barril" });
    }
    becos.push(b);
  }
}

// RIO: barreiras invisíveis na água e grades nas pontes, para o carro não cair
function gerarBarreirasDoRio() {
  for (let i = 0; i < rio.length - 1; i++) {
    const a = rio[i];
    const b = rio[i + 1];
    const comp = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const nx = -(b[1] - a[1]) / comp;
    const nz = (b[0] - a[0]) / comp;
    for (let d = 0; d < comp; d += 4) {
      for (const lado of [-8, 8]) {
        const x = a[0] + (b[0] - a[0]) * d / comp + nx * lado;
        const z = a[1] + (b[1] - a[1]) * d / comp + nz * lado;
        if (distanciaEstrada(x, z) < 10) continue; // perto da ponte fica livre
        circulos.push({ x: x, z: z, r: 9, tipo: "agua" });
      }
    }
  }
  for (const p of pontes) {
    const dx = p.b[0] - p.a[0];
    const dz = p.b[1] - p.a[1];
    const comp = Math.hypot(dx, dz);
    const nx = -dz / comp;
    const nz = dx / comp;
    for (let d = 0; d <= comp; d += 1.5) {
      for (const lado of [-1, 1]) {
        const off = lado * (p.largura / 2 + 0.5);
        circulos.push({ x: p.a[0] + dx * d / comp + nx * off, z: p.a[1] + dz * d / comp + nz * off, r: 0.45, tipo: "grade" });
      }
    }
  }
}

// ---------------- GRADE DE COLISÃO ----------------
// Divide o mundo em quadrados de 20 m. Cada carro só testa os obstáculos do quadrado onde está.
const TAM_COLISAO = 20;
const LADO_COLISAO = Math.ceil(2000 / TAM_COLISAO);
let gradeColisao = [];

function montarGradeColisao() {
  gradeColisao = [];
  for (let i = 0; i < LADO_COLISAO * LADO_COLISAO; i++) gradeColisao.push([]);
  function colocar(obj, x1, z1, x2, z2) {
    for (let gz = Math.floor((z1 + 1000) / TAM_COLISAO); gz <= Math.floor((z2 + 1000) / TAM_COLISAO); gz++) {
      for (let gx = Math.floor((x1 + 1000) / TAM_COLISAO); gx <= Math.floor((x2 + 1000) / TAM_COLISAO); gx++) {
        if (gx >= 0 && gz >= 0 && gx < LADO_COLISAO && gz < LADO_COLISAO) gradeColisao[gz * LADO_COLISAO + gx].push(obj);
      }
    }
  }
  for (const c of caixas) colocar(c, c.x - c.l / 2 - 3, c.z - c.p / 2 - 3, c.x + c.l / 2 + 3, c.z + c.p / 2 + 3);
  for (const c of circulos) colocar(c, c.x - c.r - 3, c.z - c.r - 3, c.x + c.r + 3, c.z + c.r + 3);
}

export function obstaculosPerto(x, z) {
  const gx = Math.floor((x + 1000) / TAM_COLISAO);
  const gz = Math.floor((z + 1000) / TAM_COLISAO);
  if (gx < 0 || gz < 0 || gx >= LADO_COLISAO || gz >= LADO_COLISAO) return [];
  return gradeColisao[gz * LADO_COLISAO + gx];
}

// Ponto de estrada mais perto (para colocar o carro de volta na pista)
export function estradaMaisPerto(x, z) {
  let melhor = null;
  let menor = Infinity;
  for (const e of estradas) {
    const dx = e.b[0] - e.a[0];
    const dz = e.b[1] - e.a[1];
    const comp2 = dx * dx + dz * dz;
    let t = ((x - e.a[0]) * dx + (z - e.a[1]) * dz) / comp2;
    t = Math.max(0, Math.min(1, t));
    const px = e.a[0] + dx * t;
    const pz = e.a[1] + dz * t;
    const d = Math.hypot(x - px, z - pz);
    if (d < menor) {
      menor = d;
      melhor = { x: px, z: pz, ang: Math.atan2(dx, dz) };
    }
  }
  return melhor;
}
