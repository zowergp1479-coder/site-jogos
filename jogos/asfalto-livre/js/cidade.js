// DETALHES DOS PRÉDIOS DA CIDADE
// lojas no térreo (cada tipo de comércio com sua cor, vitrine, porta, letreiro e toldo),
// faixas nas fachadas, base escura, mureta e coisas no terraço (ar-condicionado, caixa-d'água,
// casinha da escada, antena) e telhados baixos de telha em alguns prédios pequenos.
import { caixas, alturaChao, criarSorte, QUADRA } from "./mundo.js";
import { cena, projetarSombra } from "./cena.js";

const B = window.BABYLON;
function cor(hex) { return B.Color3.FromHexString(hex); }

function material(nome, props) {
  const m = new B.PBRMaterial(nome, cena);
  m.metallic = 0;
  m.roughness = 0.8;
  m.maxSimultaneousLights = 4;
  Object.assign(m, props);
  return m;
}

function textura(nome, l, a, desenho) {
  const t = new B.DynamicTexture(nome, { width: l, height: a }, cena, true);
  desenho(t.getContext(), l, a);
  t.update();
  return t;
}

function caixaEm(x, y, z, l, a, p, giro) {
  return B.Matrix.Compose(new B.Vector3(l, a, p), B.Quaternion.RotationAxis(B.Axis.Y, giro || 0), new B.Vector3(x, y, z));
}

function copias(malha, mat, matrizes, sombra, cores) {
  malha.material = mat;
  if (matrizes.length === 0) { malha.dispose(); return; }
  const buffer = new Float32Array(matrizes.length * 16);
  matrizes.forEach(function (m, i) { m.copyToArray(buffer, i * 16); });
  malha.thinInstanceSetBuffer("matrix", buffer, 16, true);
  if (cores) malha.thinInstanceSetBuffer("color", cores, 4, true);
  malha.receiveShadows = true;
  if (sombra) projetarSombra(malha);
}

// retângulo 1 x 1 virado para +z (a imagem fica certa olhando de frente)
function quadro(nome) {
  const malha = new B.Mesh(nome, cena);
  const pos = [-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0];
  let ind = [0, 1, 2, 0, 2, 3];
  let nor = [];
  B.VertexData.ComputeNormals(pos, ind, nor);
  if (nor[2] < 0) { ind = [0, 2, 1, 0, 3, 2]; nor = []; B.VertexData.ComputeNormals(pos, ind, nor); }
  const vd = new B.VertexData();
  vd.positions = pos;
  vd.indices = ind;
  vd.normals = nor;
  vd.uvs = [0, 0, 1, 0, 1, 1, 0, 1];
  vd.applyToMesh(malha);
  return malha;
}

// telhado de duas águas (base de -0.5 a 0.5, ponta em cima, comprido no eixo z)
function prisma(nome) {
  const malha = new B.Mesh(nome, cena);
  const pos = [
    -0.5, 0, -0.5, 0.5, 0, -0.5, 0, 1, -0.5,
    -0.5, 0, 0.5, 0, 1, 0.5, 0.5, 0, 0.5,
    -0.5, 0, -0.5, 0, 1, -0.5, 0, 1, 0.5, -0.5, 0, 0.5,
    0.5, 0, -0.5, 0.5, 0, 0.5, 0, 1, 0.5, 0, 1, -0.5
  ];
  const ind = [0, 1, 2, 3, 4, 5, 6, 7, 8, 6, 8, 9, 10, 11, 12, 10, 12, 13];
  const nor = [];
  B.VertexData.ComputeNormals(pos, ind, nor);
  const vd = new B.VertexData();
  vd.positions = pos;
  vd.indices = ind;
  vd.normals = nor;
  vd.applyToMesh(malha);
  return malha;
}

// tipos de comércio: nome no letreiro, cor da fachada, cor do toldo e cor das letras
const LOJAS = [
  { nome: "PADARIA", parede: "#c98a3a", toldo: "#7a3e12", letra: "#fff4d6" },
  { nome: "FARMÁCIA", parede: "#1fa65a", toldo: "#ffffff", letra: "#ffffff" },
  { nome: "MERCADO", parede: "#d83a2e", toldo: "#f2c418", letra: "#ffffff" },
  { nome: "LANCHONETE", parede: "#f08a1c", toldo: "#c0392b", letra: "#ffffff" },
  { nome: "BARBEARIA", parede: "#2a4a7a", toldo: "#d0d0d0", letra: "#ffffff" },
  { nome: "BANCO", parede: "#0e2e5a", toldo: "#0e2e5a", letra: "#f2c418" },
  { nome: "BAR", parede: "#6a1a2a", toldo: "#2a2a2a", letra: "#ffd23b" },
  { nome: "MODA", parede: "#e86aa6", toldo: "#ffffff", letra: "#ffffff" },
  { nome: "PET SHOP", parede: "#2ab0c8", toldo: "#f2c418", letra: "#ffffff" },
  { nome: "CAFÉ", parede: "#4a2e20", toldo: "#2e7a3a", letra: "#f2e6b0" },
  { nome: "ÓTICA", parede: "#e8e8e8", toldo: "#2a2a2a", letra: "#1a1a1a" },
  { nome: "PIZZARIA", parede: "#2e7a3a", toldo: "#d83a2e", letra: "#ffffff" }
];

function desenharLoja(g, l, a, loja) {
  g.fillStyle = loja.parede;
  g.fillRect(0, 0, l, a);
  // letreiro em cima
  g.fillStyle = "rgba(0,0,0,0.25)";
  g.fillRect(0, 0, l, a * 0.26);
  g.fillStyle = loja.letra;
  g.font = "900 " + Math.round(a * 0.18) + "px sans-serif";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText(loja.nome, l / 2, a * 0.13);
  // vitrines e porta de vidro
  const topo = a * 0.34;
  const base = a * 0.95;
  g.fillStyle = "#1e2a36";
  g.fillRect(l * 0.04, topo, l * 0.38, base - topo);
  g.fillRect(l * 0.58, topo, l * 0.38, base - topo);
  g.fillStyle = "#2c3e50";
  g.fillRect(l * 0.44, topo + 4, l * 0.12, a - topo - 4);
  // reflexo no vidro
  g.fillStyle = "rgba(255,255,255,0.18)";
  for (const x of [0.06, 0.6]) {
    g.beginPath();
    g.moveTo(l * x, base); g.lineTo(l * (x + 0.1), topo); g.lineTo(l * (x + 0.16), topo); g.lineTo(l * (x + 0.06), base);
    g.fill();
  }
  // produtos na vitrine
  for (let i = 0; i < 14; i++) {
    g.fillStyle = ["#f2c418", "#e74c3c", "#ffffff", "#3498db", "#2ecc71"][i % 5];
    const x = i < 7 ? l * (0.07 + i * 0.045) : l * (0.61 + (i - 7) * 0.045);
    g.fillRect(x, base - a * 0.12, l * 0.025, a * 0.1);
  }
  g.strokeStyle = "rgba(0,0,0,0.5)";
  g.lineWidth = 3;
  g.strokeRect(l * 0.04, topo, l * 0.38, base - topo);
  g.strokeRect(l * 0.58, topo, l * 0.38, base - topo);
}

let matLetreiros = [];

export function montarCidade() {
  const sorte = criarSorte(8080);
  const predios = caixas.filter(function (c) { return c.tipo === "predio"; });
  const fachadas = LOJAS.map(function () { return []; });
  const toldos = [];
  const coresToldo = [];
  const bases = [];
  const faixas = [];
  const muretas = [];
  const arCond = [];
  const caixasDagua = [];
  const pesCaixa = [];
  const casinhas = [];
  const antenas = [];
  const telhados = [];
  for (const pr of predios) {
    const chao = alturaChao(pr.x, pr.z);
    const topo = chao + pr.a;
    // base escura (rodapé) em volta do prédio
    bases.push(caixaEm(pr.x, chao + 0.2, pr.z, pr.l + 0.08, 0.8, pr.p + 0.08));
    // faixas (frisos) que marcam os andares
    if (pr.a > 16) {
      for (let h = 5.2; h < pr.a - 3; h += 12) faixas.push(caixaEm(pr.x, chao + h, pr.z, pr.l + 0.45, 0.35, pr.p + 0.45));
    }
    // lojas nas fachadas que dão para a rua
    const lados = [
      { nx: 1, nz: 0, d: Math.ceil((pr.x + pr.l / 2) / QUADRA) * QUADRA - (pr.x + pr.l / 2), comp: pr.p },
      { nx: -1, nz: 0, d: (pr.x - pr.l / 2) - Math.floor((pr.x - pr.l / 2) / QUADRA) * QUADRA, comp: pr.p },
      { nx: 0, nz: 1, d: Math.ceil((pr.z + pr.p / 2) / QUADRA) * QUADRA - (pr.z + pr.p / 2), comp: pr.l },
      { nx: 0, nz: -1, d: (pr.z - pr.p / 2) - Math.floor((pr.z - pr.p / 2) / QUADRA) * QUADRA, comp: pr.l }
    ];
    for (const f of lados) {
      if (f.d > 16 || f.comp < 6) continue;
      const meia = f.nx !== 0 ? pr.l / 2 : pr.p / 2;
      const fx = pr.x + f.nx * (meia + 0.06);
      const fz = pr.z + f.nz * (meia + 0.06);
      const giro = Math.atan2(f.nx, f.nz);
      const tipo = Math.floor(sorte() * LOJAS.length);
      const larg = f.comp * 0.92;
      fachadas[tipo].push(B.Matrix.Compose(new B.Vector3(larg, 4.2, 1), B.Quaternion.RotationAxis(B.Axis.Y, giro), new B.Vector3(fx, chao + 2.4, fz)));
      // toldo inclinado saindo da parede
      const t = cor(LOJAS[tipo].toldo);
      const tx = pr.x + f.nx * (meia + 0.75);
      const tz = pr.z + f.nz * (meia + 0.75);
      // tamanho, depois inclina (a ponta de fora fica mais baixa), depois vira para a rua e leva para o lugar
      toldos.push(B.Matrix.Scaling(larg * 0.85, 0.08, 1.5).multiply(B.Matrix.RotationX(0.32))
        .multiply(B.Matrix.RotationY(giro)).multiply(B.Matrix.Translation(tx, chao + 3.9, tz)));
      coresToldo.push(t.r, t.g, t.b, 1);
    }
    // TERRAÇO: telhado baixo de telha em alguns prédios pequenos; nos outros, mureta e equipamentos
    if (pr.a < 26 && sorte() < 0.45) {
      const deitado = pr.l > pr.p;
      telhados.push(caixaEm(pr.x, topo, pr.z, (deitado ? pr.p : pr.l) + 0.8, 3.2, (deitado ? pr.l : pr.p) + 0.8, deitado ? Math.PI / 2 : 0));
      continue;
    }
    const e = 0.3;
    muretas.push(caixaEm(pr.x, topo + 0.5, pr.z - pr.p / 2 + e / 2, pr.l, 1, e), caixaEm(pr.x, topo + 0.5, pr.z + pr.p / 2 - e / 2, pr.l, 1, e),
      caixaEm(pr.x - pr.l / 2 + e / 2, topo + 0.5, pr.z, e, 1, pr.p), caixaEm(pr.x + pr.l / 2 - e / 2, topo + 0.5, pr.z, e, 1, pr.p));
    const dentro = function () { return [pr.x + (sorte() - 0.5) * (pr.l - 4), pr.z + (sorte() - 0.5) * (pr.p - 4)]; };
    const nAr = 1 + Math.floor(sorte() * 3);
    for (let k = 0; k < nAr; k++) { const q = dentro(); arCond.push(caixaEm(q[0], topo + 0.45, q[1], 1.3, 0.9, 1.1, sorte() < 0.5 ? 0 : Math.PI / 2)); }
    if (sorte() < 0.55) {
      const q = [pr.x - pr.l * 0.2, pr.z + pr.p * 0.2];
      casinhas.push(caixaEm(q[0], topo + 1.5, q[1], 3, 3, 3.2));
    }
    if (sorte() < 0.35) {
      const q = [pr.x + pr.l * 0.22, pr.z - pr.p * 0.22];
      caixasDagua.push(B.Matrix.Translation(q[0], topo + 2.7, q[1]));
      for (const d of [[-0.7, -0.7], [0.7, -0.7], [-0.7, 0.7], [0.7, 0.7]]) pesCaixa.push(caixaEm(q[0] + d[0], topo + 0.8, q[1] + d[1], 0.15, 1.6, 0.15));
    }
    if (pr.a > 45 && sorte() < 0.4) antenas.push(B.Matrix.Translation(pr.x + pr.l * 0.1, topo + 4, pr.z));
  }

  // ---------- desenho ----------
  fachadas.forEach(function (lista, k) {
    const tex = textura("texLoja" + k, 256, 96, function (g, l, a) { desenharLoja(g, l, a, LOJAS[k]); });
    const mat = material("matLoja" + k, { albedoTexture: tex, emissiveTexture: tex, emissiveColor: new B.Color3(1, 1, 1), emissiveIntensity: 0, roughness: 0.5 });
    matLetreiros.push(mat);
    copias(quadro("lojas" + k), mat, lista, false);
  });
  const listras = textura("texToldoLoja", 64, 16, function (g, l, a) {
    g.fillStyle = "#ffffff";
    g.fillRect(0, 0, l, a);
    for (let i = 0; i < 8; i += 2) { g.fillStyle = "#b8b8b8"; g.fillRect(i * 8, 0, 8, a); }
  });
  copias(B.MeshBuilder.CreateBox("toldosLojas", { size: 1 }, cena), material("matToldoLoja", { albedoColor: new B.Color3(1, 1, 1), albedoTexture: listras, roughness: 0.8 }),
    toldos, true, new Float32Array(coresToldo));
  copias(B.MeshBuilder.CreateBox("basesPredios", { size: 1 }, cena), material("matBasePredio", { albedoColor: cor("#4a4a4e"), roughness: 0.9 }), bases, false);
  copias(B.MeshBuilder.CreateBox("faixasPredios", { size: 1 }, cena), material("matFaixaPredio", { albedoColor: cor("#e4e0d6"), roughness: 0.7 }), faixas, true);
  copias(B.MeshBuilder.CreateBox("muretasTerraco", { size: 1 }, cena), material("matMureta", { albedoColor: cor("#9a968e"), roughness: 0.9 }), muretas, true);
  copias(B.MeshBuilder.CreateBox("arCondicionado", { size: 1 }, cena), material("matArCond", { albedoColor: cor("#c8ccd0"), metallic: 0.5, roughness: 0.4 }), arCond, true);
  copias(B.MeshBuilder.CreateBox("casinhasEscada", { size: 1 }, cena), material("matCasinha", { albedoColor: cor("#b4aea4"), roughness: 0.9 }), casinhas, true);
  copias(B.MeshBuilder.CreateCylinder("caixasDaguaPredio", { height: 2.2, diameter: 2.4, tessellation: 14 }, cena),
    material("matCaixaDaguaPredio", { albedoColor: cor("#3a78c0"), roughness: 0.5 }), caixasDagua, true);
  copias(B.MeshBuilder.CreateBox("pesCaixaDagua", { size: 1 }, cena), material("matPeCaixa", { albedoColor: cor("#3a3a3a"), metallic: 0.6 }), pesCaixa, false);
  copias(B.MeshBuilder.CreateCylinder("antenasPredio", { height: 8, diameterTop: 0.05, diameterBottom: 0.3, tessellation: 6 }, cena),
    material("matAntena", { albedoColor: cor("#d0d0d0"), metallic: 0.8, roughness: 0.3 }), antenas, false);
  const telha = textura("texTelhaPredio", 64, 64, function (g, l, a) {
    g.fillStyle = "#a8482e";
    g.fillRect(0, 0, l, a);
    for (let y = 0; y < a; y += 8) {
      g.fillStyle = "rgba(0,0,0,0.25)";
      g.fillRect(0, y, l, 2);
      for (let x = (y / 8) % 2 * 6; x < l; x += 12) g.fillRect(x, y, 2, 8);
    }
  });
  telha.uScale = 6;
  telha.vScale = 4;
  const matTelha = material("matTelhaPredio", { albedoTexture: telha, roughness: 0.8 });
  matTelha.backFaceCulling = false;
  matTelha.twoSidedLighting = true;
  copias(prisma("telhadosPredios"), matTelha, telhados, true);
}

// letreiros das lojas acendem à noite
export function atualizarCidade(noite) {
  for (const m of matLetreiros) m.emissiveIntensity = noite ? 0.9 : 0;
}
