// PESSOAS E CACHORROS
// Calçadas da cidade: gente andando em volta dos quarteirões (casais, carrinho de bebê, bebê no colo,
// crianças correndo, bolsas, sacolas, mochilas, pastas, cachorros de coleira).
// Parque: corrida na pista, piquenique, brinquedos, barraquinhas e cachorros brincando.
// Becos: gente encostada fumando (que às vezes sai para dar uma volta) e grupos em volta do barril.
// Ninguém atravessa ninguém: cada sentido anda de um lado da calçada, quem está atrás espera
// e quem chega perto demais leva um esbarrão. Se o carro atropela, a pessoa cai e depois levanta.
import { CIDADE, QUADRA, alturaChao, PARQUE, anguloBalanco, anguloGangorra, becos } from "./mundo.js";
import { cena, projetarSombra } from "./cena.js";

const B = window.BABYLON;
function cor(hex) { return B.Color3.FromHexString(hex); }

const AFASTA = 10.5;               // distância do meio da calçada até o meio da rua
const LADO = QUADRA - AFASTA * 2;  // tamanho de cada lado da volta no quarteirão
const VOLTA = LADO * 4;
const PELES = ["#f1c9a5", "#e0ac85", "#c68642", "#8d5524", "#5c3a21", "#ffdbac"];
const ROUPAS = ["#e74c3c", "#3498db", "#f1c40f", "#2ecc71", "#9b59b6", "#ecf0f1", "#34495e", "#e67e22", "#1abc9c", "#c0392b"];
const CALCAS = ["#2c3e50", "#1f3a60", "#4a4a4a", "#6b5b45", "#222222", "#3d5a80"];
const SACOLAS = ["#ffffff", "#e74c3c", "#f4d03f", "#5dade2", "#a569bd", "#58d68d", "#c8a878"];
const BOLSAS = ["#5a3a22", "#1a1a1a", "#a0522d", "#c0392b", "#e8d8c0"];
const MOCHILAS = ["#2c3e50", "#c0392b", "#27ae60", "#8e44ad", "#f39c12"];
const CACHORROS = ["#c8a060", "#3a2a1a", "#f0ebe0", "#8a5a30", "#1a1a1a", "#d8b888"];
const CARRINHOS = ["#2a5fa8", "#c0396b", "#3a3a3a", "#5aa06a"];

const pessoas = [];
const caes = [];
let partes = null;
let tempo = 0;

function sortear(lista) { return lista[Math.floor(Math.random() * lista.length)]; }
function entre(a, b) { return a + Math.random() * (b - a); }

// ---------------- CRIAR PESSOAS ----------------
function novaPessoa(extra) {
  const p = {
    modo: "parado", x: 0, z: 0, y: 0, ang: 0, vel: entre(1.1, 1.7), passo: Math.random() * 6,
    altura: entre(0.9, 1.1), crianca: false, corre: false, item: "nada", fuma: false, bandana: null,
    pausa: 0, dx: 0, dz: 0, caido: null, medo: 0, sentado: null, encosto: false, gesto: Math.random() * 9,
    pele: sortear(PELES), roupa: sortear(ROUPAS), calca: sortear(CALCAS), corItem: "#000000"
  };
  Object.assign(p, extra);
  pessoas.push(p);
  return p;
}

function crianca(extra) {
  return novaPessoa(Object.assign({ crianca: true, altura: entre(0.55, 0.68), vel: entre(2.4, 3.4), corre: true }, extra));
}

function cachorro(dono, extra) {
  const c = Object.assign({ dono: dono, x: dono ? dono.x : 0, z: dono ? dono.z : 0, ang: 0, passo: 0, cor: sortear(CACHORROS),
    tam: entre(0.8, 1.35), livre: !dono, alvoX: 0, alvoZ: 0, espera: 0, dx: 0, dz: 0 }, extra);
  caes.push(c);
  return c;
}

// o que cada pessoa da calçada leva (a soma das chances dá 1)
const ITENS = [
  ["nada", 0.27], ["bolsa", 0.13], ["sacolas", 0.13], ["mochila", 0.1], ["pasta", 0.08],
  ["cachorro", 0.09], ["carrinho", 0.06], ["colo", 0.05], ["casal", 0.09]
];
function sortearItem() {
  let r = Math.random();
  for (const it of ITENS) { if (r < it[1]) return it[0]; r -= it[1]; }
  return "nada";
}
function corDoItem(item) {
  if (item === "sacolas") return sortear(SACOLAS);
  if (item === "bolsa") return sortear(BOLSAS);
  if (item === "mochila") return sortear(MOCHILAS);
  if (item === "pasta") return "#2a1c14";
  if (item === "carrinho") return sortear(CARRINHOS);
  return "#000000";
}

function pessoaDaCalcada(bx, bz) {
  const item = sortearItem();
  const sentido = Math.random() < 0.5 ? 1 : -1;
  const base = { modo: "calcada", bx: bx, bz: bz, s: Math.random() * VOLTA, sentido: sentido, faixa: sentido * entre(0.45, 0.75) };
  if (item === "casal") {
    // casal: andam lado a lado, no mesmo passo
    const a = novaPessoa(Object.assign({}, base, { vel: entre(1.0, 1.4) }));
    novaPessoa(Object.assign({}, base, { lider: a, faixa: base.faixa + sentido * 0.6 }));
    return;
  }
  const p = novaPessoa(Object.assign(base, { item: item, corItem: corDoItem(item), duasSacolas: Math.random() < 0.5 }));
  if (item === "carrinho" || item === "colo") p.vel = entre(0.9, 1.25);
  if (item === "cachorro") cachorro(p);
  // às vezes vai uma criança junto
  if (Math.random() < 0.12) crianca(Object.assign({}, base, { lider: p, faixa: base.faixa - sentido * 0.5, vel: p.vel, corre: false }));
}

// ---------------- ONDE CADA UM ESTÁ ----------------
// ponto da volta no quarteirão (s vai de 0 até VOLTA); faixa afasta do meio da calçada
function pontoDaVolta(bx, bz, s, sentido, faixa) {
  const afasta = AFASTA + faixa;
  const lado = QUADRA - afasta * 2;
  const f = (((s % VOLTA) + VOLTA) % VOLTA) / VOLTA * 4;
  const k = Math.min(3, Math.floor(f));
  const t = (f - k) * lado;
  const x0 = bx + afasta;
  const z0 = bz + afasta;
  const cantos = [[x0, z0], [x0 + lado, z0], [x0 + lado, z0 + lado], [x0, z0 + lado]];
  const dirs = [[1, 0], [0, 1], [-1, 0], [0, -1]];
  const c = cantos[k];
  const d = dirs[k];
  return { x: c[0] + d[0] * t, z: c[1] + d[1] * t, ang: Math.atan2(d[0] * sentido, d[1] * sentido) };
}

// pista do parque: comprimento acumulado até cada ponto
let pista = null;
function pontoDaPista(s, lado) {
  const pts = PARQUE.pista;
  const total = pista[pista.length - 1];
  s = ((s % total) + total) % total;
  let i = 0;
  while (pista[i + 1] < s) i++;
  const a = pts[i];
  const b = pts[(i + 1) % pts.length];
  const t = (s - pista[i]) / Math.max(0.001, pista[i + 1] - pista[i]);
  const dx = b[0] - a[0];
  const dz = b[1] - a[1];
  const comp = Math.max(0.001, Math.hypot(dx, dz));
  return { x: a[0] + dx * t - dz / comp * lado, z: a[1] + dz * t + dx / comp * lado, ang: Math.atan2(dx, dz) };
}

// ---------------- MONTAGEM ----------------
export function montarPedestres(quanto) {
  // CALÇADAS: 8 a 10 pessoas por quarteirão (metade no gráfico baixo)
  const porQuarteirao = quanto >= 1 ? 8 : 4;
  for (let bx = -CIDADE; bx < CIDADE; bx += QUADRA) {
    for (let bz = -CIDADE; bz < CIDADE; bz += QUADRA) {
      const n = porQuarteirao + Math.floor(Math.random() * 3);
      for (let k = 0; k < n; k++) pessoaDaCalcada(bx, bz);
      // de vez em quando uma criança correndo sozinha pela calçada
      if (Math.random() < 0.3) {
        const sentido = Math.random() < 0.5 ? 1 : -1;
        crianca({ modo: "calcada", bx: bx, bz: bz, s: Math.random() * VOLTA, sentido: sentido, faixa: sentido * 0.6, brincalhona: true });
      }
    }
  }
  montarParque();
  montarBecos();
  montarDesenho();
}

function montarParque() {
  const P = PARQUE;
  pista = [0];
  for (let i = 0; i < P.pista.length; i++) {
    const a = P.pista[i];
    const b = P.pista[(i + 1) % P.pista.length];
    pista.push(pista[i] + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  // corrida na pista (uns correndo, outros caminhando) e casais passeando
  for (let k = 0; k < 14; k++) {
    const corre = k < 9;
    novaPessoa({ modo: "trilha", s: Math.random() * 400, lado: entre(-1, 1), vel: corre ? entre(2.6, 4) : entre(1.1, 1.5), corre: corre,
      roupa: corre ? sortear(["#ff3b6b", "#1e90ff", "#2ecc71", "#f4d03f", "#111111"]) : sortear(ROUPAS) });
  }
  for (let k = 0; k < 2; k++) {
    const a = novaPessoa({ modo: "trilha", s: Math.random() * 400, lado: -0.9, vel: 1.1 });
    novaPessoa({ modo: "trilha", lider: a, lado: -0.3, vel: 1.1 });
  }
  // piquenique: família sentada em volta da toalha
  for (const t of P.toalhas) {
    const n = 3 + Math.floor(Math.random() * 3);
    for (let k = 0; k < n; k++) {
      const a = t.ang + k / n * Math.PI * 2;
      const x = t.x + Math.sin(a) * 1.5;
      const z = t.z + Math.cos(a) * 1.5;
      const ext = { modo: "sentado", x: x, z: z, ang: a + Math.PI, sentado: "chao", base: alturaChao(x, z) };
      if (k >= 2) crianca(Object.assign(ext, { corre: false }));
      else novaPessoa(ext);
    }
    // uma criança da família brincando por perto
    crianca({ modo: "vagar", cx: t.x, cz: t.z, raio: 7, x: t.x + 3, z: t.z });
  }
  // brinquedos
  for (let k = 0; k < P.balancos.cadeiras; k++) crianca({ modo: "balanco", cadeira: k, corre: false });
  crianca({ modo: "gangorra", ponta: 1, corre: false });
  crianca({ modo: "gangorra", ponta: -1, corre: false });
  crianca({ modo: "escorrega", etapa: 0, t: 0 });
  crianca({ modo: "escorrega", etapa: 4, t: 0.5 });
  for (let k = 0; k < 6; k++) crianca({ modo: "vagar", cx: P.areia.x, cz: P.areia.z, raio: 12, x: P.areia.x, z: P.areia.z + k });
  // pais olhando as crianças
  for (let k = 0; k < 3; k++) {
    const x = P.areia.x - 12 + k * 4;
    const z = P.areia.z - 10;
    novaPessoa({ modo: "parado", x: x, z: z, ang: Math.atan2(P.areia.x - x, P.areia.z - z), item: k === 0 ? "colo" : "nada" });
  }
  // barraquinhas: vendedor atrás do balcão e gente na fila
  for (const b of P.barracas) {
    novaPessoa({ modo: "parado", x: b.x, z: b.z - 1.9, ang: 0, roupa: "#ffffff" });
    const n = 1 + Math.floor(Math.random() * 3);
    for (let k = 0; k < n; k++) {
      novaPessoa({ modo: "parado", x: b.x + (Math.random() - 0.5) * 0.6, z: b.z + 2.2 + k * 0.9, ang: Math.PI,
        item: Math.random() < 0.3 ? "sacolas" : "nada", corItem: sortear(SACOLAS) });
    }
  }
  // gente sentada nos bancos
  for (const b of P.bancos) {
    const n = 1 + Math.floor(Math.random() * 2);
    for (let k = 0; k < n; k++) {
      const off = (k - (n - 1) / 2) * 0.8;
      const x = b.x + Math.cos(b.ang) * off;
      const z = b.z - Math.sin(b.ang) * off;
      novaPessoa({ modo: "sentado", x: x, z: z, ang: b.ang, sentado: "banco", base: alturaChao(x, z) });
    }
  }
  // área dos cachorros: cachorros soltos brincando e os donos em volta
  const A = P.cachorros;
  for (let k = 0; k < 6; k++) cachorro(null, { x: A.x + entre(-8, 8), z: A.z + entre(-8, 8), area: A });
  for (let k = 0; k < 4; k++) {
    const a = k / 4 * Math.PI * 2;
    const cx = A.x + Math.sin(a) * A.raio * 0.8;
    const cz = A.z + Math.cos(a) * A.raio * 0.8;
    novaPessoa({ modo: "vagar", cx: cx, cz: cz, x: cx, z: cz, raio: 3, vel: 0.8 });
  }
}

function montarBecos() {
  for (const b of becos) {
    // pontos onde o beco encontra a calçada (e o "s" da volta no quarteirão nesses pontos)
    const fim = b.tipo === "x"
      ? [{ ao: 69.5, s: LADO + LADO / 2 }, { ao: 10.5, s: LADO * 3 + LADO / 2 }]
      : [{ ao: 10.5, s: LADO / 2 }, { ao: 69.5, s: LADO * 2 + LADO / 2 }];
    if (b.gangue) {
      // o grupo fica em roda em volta do barril com fogo
      const n = 4 + Math.floor(Math.random() * 3);
      for (let k = 0; k < n; k++) {
        const a = k / n * Math.PI * 2 + Math.random() * 0.3;
        const x = b.barril.x + Math.sin(a) * 1.7;
        const z = b.barril.z + Math.cos(a) * 1.7;
        novaPessoa({ modo: "parado", x: x, z: z, ang: a + Math.PI, bandana: b.corGangue, roupa: Math.random() < 0.6 ? b.corGangue : "#1a1a1a",
          calca: sortear(["#1a1a1a", "#2c3e50", "#4a4a4a"]), altura: entre(1.0, 1.12), fuma: Math.random() < 0.5, gangue: true });
      }
    }
    // gente encostada na parede fumando
    const encostados = b.gangue ? 2 : 1 + Math.floor(Math.random() * 2);
    for (let k = 0; k < encostados; k++) {
      const ao = 18 + Math.random() * 44;
      const lado = (Math.random() < 0.5 ? -1 : 1) * 4.9;
      const q = b.ponto(ao, lado);
      const p = novaPessoa({ modo: "encostado", x: q[0], z: q[1], ang: b.olhar(lado), encosto: true, fuma: Math.random() < 0.8,
        beco: { b: b, ao: ao, lado: lado, fim: fim }, espera: entre(15, 60) });
      if (b.gangue) { p.bandana = b.corGangue; p.gangue = true; p.espera = entre(60, 140); }
    }
  }
}

// ---------------- DESENHO ----------------
// malha com cópias que se mexem; "donos" diz de quem é cada cópia e "corDe" a cor de cada uma
function parte(malha, mat, donos, porDono, corDe) {
  malha.material = mat;
  const n = donos.length * porDono;
  const buffer = new Float32Array(Math.max(1, n) * 16);
  malha.thinInstanceSetBuffer("matrix", buffer, 16, false);
  const cores = new Float32Array(Math.max(1, n) * 4);
  donos.forEach(function (d, i) {
    for (let j = 0; j < porDono; j++) {
      const k = cor(corDe(d, j));
      cores.set([k.r, k.g, k.b, 1], (i * porDono + j) * 4);
    }
  });
  malha.thinInstanceSetBuffer("color", cores, 4, true);
  malha.alwaysSelectAsActiveMesh = true;
  malha.receiveShadows = true;
  if (n === 0) malha.setEnabled(false);
  return { malha: malha, buffer: buffer, donos: donos, porDono: porDono };
}

function montarDesenho() {
  const mat = new B.PBRMaterial("matPedestre", cena);
  mat.albedoColor = new B.Color3(1, 1, 1);
  mat.metallic = 0;
  mat.roughness = 0.85;
  mat.maxSimultaneousLights = 4;
  const brasa = new B.PBRMaterial("matBrasa", cena);
  brasa.albedoColor = cor("#ff5a1a");
  brasa.emissiveColor = cor("#ff5a1a");
  brasa.emissiveIntensity = 3;
  function com(f) { return pessoas.filter(f); }
  const caixa = function (nome, l, a, p) { return B.MeshBuilder.CreateBox(nome, { width: l, height: a, depth: p }, cena); };
  const comItem = function (nome) { return com(function (p) { return p.item === nome; }); };
  const fumantes = com(function (p) { return p.fuma; });
  const corBebe = ["#ffd6e8", "#cfe8ff", "#fff3b0"];
  partes = {
    tronco: parte(caixa("pedTronco", 0.46, 0.62, 0.26), mat, pessoas, 1, function (p) { return p.roupa; }),
    cabeca: parte(B.MeshBuilder.CreateSphere("pedCabeca", { diameter: 0.27, segments: 8 }, cena), mat, pessoas, 1, function (p) { return p.pele; }),
    perna: parte(caixa("pedPernas", 0.17, 0.82, 0.19), mat, pessoas, 2, function (p) { return p.calca; }),
    braco: parte(caixa("pedBracos", 0.12, 0.6, 0.13), mat, pessoas, 2, function (p) { return p.roupa; }),
    bandana: parte(caixa("pedBandanas", 0.29, 0.09, 0.29), mat, com(function (p) { return p.bandana; }), 1, function (p) { return p.bandana; }),
    bolsa: parte(caixa("pedBolsas", 0.12, 0.28, 0.34), mat, comItem("bolsa"), 1, function (p) { return p.corItem; }),
    alca: parte(caixa("pedAlcas", 0.04, 0.62, 0.04), mat, comItem("bolsa"), 1, function (p) { return p.corItem; }),
    sacola: parte(caixa("pedSacolas", 0.3, 0.36, 0.14), mat, comItem("sacolas"), 2, function (p) { return p.corItem; }),
    mochila: parte(caixa("pedMochilas", 0.38, 0.46, 0.18), mat, comItem("mochila"), 1, function (p) { return p.corItem; }),
    pasta: parte(caixa("pedPastas", 0.09, 0.3, 0.42), mat, comItem("pasta"), 1, function (p) { return p.corItem; }),
    bebeCorpo: parte(caixa("bebeCorpos", 0.2, 0.3, 0.17), mat, comItem("colo"), 1, function () { return sortear(corBebe); }),
    bebeCabeca: parte(B.MeshBuilder.CreateSphere("bebeCabecas", { diameter: 0.16, segments: 6 }, cena), mat, comItem("colo"), 1, function (p) { return p.pele; }),
    carrinho: parte(caixa("carrinhos", 0.5, 0.36, 0.78), mat, comItem("carrinho"), 1, function (p) { return p.corItem; }),
    capota: parte(caixa("carrinhoCapotas", 0.52, 0.34, 0.36), mat, comItem("carrinho"), 1, function (p) { return p.corItem; }),
    alcaCarrinho: parte(caixa("carrinhoAlcas", 0.5, 0.05, 0.05), mat, comItem("carrinho"), 1, function () { return "#1a1a1a"; }),
    rodaCarrinho: parte(caixa("carrinhoRodas", 0.06, 0.2, 0.2), mat, comItem("carrinho"), 4, function () { return "#1a1a1a"; }),
    cigarro: parte(caixa("cigarros", 0.025, 0.025, 0.1), mat, fumantes, 1, function () { return "#f4f0e8"; }),
    brasa: parte(caixa("brasas", 0.03, 0.03, 0.03), brasa, fumantes, 1, function () { return "#ffffff"; }),
    // cachorros
    caoCorpo: parte(caixa("caoCorpos", 0.26, 0.26, 0.62), mat, caes, 1, function (c) { return c.cor; }),
    caoCabeca: parte(caixa("caoCabecas", 0.22, 0.22, 0.28), mat, caes, 1, function (c) { return c.cor; }),
    caoRabo: parte(caixa("caoRabos", 0.06, 0.06, 0.26), mat, caes, 1, function (c) { return c.cor; }),
    caoPata: parte(caixa("caoPatas", 0.08, 0.3, 0.08), mat, caes, 4, function (c) { return c.cor; }),
    coleira: parte(caixa("caoColeiras", 0.025, 0.025, 1), mat, caes.filter(function (c) { return c.dono; }), 1, function () { return "#d03030"; })
  };
  projetarSombra(partes.tronco.malha);
  projetarSombra(partes.perna.malha);
  projetarSombra(partes.caoCorpo.malha);
  projetarSombra(partes.carrinho.malha);
  // cada um guarda o seu número dentro de cada lista
  Object.keys(partes).forEach(function (k) {
    partes[k].donos.forEach(function (p, i) { p["n_" + k] = i; });
  });
  // fumaça do cigarro (uma pequena para cada fumante)
  const tex = new B.DynamicTexture("texFumacaCigarro", { width: 32, height: 32 }, cena, true);
  const g = tex.getContext();
  const grad = g.createRadialGradient(16, 16, 1, 16, 16, 15);
  grad.addColorStop(0, "rgba(220,220,220,0.8)");
  grad.addColorStop(1, "rgba(220,220,220,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, 32, 32);
  tex.update();
  tex.hasAlpha = true;
  for (const p of fumantes) {
    const f = new B.ParticleSystem("fumacaCigarro", 16, cena);
    f.particleTexture = tex;
    f.emitter = new B.Vector3(p.x, 1.5, p.z);
    f.minEmitBox = new B.Vector3(0, 0, 0);
    f.maxEmitBox = new B.Vector3(0, 0, 0);
    f.direction1 = new B.Vector3(-0.1, 1, -0.1);
    f.direction2 = new B.Vector3(0.15, 1, 0.15);
    f.minEmitPower = 0.15;
    f.maxEmitPower = 0.35;
    f.minLifeTime = 1.2;
    f.maxLifeTime = 2.2;
    f.minSize = 0.08;
    f.maxSize = 0.16;
    f.addSizeGradient(0, 0.1);
    f.addSizeGradient(1, 0.45);
    f.color1 = new B.Color4(0.9, 0.9, 0.9, 0.35);
    f.color2 = new B.Color4(0.8, 0.8, 0.8, 0.25);
    f.colorDead = new B.Color4(0.8, 0.8, 0.8, 0);
    f.emitRate = 5;
    f.blendMode = B.ParticleSystem.BLENDMODE_STANDARD;
    f.start();
    p.fumaca = f;
  }
}

// ---------------- MOVIMENTO ----------------
function andarAte(p, x, z, vel, dt) {
  const dx = x - p.x;
  const dz = z - p.z;
  const d = Math.hypot(dx, dz);
  if (d < 0.15) return true;
  const passo = Math.min(d, vel * dt);
  p.x += dx / d * passo;
  p.z += dz / d * passo;
  p.ang = Math.atan2(dx, dz);
  p.passo += vel * dt * (p.corre ? 3.2 : 4.2) / Math.max(0.6, p.altura);
  return false;
}

// diferença na volta do quarteirão (de -VOLTA/2 até VOLTA/2)
function difVolta(a, b) {
  let d = ((a - b) % VOLTA + VOLTA) % VOLTA;
  if (d > VOLTA / 2) d -= VOLTA;
  return d;
}

function moverCalcada(p, dt, vizinhos) {
  p.parado = false;
  if (p.lider) {
    // casal / criança junto: segue o passo de quem guia
    p.s = p.lider.s + (p.crianca ? p.lider.sentido * 0.6 : 0);
    p.pausa = p.lider.pausa;
    p.parado = p.lider.parado;
    if (p.pausa <= 0 && !p.parado) p.passo += p.lider.vel * dt * 4.2 / p.altura;
  } else if (p.pausa > 0) {
    p.pausa -= dt;
  } else {
    if (!p.crianca && !p.beco && Math.random() < dt * 0.02) p.pausa = entre(2, 6);
    if (p.brincalhona && Math.random() < dt * 0.08) { p.sentido = -p.sentido; p.faixa = -p.faixa; }
    let vel = p.vel * (p.medo > 0 ? 2.4 : 1);
    // alguém logo na frente, no mesmo sentido e do mesmo lado: espera em vez de atravessar
    for (const o of vizinhos) {
      if (o === p || o.sentido !== p.sentido || Math.abs(o.faixa - p.faixa) > 0.45) continue;
      const frente = difVolta(o.s, p.s) * p.sentido;
      if (frente > 0 && frente < 1.4) {
        vel = Math.min(vel, frente < 0.8 ? 0 : (o.pausa > 0 ? 0 : o.vel));
        // se o da frente parou ou é lento, passa por fora
        if (o.pausa > 0 || o.vel < p.vel * 0.7) p.desvio = -p.sentido * 0.6;
      }
    }
    if (p.desvio) p.desvio *= Math.exp(-dt * 0.5);
    p.s += vel * p.sentido * dt;
    p.passo += vel * dt * (p.corre ? 3.2 : 4.2) / p.altura;
    p.parado = vel < 0.05;
  }
  const pt = pontoDaVolta(p.bx, p.bz, p.s, p.sentido, p.faixa + (p.desvio || 0));
  p.x = pt.x;
  p.z = pt.z;
  p.ang = pt.ang;
  p.y = 0.3; // em cima da calçada
  // quem saiu do beco volta para ele depois de um tempo, quando passa pela entrada
  if (p.beco && p.espera <= 0) {
    for (const f of p.beco.fim) {
      if (Math.abs(difVolta(p.s, f.s)) < 0.6) {
        const b = p.beco.b;
        p.modo = "rota";
        p.rota = [b.ponto(f.ao, 0), b.ponto(p.beco.ao, p.beco.lado * 0.5), b.ponto(p.beco.ao, p.beco.lado)];
        p.depois = "encostado";
        break;
      }
    }
  }
}

function moverBeco(p, dt) {
  p.espera -= dt;
  p.y = 0;
  if (p.espera <= 0) {
    // sai do beco e vai dar uma volta no quarteirão
    const b = p.beco.b;
    const f = sortear(p.beco.fim);
    p.modo = "rota";
    p.encosto = false;
    p.rota = [b.ponto(p.beco.ao, p.beco.lado * 0.5), b.ponto(f.ao, 0)];
    p.depois = "calcada";
    p.saida = f;
  }
}

function moverRota(p, dt) {
  const alvo = p.rota[0];
  p.parado = false;
  // a calçada é mais alta que o beco: sobe ou desce aos poucos
  p.y += ((p.depois === "calcada" && p.rota.length === 1 ? 0.3 : 0) - p.y) * Math.min(1, dt * 3);
  if (andarAte(p, alvo[0], alvo[1], p.vel, dt)) {
    p.rota.shift();
    if (p.rota.length === 0) {
      if (p.depois === "calcada") {
        p.modo = "calcada";
        p.bx = p.beco.b.bx;
        p.bz = p.beco.b.bz;
        p.s = p.saida.s;
        p.sentido = Math.random() < 0.5 ? 1 : -1;
        p.faixa = p.sentido * 0.6;
        p.espera = entre(30, 80);
      } else {
        p.modo = "encostado";
        p.encosto = true;
        p.ang = p.beco.b.olhar(p.beco.lado);
        p.espera = entre(40, 100) * (p.gangue ? 2 : 1);
      }
    }
  }
}

function moverVagar(p, dt) {
  if (p.alvoX === undefined) {
    p.alvoX = p.cx + entre(-p.raio, p.raio);
    p.alvoZ = p.cz + entre(-p.raio, p.raio);
  }
  if (p.pausa > 0) { p.pausa -= dt; p.parado = true; return; }
  p.parado = false;
  if (andarAte(p, p.alvoX, p.alvoZ, p.vel * (p.medo > 0 ? 2 : 1), dt)) {
    p.alvoX = undefined;
    p.pausa = p.crianca ? entre(0, 1.5) : entre(2, 6);
  }
}

function moverTrilha(p, dt) {
  if (p.lider) {
    p.s = p.lider.s;
    p.passo = p.lider.passo + 1;
  } else {
    p.s += p.vel * dt;
    p.passo += p.vel * dt * (p.corre ? 3.2 : 4.2);
  }
  const pt = pontoDaPista(p.s, p.lado);
  p.x = pt.x;
  p.z = pt.z;
  p.ang = pt.ang;
}

// escorregador: sobe a escada, desce escorregando e corre de volta (x, z, altura, velocidade)
const CAMINHO_ESCORREGA = [[-2.4, 0, 0, 1.2], [-1.4, 0, 2.2, 0.8], [-0.8, 0, 2.2, 1.5], [2.6, 0, 0.3, 4.5], [3.4, 0, 0, 2.5], [2.5, 1.8, 0, 2.5], [-1.5, 1.8, 0, 2.5]];
function moverEscorrega(p, dt) {
  const E = PARQUE.escorregador;
  const n = CAMINHO_ESCORREGA.length;
  const a = CAMINHO_ESCORREGA[p.etapa];
  const b = CAMINHO_ESCORREGA[(p.etapa + 1) % n];
  const comp = Math.max(0.01, Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]));
  p.t += b[3] * dt / comp;
  if (p.t >= 1) { p.t = 0; p.etapa = (p.etapa + 1) % n; return; }
  p.x = E.x + a[0] + (b[0] - a[0]) * p.t;
  p.z = E.z + a[1] + (b[1] - a[1]) * p.t;
  p.y = a[2] + (b[2] - a[2]) * p.t;
  if (Math.abs(b[0] - a[0]) + Math.abs(b[1] - a[1]) > 0.01) p.ang = Math.atan2(b[0] - a[0], b[1] - a[1]);
  p.escorregando = p.etapa === 2;
  if (!p.escorregando) p.passo += dt * 9;
}

// o carro atropelou: a pessoa voa um pouco, cai deitada e depois levanta assustada
function atropelar(p, carro, nx, nz, rapidez) {
  p.caido = {
    t: 0, vx: carro.vx * 0.45 + nx * 3, vz: carro.vz * 0.45 + nz * 3, vy: 1.5 + rapidez * 0.06, y: 0,
    giro: (Math.random() - 0.5) * 6
  };
  p.pausa = 0;
  carro.vx *= 0.93;
  carro.vz *= 0.93;
}

function moverCaido(p, dt) {
  const c = p.caido;
  c.t += dt;
  if (c.y > 0 || c.vy > 0) {
    c.vy -= 14 * dt;
    c.y = Math.max(0, c.y + c.vy * dt);
    p.ang += c.giro * dt;
    if (c.y === 0) { c.vx *= 0.3; c.vz *= 0.3; c.vy = 0; }
  } else {
    c.vx *= Math.exp(-dt * 6);
    c.vz *= Math.exp(-dt * 6);
  }
  p.dx += c.vx * dt;
  p.dz += c.vz * dt;
  if (c.t > 4.5) {
    p.caido = null;
    p.medo = 4;
  }
}

// lugares dos brinquedos (a criança acompanha o balanço e a gangorra)
function moverBrinquedo(p) {
  const P = PARQUE;
  if (p.modo === "balanco") {
    const a = anguloBalanco(p.cadeira, tempo);
    const B0 = P.balancos;
    p.x = B0.x - 2 + p.cadeira * 2;
    p.z = B0.z + Math.sin(a) * 2.1;
    p.y = 2.75 - Math.cos(a) * 2.1 - 0.15;
    p.ang = 0;
    p.base = alturaChao(B0.x, B0.z);
  } else {
    const G = P.gangorra;
    const a = anguloGangorra(tempo) * p.ponta;
    p.x = G.x + p.ponta * 1.75 * Math.cos(a);
    p.z = G.z;
    p.y = 0.55 + Math.sin(a) * 1.75 + 0.05;
    p.ang = -p.ponta * Math.PI / 2;
    p.base = alturaChao(G.x, G.z);
  }
}

// ---------------- POSE E DESENHO ----------------
const mundo = new B.Matrix();
const temp = new B.Matrix();
const temp2 = new B.Matrix();
const balanco = new B.Matrix();
const inclina = new B.Matrix();
const peca = new B.Matrix();
const giro = new B.Quaternion();
const escala = new B.Vector3();
const lugar = new B.Vector3();
const juntas = {
  perna: [B.Matrix.Translation(-0.11, 0.85, 0), B.Matrix.Translation(0.11, 0.85, 0)],
  braco: [B.Matrix.Translation(-0.3, 1.43, 0), B.Matrix.Translation(0.3, 1.43, 0)]
};
const descer = { perna: -0.41, braco: -0.28 };
const ESCONDE = B.Matrix.Scaling(0, 0, 0);

function gravar(nome, p, j, m) {
  const pt = partes[nome];
  const n = p["n_" + nome];
  if (n === undefined) return;
  m.copyToArray(pt.buffer, (n * pt.porDono + j) * 16);
}

// peça presa no corpo (x, y, z no "jeito da pessoa")
function noCorpo(nome, p, x, y, z, j) {
  B.Matrix.TranslationToRef(x, y, z, peca);
  peca.multiplyToRef(mundo, temp);
  gravar(nome, p, j || 0, temp);
}

// peça que gira junto com o braço ou a perna (resultado em temp)
function membro(tipo, lado, ang, desce, extraZ) {
  B.Matrix.TranslationToRef(0, desce, extraZ || 0, peca);
  B.Matrix.RotationXToRef(ang, balanco);
  peca.multiplyToRef(balanco, temp2);
  temp2.multiplyToRef(juntas[tipo][lado], peca);
  peca.multiplyToRef(mundo, temp);
  return temp;
}

function desenharPessoa(p) {
  // ---- pose ----
  const andando = !(p.parado || p.pausa > 0 || p.modo === "parado" || p.modo === "encostado" || p.modo === "sentado" ||
    p.modo === "balanco" || p.modo === "gangorra" || p.escorregando);
  const ang = andando ? Math.sin(p.passo) * (p.corre || p.medo > 0 ? 0.85 : 0.5) : 0;
  const pernas = [ang, -ang];
  const bracos = [-ang * 0.8, ang * 0.8];
  let baixa = 0;
  let deitado = 0;
  const sent = p.sentado || (p.modo === "balanco" || p.modo === "gangorra" ? "banco" : null);
  if (sent) {
    pernas[0] = pernas[1] = -1.45;
    bracos[0] = bracos[1] = -0.35;
    baixa = sent === "chao" ? -0.68 : -0.38;
    // no piquenique, de vez em quando leva comida até a boca
    if (sent === "chao" && Math.sin(tempo * 0.8 + p.gesto) > 0.85) bracos[1] = -2.2;
  }
  if (p.escorregando) { pernas[0] = pernas[1] = -1.3; bracos[0] = bracos[1] = -0.6; baixa = -0.5; }
  if (p.modo === "balanco" || p.modo === "gangorra") bracos[0] = bracos[1] = -2.6; // segurando a corda / a alça
  if (p.item === "carrinho") bracos[0] = bracos[1] = -0.75;
  if (p.item === "colo") bracos[0] = bracos[1] = -0.95;
  if (p.item === "cachorro" || p.item === "pasta" || p.item === "sacolas") bracos[1] = -ang * 0.25;
  if (p.item === "sacolas" && p.duasSacolas) bracos[0] = ang * 0.25;
  if (p.encosto) pernas[1] = -0.35;
  // fumando: leva o cigarro à boca de tempos em tempos
  const tragando = p.fuma && Math.sin(tempo * 0.9 + p.gesto) > 0.75;
  if (p.fuma && !andando) bracos[1] = tragando ? -2.5 : -0.35;
  // gangue conversando: gesticula
  if (p.gangue && p.modo === "parado" && Math.sin(tempo * 1.7 + p.gesto * 2) > 0.8) bracos[0] = -1.3;
  if (p.caido) {
    const c = p.caido;
    deitado = Math.min(1, c.t * 2.5);
    if (c.t > 3.6) deitado = Math.max(0, 1 - (c.t - 3.6) / 0.9); // levantando
    pernas[0] = 0.2; pernas[1] = -0.2; bracos[0] = -2.8; bracos[1] = -0.4;
  }

  // ---- lugar no mundo ----
  const x = p.x + p.dx;
  const z = p.z + p.dz;
  const s = p.altura;
  const yChao = (p.base !== undefined ? p.base : alturaChao(x, z)) + (p.y || 0) + (p.caido ? p.caido.y : 0);
  escala.set(s, s, s);
  B.Quaternion.RotationAxisToRef(B.Axis.Y, p.ang, giro);
  lugar.set(x, yChao + baixa * s + 0.15 * deitado, z);
  B.Matrix.ComposeToRef(escala, giro, lugar, temp);
  // encostado na parede: corpo um pouco para trás; caído: deitado de costas
  const tombo = p.encosto ? -0.1 : -deitado * Math.PI / 2;
  if (tombo !== 0) {
    B.Matrix.RotationXToRef(tombo, inclina);
    inclina.multiplyToRef(temp, mundo);
  } else {
    mundo.copyFrom(temp);
  }
  const i = p.n_tronco;
  B.Matrix.TranslationToRef(0, 1.16, 0, peca);
  peca.multiplyToRef(mundo, temp);
  temp.copyToArray(partes.tronco.buffer, i * 16);
  B.Matrix.TranslationToRef(0, 1.63, 0, peca);
  peca.multiplyToRef(mundo, temp);
  temp.copyToArray(partes.cabeca.buffer, i * 16);
  for (let lado = 0; lado < 2; lado++) {
    membro("perna", lado, pernas[lado], descer.perna).copyToArray(partes.perna.buffer, (i * 2 + lado) * 16);
    membro("braco", lado, bracos[lado], descer.braco).copyToArray(partes.braco.buffer, (i * 2 + lado) * 16);
  }
  if (p.bandana) noCorpo("bandana", p, 0, 1.73, 0);
  if (p.item === "bolsa") {
    noCorpo("bolsa", p, 0.3, 0.98, 0);
    B.Matrix.RotationZToRef(-0.35, balanco);
    B.Matrix.TranslationToRef(0.16, 1.2, 0, peca);
    balanco.multiplyToRef(peca, temp2);
    temp2.multiplyToRef(mundo, temp);
    gravar("alca", p, 0, temp);
  }
  if (p.item === "mochila") noCorpo("mochila", p, 0, 1.18, -0.22);
  if (p.item === "pasta") gravar("pasta", p, 0, membro("braco", 1, bracos[1], -0.72, 0.05));
  if (p.item === "sacolas") {
    gravar("sacola", p, 1, membro("braco", 1, bracos[1], -0.76));
    gravar("sacola", p, 0, p.duasSacolas ? membro("braco", 0, bracos[0], -0.76) : ESCONDE);
  }
  if (p.item === "colo") {
    noCorpo("bebeCorpo", p, 0, 1.1, 0.24);
    noCorpo("bebeCabeca", p, 0, 1.31, 0.27);
  }
  if (p.item === "carrinho") {
    noCorpo("carrinho", p, 0, 0.55, 0.95);
    noCorpo("capota", p, 0, 0.88, 1.2);
    noCorpo("alcaCarrinho", p, 0, 0.98, 0.5);
    [[-0.25, 0.7], [0.25, 0.7], [-0.25, 1.2], [0.25, 1.2]].forEach(function (r, k) { noCorpo("rodaCarrinho", p, r[0], 0.1, r[1], k); });
  }
  if (p.fuma) {
    gravar("cigarro", p, 0, membro("braco", 1, bracos[1], -0.62, 0.06));
    const ponta = membro("braco", 1, bracos[1], -0.62, 0.11);
    gravar("brasa", p, 0, ponta);
    ponta.getTranslationToRef(p.fumaca.emitter);
    p.fumaca.emitRate = tragando ? 2 : 5;
  }
}

// cachorro: com dono anda do lado dele preso pela coleira; solto corre atrás de outro cachorro ou de um lugar
const caoMundo = new B.Matrix();
function moverCachorro(c, dt) {
  if (c.dono) {
    const p = c.dono;
    const fx = Math.sin(p.ang);
    const fz = Math.cos(p.ang);
    // o lado do braço direito do desenho fica em (fz, -fx)
    const alvoX = p.x + p.dx + fx * 0.9 + fz * 0.7;
    const alvoZ = p.z + p.dz + fz * 0.9 - fx * 0.7;
    c.x += (alvoX - c.x) * Math.min(1, dt * 6);
    c.z += (alvoZ - c.z) * Math.min(1, dt * 6);
    c.ang = p.ang;
    if (!(p.pausa > 0) && !p.parado) c.passo += p.vel * dt * 7;
    return;
  }
  const A = c.area;
  if (c.espera > 0) { c.espera -= dt; return; }
  if (c.alvoX === 0 || Math.hypot(c.alvoX - c.x, c.alvoZ - c.z) < 0.6) {
    if (Math.random() < 0.3) c.espera = entre(0.5, 2);
    // às vezes corre atrás de outro cachorro
    const outros = caes.filter(function (o) { return o.livre && o !== c; });
    const outro = Math.random() < 0.5 && outros.length ? sortear(outros) : null;
    c.alvoX = outro ? outro.x + 0.5 : A.x + entre(-A.raio, A.raio);
    c.alvoZ = outro ? outro.z : A.z + entre(-A.raio, A.raio);
  }
  const dx = c.alvoX - c.x;
  const dz = c.alvoZ - c.z;
  const d = Math.max(0.01, Math.hypot(dx, dz));
  const vel = 4.5;
  c.x += dx / d * Math.min(d, vel * dt);
  c.z += dz / d * Math.min(d, vel * dt);
  c.ang = Math.atan2(dx, dz);
  c.passo += vel * dt * 4;
}

function desenharCachorro(c) {
  const s = c.tam;
  const x = c.x + c.dx;
  const z = c.z + c.dz;
  const y = alturaChao(x, z) + (c.dono && c.dono.modo === "calcada" ? 0.3 : 0);
  lugar.set(x, y, z);
  escala.set(s, s, s);
  B.Quaternion.RotationAxisToRef(B.Axis.Y, c.ang, giro);
  B.Matrix.ComposeToRef(escala, giro, lugar, caoMundo);
  B.Matrix.TranslationToRef(0, 0.38, 0, peca);
  peca.multiplyToRef(caoMundo, temp);
  gravar("caoCorpo", c, 0, temp);
  B.Matrix.TranslationToRef(0, 0.56 + Math.sin(c.passo * 2) * 0.02, 0.38, peca);
  peca.multiplyToRef(caoMundo, temp);
  gravar("caoCabeca", c, 0, temp);
  // rabo abanando
  B.Matrix.RotationYToRef(Math.sin(tempo * 11 + c.tam * 7) * 0.6, balanco);
  B.Matrix.TranslationToRef(0, 0, -0.13, peca);
  peca.multiplyToRef(balanco, temp2);
  B.Matrix.RotationXToRef(-0.7, balanco);
  temp2.multiplyToRef(balanco, peca);
  B.Matrix.TranslationToRef(0, 0.5, -0.3, balanco);
  peca.multiplyToRef(balanco, temp2);
  temp2.multiplyToRef(caoMundo, temp);
  gravar("caoRabo", c, 0, temp);
  const a = Math.sin(c.passo) * 0.6;
  [[-0.09, 0.22, 0], [0.09, 0.22, 1], [-0.09, -0.22, 1], [0.09, -0.22, 0]].forEach(function (q, k) {
    B.Matrix.TranslationToRef(0, -0.14, 0, peca);
    B.Matrix.RotationXToRef(q[2] ? a : -a, balanco);
    peca.multiplyToRef(balanco, temp2);
    B.Matrix.TranslationToRef(q[0], 0.28, q[1], balanco);
    temp2.multiplyToRef(balanco, peca);
    peca.multiplyToRef(caoMundo, temp);
    gravar("caoPata", c, k, temp);
  });
  if (c.dono) {
    // coleira: da mão do dono até o pescoço do cachorro
    const p = c.dono;
    const fx = Math.sin(p.ang);
    const fz = Math.cos(p.ang);
    const px = p.x + p.dx;
    const pz = p.z + p.dz;
    linha(px + fz * 0.32 * p.altura, alturaChao(px, pz) + (p.y || 0) + 0.85 * p.altura, pz - fx * 0.32 * p.altura,
      x + Math.sin(c.ang) * 0.3 * s, y + 0.5 * s, z + Math.cos(c.ang) * 0.3 * s);
    gravar("coleira", c, 0, temp);
  }
}

// caixinha esticada entre dois pontos (resultado fica em temp)
function linha(ax, ay, az, bx, by, bz) {
  let zx = bx - ax;
  let zy = by - ay;
  let zz = bz - az;
  const L = Math.max(0.01, Math.hypot(zx, zy, zz));
  zx /= L; zy /= L; zz /= L;
  // eixo x = cima × z ; eixo y = z × x
  let xx = zz;
  let xz = -zx;
  const lx = Math.max(0.0001, Math.hypot(xx, xz));
  xx /= lx; xz /= lx;
  const yx = zy * xz;
  const yy = zz * xx - zx * xz;
  const yz = -zy * xx;
  B.Matrix.FromValuesToRef(xx, 0, xz, 0, yx, yy, yz, 0, zx * L, zy * L, zz * L, 0, (ax + bx) / 2, (ay + by) / 2, (az + bz) / 2, 1, temp);
}

// ---------------- ATUALIZAÇÃO ----------------
// carro = carro do jogador; camX/camZ = câmera (longe dela ninguém precisa ser redesenhado)
export function atualizarPedestres(dt, carro, camX, camZ) {
  if (!partes) return;
  tempo += dt;
  const rapidez = carro ? Math.hypot(carro.vx, carro.vz) : 0;
  // grupos por quarteirão (cada um olha só os vizinhos)
  const porQuarteirao = {};
  for (const p of pessoas) {
    if (p.modo !== "calcada") continue;
    const k = p.bx + "," + p.bz;
    (porQuarteirao[k] || (porQuarteirao[k] = [])).push(p);
  }
  for (const p of pessoas) {
    if (p.medo > 0) p.medo -= dt;
    if (p.caido) moverCaido(p, dt);
    else if (p.modo === "calcada") moverCalcada(p, dt, porQuarteirao[p.bx + "," + p.bz]);
    else if (p.modo === "encostado") moverBeco(p, dt);
    else if (p.modo === "rota") moverRota(p, dt);
    else if (p.modo === "vagar") moverVagar(p, dt);
    else if (p.modo === "trilha") moverTrilha(p, dt);
    else if (p.modo === "escorrega") moverEscorrega(p, dt);
    else if (p.modo === "balanco" || p.modo === "gangorra") moverBrinquedo(p);
    if (p.modo === "calcada" && p.beco) p.espera -= dt;
    // o carro chegando: quem está em pé sai da frente; se não der tempo, é atropelado
    const noBrinquedo = p.modo === "balanco" || p.modo === "gangorra" || p.modo === "escorrega";
    if (carro && rapidez > 2 && !p.caido && !noBrinquedo) {
      const ax = p.x + p.dx - carro.x;
      const az = p.z + p.dz - carro.z;
      const d = Math.hypot(ax, az);
      if (d < 1.8 && d > 0.001 && rapidez > 4) atropelar(p, carro, ax / d, az / d, rapidez);
      else if (d < 5 && d > 0.01 && !p.sentado) {
        p.dx += ax / d * 5 * dt;
        p.dz += az / d * 5 * dt;
        p.pausa = 0;
      }
    }
    if (!p.caido) {
      const tam = Math.hypot(p.dx, p.dz);
      if (tam > 3) { p.dx *= 3 / tam; p.dz *= 3 / tam; }
      p.dx *= Math.exp(-dt * 0.8);
      p.dz *= Math.exp(-dt * 0.8);
    }
  }
  esbarrar();
  for (const c of caes) moverCachorro(c, dt);
  for (const p of pessoas) {
    if (Math.abs(p.x - camX) > 260 || Math.abs(p.z - camZ) > 260) continue;
    desenharPessoa(p);
  }
  for (const c of caes) {
    if (Math.abs(c.x - camX) > 260 || Math.abs(c.z - camZ) > 260) continue;
    desenharCachorro(c);
  }
  Object.keys(partes).forEach(function (k) { partes[k].malha.thinInstanceBufferUpdated("matrix"); });
}

// ninguém entra dentro de ninguém: quem fica perto demais é empurrado para o lado (esbarrão)
function esbarrar() {
  const grade = {};
  const lista = [];
  for (const p of pessoas) {
    if (p.sentado || p.modo === "balanco" || p.modo === "gangorra" || p.modo === "escorrega" || p.caido) continue;
    const k = Math.floor((p.x + p.dx) / 2) + "," + Math.floor((p.z + p.dz) / 2);
    (grade[k] || (grade[k] = [])).push(p);
    lista.push(p);
  }
  for (const p of lista) {
    const gx = Math.floor((p.x + p.dx) / 2);
    const gz = Math.floor((p.z + p.dz) / 2);
    for (let ix = gx - 1; ix <= gx + 1; ix++) {
      for (let iz = gz - 1; iz <= gz + 1; iz++) {
        const vizinhos = grade[ix + "," + iz];
        if (!vizinhos) continue;
        for (const o of vizinhos) {
          if (o === p) continue;
          const ax = (p.x + p.dx) - (o.x + o.dx);
          const az = (p.z + p.dz) - (o.z + o.dz);
          const d = Math.hypot(ax, az);
          const minimo = 0.55 * (p.altura + o.altura) / 2 + (p.item === "carrinho" || o.item === "carrinho" ? 0.45 : 0);
          if (d >= minimo || d < 0.001) continue;
          const empurra = (minimo - d) * 0.5;
          p.dx += ax / d * empurra;
          p.dz += az / d * empurra;
        }
      }
    }
  }
}
