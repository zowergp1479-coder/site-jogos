// TRÂNSITO DA CIDADE: semáforos e carros andando sozinhos pelas ruas do centro
// Os carros andam na mão direita, param no sinal vermelho e não batem no carro da frente.
import { CIDADE, QUADRA, alturaDoCarro, alturaChao, naEstrada } from "./mundo.js";
import { RAIO_CARRO } from "./fisica.js";
import { cena, projetarSombra } from "./cena.js";

const B = window.BABYLON;
function cor(hex) { return B.Color3.FromHexString(hex); }

function material(nome, props) {
  const m = new B.PBRMaterial(nome, cena);
  m.metallic = 0;
  m.roughness = 0.6;
  m.maxSimultaneousLights = 4;
  Object.assign(m, props);
  return m;
}

// malha com várias cópias que se mexem (o buffer é reescrito a cada quadro)
function malhaMovel(malha, quantas, cores) {
  const buffer = new Float32Array(quantas * 16);
  for (let i = 0; i < quantas; i++) B.Matrix.IdentityReadOnly.copyToArray(buffer, i * 16);
  malha.thinInstanceSetBuffer("matrix", buffer, 16, false);
  if (cores) malha.thinInstanceSetBuffer("color", cores, 4, true);
  malha.alwaysSelectAsActiveMesh = true; // as cópias andam: não dá para usar a caixa de visão
  malha.receiveShadows = true;
  return buffer;
}

// ---------------- SEMÁFOROS ----------------
// Ciclo de 24 segundos. Grupo "z" = carros andando no eixo z; grupo "x" = no eixo x.
const CICLO = 24;
let relogio = 0;

export function corDoSinal(grupo) {
  const t = relogio % CICLO;
  if (grupo === "z") return t < 10 ? "verde" : t < 12 ? "amarelo" : "vermelho";
  return t < 12 ? "vermelho" : t < 22 ? "verde" : "amarelo";
}

const CORES_SINAL = { vermelho: "#ff2a1a", amarelo: "#ffb81a", verde: "#20e060" };
const lampadas = { x: {}, z: {} }; // material de cada luz

function montarSemaforos() {
  // dois postes por cruzamento, em cantos opostos
  const postes = [];
  for (let cx = -CIDADE; cx <= CIDADE; cx += QUADRA) {
    for (let cz = -CIDADE; cz <= CIDADE; cz += QUADRA) {
      for (const lado of [1, -1]) {
        const x = cx + lado * 9.5;
        const z = cz + lado * 9.5;
        if (naEstrada(x, z)) continue;
        const naCalcada = Math.abs(x) < CIDADE && Math.abs(z) < CIDADE;
        postes.push({ x: x, z: z, y: alturaChao(x, z) + (naCalcada ? 0.3 : 0) });
      }
    }
  }
  function copiasFixas(malha, lista, ajuste) {
    const buffer = new Float32Array(lista.length * 16);
    lista.forEach(function (o, i) { ajuste(o).copyToArray(buffer, i * 16); });
    malha.thinInstanceSetBuffer("matrix", buffer, 16, true);
  }
  const metal = material("matSemaforo", { albedoColor: cor("#2a2c30"), metallic: 0.5, roughness: 0.5 });
  const poste = B.MeshBuilder.CreateCylinder("semaforoPostes", { height: 5, diameter: 0.22, tessellation: 8 }, cena);
  poste.material = metal;
  copiasFixas(poste, postes, function (p) { return B.Matrix.Translation(p.x, p.y + 2.5, p.z); });
  projetarSombra(poste);
  // caixa com luzes nos 4 lados: frente/trás para o grupo "z", lados para o grupo "x"
  const caixa = B.MeshBuilder.CreateBox("semaforoCaixas", { width: 0.5, height: 1.5, depth: 0.5 }, cena);
  caixa.material = metal;
  copiasFixas(caixa, postes, function (p) { return B.Matrix.Translation(p.x, p.y + 5.3, p.z); });
  projetarSombra(caixa);
  const alturas = { vermelho: 0.45, amarelo: 0, verde: -0.45 };
  ["x", "z"].forEach(function (grupo) {
    Object.keys(CORES_SINAL).forEach(function (nome) {
      const luz = B.MeshBuilder.CreateSphere("sinal-" + grupo + "-" + nome, { diameter: 0.32, segments: 8 }, cena);
      const c = cor(CORES_SINAL[nome]);
      luz.material = material("matSinal-" + grupo + "-" + nome, {
        albedoColor: c.scale(0.25), emissiveColor: c, emissiveIntensity: 0, roughness: 0.3
      });
      lampadas[grupo][nome] = luz.material;
      const lista = [];
      postes.forEach(function (p) {
        for (const s of [-1, 1]) {
          lista.push(grupo === "z"
            ? { x: p.x, y: p.y + 5.3 + alturas[nome], z: p.z + s * 0.2 }
            : { x: p.x + s * 0.2, y: p.y + 5.3 + alturas[nome], z: p.z });
        }
      });
      copiasFixas(luz, lista, function (o) { return B.Matrix.Translation(o.x, o.y, o.z); });
    });
  });
}

function atualizarSemaforos() {
  ["x", "z"].forEach(function (grupo) {
    const acesa = corDoSinal(grupo);
    Object.keys(lampadas[grupo]).forEach(function (nome) {
      lampadas[grupo][nome].emissiveIntensity = nome === acesa ? 3 : 0.04;
    });
  });
}

// ---------------- CARROS DO TRÂNSITO ----------------
const FAIXA = 3.5;      // distância do meio da rua até o meio da faixa
const RAIO_CURVA = 5;
const CORES_CARRO = ["#c0392b", "#2e86c1", "#f4f6f7", "#1c1c1c", "#f1c40f", "#7f8c8d", "#27ae60", "#d35400", "#8e44ad", "#bdc3c7"];
const carros = [];
let pecas = null;       // malhas das partes do carro
let visivel = true;

function dentroDaCidade(x, z) {
  return Math.abs(x) <= CIDADE + 0.5 && Math.abs(z) <= CIDADE + 0.5;
}

// escolhe o próximo cruzamento e se o carro vai seguir reto ou virar
function planejar(c) {
  if (c.fx !== 0) {
    c.ox = c.fx > 0 ? (Math.floor(c.x / QUADRA) + 1) * QUADRA : (Math.ceil(c.x / QUADRA) - 1) * QUADRA;
    c.oz = Math.round(c.z / QUADRA) * QUADRA;
  } else {
    c.oz = c.fz > 0 ? (Math.floor(c.z / QUADRA) + 1) * QUADRA : (Math.ceil(c.z / QUADRA) - 1) * QUADRA;
    c.ox = Math.round(c.x / QUADRA) * QUADRA;
  }
  const rx = -c.fz;
  const rz = c.fx;
  const opcoes = [];
  if (dentroDaCidade(c.ox + c.fx * QUADRA, c.oz + c.fz * QUADRA)) opcoes.push("reto", "reto");
  if (dentroDaCidade(c.ox + rx * QUADRA, c.oz + rz * QUADRA)) opcoes.push("direita");
  if (dentroDaCidade(c.ox - rx * QUADRA, c.oz - rz * QUADRA)) opcoes.push("esquerda");
  c.virada = opcoes[Math.floor(Math.random() * opcoes.length)];
  c.curva = null;
  if (c.virada === "reto") return;
  // curva suave (Bézier): começa em T1, passa perto do canto K e termina em T2
  const lado = c.virada === "direita" ? -1 : 1;
  const kx = c.ox + rx * FAIXA + c.fx * FAIXA * lado;
  const kz = c.oz + rz * FAIXA + c.fz * FAIXA * lado;
  const nfx = c.virada === "direita" ? rx : -rx;
  const nfz = c.virada === "direita" ? rz : -rz;
  c.curva = {
    t1: [kx - c.fx * RAIO_CURVA, kz - c.fz * RAIO_CURVA], k: [kx, kz],
    t2: [kx + nfx * RAIO_CURVA, kz + nfz * RAIO_CURVA], nfx: nfx, nfz: nfz, u: -1
  };
}

function criarCarroTransito() {
  for (let tentativa = 0; tentativa < 50; tentativa++) {
    const linha = (Math.floor(Math.random() * 7) - 3) * QUADRA;
    const pos = -CIDADE + 15 + Math.random() * (CIDADE * 2 - 30);
    const sentido = Math.random() < 0.5 ? 1 : -1;
    const noX = Math.random() < 0.5;
    const c = {
      fx: noX ? sentido : 0, fz: noX ? 0 : sentido, v: 0, vmax: 9 + Math.random() * 4,
      cor: Math.floor(Math.random() * CORES_CARRO.length), ang: 0
    };
    // longe dos cruzamentos e dos outros carros
    const resto = ((pos % QUADRA) + QUADRA) % QUADRA;
    if (resto < 15 || resto > QUADRA - 15) continue;
    c.x = noX ? pos : linha - c.fz * FAIXA;
    c.z = noX ? linha + c.fx * FAIXA : pos;
    if (carros.some(function (o) { return Math.hypot(o.x - c.x, o.z - c.z) < 12; })) continue;
    c.ang = Math.atan2(c.fx, c.fz);
    planejar(c);
    carros.push(c);
    return;
  }
}

export function montarTrafego(quanto) {
  montarSemaforos();
  atualizarSemaforos();
  const total = Math.round(20 * Math.max(0.5, quanto));
  for (let i = 0; i < total; i++) criarCarroTransito();
  const n = carros.length;
  // partes do carro, já na posição certa em relação ao centro do carro
  const cores = new Float32Array(n * 4);
  carros.forEach(function (c, i) {
    const k = cor(CORES_CARRO[c.cor]);
    cores.set([k.r, k.g, k.b, 1], i * 4);
  });
  const lataria = B.MeshBuilder.CreateBox("transitoLataria", { width: 1.9, height: 0.75, depth: 4.3 }, cena);
  lataria.material = material("matTransito", { albedoColor: new B.Color3(1, 1, 1), metallic: 0.5, roughness: 0.3 });
  const cabine = B.MeshBuilder.CreateBox("transitoCabine", { width: 1.65, height: 0.6, depth: 2.2 }, cena);
  cabine.material = material("matTransitoVidro", { albedoColor: cor("#1a2430"), metallic: 0.3, roughness: 0.1 });
  const roda = B.MeshBuilder.CreateCylinder("transitoRodas", { height: 0.28, diameter: 0.66, tessellation: 12 }, cena);
  roda.material = material("matTransitoPneu", { albedoColor: cor("#141414"), roughness: 0.9 });
  const farol = B.MeshBuilder.CreateBox("transitoFarois", { width: 1.5, height: 0.14, depth: 0.06 }, cena);
  farol.material = material("matTransitoFarol", { albedoColor: cor("#ffffff"), emissiveColor: cor("#fff4d8"), emissiveIntensity: 0.2 });
  const lanterna = B.MeshBuilder.CreateBox("transitoLanternas", { width: 1.5, height: 0.12, depth: 0.06 }, cena);
  lanterna.material = material("matTransitoLanterna", { albedoColor: cor("#600000"), emissiveColor: cor("#ff1010"), emissiveIntensity: 0.4 });
  const deitada = B.Matrix.RotationZ(Math.PI / 2);
  pecas = [
    { malha: lataria, locais: [B.Matrix.Translation(0, 0.72, 0)], buffer: malhaMovel(lataria, n, cores) },
    { malha: cabine, locais: [B.Matrix.Translation(0, 1.38, -0.25)], buffer: malhaMovel(cabine, n) },
    {
      malha: roda, buffer: malhaMovel(roda, n * 4),
      locais: [[-0.85, 1.4], [0.85, 1.4], [-0.85, -1.4], [0.85, -1.4]].map(function (p) {
        return deitada.multiply(B.Matrix.Translation(p[0], 0.33, p[1]));
      })
    },
    { malha: farol, locais: [B.Matrix.Translation(0, 0.82, 2.16)], buffer: malhaMovel(farol, n) },
    { malha: lanterna, locais: [B.Matrix.Translation(0, 0.85, -2.16)], buffer: malhaMovel(lanterna, n) }
  ];
  projetarSombra(lataria);
  projetarSombra(cabine);
}

export function mostrarTrafego(sim) {
  visivel = sim;
  if (pecas) pecas.forEach(function (p) { p.malha.setEnabled(sim); });
}

// velocidade que o carro quer ter agora (sinal e carro da frente)
function velocidadeAlvo(c, jogador) {
  let alvo = c.vmax;
  if (!c.curva || c.curva.u < 0) {
    const d = (c.ox - c.x) * c.fx + (c.oz - c.z) * c.fz; // quanto falta até o meio do cruzamento
    const ateFaixa = d - 11;                            // faixa de parar fica antes do cruzamento
    const sinal = corDoSinal(c.fx !== 0 ? "x" : "z");
    if (sinal !== "verde" && ateFaixa > -0.5 && !(sinal === "amarelo" && ateFaixa < 4)) {
      alvo = Math.min(alvo, Math.max(0, ateFaixa) * 0.8);
    }
    if (c.virada !== "reto") alvo = Math.min(alvo, 4 + Math.max(0, d - 8) * 0.4); // diminui para virar
  } else {
    alvo = Math.min(alvo, 5);
  }
  // não encostar no carro da frente (nem no jogador)
  const rx = -c.fz;
  const rz = c.fx;
  function olhar(x, z, largura) {
    const dx = x - c.x;
    const dz = z - c.z;
    const frente = dx * Math.sin(c.ang) + dz * Math.cos(c.ang);
    const lado = Math.abs(dx * rx + dz * rz);
    if (frente > 0 && frente < 16 && lado < largura) alvo = Math.min(alvo, Math.max(0, frente - 6.5) * 1.2);
  }
  // fazendo a curva ele termina de virar (quem vem depois espera)
  if (!c.curva || c.curva.u < 0) for (const o of carros) if (o !== c) olhar(o.x, o.z, 2.4);
  if (jogador) olhar(jogador.x, jogador.z, 3);
  return alvo;
}

function andar(c, dt, jogador) {
  const alvo = velocidadeAlvo(c, jogador);
  if (c.v > alvo) c.v = Math.max(alvo, c.v - 10 * dt);
  else c.v = Math.min(alvo, c.v + 3.5 * dt);
  const passo = c.v * dt;
  const k = c.curva;
  if (k && k.u >= 0) {
    // fazendo a curva
    k.u = Math.min(1, k.u + passo / (RAIO_CURVA * 1.57));
    const u = k.u;
    const a = (1 - u) * (1 - u);
    const b = 2 * u * (1 - u);
    const e = u * u;
    c.x = a * k.t1[0] + b * k.k[0] + e * k.t2[0];
    c.z = a * k.t1[1] + b * k.k[1] + e * k.t2[1];
    const tx = 2 * (1 - u) * (k.k[0] - k.t1[0]) + 2 * u * (k.t2[0] - k.k[0]);
    const tz = 2 * (1 - u) * (k.k[1] - k.t1[1]) + 2 * u * (k.t2[1] - k.k[1]);
    c.ang = Math.atan2(tx, tz);
    if (u >= 1) {
      c.fx = k.nfx;
      c.fz = k.nfz;
      c.ang = Math.atan2(c.fx, c.fz);
      planejar(c);
    }
    return;
  }
  c.x += c.fx * passo;
  c.z += c.fz * passo;
  const d = (c.ox - c.x) * c.fx + (c.oz - c.z) * c.fz;
  if (k && d <= (c.ox - k.t1[0]) * c.fx + (c.oz - k.t1[1]) * c.fz) {
    c.x = k.t1[0];
    c.z = k.t1[1];
    k.u = 0; // chegou no começo da curva
  } else if (!k && d < 0) {
    planejar(c); // passou reto pelo cruzamento
  }
}

// o carro do jogador bate nos carros do trânsito (eles são pesados e não saem do lugar)
export function colidirTrafego(f) {
  if (!visivel) return;
  for (const c of carros) {
    if (Math.abs(c.x - f.x) > 8 || Math.abs(c.z - f.z) > 8) continue;
    const sx = Math.sin(c.ang);
    const sz = Math.cos(c.ang);
    for (const off of [-1.1, 1.1]) {
      let nx = f.x - (c.x + sx * off);
      let nz = f.z - (c.z + sz * off);
      const dist = Math.hypot(nx, nz);
      const minimo = RAIO_CARRO + 1.1;
      if (dist >= minimo || dist < 0.001) continue;
      nx /= dist; nz /= dist;
      f.x += nx * (minimo - dist);
      f.z += nz * (minimo - dist);
      const vn = f.vx * nx + f.vz * nz;
      if (vn < 0) {
        f.vx -= 1.3 * vn * nx;
        f.vz -= 1.3 * vn * nz;
        f.vx *= 0.85;
        f.vz *= 0.85;
        f.batida = Math.max(f.batida, -vn);
        c.v *= 0.3;
      }
    }
  }
}

const mundoCarro = new B.Matrix();
const temp = new B.Matrix();
const giro = new B.Quaternion();
const escala = new B.Vector3(1, 1, 1);
const lugar = new B.Vector3();

export function atualizarTrafego(dt, jogador, noite) {
  relogio += dt;
  atualizarSemaforos();
  if (!visivel || !pecas) return;
  for (const c of carros) andar(c, dt, jogador);
  carros.forEach(function (c, i) {
    lugar.set(c.x, alturaDoCarro(c.x, c.z), c.z);
    B.Quaternion.RotationAxisToRef(B.Axis.Y, c.ang, giro);
    B.Matrix.ComposeToRef(escala, giro, lugar, mundoCarro);
    for (const p of pecas) {
      p.locais.forEach(function (local, j) {
        local.multiplyToRef(mundoCarro, temp);
        temp.copyToArray(p.buffer, (i * p.locais.length + j) * 16);
      });
    }
  });
  pecas.forEach(function (p) { p.malha.thinInstanceBufferUpdated("matrix"); });
  pecas[3].malha.material.emissiveIntensity = noite ? 4 : 0.2;
  pecas[4].malha.material.emissiveIntensity = noite ? 1.6 : 0.4;
}
