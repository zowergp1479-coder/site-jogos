// PARQUE DA CIDADE (lado oeste da cidade): grama, pista de corrida, parquinho (balanço, escorregador,
// gangorra, trepa-trepa e caixa de areia), piquenique, barraquinhas de comida, bancos e área dos cachorros.
// As pessoas e os cachorros do parque ficam em pedestres.js.
import { PARQUE, alturaChao, anguloBalanco, anguloGangorra } from "./mundo.js";
import { cena, projetarSombra } from "./cena.js";

const B = window.BABYLON;
function cor(hex) { return B.Color3.FromHexString(hex); }
function chao(x, z) { return alturaChao(x, z); }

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

// matriz de uma barra (caixa) esticada entre dois pontos, com largura e espessura
function barra(ax, ay, az, bx, by, bz, largura, espessura) {
  let zx = bx - ax;
  let zy = by - ay;
  let zz = bz - az;
  const L = Math.max(0.01, Math.hypot(zx, zy, zz));
  zx /= L; zy /= L; zz /= L;
  // eixo x deitado (perpendicular à barra); se a barra for em pé, usa o eixo x do mundo
  let xx = zz;
  let xz = -zx;
  let lx = Math.hypot(xx, xz);
  if (lx < 0.001) { xx = 1; xz = 0; lx = 1; }
  xx /= lx; xz /= lx;
  const yx = zy * xz;
  const yy = zz * xx - zx * xz;
  const yz = -zy * xx;
  return B.Matrix.FromValues(
    xx * largura, 0, xz * largura, 0,
    yx * espessura, yy * espessura, yz * espessura, 0,
    zx * L, zy * L, zz * L, 0,
    (ax + bx) / 2, (ay + by) / 2, (az + bz) / 2, 1);
}

function caixaEm(x, y, z, l, a, p, giro) {
  return B.Matrix.Compose(new B.Vector3(l, a, p), B.Quaternion.RotationAxis(B.Axis.Y, giro || 0), new B.Vector3(x, y, z));
}

// retângulo virado para +z, com a imagem certa olhando de frente
function quadroVirado(nome, l, a) {
  const malha = new B.Mesh(nome, cena);
  const pos = [-l / 2, -a / 2, 0, l / 2, -a / 2, 0, l / 2, a / 2, 0, -l / 2, a / 2, 0];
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

// várias cópias paradas de uma caixa 1x1x1
function copias(nome, mat, matrizes, sombra) {
  const malha = B.MeshBuilder.CreateBox(nome, { size: 1 }, cena);
  malha.material = mat;
  if (matrizes.length === 0) { malha.dispose(); return null; }
  const buffer = new Float32Array(matrizes.length * 16);
  matrizes.forEach(function (m, i) { m.copyToArray(buffer, i * 16); });
  malha.thinInstanceSetBuffer("matrix", buffer, 16, true);
  malha.receiveShadows = true;
  if (sombra !== false) projetarSombra(malha);
  return malha;
}

let balancos = [];
let tabua = null;

export function montarParque() {
  const P = PARQUE;
  // ---------- GRAMA (segue o terreno) ----------
  const grama = B.MeshBuilder.CreateGround("gramaParque", { width: P.l, height: P.p, subdivisions: 26, updatable: true }, cena);
  const pos = grama.getVerticesData(B.VertexBuffer.PositionKind);
  for (let i = 0; i < pos.length; i += 3) {
    pos[i] += P.x;
    pos[i + 2] += P.z;
    pos[i + 1] = chao(pos[i], pos[i + 2]) + 0.05;
  }
  grama.updateVerticesData(B.VertexBuffer.PositionKind, pos);
  const tex = textura("texGramaParque", 256, 256, function (g, l, a) {
    g.fillStyle = "#5fae4a";
    g.fillRect(0, 0, l, a);
    for (let i = 0; i < 4000; i++) {
      g.fillStyle = Math.random() < 0.5 ? "rgba(255,255,160,0.10)" : "rgba(0,60,0,0.12)";
      g.fillRect(Math.random() * l, Math.random() * a, 2, 3);
    }
  });
  tex.uScale = 14;
  tex.vScale = 12;
  grama.material = material("matGramaParque", { albedoTexture: tex, roughness: 1 });
  grama.receiveShadows = true;
  grama.freezeWorldMatrix();

  // ---------- PISTA DE CORRIDA ----------
  const esq = [];
  const dir = [];
  const pts = P.pista.concat([P.pista[0]]);
  for (let i = 0; i < pts.length; i++) {
    const a = pts[Math.max(0, i - 1)];
    const b = pts[Math.min(pts.length - 1, i + 1)];
    const dx = b[0] - a[0];
    const dz = b[1] - a[1];
    const c = Math.hypot(dx, dz) || 1;
    const nx = -dz / c * 1.9;
    const nz = dx / c * 1.9;
    const p = pts[i];
    esq.push(new B.Vector3(p[0] + nx, chao(p[0] + nx, p[1] + nz) + 0.09, p[1] + nz));
    dir.push(new B.Vector3(p[0] - nx, chao(p[0] - nx, p[1] - nz) + 0.09, p[1] - nz));
  }
  const pista = B.MeshBuilder.CreateRibbon("pistaParque", { pathArray: [esq, dir], sideOrientation: B.Mesh.DOUBLESIDE }, cena);
  pista.material = material("matPistaParque", { albedoColor: cor("#c0603a"), roughness: 0.95 });
  pista.receiveShadows = true;

  const metal = material("matMetalParque", { albedoColor: cor("#e0402a"), metallic: 0.4, roughness: 0.4 });
  const amarelo = material("matAmareloParque", { albedoColor: cor("#f2c418"), metallic: 0.2, roughness: 0.5 });
  const madeira = material("matMadeiraParque", { albedoColor: cor("#8a5a32"), roughness: 0.9 });
  const azul = material("matAzulParque", { albedoColor: cor("#2a7fd4"), metallic: 0.2, roughness: 0.5 });

  // ---------- BALANÇO ----------
  const Bl = P.balancos;
  const by = chao(Bl.x, Bl.z);
  const topo = by + 2.75;
  const ferros = [];
  for (const lado of [-3.4, 3.4]) {
    ferros.push(barra(Bl.x + lado, by, Bl.z - 1.3, Bl.x + lado, topo, Bl.z, 0.12, 0.12));
    ferros.push(barra(Bl.x + lado, by, Bl.z + 1.3, Bl.x + lado, topo, Bl.z, 0.12, 0.12));
  }
  ferros.push(barra(Bl.x - 3.5, topo, Bl.z, Bl.x + 3.5, topo, Bl.z, 0.14, 0.14));
  copias("balancoFerros", metal, ferros);
  // cada cadeira fica pendurada num "pino" que gira
  const matCadeira = material("matCadeiraBalanco", { albedoColor: cor("#2a2a2a") });
  for (let k = 0; k < Bl.cadeiras; k++) {
    const pino = new B.TransformNode("pinoBalanco" + k, cena);
    pino.position.set(Bl.x - 2 + k * 2, topo, Bl.z);
    const cadeira = B.MeshBuilder.CreateBox("cadeiraBalanco" + k, { width: 0.6, height: 0.06, depth: 0.32 }, cena);
    cadeira.material = matCadeira;
    cadeira.parent = pino;
    cadeira.position.y = -2.1;
    for (const lado of [-0.27, 0.27]) {
      const corda = B.MeshBuilder.CreateBox("cordaBalanco" + k, { width: 0.03, height: 2.1, depth: 0.03 }, cena);
      corda.material = matCadeira;
      corda.parent = pino;
      corda.position.set(lado, -1.05, 0);
    }
    projetarSombra(cadeira);
    balancos.push(pino);
  }

  // ---------- ESCORREGADOR ----------
  const E = P.escorregador;
  const ey = chao(E.x, E.z);
  const esc = [];
  for (const lx of [-1.7, -0.6]) {
    for (const lz of [-0.6, 0.6]) esc.push(barra(E.x + lx, ey, E.z + lz, E.x + lx, ey + 2.2, E.z + lz, 0.1, 0.1));
  }
  // escada
  for (const lz of [-0.4, 0.4]) esc.push(barra(E.x - 2.5, ey, E.z + lz, E.x - 1.6, ey + 2.3, E.z + lz, 0.08, 0.08));
  for (let k = 1; k < 7; k++) {
    const t = k / 7;
    const x = E.x - 2.5 + 0.9 * t;
    esc.push(barra(x, ey + 2.3 * t, E.z - 0.4, x, ey + 2.3 * t, E.z + 0.4, 0.06, 0.06));
  }
  copias("escorregadorFerros", metal, esc);
  copias("escorregadorPlataforma", azul, [caixaEm(E.x - 1.15, ey + 2.2, E.z, 1.3, 0.1, 1.3)]);
  copias("escorregadorRampa", amarelo, [barra(E.x - 0.5, ey + 2.15, E.z, E.x + 2.7, ey + 0.3, E.z, 1.0, 0.08),
    barra(E.x - 0.5, ey + 2.3, E.z - 0.5, E.x + 2.7, ey + 0.45, E.z - 0.5, 0.06, 0.25),
    barra(E.x - 0.5, ey + 2.3, E.z + 0.5, E.x + 2.7, ey + 0.45, E.z + 0.5, 0.06, 0.25)]);

  // ---------- GANGORRA ----------
  const G = P.gangorra;
  const gy = chao(G.x, G.z);
  copias("gangorraBase", metal, [caixaEm(G.x, gy + 0.3, G.z, 0.3, 0.6, 0.5)]);
  tabua = B.MeshBuilder.CreateBox("gangorraTabua", { width: 3.8, height: 0.08, depth: 0.32 }, cena);
  tabua.material = amarelo;
  tabua.position.set(G.x, gy + 0.6, G.z);
  projetarSombra(tabua);

  // ---------- TREPA-TREPA (grade de barras) ----------
  const T = P.trepa;
  const ty = chao(T.x, T.z);
  const grade = [];
  for (let i = 0; i <= 2; i++) {
    for (let j = 0; j <= 2; j++) {
      const x = T.x - 1.5 + i * 1.5;
      const z = T.z - 1.5 + j * 1.5;
      grade.push(barra(x, ty, z, x, ty + 2, z, 0.07, 0.07));
      for (const h of [1, 2]) {
        if (i < 2) grade.push(barra(x, ty + h, z, x + 1.5, ty + h, z, 0.06, 0.06));
        if (j < 2) grade.push(barra(x, ty + h, z, x, ty + h, z + 1.5, 0.06, 0.06));
      }
    }
  }
  copias("trepaTrepa", azul, grade);

  // ---------- CAIXA DE AREIA ----------
  const Ar = P.areia;
  const ay = chao(Ar.x, Ar.z);
  copias("areia", material("matAreiaParque", { albedoColor: cor("#e8d29a"), roughness: 1 }), [caixaEm(Ar.x, ay + 0.1, Ar.z, 6, 0.2, 6)], false);
  copias("areiaBorda", madeira, [caixaEm(Ar.x, ay + 0.15, Ar.z - 3, 6.3, 0.3, 0.25), caixaEm(Ar.x, ay + 0.15, Ar.z + 3, 6.3, 0.3, 0.25),
    caixaEm(Ar.x - 3, ay + 0.15, Ar.z, 0.25, 0.3, 6.3), caixaEm(Ar.x + 3, ay + 0.15, Ar.z, 0.25, 0.3, 6.3)]);

  // ---------- PIQUENIQUE: toalhas xadrez, cestas e mesas ----------
  const xadrez = textura("texToalha", 64, 64, function (g, l, a) {
    g.fillStyle = "#ffffff";
    g.fillRect(0, 0, l, a);
    g.fillStyle = "rgba(0,0,0,0.35)";
    for (let i = 0; i < 8; i++) {
      g.fillRect(i * 8, 0, 4, a);
      g.fillRect(0, i * 8, l, 4);
    }
  });
  const coresToalha = ["#e03a3a", "#2f7fe0", "#3aa04a", "#f0a020"];
  coresToalha.forEach(function (c, ci) {
    const lista = P.toalhas.filter(function (t) { return t.cor === ci; });
    copias("toalhas" + ci, material("matToalha" + ci, { albedoColor: cor(c), albedoTexture: xadrez, roughness: 1 }),
      lista.map(function (t) { return caixaEm(t.x, chao(t.x, t.z) + 0.08, t.z, 2.6, 0.03, 2.6, t.ang); }), false);
  });
  copias("cestas", madeira, P.toalhas.map(function (t) { return caixaEm(t.x, chao(t.x, t.z) + 0.25, t.z, 0.5, 0.32, 0.35, t.ang); }));
  const mesas = [];
  for (const m of P.mesas) {
    const y = chao(m.x, m.z);
    mesas.push(caixaEm(m.x, y + 0.75, m.z, 1.0, 0.08, 2.2), caixaEm(m.x - 0.85, y + 0.45, m.z, 0.35, 0.07, 2.2),
      caixaEm(m.x + 0.85, y + 0.45, m.z, 0.35, 0.07, 2.2), caixaEm(m.x, y + 0.37, m.z - 0.9, 1.9, 0.74, 0.1),
      caixaEm(m.x, y + 0.37, m.z + 0.9, 1.9, 0.74, 0.1));
  }
  copias("mesasPiquenique", madeira, mesas);

  // ---------- BARRAQUINHAS DE COMIDA ----------
  const coresBarraca = ["#e8392e", "#2f8fd8", "#f08ab8", "#f2b318"];
  const listras = textura("texToldo", 64, 16, function (g, l, a) {
    g.fillStyle = "#ffffff";
    g.fillRect(0, 0, l, a);
    g.fillStyle = "rgba(0,0,0,0.0)";
    for (let i = 0; i < 8; i += 2) { g.fillStyle = "#c8c8c8"; g.fillRect(i * 8, 0, 8, a); }
  });
  const postes = [];
  P.barracas.forEach(function (b, k) {
    const y = chao(b.x, b.z);
    const c = coresBarraca[k % coresBarraca.length];
    copias("barracaBalcao" + k, material("matBarraca" + k, { albedoColor: cor(c), roughness: 0.6 }), [caixaEm(b.x, y + 0.55, b.z, 3.6, 1.1, 2.4)]);
    copias("barracaToldo" + k, material("matToldo" + k, { albedoColor: cor(c), albedoTexture: listras, roughness: 0.8 }),
      [caixaEm(b.x, y + 2.75, b.z + 0.2, 4.2, 0.12, 3.4)]);
    for (const lx of [-1.7, 1.7]) {
      for (const lz of [-1.1, 1.1]) postes.push(barra(b.x + lx, y, b.z + lz, b.x + lx, y + 2.7, b.z + lz, 0.08, 0.08));
    }
    // placa com o nome da barraca
    const placa = textura("texPlacaBarraca" + k, 256, 64, function (g, l, a) {
      g.fillStyle = "#ffffff";
      g.fillRect(0, 0, l, a);
      g.fillStyle = c;
      g.fillRect(4, 4, l - 8, a - 8);
      g.fillStyle = "#ffffff";
      g.font = "900 " + (b.nome.length > 10 ? 26 : 36) + "px sans-serif";
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText(b.nome, l / 2, a / 2 + 2);
    });
    const quadro = quadroVirado("placaBarraca" + k, 3.4, 0.85);
    quadro.material = material("matPlacaBarraca" + k, { albedoTexture: placa, emissiveTexture: placa, emissiveColor: new B.Color3(1, 1, 1), emissiveIntensity: 0.3 });
    quadro.position.set(b.x, y + 3.3, b.z + 1.85);
    quadro.rotation.y = 0; // virada para o meio do parque (lado +z)
  });
  copias("barracaPostes", material("matPosteBarraca", { albedoColor: cor("#dddddd"), metallic: 0.6, roughness: 0.4 }), postes);

  // ---------- BANCOS ----------
  const bancos = [];
  for (const b of P.bancos) {
    const y = chao(b.x, b.z);
    const fx = Math.sin(b.ang);
    const fz = Math.cos(b.ang);
    bancos.push(caixaEm(b.x, y + 0.45, b.z, 1.9, 0.08, 0.5, b.ang));
    bancos.push(caixaEm(b.x - fx * 0.27, y + 0.75, b.z - fz * 0.27, 1.9, 0.5, 0.07, b.ang));
    for (const lado of [-0.8, 0.8]) bancos.push(caixaEm(b.x + fz * lado, y + 0.22, b.z - fx * lado, 0.08, 0.45, 0.45, b.ang));
  }
  copias("bancosParque", madeira, bancos);

  // ---------- ÁREA DOS CACHORROS: cerquinha redonda ----------
  const A = P.cachorros;
  const cerca = [];
  const n = 36;
  for (let k = 0; k < n; k++) {
    if (k === 0 || k === 1) continue; // portãozinho aberto
    const a1 = k / n * Math.PI * 2;
    const a2 = (k + 1) / n * Math.PI * 2;
    const x1 = A.x + Math.cos(a1) * (A.raio + 1.5);
    const z1 = A.z + Math.sin(a1) * (A.raio + 1.5);
    const x2 = A.x + Math.cos(a2) * (A.raio + 1.5);
    const z2 = A.z + Math.sin(a2) * (A.raio + 1.5);
    const y = chao(x1, z1);
    cerca.push(barra(x1, y, z1, x1, y + 1, z1, 0.08, 0.08));
    cerca.push(barra(x1, y + 0.9, z1, x2, y + 0.9, z2, 0.05, 0.05));
    cerca.push(barra(x1, y + 0.45, z1, x2, y + 0.45, z2, 0.05, 0.05));
  }
  copias("cercaCachorros", madeira, cerca);

  // ---------- PLACA DE ENTRADA (lado da cidade) ----------
  const nome = textura("texPlacaParque", 512, 128, function (g, l, a) {
    g.fillStyle = "#1e5a2a";
    g.fillRect(0, 0, l, a);
    g.strokeStyle = "#f2e6b0";
    g.lineWidth = 6;
    g.strokeRect(8, 8, l - 16, a - 16);
    g.fillStyle = "#f2e6b0";
    g.font = "900 58px sans-serif";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText("PARQUE DA CIDADE", l / 2, a / 2 + 3);
  });
  const ex = P.x + P.l / 2 + 1;
  const ez = P.z;
  const ey2 = chao(ex, ez);
  const placa = quadroVirado("placaParque", 8, 2);
  placa.material = material("matPlacaParque", { albedoTexture: nome });
  placa.position.set(ex, ey2 + 3, ez);
  placa.rotation.y = Math.PI / 2; // virada para a cidade (lado +x)
  copias("placaParquePostes", madeira, [caixaEm(ex, ey2 + 1.5, ez - 3.6, 0.25, 3, 0.25), caixaEm(ex, ey2 + 1.5, ez + 3.6, 0.25, 3, 0.25)]);
}

// balanço e gangorra se mexem (o mesmo movimento das crianças em pedestres.js)
let relogio = 0;
export function atualizarParque(dt) {
  relogio += dt;
  balancos.forEach(function (pino, k) { pino.rotation.x = -anguloBalanco(k, relogio); });
  if (tabua) tabua.rotation.z = anguloGangorra(relogio);
}
