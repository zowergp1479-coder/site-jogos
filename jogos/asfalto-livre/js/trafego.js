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
  if (dentroDaCidade(c.ox + c.fx * QUADRA, c.oz + c.fz * QUADRA)) {
    opcoes.push("reto", "reto");
    if (ruaMovimentada(c)) opcoes.push("reto", "reto", "reto", "reto");
  }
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

// ruas movimentadas: metade dos carros nasce nelas e eles preferem seguir reto por elas
const MOVIMENTADAS = [{ noX: false, linha: 0 }, { noX: true, linha: 0 }, { noX: true, linha: -160 }, { noX: false, linha: 160 }];
function ruaMovimentada(c) {
  return MOVIMENTADAS.some(function (m) {
    return m.noX ? c.fx !== 0 && Math.abs(c.z - c.fx * FAIXA - m.linha) < 1 : c.fz !== 0 && Math.abs(c.x + c.fz * FAIXA - m.linha) < 1;
  });
}

// coloca o carro numa rua qualquer, longe dos cruzamentos, dos outros carros e do jogador
function posicionar(c, longeDe) {
  for (let tentativa = 0; tentativa < 80; tentativa++) {
    const movimentada = Math.random() < 0.5 ? MOVIMENTADAS[Math.floor(Math.random() * MOVIMENTADAS.length)] : null;
    const linha = movimentada ? movimentada.linha : (Math.floor(Math.random() * 7) - 3) * QUADRA;
    const pos = -CIDADE + 15 + Math.random() * (CIDADE * 2 - 30);
    const sentido = Math.random() < 0.5 ? 1 : -1;
    const noX = movimentada ? movimentada.noX : Math.random() < 0.5;
    const resto = ((pos % QUADRA) + QUADRA) % QUADRA;
    if (resto < 15 || resto > QUADRA - 15) continue;
    const fx = noX ? sentido : 0;
    const fz = noX ? 0 : sentido;
    const x = noX ? pos : linha - fz * FAIXA;
    const z = noX ? linha + fx * FAIXA : pos;
    if (carros.some(function (o) { return o !== c && Math.hypot(o.x - x, o.z - z) < 12; })) continue;
    if (longeDe && Math.hypot(longeDe.x - x, longeDe.z - z) < 120) continue;
    c.fx = fx; c.fz = fz; c.x = x; c.z = z; c.v = 0;
    c.ang = Math.atan2(fx, fz);
    planejar(c);
    return true;
  }
  return false;
}

function criarCarroTransito() {
  const c = {
    v: 0, vmax: 9 + Math.random() * 4, cor: Math.floor(Math.random() * CORES_CARRO.length),
    // empurrão da batida (o carro sai um pouco do lugar e depois volta para a faixa)
    empX: 0, empZ: 0, empGiro: 0, parado: 0, dano: 0, quebrado: 0
  };
  if (posicionar(c)) carros.push(c);
}

export function montarTrafego(quanto) {
  montarSemaforos();
  atualizarSemaforos();
  const total = Math.round(48 * Math.max(0.5, quanto));
  for (let i = 0; i < total; i++) criarCarroTransito();
  const n = carros.length;
  // partes do carro, já na posição certa em relação ao centro do carro
  // a lataria é uma malha para cada carro: assim cada um pode ser amassado num lugar diferente
  const pinturas = CORES_CARRO.map(function (hex, i) {
    return material("matTransito" + i, { albedoColor: cor(hex), metallic: 0.5, roughness: 0.3 });
  });
  carros.forEach(function (c, i) {
    c.lataria = caixaDividida("transitoLataria" + i, 1.9, 0.75, 4.3);
    c.lataria.material = pinturas[c.cor];
    c.lataria.rotationQuaternion = new B.Quaternion();
    c.lataria.receiveShadows = true;
    c.formaOriginal = c.lataria.getVerticesData(B.VertexBuffer.PositionKind).slice();
    projetarSombra(c.lataria);
  });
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
  projetarSombra(cabine);
}

export function mostrarTrafego(sim) {
  visivel = sim;
  if (pecas) pecas.forEach(function (p) { p.malha.setEnabled(sim); });
  carros.forEach(function (c) {
    if (c.lataria) c.lataria.setEnabled(sim);
    if (c.fumaca) { if (sim && c.quebrado > 0) c.fumaca.start(); else c.fumaca.stop(); }
  });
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
  // carro quebrado fica parado soltando fumaça; depois de um tempo o guincho leva embora
  if (c.quebrado > 0) {
    c.v = 0;
    c.quebrado += dt;
    if (c.quebrado > 25) consertar(c, jogador);
    return;
  }
  // depois da batida o motorista fica parado uns segundos e volta devagar para a faixa
  if (c.parado > 0) {
    c.parado -= dt;
    c.v = 0;
    return;
  }
  const volta = Math.exp(-dt * 0.7);
  c.empX *= volta; c.empZ *= volta; c.empGiro *= volta;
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

// o carro do jogador bate nos carros do trânsito: eles são empurrados e amassam onde levaram a pancada
export function colidirTrafego(f) {
  if (!visivel) return;
  for (const c of carros) {
    const cx = c.x + c.empX;
    const cz = c.z + c.empZ;
    if (Math.abs(cx - f.x) > 8 || Math.abs(cz - f.z) > 8) continue;
    const ang = c.ang + c.empGiro;
    const sx = Math.sin(ang);
    const sz = Math.cos(ang);
    for (const off of [-1.1, 1.1]) {
      let nx = f.x - (cx + sx * off);
      let nz = f.z - (cz + sz * off);
      const dist = Math.hypot(nx, nz);
      const minimo = RAIO_CARRO + 1.1;
      if (dist >= minimo || dist < 0.001) continue;
      nx /= dist; nz /= dist;
      f.x += nx * (minimo - dist);
      f.z += nz * (minimo - dist);
      const vn = f.vx * nx + f.vz * nz;
      if (vn < 0) {
        const forca = -vn;
        f.vx -= 1.3 * vn * nx;
        f.vz -= 1.3 * vn * nz;
        f.vx *= 0.85;
        f.vz *= 0.85;
        f.batida = Math.max(f.batida, forca);
        if (forca > 2.5) bater(c, cx + sx * off + nx * 1.1, cz + sz * off + nz * 1.1, nx, nz, forca);
      }
    }
  }
}

// ponto da batida (px, pz), direção do empurrão (do carro para o jogador: nx, nz) e força em m/s
function bater(c, px, pz, nx, nz, forca) {
  const ang = c.ang + c.empGiro;
  const cos = Math.cos(ang);
  const sen = Math.sin(ang);
  // passa o ponto e a direção para o "jeito do carro" (x = lado, z = frente)
  const dx = px - (c.x + c.empX);
  const dz = pz - (c.z + c.empZ);
  const lx = Math.max(-0.95, Math.min(0.95, dx * cos - dz * sen));
  const lz = Math.max(-2.15, Math.min(2.15, dx * sen + dz * cos));
  const entraX = -(nx * cos - nz * sen);
  const entraZ = -(nx * sen + nz * cos);
  amassar(c, lx, lz, entraX, entraZ, forca);
  // empurrão e giro
  const empurra = Math.min(2.2, forca * 0.09);
  c.empX -= nx * empurra;
  c.empZ -= nz * empurra;
  const longe = Math.hypot(c.empX, c.empZ);
  if (longe > 3) { c.empX *= 3 / longe; c.empZ *= 3 / longe; } // não sai muito da rua
  c.empGiro += Math.max(-0.6, Math.min(0.6, (lz * entraX - lx * entraZ) * forca * 0.012));
  c.parado = 2.5 + Math.min(3, forca * 0.1);
  c.v = 0;
  c.dano += forca;
  if (c.dano > 45 && c.quebrado === 0) quebrar(c);
}

function amassar(c, px, pz, entraX, entraZ, forca) {
  const malha = c.lataria;
  const pos = malha.getVerticesData(B.VertexBuffer.PositionKind);
  const raio = Math.min(1.7, 0.7 + forca * 0.04);
  const fundo = Math.min(0.38, forca * 0.018);
  for (let i = 0; i < pos.length; i += 3) {
    const d = Math.hypot(pos[i] - px, (pos[i + 1] - 0.05) * 1.4, pos[i + 2] - pz);
    if (d >= raio) continue;
    const k = (1 - d / raio) * (1 - d / raio) * fundo;
    const x = pos[i];
    const z = pos[i + 2];
    // não deixa a lataria atravessar o meio do carro
    pos[i] = Math.abs(x) > 0.3 ? Math.sign(x) * Math.max(0.3, Math.abs(x + entraX * k)) : x + entraX * k;
    pos[i + 2] = Math.abs(z) > 0.8 ? Math.sign(z) * Math.max(0.8, Math.abs(z + entraZ * k)) : z + entraZ * k;
    if (pos[i + 1] > 0) pos[i + 1] -= k * 0.25; // o teto afunda um pouquinho
  }
  malha.updateVerticesData(B.VertexBuffer.PositionKind, pos);
  const normais = [];
  B.VertexData.ComputeNormals(pos, malha.getIndices(), normais);
  malha.updateVerticesData(B.VertexBuffer.NormalKind, normais);
}

let texFumaca = null;
function quebrar(c) {
  c.quebrado = 0.001;
  if (!texFumaca) {
    texFumaca = new B.DynamicTexture("texFumacaTransito", { width: 64, height: 64 }, cena, true);
    const g = texFumaca.getContext();
    const grad = g.createRadialGradient(32, 32, 2, 32, 32, 30);
    grad.addColorStop(0, "rgba(60,60,60,0.9)");
    grad.addColorStop(1, "rgba(60,60,60,0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, 64, 64);
    texFumaca.update();
    texFumaca.hasAlpha = true;
  }
  if (!c.fumaca) {
    const p = new B.ParticleSystem("fumacaTransito", 60, cena);
    p.particleTexture = texFumaca;
    p.emitter = c.lataria;
    p.minEmitBox = new B.Vector3(-0.5, 0.4, 1.2);
    p.maxEmitBox = new B.Vector3(0.5, 0.5, 1.9);
    p.direction1 = new B.Vector3(-0.3, 1, -0.3);
    p.direction2 = new B.Vector3(0.3, 1.5, 0.3);
    p.minEmitPower = 1;
    p.maxEmitPower = 2;
    p.minLifeTime = 1.5;
    p.maxLifeTime = 3;
    p.minSize = 0.6;
    p.maxSize = 1.4;
    p.addSizeGradient(0, 0.6);
    p.addSizeGradient(1, 2.6);
    p.color1 = new B.Color4(0.3, 0.3, 0.3, 0.6);
    p.color2 = new B.Color4(0.2, 0.2, 0.2, 0.5);
    p.colorDead = new B.Color4(0.2, 0.2, 0.2, 0);
    p.emitRate = 18;
    p.blendMode = B.ParticleSystem.BLENDMODE_STANDARD;
    c.fumaca = p;
  }
  c.fumaca.start();
}

// o guincho levou: o carro volta novinho em outra rua, longe do jogador
function consertar(c, jogador) {
  if (!posicionar(c, jogador)) { c.quebrado = 20; return; }
  c.quebrado = 0;
  c.dano = 0;
  c.parado = 0;
  c.empX = 0; c.empZ = 0; c.empGiro = 0;
  if (c.fumaca) c.fumaca.stop();
  c.lataria.updateVerticesData(B.VertexBuffer.PositionKind, c.formaOriginal.slice());
  const normais = [];
  B.VertexData.ComputeNormals(c.formaOriginal, c.lataria.getIndices(), normais);
  c.lataria.updateVerticesData(B.VertexBuffer.NormalKind, normais);
}

// caixa dividida em quadradinhos (uma caixa comum só tem os cantos e não dá para amassar)
function caixaDividida(nome, l, a, p) {
  const pos = [];
  const ind = [];
  const tam = [l, a, p];
  // cada lado: eixo da normal e os dois eixos do lado
  const lados = [[0, 1, 2], [1, 2, 0], [2, 0, 1]];
  for (const [n, u, v] of lados) {
    for (const sinal of [1, -1]) {
      const nu = Math.max(1, Math.round(tam[u] / 0.3));
      const nv = Math.max(1, Math.round(tam[v] / 0.3));
      const inicio = pos.length / 3;
      for (let j = 0; j <= nv; j++) {
        for (let i = 0; i <= nu; i++) {
          const pto = [0, 0, 0];
          pto[n] = sinal * tam[n] / 2;
          pto[u] = (i / nu - 0.5) * tam[u];
          pto[v] = (j / nv - 0.5) * tam[v];
          pos.push(pto[0], pto[1], pto[2]);
        }
      }
      for (let j = 0; j < nv; j++) {
        for (let i = 0; i < nu; i++) {
          const k = inicio + j * (nu + 1) + i;
          // o sentido dos triângulos troca de um lado para o outro
          if (sinal > 0) ind.push(k, k + 1, k + nu + 2, k, k + nu + 2, k + nu + 1);
          else ind.push(k, k + nu + 2, k + 1, k, k + nu + 1, k + nu + 2);
        }
      }
    }
  }
  let nor = [];
  B.VertexData.ComputeNormals(pos, ind, nor);
  // confere se as normais apontam para fora; se não, vira os triângulos
  if (nor[0] * pos[0] + nor[1] * pos[1] + nor[2] * pos[2] < 0) {
    for (let i = 0; i < ind.length; i += 3) { const t = ind[i + 1]; ind[i + 1] = ind[i + 2]; ind[i + 2] = t; }
    nor = [];
    B.VertexData.ComputeNormals(pos, ind, nor);
  }
  const malha = new B.Mesh(nome, cena);
  const vd = new B.VertexData();
  vd.positions = pos;
  vd.indices = ind;
  vd.normals = nor;
  vd.applyToMesh(malha, true);
  return malha;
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
    const x = c.x + c.empX;
    const z = c.z + c.empZ;
    lugar.set(x, alturaDoCarro(x, z), z);
    B.Quaternion.RotationAxisToRef(B.Axis.Y, c.ang + c.empGiro, giro);
    B.Matrix.ComposeToRef(escala, giro, lugar, mundoCarro);
    c.lataria.position.set(x, lugar.y + 0.72, z);
    c.lataria.rotationQuaternion.copyFrom(giro);
    for (const p of pecas) {
      p.locais.forEach(function (local, j) {
        local.multiplyToRef(mundoCarro, temp);
        temp.copyToArray(p.buffer, (i * p.locais.length + j) * 16);
      });
    }
  });
  pecas.forEach(function (p) { p.malha.thinInstanceBufferUpdated("matrix"); });
  pecas[2].malha.material.emissiveIntensity = noite ? 4 : 0.2;
  pecas[3].malha.material.emissiveIntensity = noite ? 1.6 : 0.4;
}
