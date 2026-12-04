// BECOS DA CIDADE (inspiração: GTA San Andreas)
// Chão escuro e sujo, paredes encardidas, coberturas de metal que deixam tudo mais fechado,
// caçambas de lixo, sacos, caixas de papelão, pneus, papel no chão, poças, grafites
// e, nos becos de gangue, um barril com fogo. As pessoas dos becos ficam em pedestres.js.
import { becos, caixas, alturaChao, QUADRA } from "./mundo.js";
import { cena, projetarSombra } from "./cena.js";

const B = window.BABYLON;
function cor(hex) { return B.Color3.FromHexString(hex); }

function material(nome, props) {
  const m = new B.PBRMaterial(nome, cena);
  m.metallic = 0;
  m.roughness = 0.85;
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

function copias(malha, mat, matrizes, sombra) {
  malha.material = mat;
  if (matrizes.length === 0) { malha.dispose(); return; }
  const buffer = new Float32Array(matrizes.length * 16);
  matrizes.forEach(function (m, i) { m.copyToArray(buffer, i * 16); });
  malha.thinInstanceSetBuffer("matrix", buffer, 16, true);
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

// grafites inventados (nomes e desenhos de spray)
const TAGS = ["ZONA SUL", "KRAZY", "BECO 13", "RUA", "OSG", "NEON", "SKATE", "VIDA LOKA"];
function desenharGrafite(g, l, a, k, corGangue) {
  g.clearRect(0, 0, l, a);
  const cores = corGangue ? [corGangue, "#111111", "#ffffff"] : [["#ff3a8a", "#3ad1ff", "#ffe03a", "#7aff5a", "#ff7a2a"][k % 5], "#1a1a1a", "#ffffff"];
  // nuvem de spray de fundo
  for (let i = 0; i < 3; i++) {
    g.fillStyle = cores[0];
    g.globalAlpha = 0.25;
    g.beginPath();
    g.ellipse(l * (0.3 + i * 0.2), a * 0.5, l * 0.25, a * 0.38, 0, 0, Math.PI * 2);
    g.fill();
  }
  g.globalAlpha = 1;
  const texto = TAGS[k % TAGS.length];
  g.font = "italic 900 " + Math.round(a * 0.5) + "px sans-serif";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.lineWidth = a * 0.07;
  g.strokeStyle = cores[1];
  g.strokeText(texto, l / 2, a / 2);
  g.fillStyle = cores[0];
  g.fillText(texto, l / 2, a / 2);
  g.lineWidth = a * 0.02;
  g.strokeStyle = cores[2];
  g.strokeText(texto, l / 2 - 3, a / 2 - 3);
  // escorridos de tinta
  g.fillStyle = cores[0];
  for (let i = 0; i < 8; i++) g.fillRect(l * (0.15 + Math.random() * 0.7), a * 0.65, 3, a * (0.1 + Math.random() * 0.25));
}

let fogos = [];

// paredes dos prédios que dão para o beco: { x, z (meio da parede), comp, ang (virada para o beco) }
function paredesDoBeco(b) {
  const paredes = [];
  const meioX = b.bx + QUADRA / 2;
  const meioZ = b.bz + QUADRA / 2;
  for (const c of caixas) {
    if (c.tipo !== "predio" || c.x < b.bx || c.x > b.bx + QUADRA || c.z < b.bz || c.z > b.bz + QUADRA) continue;
    if (b.tipo === "x") {
      const lado = c.z < meioZ ? -1 : 1;
      paredes.push({ x: c.x, z: c.z - lado * c.p / 2 - lado * 0.04, comp: c.l, ang: lado > 0 ? Math.PI : 0, lado: lado });
    } else {
      const lado = c.x < meioX ? -1 : 1;
      paredes.push({ x: c.x - lado * c.l / 2 - lado * 0.04, z: c.z, comp: c.p, ang: lado > 0 ? -Math.PI / 2 : Math.PI / 2, lado: lado });
    }
  }
  return paredes;
}

export function montarBecos(quanto) {
  if (becos.length === 0) return;
  // ---------- CHÃO ESCURO, MOLHADO E SUJO ----------
  const texChao = textura("texChaoBeco", 128, 256, function (g, l, a) {
    g.fillStyle = "#26262a";
    g.fillRect(0, 0, l, a);
    for (let i = 0; i < 2500; i++) {
      g.fillStyle = Math.random() < 0.5 ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.2)";
      g.fillRect(Math.random() * l, Math.random() * a, 3, 3);
    }
    for (let i = 0; i < 10; i++) {
      g.fillStyle = "rgba(0,0,0,0.3)";
      g.beginPath();
      g.ellipse(Math.random() * l, Math.random() * a, 10 + Math.random() * 25, 6 + Math.random() * 15, 0, 0, Math.PI * 2);
      g.fill();
    }
  });
  texChao.vScale = 6;
  const pisos = [];
  // paredes encardidas: sujeira escura que vai sumindo para cima
  const texSujeira = textura("texSujeiraBeco", 64, 128, function (g, l, a) {
    const grad = g.createLinearGradient(0, a, 0, 0);
    grad.addColorStop(0, "rgba(10,8,6,0.85)");
    grad.addColorStop(0.5, "rgba(10,8,6,0.45)");
    grad.addColorStop(1, "rgba(10,8,6,0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, l, a);
    for (let i = 0; i < 12; i++) {
      g.fillStyle = "rgba(0,0,0,0.25)";
      g.fillRect(Math.random() * l, a * 0.3 + Math.random() * a * 0.4, 2 + Math.random() * 4, a);
    }
  });
  texSujeira.hasAlpha = true;
  texSujeira.uScale = 8;
  const sujeiras = [];
  for (const b of becos) {
    const meio = b.ponto(40, 0);
    const y = alturaChao(meio[0], meio[1]);
    const giro = b.tipo === "x" ? Math.PI / 2 : 0;
    pisos.push(caixaEm(meio[0], y + 0.36, meio[1], 10.8, 0.04, 62, giro));
    b.paredes = paredesDoBeco(b);
    for (const w of b.paredes) {
      sujeiras.push(B.Matrix.Compose(new B.Vector3(w.comp, 7, 1), B.Quaternion.RotationAxis(B.Axis.Y, w.ang), new B.Vector3(w.x, y + 3.8, w.z)));
    }
  }
  copias(B.MeshBuilder.CreateBox("pisoBecos", { size: 1 }, cena), material("matPisoBeco", { albedoTexture: texChao, roughness: 0.35, metallic: 0.1 }), pisos, false);
  const matSujeira = material("matSujeiraBeco", { albedoTexture: texSujeira, roughness: 1 });
  matSujeira.useAlphaFromAlbedoTexture = true;
  matSujeira.transparencyMode = B.PBRMaterial.PBRMATERIAL_ALPHABLEND;
  copias(quadro("sujeiraBecos"), matSujeira, sujeiras, false);

  // ---------- COBERTURAS DE METAL (beco mais fechado e com sombra) ----------
  const telhas = textura("texTelhaMetal", 64, 64, function (g, l, a) {
    g.fillStyle = "#5a5f63";
    g.fillRect(0, 0, l, a);
    for (let x = 0; x < l; x += 8) { g.fillStyle = "rgba(0,0,0,0.3)"; g.fillRect(x, 0, 3, a); }
    for (let i = 0; i < 20; i++) { g.fillStyle = "rgba(120,60,20,0.35)"; g.fillRect(Math.random() * l, Math.random() * a, 6, 10); }
  });
  const cobertas = [];
  const vigas = [];
  for (const b of becos) {
    for (const c of b.cobertas) {
      const y = alturaChao(c.x, c.z) + c.altura;
      const giro = b.tipo === "x" ? Math.PI / 2 : 0;
      cobertas.push(caixaEm(c.x, y, c.z, 11.2, 0.08, c.comp, giro));
      for (const ao of [-c.comp / 2 + 0.3, c.comp / 2 - 0.3]) {
        const dx = b.tipo === "x" ? ao : 0;
        const dz = b.tipo === "x" ? 0 : ao;
        vigas.push(caixaEm(c.x + dx, y - 0.15, c.z + dz, 11.2, 0.2, 0.2, giro));
      }
    }
  }
  copias(B.MeshBuilder.CreateBox("cobertasBeco", { size: 1 }, cena), material("matCobertaBeco", { albedoTexture: telhas, metallic: 0.5, roughness: 0.6 }), cobertas, true);
  copias(B.MeshBuilder.CreateBox("vigasBeco", { size: 1 }, cena), material("matVigaBeco", { albedoColor: cor("#2a2622"), metallic: 0.4 }), vigas, true);

  // ---------- LIXO E COISAS VELHAS ----------
  const tudo = [];
  for (const b of becos) for (const c of b.coisas) tudo.push(c);
  function y(c) { return alturaChao(c.x, c.z) + 0.38; }
  const lixeiras = tudo.filter(function (c) { return c.tipo === "lixeira"; });
  const giroLixeira = function (c) { return c.ang + Math.PI / 2; };
  copias(B.MeshBuilder.CreateBox("cacambas", { size: 1 }, cena), material("matCacamba", { albedoColor: cor("#2f6a3a"), metallic: 0.5, roughness: 0.6 }),
    lixeiras.map(function (c) { return caixaEm(c.x, y(c) + 0.65, c.z, 1.9, 1.3, 1.1, giroLixeira(c)); }), true);
  copias(B.MeshBuilder.CreateBox("tampasCacamba", { size: 1 }, cena), material("matTampaCacamba", { albedoColor: cor("#1a2a1e"), roughness: 0.5 }),
    lixeiras.map(function (c) { return caixaEm(c.x, y(c) + 1.35, c.z, 2.0, 0.1, 1.2, giroLixeira(c)); }));
  const sacos = [];
  tudo.filter(function (c) { return c.tipo === "sacos" || c.tipo === "lixeira"; }).forEach(function (c, k) {
    const n = c.tipo === "lixeira" ? 2 : 4;
    for (let i = 0; i < n; i++) {
      const a = c.giro + i * 1.7;
      const r = c.tipo === "lixeira" ? 1.3 : 0.5;
      const s = 0.55 + ((k + i) % 3) * 0.12;
      sacos.push(B.Matrix.Compose(new B.Vector3(s, s * 0.75, s), B.Quaternion.RotationAxis(B.Axis.Y, a), new B.Vector3(c.x + Math.sin(a) * r, y(c) + s * 0.3, c.z + Math.cos(a) * r)));
    }
  });
  copias(B.MeshBuilder.CreateSphere("sacosLixo", { diameter: 1, segments: 6 }, cena), material("matSacoLixo", { albedoColor: cor("#151515"), roughness: 0.25 }), sacos, true);
  const papelao = [];
  tudo.filter(function (c) { return c.tipo === "papelao"; }).forEach(function (c) {
    papelao.push(caixaEm(c.x, y(c) + 0.3, c.z, 0.8, 0.6, 0.6, c.giro));
    papelao.push(caixaEm(c.x + 0.4, y(c) + 0.25, c.z + 0.5, 0.6, 0.5, 0.5, c.giro + 0.4));
    papelao.push(caixaEm(c.x + 0.1, y(c) + 0.82, c.z + 0.05, 0.6, 0.45, 0.5, c.giro - 0.3));
  });
  copias(B.MeshBuilder.CreateBox("caixasPapelao", { size: 1 }, cena), material("matPapelao", { albedoColor: cor("#a07a4a"), roughness: 1 }), papelao, true);
  const pneus = [];
  tudo.filter(function (c) { return c.tipo === "pneus"; }).forEach(function (c) {
    for (let i = 0; i < 3; i++) pneus.push(caixaEm(c.x + (i % 2) * 0.1, y(c) + 0.13 + i * 0.25, c.z, 1, 1, 1, c.giro));
  });
  copias(B.MeshBuilder.CreateTorus("pneusVelhos", { diameter: 0.75, thickness: 0.25, tessellation: 14 }, cena), material("matPneuVelho", { albedoColor: cor("#161616"), roughness: 0.9 }), pneus, true);
  copias(B.MeshBuilder.CreateBox("papeisChao", { size: 1 }, cena), material("matPapelChao", { albedoColor: cor("#cfc8b8"), roughness: 1 }),
    tudo.filter(function (c) { return c.tipo === "papel"; }).map(function (c) { return caixaEm(c.x, y(c) + 0.01, c.z, 0.35, 0.01, 0.25, c.giro); }));
  copias(B.MeshBuilder.CreateCylinder("pocasBeco", { height: 1, diameter: 1, tessellation: 16 }, cena),
    material("matPoca", { albedoColor: cor("#0c0e12"), roughness: 0.02, metallic: 0.6 }),
    tudo.filter(function (c) { return c.tipo === "poca"; }).map(function (c) { return B.Matrix.Compose(new B.Vector3(1.6 + c.giro, 0.01, 1.1 + c.giro * 0.5), B.Quaternion.RotationAxis(B.Axis.Y, c.giro), new B.Vector3(c.x, y(c) + 0.015, c.z)); }));

  // ---------- GRAFITES ----------
  const grupos = {};
  for (const b of becos) {
    b.grafites.forEach(function (gr, k) {
      // o grafite vai numa parede de verdade (e não no vão entre dois prédios)
      const w = b.paredes[k % Math.max(1, b.paredes.length)];
      if (!w) return;
      const ao = (gr.qual / 5 - 0.5) * Math.max(0, w.comp - 6);
      gr.x = w.x + (b.tipo === "x" ? ao : 0) + Math.sin(w.ang) * 0.03; // um pouquinho na frente da sujeira
      gr.z = w.z + (b.tipo === "x" ? 0 : ao) + Math.cos(w.ang) * 0.03;
      gr.ang = w.ang;
      const chave = gr.gangue ? "g" + b.corGangue + gr.qual : "n" + gr.qual;
      if (!grupos[chave]) grupos[chave] = { lista: [], qual: gr.qual, corGangue: gr.gangue ? b.corGangue : null };
      const largura = 3.5 + (gr.qual % 3);
      grupos[chave].lista.push(B.Matrix.Compose(new B.Vector3(largura, largura * 0.45, 1), B.Quaternion.RotationAxis(B.Axis.Y, gr.ang),
        new B.Vector3(gr.x, alturaChao(gr.x, gr.z) + 2.1, gr.z)));
    });
  }
  Object.keys(grupos).forEach(function (chave, k) {
    const gpo = grupos[chave];
    const tex = textura("texGrafite" + k, 256, 112, function (g, l, a) { desenharGrafite(g, l, a, gpo.qual, gpo.corGangue); });
    tex.hasAlpha = true;
    const mat = material("matGrafite" + k, { albedoTexture: tex, roughness: 0.7 });
    mat.useAlphaFromAlbedoTexture = true;
    mat.transparencyMode = B.PBRMaterial.PBRMATERIAL_ALPHATEST;
    mat.alphaCutOff = 0.2;
    copias(quadro("grafites" + k), mat, gpo.lista, false);
  });

  // ---------- LÂMPADAS FRACAS NA PAREDE ----------
  const lampadas = [];
  for (const b of becos) {
    b.paredes.forEach(function (w, k) {
      if (k % 2) return;
      lampadas.push(caixaEm(w.x + Math.sin(w.ang) * 0.2, alturaChao(w.x, w.z) + 4.2, w.z + Math.cos(w.ang) * 0.2, 0.35, 0.2, 0.35));
    });
  }
  matLampada = material("matLampadaBeco", { albedoColor: cor("#ffcf80"), emissiveColor: cor("#ffb050"), emissiveIntensity: 0.2 });
  copias(B.MeshBuilder.CreateBox("lampadasBeco", { size: 1 }, cena), matLampada, lampadas, false);

  // ---------- BARRIL COM FOGO (becos de gangue) ----------
  const barris = becos.filter(function (b) { return b.barril; });
  copias(B.MeshBuilder.CreateCylinder("barrisFogo", { height: 1.1, diameter: 0.75, tessellation: 12 }, cena),
    material("matBarril", { albedoColor: cor("#6a3a1e"), metallic: 0.6, roughness: 0.7 }),
    barris.map(function (b) { return B.Matrix.Translation(b.barril.x, alturaChao(b.barril.x, b.barril.z) + 0.55 + 0.33, b.barril.z); }), true);
  const texFogo = textura("texFogoBarril", 32, 32, function (g) {
    const grad = g.createRadialGradient(16, 16, 1, 16, 16, 15);
    grad.addColorStop(0, "rgba(255,240,180,1)");
    grad.addColorStop(0.4, "rgba(255,140,30,0.8)");
    grad.addColorStop(1, "rgba(255,60,0,0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, 32, 32);
  });
  texFogo.hasAlpha = true;
  fogos = barris.map(function (b) {
    const f = new B.ParticleSystem("fogoBarril", quanto >= 1 ? 120 : 50, cena);
    f.particleTexture = texFogo;
    f.emitter = new B.Vector3(b.barril.x, alturaChao(b.barril.x, b.barril.z) + 1.45, b.barril.z);
    f.minEmitBox = new B.Vector3(-0.25, 0, -0.25);
    f.maxEmitBox = new B.Vector3(0.25, 0, 0.25);
    f.direction1 = new B.Vector3(-0.15, 1, -0.15);
    f.direction2 = new B.Vector3(0.15, 1, 0.15);
    f.minEmitPower = 0.6;
    f.maxEmitPower = 1.4;
    f.minLifeTime = 0.35;
    f.maxLifeTime = 0.8;
    f.minSize = 0.25;
    f.maxSize = 0.55;
    f.color1 = new B.Color4(1, 0.6, 0.15, 1);
    f.color2 = new B.Color4(1, 0.35, 0.05, 1);
    f.colorDead = new B.Color4(0.3, 0.1, 0, 0);
    f.emitRate = quanto >= 1 ? 120 : 50;
    f.blendMode = B.ParticleSystem.BLENDMODE_ADD;
    f.start();
    return f;
  });
}

let matLampada = null;
export function atualizarBecos(noite) {
  if (matLampada) matLampada.emissiveIntensity = noite ? 2.2 : 0.2;
}
