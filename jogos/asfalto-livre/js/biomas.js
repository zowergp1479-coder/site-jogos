// BIOMAS: o desenho das coisas de cada região e os animais andando
// neve: cabanas com chaminé soltando fumaça, bonecos de neve e ursos polares
// deserto: casas de adobe e camelos · selva: ocas de palha · campo: vacas perto das fazendas
import { caixas, circulos, animais, alturaChao, naEstrada } from "./mundo.js";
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

function matriz(x, y, z, giro, sx, sy, sz) {
  return B.Matrix.Compose(new B.Vector3(sx, sy, sz), B.Quaternion.RotationAxis(B.Axis.Y, giro || 0), new B.Vector3(x, y, z));
}

function copias(malha, lista, ajuste) {
  if (lista.length === 0) { malha.dispose(); return; }
  const buffer = new Float32Array(lista.length * 16);
  lista.forEach(function (o, i) { ajuste(o, i).copyToArray(buffer, i * 16); });
  malha.thinInstanceSetBuffer("matrix", buffer, 16, true);
  malha.receiveShadows = true;
  projetarSombra(malha);
}

// telhado de duas águas (ponta em cima, comprido no eixo z)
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

// parede com porta e janelas desenhadas
function texturaParede(nome, fundo, linhas, janela) {
  return textura(nome, 128, 64, function (g, l, a) {
    g.fillStyle = fundo;
    g.fillRect(0, 0, l, a);
    if (linhas) {
      // troncos de madeira deitados
      g.fillStyle = "rgba(0,0,0,0.22)";
      for (let y = 6; y < a; y += 9) g.fillRect(0, y, l, 2);
    } else {
      for (let i = 0; i < 300; i++) {
        g.fillStyle = Math.random() < 0.5 ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.08)";
        g.fillRect(Math.random() * l, Math.random() * a, 3, 3);
      }
    }
    g.fillStyle = janela;
    g.fillRect(14, 18, 20, 16);
    g.fillRect(94, 18, 20, 16);
    g.fillStyle = "#3a2414";
    g.fillRect(56, 26, 16, 38); // porta
  });
}

let texFumaca = null;
function fumacaDaChamine(x, y, z, quanto) {
  if (!texFumaca) {
    texFumaca = textura("texFumacaChamine", 64, 64, function (g) {
      const grad = g.createRadialGradient(32, 32, 2, 32, 32, 30);
      grad.addColorStop(0, "rgba(235,235,235,0.9)");
      grad.addColorStop(1, "rgba(235,235,235,0)");
      g.fillStyle = grad;
      g.fillRect(0, 0, 64, 64);
    });
    texFumaca.hasAlpha = true;
  }
  const p = new B.ParticleSystem("fumacaChamine", 40, cena);
  p.particleTexture = texFumaca;
  p.emitter = new B.Vector3(x, y, z);
  p.minEmitBox = new B.Vector3(-0.2, 0, -0.2);
  p.maxEmitBox = new B.Vector3(0.2, 0, 0.2);
  p.direction1 = new B.Vector3(-0.3, 1, -0.3);
  p.direction2 = new B.Vector3(0.5, 1.4, 0.3);
  p.minEmitPower = 0.8;
  p.maxEmitPower = 1.5;
  p.minLifeTime = 3;
  p.maxLifeTime = 5;
  p.minSize = 0.6;
  p.maxSize = 1.2;
  p.addSizeGradient(0, 0.6);
  p.addSizeGradient(1, 3);
  p.color1 = new B.Color4(0.85, 0.85, 0.85, 0.5);
  p.color2 = new B.Color4(0.7, 0.7, 0.72, 0.4);
  p.colorDead = new B.Color4(0.7, 0.7, 0.7, 0);
  p.emitRate = quanto >= 1 ? 7 : 3;
  p.blendMode = B.ParticleSystem.BLENDMODE_STANDARD;
  p.start();
}

export function montarBiomas(quanto) {
  // ---------- NEVE: cabanas de madeira com telhado coberto de neve ----------
  const cabanas = caixas.filter(function (c) { return c.tipo === "cabana"; });
  const parede = B.MeshBuilder.CreateBox("cabanas", { size: 1 }, cena);
  parede.material = material("matCabana", { albedoTexture: texturaParede("texCabana", "#7a4a2a", true, "#ffd890") });
  copias(parede, cabanas, function (c) { return matriz(c.x, alturaChao(c.x, c.z) + c.a / 2 - 0.5, c.z, 0, c.l, c.a + 1, c.p); });
  const telhado = prisma("telhadosCabana");
  const matNeve = material("matTelhadoNeve", { albedoColor: cor("#f2f6fb"), roughness: 0.6 });
  matNeve.backFaceCulling = false;
  matNeve.twoSidedLighting = true;
  telhado.material = matNeve;
  copias(telhado, cabanas, function (c) {
    const deitada = c.l > c.p; // a ponta do telhado fica no lado comprido
    return matriz(c.x, alturaChao(c.x, c.z) + c.a, c.z, deitada ? Math.PI / 2 : 0,
      (deitada ? c.p : c.l) + 1, 2.6, (deitada ? c.l : c.p) + 1);
  });
  function lugarChamine(c) {
    const deitada = c.l > c.p;
    return { x: c.x + (deitada ? c.l * 0.28 : 1), z: c.z + (deitada ? 1 : c.p * 0.28), y: alturaChao(c.x, c.z) + c.a };
  }
  const chamine = B.MeshBuilder.CreateBox("chaminesCabana", { width: 0.8, height: 3, depth: 0.8 }, cena);
  chamine.material = material("matChamineCabana", { albedoColor: cor("#6e5a50") });
  copias(chamine, cabanas, function (c) { const p = lugarChamine(c); return matriz(p.x, p.y + 1.6, p.z, 0, 1, 1, 1); });
  cabanas.forEach(function (c) { const p = lugarChamine(c); fumacaDaChamine(p.x, p.y + 3.1, p.z, quanto); });

  // bonecos de neve: três bolas, nariz de cenoura e chapéu
  const bonecos = circulos.filter(function (c) { return c.tipo === "boneco"; });
  const bola = B.MeshBuilder.CreateSphere("bonecosNeve", { diameter: 1, segments: 10 }, cena);
  bola.material = matNeve;
  const bolas = [];
  bonecos.forEach(function (b) {
    const y = alturaChao(b.x, b.z);
    bolas.push({ x: b.x, y: y + 0.6, z: b.z, s: 1.5 }, { x: b.x, y: y + 1.65, z: b.z, s: 1.05 }, { x: b.x, y: y + 2.4, z: b.z, s: 0.72 });
  });
  copias(bola, bolas, function (o) { return matriz(o.x, o.y, o.z, 0, o.s, o.s, o.s); });
  const nariz = B.MeshBuilder.CreateCylinder("narizesBoneco", { height: 0.45, diameterTop: 0, diameterBottom: 0.14, tessellation: 6 }, cena);
  nariz.rotation.x = Math.PI / 2;
  nariz.bakeCurrentTransformIntoVertices();
  nariz.material = material("matCenoura", { albedoColor: cor("#ff7a1a") });
  // o nariz fica na frente da cabeça (cada boneco olha para um lado)
  copias(nariz, bonecos, function (b) {
    const olhar = b.x;
    return matriz(b.x + Math.sin(olhar) * 0.4, alturaChao(b.x, b.z) + 2.4, b.z + Math.cos(olhar) * 0.4, olhar, 1, 1, 1);
  });
  const chapeu = B.MeshBuilder.CreateCylinder("chapeusBoneco", { height: 0.45, diameter: 0.5, tessellation: 10 }, cena);
  chapeu.material = material("matChapeu", { albedoColor: cor("#1a1a1a") });
  copias(chapeu, bonecos, function (b) { return matriz(b.x, alturaChao(b.x, b.z) + 2.9, b.z, 0, 1, 1, 1); });

  // ---------- DESERTO: casas de adobe com vigas de madeira ----------
  const adobes = caixas.filter(function (c) { return c.tipo === "adobe"; });
  ["#d9a066", "#c98b55", "#e3b888"].forEach(function (c, ci) {
    const lista = adobes.filter(function (h) { return h.cor === ci; });
    const malha = B.MeshBuilder.CreateBox("adobes" + ci, { size: 1 }, cena);
    malha.material = material("matAdobe" + ci, { albedoTexture: texturaParede("texAdobe" + ci, c, false, "#3a2a20"), roughness: 1 });
    copias(malha, lista, function (h) { return matriz(h.x, alturaChao(h.x, h.z) + h.a / 2 - 0.5, h.z, 0, h.l, h.a + 1, h.p); });
  });
  const borda = B.MeshBuilder.CreateBox("bordasAdobe", { size: 1 }, cena);
  borda.material = material("matBordaAdobe", { albedoColor: cor("#b8784a"), roughness: 1 });
  copias(borda, adobes, function (h) { return matriz(h.x, alturaChao(h.x, h.z) + h.a + 0.25, h.z, 0, h.l + 0.3, 0.5, h.p + 0.3); });
  const vigas = [];
  adobes.forEach(function (h) {
    for (let k = -1; k <= 1; k++) vigas.push({ x: h.x + k * h.l * 0.3, z: h.z + h.p / 2 + 0.4, y: alturaChao(h.x, h.z) + h.a - 0.4 });
  });
  const viga = B.MeshBuilder.CreateCylinder("vigasAdobe", { height: 1.2, diameter: 0.25, tessellation: 6 }, cena);
  viga.rotation.x = Math.PI / 2;
  viga.bakeCurrentTransformIntoVertices();
  viga.material = material("matViga", { albedoColor: cor("#5a3a22") });
  copias(viga, vigas, function (v) { return matriz(v.x, v.y, v.z, 0, 1, 1, 1); });

  // ---------- SELVA: ocas de palha ----------
  const ocas = circulos.filter(function (c) { return c.tipo === "oca"; });
  const base = B.MeshBuilder.CreateCylinder("ocasBase", { height: 2.6, diameter: 6.6, tessellation: 14 }, cena);
  base.material = material("matOcaBase", { albedoTexture: texturaParede("texOca", "#8a6a3a", true, "#20160c") });
  copias(base, ocas, function (o) { return matriz(o.x, alturaChao(o.x, o.z) + 1.3, o.z, o.x, 1, 1, 1); });
  const palha = B.MeshBuilder.CreateCylinder("ocasPalha", { height: 4.2, diameterTop: 0, diameterBottom: 8.6, tessellation: 14 }, cena);
  palha.material = material("matPalha", { albedoColor: cor("#c9a65a"), roughness: 1 });
  copias(palha, ocas, function (o) { return matriz(o.x, alturaChao(o.x, o.z) + 4.6, o.z, 0, 1, 1, 1); });

  montarAnimais();
}

// ---------------- ANIMAIS ----------------
// cada espécie é feita de caixas; as pernas (p: true) balançam quando o animal anda
const ESPECIES = {
  urso: {
    vel: 1.3, cores: ["#f4f2ea", "#ece8dc"],
    partes: [
      { l: 1.3, a: 1.1, p: 2.3, x: 0, y: 1.25, z: 0 },
      { l: 0.75, a: 0.7, p: 0.85, x: 0, y: 1.6, z: 1.45 },
      { l: 0.4, a: 0.35, p: 0.4, x: 0, y: 1.45, z: 1.95 },
      { l: 0.38, a: 0.9, p: 0.38, x: -0.42, y: 0.9, z: 0.78, perna: 0 },
      { l: 0.38, a: 0.9, p: 0.38, x: 0.42, y: 0.9, z: 0.78, perna: 1 },
      { l: 0.38, a: 0.9, p: 0.38, x: -0.42, y: 0.9, z: -0.78, perna: 1 },
      { l: 0.38, a: 0.9, p: 0.38, x: 0.42, y: 0.9, z: -0.78, perna: 0 }
    ]
  },
  camelo: {
    vel: 1.1, cores: ["#c8a26a", "#b98f58", "#d4b07a"],
    partes: [
      { l: 0.95, a: 0.95, p: 2.2, x: 0, y: 2.15, z: 0 },
      { l: 0.7, a: 0.7, p: 1.0, x: 0, y: 2.85, z: -0.1 },
      { l: 0.32, a: 1.3, p: 0.36, x: 0, y: 2.85, z: 1.15, rx: 0.45 },
      { l: 0.38, a: 0.38, p: 0.85, x: 0, y: 3.45, z: 1.55 },
      { l: 0.24, a: 1.7, p: 0.24, x: -0.33, y: 1.7, z: 0.8, perna: 0 },
      { l: 0.24, a: 1.7, p: 0.24, x: 0.33, y: 1.7, z: 0.8, perna: 1 },
      { l: 0.24, a: 1.7, p: 0.24, x: -0.33, y: 1.7, z: -0.8, perna: 1 },
      { l: 0.24, a: 1.7, p: 0.24, x: 0.33, y: 1.7, z: -0.8, perna: 0 }
    ]
  },
  vaca: {
    vel: 0.7, cores: ["#f2f0ea", "#6a4028", "#2a2624", "#a8683a"],
    partes: [
      { l: 1.0, a: 1.0, p: 2.0, x: 0, y: 1.3, z: 0 },
      { l: 0.55, a: 0.6, p: 0.75, x: 0, y: 1.55, z: 1.3 },
      { l: 0.9, a: 0.1, p: 0.1, x: 0, y: 1.9, z: 1.25 },
      { l: 0.24, a: 0.85, p: 0.24, x: -0.33, y: 0.85, z: 0.72, perna: 0 },
      { l: 0.24, a: 0.85, p: 0.24, x: 0.33, y: 0.85, z: 0.72, perna: 1 },
      { l: 0.24, a: 0.85, p: 0.24, x: -0.33, y: 0.85, z: -0.72, perna: 1 },
      { l: 0.24, a: 0.85, p: 0.24, x: 0.33, y: 0.85, z: -0.72, perna: 0 }
    ]
  }
};

const grupos = [];   // uma lista por espécie
let matAnimal = null;

function montarAnimais() {
  matAnimal = material("matAnimal", { albedoColor: new B.Color3(1, 1, 1), roughness: 0.9 });
  Object.keys(ESPECIES).forEach(function (nome) {
    const esp = ESPECIES[nome];
    const lista = animais.filter(function (a) { return a.tipo === nome; });
    if (lista.length === 0) return;
    lista.forEach(function (a, i) {
      a.cor = cor(esp.cores[i % esp.cores.length]);
      a.passo = Math.random() * 6;
      a.espera = Math.random() * 4;
      a.alvoX = a.x;
      a.alvoZ = a.z;
      a.anda = false;
    });
    const partes = esp.partes.map(function (pt, k) {
      const malha = B.MeshBuilder.CreateBox("animal-" + nome + k, { width: pt.l, height: pt.a, depth: pt.p }, cena);
      malha.material = matAnimal;
      const buffer = new Float32Array(lista.length * 16);
      malha.thinInstanceSetBuffer("matrix", buffer, 16, false);
      const cores = new Float32Array(lista.length * 4);
      lista.forEach(function (a, i) {
        // focinho e chifres um pouco mais escuros
        const c = k === 2 && nome !== "camelo" ? a.cor.scale(0.55) : a.cor;
        cores.set([c.r, c.g, c.b, 1], i * 4);
      });
      malha.thinInstanceSetBuffer("color", cores, 4, true);
      malha.alwaysSelectAsActiveMesh = true;
      malha.receiveShadows = true;
      if (k === 0) projetarSombra(malha);
      return { malha: malha, buffer: buffer, info: pt };
    });
    grupos.push({ esp: esp, lista: lista, partes: partes });
  });
}

const mundo = new B.Matrix();
const local = new B.Matrix();
const temp = new B.Matrix();
const giro = new B.Quaternion();
const um = new B.Vector3(1, 1, 1);
const lugar = new B.Vector3();

function mover(a, esp, dt, carro) {
  let vel = 0;
  // foge do carro do jogador quando ele chega perto e rápido
  if (carro) {
    const dx = a.x - carro.x;
    const dz = a.z - carro.z;
    const d = Math.hypot(dx, dz);
    const rapido = Math.hypot(carro.vx, carro.vz) > 3;
    if (d < 2.8 && d > 0.01) { a.x += dx / d * (2.8 - d); a.z += dz / d * (2.8 - d); }
    if (rapido && d < 14) {
      a.alvoX = a.x + dx / d * 15;
      a.alvoZ = a.z + dz / d * 15;
      a.anda = true;
      a.fugindo = 2;
    }
  }
  if (a.fugindo > 0) a.fugindo -= dt;
  if (a.anda) {
    const dx = a.alvoX - a.x;
    const dz = a.alvoZ - a.z;
    const d = Math.hypot(dx, dz);
    if (d < 0.5) {
      a.anda = false;
      a.espera = 2 + Math.random() * 6;
    } else {
      vel = esp.vel * (a.fugindo > 0 ? 3.5 : 1);
      // vira aos poucos para o lado do alvo
      let dif = Math.atan2(dx, dz) - a.ang;
      while (dif > Math.PI) dif -= Math.PI * 2;
      while (dif < -Math.PI) dif += Math.PI * 2;
      a.ang += Math.max(-dt * 2.5, Math.min(dt * 2.5, dif));
      a.x += Math.sin(a.ang) * vel * dt;
      a.z += Math.cos(a.ang) * vel * dt;
    }
  } else {
    a.espera -= dt;
    if (a.espera <= 0) {
      // escolhe um lugar perto de casa para passear
      for (let t = 0; t < 5; t++) {
        const x = a.casaX + (Math.random() - 0.5) * 50;
        const z = a.casaZ + (Math.random() - 0.5) * 50;
        if (naEstrada(x, z)) continue;
        a.alvoX = x;
        a.alvoZ = z;
        a.anda = true;
        break;
      }
      if (!a.anda) a.espera = 2;
    }
  }
  a.passo += vel * dt * 3;
  return vel;
}

export function atualizarBiomas(dt, carro, camX, camZ) {
  for (const g of grupos) {
    g.lista.forEach(function (a, i) {
      // longe da câmera o animal não precisa se mexer
      if (Math.abs(a.x - camX) < 320 && Math.abs(a.z - camZ) < 320) mover(a, g.esp, dt, carro);
      lugar.set(a.x, alturaChao(a.x, a.z), a.z);
      B.Quaternion.RotationAxisToRef(B.Axis.Y, a.ang, giro);
      B.Matrix.ComposeToRef(um, giro, lugar, mundo);
      const balanco = Math.sin(a.passo) * 0.45;
      for (const p of g.partes) {
        const pt = p.info;
        if (pt.perna !== undefined) {
          // a perna gira pelo quadril (em cima)
          B.Matrix.TranslationToRef(0, -pt.a / 2, 0, local);
          B.Matrix.RotationXToRef(pt.perna === 0 ? balanco : -balanco, temp);
          local.multiplyToRef(temp, local);
          B.Matrix.TranslationToRef(pt.x, pt.y + pt.a / 2, pt.z, temp);
          local.multiplyToRef(temp, local);
        } else {
          B.Matrix.RotationXToRef(pt.rx || 0, local);
          B.Matrix.TranslationToRef(pt.x, pt.y, pt.z, temp);
          local.multiplyToRef(temp, local);
        }
        local.multiplyToRef(mundo, temp);
        temp.copyToArray(p.buffer, i * 16);
      }
    });
    for (const p of g.partes) p.malha.thinInstanceBufferUpdated("matrix");
  }
}
