// =====================================================
// JOGADOR: boneco articulado (juntas), equipamentos,
// movimento, pulo e esquiva
// =====================================================
import * as THREE from 'three';
import { jogo, teclas, limitarArena } from './estado.js';
import { infoTier, tierEquipado, atributos } from './progression.js';
import { criarRastro, removerRastro, fantasma, particulas } from './efeitos.js';
import { somPulo, somDash, somDano, somGuarda } from './audio.js';
import { numeroFlutuante } from './ui.js';

// ---------- Geometrias reaproveitadas (economiza memória) ----------
const geos = {};
export function geo(nome, criar) {
  if (!geos[nome]) geos[nome] = criar();
  return geos[nome];
}

function malha(g, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(g, mat);
  m.position.set(x, y, z);
  return m;
}

// =====================================================
// BONECO: hierarquia de juntas usada pelo jogador e pelos inimigos
// raiz > escala > quadril > corpo > cabeça / ombros > cotovelos > mãos
//                         > quadris das pernas > joelhos > pés
// =====================================================
export function criarBoneco(op) {
  const magro = op.magro || 1;
  const b = { malhas: [], flashTempo: 0 };
  b.raiz = new THREE.Group();
  b.escala = new THREE.Group();
  b.escala.scale.setScalar(op.escala || 1);
  b.raiz.add(b.escala);

  b.quadril = new THREE.Group();
  b.quadril.position.y = 0.95;
  b.escala.add(b.quadril);

  b.corpo = new THREE.Group();
  b.quadril.add(b.corpo);

  const add = (pai, m) => { pai.add(m); b.malhas.push(m); return m; };
  const tronco = op.peitoNu ? op.matPele : op.matRoupa;

  add(b.quadril, malha(geo('pelve', () => new THREE.BoxGeometry(0.38, 0.2, 0.24)), op.matRoupa));
  add(b.corpo, malha(geo('barriga' + magro, () => new THREE.BoxGeometry(0.3 * magro + 0.06, 0.3, 0.2 * magro + 0.03)), tronco, 0, 0.2, 0));
  add(b.corpo, malha(geo('peito' + magro, () => new THREE.BoxGeometry(0.44 * magro + 0.06, 0.3, 0.25 * magro + 0.03)), tronco, 0, 0.46, 0));

  b.cabeca = new THREE.Group();
  b.cabeca.position.y = 0.64;
  b.corpo.add(b.cabeca);
  add(b.cabeca, malha(geo('pescoco', () => new THREE.CylinderGeometry(0.06, 0.07, 0.12, 6)), op.matPele, 0, 0.03, 0));
  add(b.cabeca, malha(geo('cabeca', () => new THREE.IcosahedronGeometry(0.15, 1)), op.matPele, 0, 0.19, 0.01));

  for (const lado of ['E', 'D']) {
    const s = lado === 'E' ? 1 : -1; // E fica no +X (o boneco olha para +Z)

    const ombro = new THREE.Group();
    ombro.position.set(0.27 * s * (0.8 + 0.2 * magro), 0.55, 0);
    b.corpo.add(ombro);
    add(ombro, malha(geo('braco' + magro, () => new THREE.CapsuleGeometry(0.075 * magro, 0.2, 3, 6)), op.matPele, 0, -0.15, 0));
    const cotovelo = new THREE.Group();
    cotovelo.position.y = -0.31;
    ombro.add(cotovelo);
    add(cotovelo, malha(geo('antebraco' + magro, () => new THREE.CapsuleGeometry(0.065 * magro, 0.18, 3, 6)), op.matPele, 0, -0.13, 0));
    const mao = new THREE.Group();
    mao.position.y = -0.29;
    cotovelo.add(mao);
    add(mao, malha(geo('punho', () => new THREE.BoxGeometry(0.11, 0.11, 0.12)), op.matPele, 0, -0.03, 0));
    b['ombro' + lado] = ombro;
    b['cotovelo' + lado] = cotovelo;
    b['mao' + lado] = mao;

    const perna = new THREE.Group();
    perna.position.set(0.11 * s, -0.06, 0);
    b.quadril.add(perna);
    add(perna, malha(geo('coxa' + magro, () => new THREE.CapsuleGeometry(0.095 * magro, 0.24, 3, 6)), op.matRoupa, 0, -0.21, 0));
    const joelho = new THREE.Group();
    joelho.position.y = -0.43;
    perna.add(joelho);
    add(joelho, malha(geo('canela' + magro, () => new THREE.CapsuleGeometry(0.075 * magro, 0.26, 3, 6)), op.pernaPele ? op.matPele : op.matRoupa, 0, -0.2, 0));
    const pe = new THREE.Group();
    pe.position.y = -0.42;
    joelho.add(pe);
    add(pe, malha(geo('pe', () => new THREE.BoxGeometry(0.12, 0.08, 0.24)), op.matRoupa, 0, -0.03, 0.05));
    b['quadril' + lado] = perna;
    b['joelho' + lado] = joelho;
    b['pe' + lado] = pe;
  }
  return b;
}

// =====================================================
// POSES: rotação [x, y, z] de cada junta (em radianos)
// x negativo = levanta o braço/perna para frente
// =====================================================
export const JUNTAS = ['corpo', 'cabeca', 'ombroE', 'cotoveloE', 'maoE', 'ombroD', 'cotoveloD', 'maoD', 'quadrilE', 'joelhoE', 'quadrilD', 'joelhoD'];

export const POSE_BASE = {
  lutador: {
    corpo: [0.08, -0.3, 0], cabeca: [0, 0.3, 0],
    ombroE: [-0.9, 0, 0.25], cotoveloE: [-1.8, 0, 0], maoE: [0, 0, 0],
    ombroD: [-0.55, 0, -0.3], cotoveloD: [-2.0, 0, 0], maoD: [0, 0, 0],
    quadrilE: [-0.35, 0, 0.1], joelhoE: [0.45, 0, 0],
    quadrilD: [0.3, 0, -0.12], joelhoD: [0.4, 0, 0],
    altura: -0.07, inclina: 0
  },
  guerreiro: {
    corpo: [0.05, -0.2, 0], cabeca: [0, 0.2, 0],
    ombroE: [-0.35, 0, 0.25], cotoveloE: [-0.5, 0, 0], maoE: [0, 0, 0],
    ombroD: [-0.55, 0, -0.2], cotoveloD: [-0.9, 0, 0], maoD: [0, 0, 0],
    quadrilE: [-0.25, 0, 0.15], joelhoE: [0.3, 0, 0],
    quadrilD: [0.25, 0, -0.15], joelhoD: [0.3, 0, 0],
    altura: -0.06, inclina: 0
  },
  inimigo: {
    corpo: [0.1, 0, 0], cabeca: [0, 0, 0],
    ombroE: [-0.2, 0, 0.2], cotoveloE: [-0.5, 0, 0], maoE: [0, 0, 0],
    ombroD: [-0.35, 0, -0.2], cotoveloD: [-0.7, 0, 0], maoD: [0, 0, 0],
    quadrilE: [-0.1, 0, 0.08], joelhoE: [0.15, 0, 0],
    quadrilD: [0.1, 0, -0.08], joelhoD: [0.15, 0, 0],
    altura: -0.02, inclina: 0
  }
};

export const POSE_PULO = {
  corpo: [0.2, 0, 0], cabeca: [-0.1, 0, 0],
  ombroE: [-0.6, 0, 0.9], cotoveloE: [-0.8, 0, 0], ombroD: [-0.6, 0, -0.9], cotoveloD: [-0.8, 0, 0],
  quadrilE: [-1.1, 0, 0], joelhoE: [1.7, 0, 0], quadrilD: [-0.3, 0, 0], joelhoD: [1.1, 0, 0], altura: 0
};

export const POSE_DASH = {
  corpo: [0.65, 0, 0], cabeca: [-0.4, 0, 0],
  ombroE: [0.9, 0, 0.3], cotoveloE: [-0.3, 0, 0], ombroD: [0.9, 0, -0.3], cotoveloD: [-0.3, 0, 0],
  quadrilE: [-0.6, 0, 0], joelhoE: [1.0, 0, 0], quadrilD: [0.5, 0, 0], joelhoD: [0.8, 0, 0], altura: -0.2
};

export const POSE_ATINGIDO = {
  corpo: [-0.45, 0, 0], cabeca: [-0.4, 0, 0],
  ombroE: [-0.3, 0, 0.9], cotoveloE: [-0.4, 0, 0], ombroD: [-0.3, 0, -0.9], cotoveloD: [-0.4, 0, 0],
  quadrilE: [-0.3, 0, 0], joelhoE: [0.5, 0, 0], quadrilD: [0.2, 0, 0], joelhoD: [0.3, 0, 0], altura: -0.05
};

export const POSE_CAIDO = {
  corpo: [0, 0, 0], cabeca: [0.2, 0, 0],
  ombroE: [-0.2, 0, 1.3], cotoveloE: [-0.3, 0, 0], ombroD: [-0.2, 0, -1.3], cotoveloD: [-0.3, 0, 0],
  quadrilE: [-0.2, 0, 0.2], joelhoE: [0.3, 0, 0], quadrilD: [-0.1, 0, -0.2], joelhoD: [0.5, 0, 0],
  altura: -0.75, inclina: -1.5
};

// Postura de defesa (LT / Q)
export const POSE_DEFESA = {
  lutador: {
    corpo: [0.15, 0, 0], cabeca: [0.1, 0, 0],
    ombroE: [-1.35, 0, -0.35], cotoveloE: [-1.9, 0, 0], ombroD: [-1.35, 0, 0.35], cotoveloD: [-1.9, 0, 0],
    quadrilE: [-0.5, 0, 0.12], joelhoE: [0.7, 0, 0], quadrilD: [0.35, 0, -0.12], joelhoD: [0.6, 0, 0], altura: -0.15
  },
  guerreiro: {
    corpo: [0.15, 0, 0], cabeca: [0.1, 0, 0],
    ombroD: [-1.3, 0, 0.5], cotoveloD: [-1.0, 0, 0], maoD: [0.2, 1.2, 0], ombroE: [-1.2, 0, -0.3], cotoveloE: [-1.3, 0, 0],
    quadrilE: [-0.5, 0, 0.15], joelhoE: [0.7, 0, 0], quadrilD: [0.35, 0, -0.15], joelhoD: [0.6, 0, 0], altura: -0.15
  }
};

export function poseCorrida(fase, intensidade = 1, armado = false) {
  const s = Math.sin(fase);
  const c = Math.cos(fase);
  const a = intensidade;
  return {
    corpo: [0.25 * a, s * 0.2 * a, 0], cabeca: [-0.15 * a, -s * 0.15, 0],
    ombroE: [s * 0.9 * a - 0.2, 0, 0.15], cotoveloE: [-1.2, 0, 0], maoE: [0, 0, 0],
    ombroD: armado ? [-0.6, 0, -0.25] : [-s * 0.9 * a - 0.2, 0, -0.15],
    cotoveloD: armado ? [-1.1, 0, 0] : [-1.2, 0, 0], maoD: [0, 0, 0],
    quadrilE: [-s * 0.95 * a, 0, 0.05], joelhoE: [Math.max(0, c) * 1.3 * a + 0.2, 0, 0],
    quadrilD: [s * 0.95 * a, 0, -0.05], joelhoD: [Math.max(0, -c) * 1.3 * a + 0.2, 0, 0],
    altura: -0.04 + Math.abs(c) * 0.05 * a, inclina: 0
  };
}

// Leva as juntas aos poucos até a pose desejada (fica suave)
export function aplicarPose(b, pose, dt, rapidez = 14) {
  const k = 1 - Math.exp(-dt * rapidez);
  for (const nome of JUNTAS) {
    const r = b[nome].rotation;
    const alvo = pose[nome];
    if (alvo) {
      r.x += (alvo[0] - r.x) * k;
      r.y += (alvo[1] - r.y) * k;
      r.z += (alvo[2] - r.z) * k;
    } else {
      r.x -= r.x * k;
      r.y -= r.y * k;
      r.z -= r.z * k;
    }
  }
  b.quadril.position.y += (0.95 + (pose.altura || 0) - b.quadril.position.y) * k;
  b.quadril.rotation.x += ((pose.inclina || 0) - b.quadril.rotation.x) * k;
}

// Pisca o boneco inteiro com outra cor (impacto)
export function piscar(b, material, tempo = 0.07) {
  if (b.flashTempo <= 0) {
    for (const m of b.malhas) {
      m.userData.original = m.material;
      m.material = material;
    }
  }
  b.flashTempo = tempo;
}

export function atualizarPiscar(b, dt) {
  if (b.flashTempo > 0) {
    b.flashTempo -= dt;
    if (b.flashTempo <= 0) restaurarCores(b);
  }
}

function restaurarCores(b) {
  b.flashTempo = 0;
  for (const m of b.malhas) {
    if (m.userData.original) {
      m.material = m.userData.original;
      m.userData.original = null;
    }
  }
}

// =====================================================
// CRIAR O JOGADOR
// =====================================================
export function criarJogador(classe) {
  const lutador = classe === 'lutador';
  const matPele = new THREE.MeshStandardMaterial({ color: lutador ? 0xc68a5f : 0xa9714c, roughness: 0.75, flatShading: true });
  const matRoupa = new THREE.MeshStandardMaterial({ color: lutador ? 0x1c1a24 : 0x21130f, roughness: 0.9, flatShading: true });
  const b = criarBoneco({ matPele, matRoupa, peitoNu: lutador, escala: lutador ? 1 : 1.08 });

  const matOlho = new THREE.MeshBasicMaterial({ color: lutador ? 0xff3a1a : 0xffc040 });
  for (const s of [1, -1]) {
    const olho = malha(geo('olho', () => new THREE.BoxGeometry(0.05, 0.025, 0.02)), matOlho, 0.055 * s, 0.21, 0.145);
    b.cabeca.add(olho);
  }

  if (lutador) {
    // cabelo espetado
    const matCabelo = new THREE.MeshStandardMaterial({ color: 0xece4d8, roughness: 0.6, flatShading: true });
    for (let i = 0; i < 7; i++) {
      const mecha = malha(geo('mecha', () => new THREE.ConeGeometry(0.06, 0.3, 4)), matCabelo, (i - 3) * 0.045, 0.32, -0.04 - Math.abs(i - 3) * 0.012);
      mecha.rotation.set(-0.7 - (i % 2) * 0.25, 0, (i - 3) * -0.25);
      b.cabeca.add(mecha);
      b.malhas.push(mecha);
    }
  }

  b.raiz.traverse((o) => { if (o.isMesh) o.castShadow = true; });

  const j = {
    classe, boneco: b, raiz: b.raiz, pos: b.raiz.position,
    vel: new THREE.Vector3(), angulo: 0, noChao: true,
    estado: 'livre', // 'livre', 'ataque', 'especial', 'dash', 'morto'
    atr: null, hp: 1, musou: 0,
    invencivel: 0, dashTempo: 0, dashRecarga: 0, dashDir: new THREE.Vector3(), fantasmaT: 0,
    ataque: null, ataqueT: 0, comboIndice: 0, comboEspera: 0, filaAtaque: false,
    poseAtaque: null, giroExtra: 0, fase: 0,
    especialT: 0, especialHit: 0, especialFim: false, impactou: false,
    equip: [], capas: [], aura: [], aureola: null, tier: -1,
    rastroAtivo: {}, matsEquip: null,
    recargas: [0, 0], defendendo: false, filaPesado: false
  };

  // pontos que o rastro da arma segue
  j.baseArma = new THREE.Object3D();
  j.pontaArma = new THREE.Object3D();
  b.maoD.add(j.baseArma, j.pontaArma);

  j.rastros = lutador
    ? { maoE: criarRastro(0xff9a3a, 12), maoD: criarRastro(0xff4a10, 12), peE: criarRastro(0xffc040, 12), peD: criarRastro(0xff6a1a, 12) }
    : { arma: criarRastro(0x9fd8ff, 12) };
  if (j.rastros.arma) j.rastros.arma.forca = 0.45; // a lâmina é grande: rastro mais suave

  aplicarEquipamento(j);
  recalcularAtributos(j, true);
  return j;
}

export function removerJogador(j) {
  jogo.cena.remove(j.raiz);
  for (const nome in j.rastros) removerRastro(j.rastros[nome]);
}

export function recalcularAtributos(j, encher) {
  j.atr = atributos(j.classe);
  if (encher) j.hp = j.atr.hpMax;
  else j.hp = Math.min(j.hp, j.atr.hpMax);
}

// =====================================================
// EQUIPAMENTOS: muda a aparência conforme o tier (0 a 50)
// =====================================================
export function aplicarEquipamento(j, forcar) {
  const t = tierEquipado(j.classe);
  if (t === j.tier && !forcar) return;
  j.tier = t;
  const b = j.boneco;
  restaurarCores(b);

  // tira as peças antigas
  for (const p of j.equip) {
    if (p.parent) p.parent.remove(p);
    p.traverse((o) => {
      if (o.isMesh) {
        const i = b.malhas.indexOf(o);
        if (i >= 0) b.malhas.splice(i, 1);
        o.geometry.dispose();
      }
    });
  }
  if (j.matsEquip) j.matsEquip.forEach((m) => m.dispose());
  j.equip = [];
  j.capas = [];
  j.aura = [];
  j.aureola = null;

  const info = infoTier(j.classe, t);
  const grupo = info.grupo; // -1 (inicial) até 9
  const s = 1 + t * 0.008; // peças crescem um pouco a cada tier

  const metal = new THREE.MeshStandardMaterial({
    color: info.cor, metalness: grupo < 0 ? 0.2 : 0.75, roughness: grupo < 0 ? 0.8 : 0.35,
    emissive: info.emissiva, emissiveIntensity: info.brilho * 0.35, flatShading: true
  });
  const corBrilho = grupo < 0 ? new THREE.Color(0xffa050) : new THREE.Color(info.emissiva).lerp(new THREE.Color(0xffffff), 0.3);
  const brilho = new THREE.MeshBasicMaterial({ color: corBrilho });
  const tecido = new THREE.MeshStandardMaterial({
    color: grupo < 0 ? 0x6a5a48 : new THREE.Color(0x5a0f12).lerp(new THREE.Color(info.emissiva), 0.25),
    roughness: 0.9, side: THREE.DoubleSide, flatShading: true
  });
  const matAura = new THREE.MeshBasicMaterial({ color: corBrilho, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false });
  j.matsEquip = [metal, brilho, tecido, matAura];

  // cria uma peça presa numa junta
  const peca = (pai, g, mat, x, y, z, rx = 0, ry = 0, rz = 0) => {
    const m = malha(g, mat, x, y, z);
    m.rotation.set(rx, ry, rz);
    m.castShadow = true;
    pai.add(m);
    b.malhas.push(m);
    j.equip.push(m);
    return m;
  };

  if (j.classe === 'guerreiro') equiparGuerreiro(j, info, peca, metal, brilho, tecido, s);
  else equiparLutador(j, info, peca, metal, brilho, tecido, s);

  // Aura: partículas que giram em volta (tiers altos)
  if (grupo >= 5) {
    const qtd = 2 + (grupo - 4) * 2;
    for (let i = 0; i < qtd; i++) {
      const g = new THREE.Mesh(new THREE.IcosahedronGeometry(0.06 + grupo * 0.004, 0), matAura);
      b.raiz.add(g);
      j.equip.push(g);
      j.aura.push({ mesh: g, fase: (i / qtd) * Math.PI * 2, altura: 0.4 + (i % 3) * 0.55, raio: 0.85 + (i % 2) * 0.2 });
    }
  }
  if (grupo >= 7) {
    const anel = new THREE.Mesh(new THREE.RingGeometry(0.9, 1.05, 40).rotateX(-Math.PI / 2), matAura);
    anel.position.y = 0.05;
    b.raiz.add(anel);
    j.equip.push(anel);
    j.anelAura = anel;
  } else {
    j.anelAura = null;
  }

  // cor do rastro acompanha o material
  if (j.rastros.arma) j.rastros.arma.cor.copy(grupo < 0 ? new THREE.Color(0xbfe4ff) : corBrilho);
}

function equiparGuerreiro(j, info, peca, metal, brilho, tecido, s) {
  const b = j.boneco;
  const grupo = info.grupo;
  const mao = b.maoD;

  // ---- Arma (aponta para +Z da mão) ----
  peca(mao, new THREE.CylinderGeometry(0.032, 0.032, 0.34, 6), tecido, 0, -0.03, 0, Math.PI / 2);
  let lamina = 1.25 * s;
  if (info.tipo === 0) { // katana
    peca(mao, new THREE.CylinderGeometry(0.09, 0.09, 0.03, 8), metal, 0, -0.03, 0.18, Math.PI / 2);
    peca(mao, new THREE.BoxGeometry(0.035, 0.09, lamina), metal, 0, -0.03, 0.2 + lamina / 2);
  } else if (info.tipo === 1) { // montante
    lamina = 1.5 * s;
    peca(mao, new THREE.BoxGeometry(0.46, 0.06, 0.06), metal, 0, -0.03, 0.18);
    peca(mao, new THREE.BoxGeometry(0.06, 0.2, lamina), metal, 0, -0.03, 0.2 + lamina / 2);
    peca(mao, new THREE.BoxGeometry(0.07, 0.07, 0.07), brilho, 0, -0.03, 0.18);
  } else if (info.tipo === 2) { // machado duplo
    lamina = 1.3 * s;
    peca(mao, new THREE.CylinderGeometry(0.035, 0.035, lamina, 6), tecido, 0, -0.03, lamina / 2, Math.PI / 2);
    peca(mao, new THREE.BoxGeometry(0.05, 0.42 * s, 0.38 * s), metal, 0, 0.2 * s, lamina - 0.15);
    peca(mao, new THREE.BoxGeometry(0.05, 0.42 * s, 0.38 * s), metal, 0, -0.26 * s, lamina - 0.15);
    peca(mao, new THREE.ConeGeometry(0.05, 0.3, 5), metal, 0, -0.03, lamina + 0.12, Math.PI / 2);
  } else if (info.tipo === 3) { // nodachi
    lamina = 1.8 * s;
    peca(mao, new THREE.CylinderGeometry(0.08, 0.08, 0.03, 8), metal, 0, -0.03, 0.18, Math.PI / 2);
    peca(mao, new THREE.BoxGeometry(0.03, 0.08, lamina), metal, 0, -0.03, 0.2 + lamina / 2);
  } else { // lâmina dentada
    lamina = 1.4 * s;
    peca(mao, new THREE.BoxGeometry(0.4, 0.07, 0.07), metal, 0, -0.03, 0.18);
    peca(mao, new THREE.BoxGeometry(0.05, 0.16, lamina), metal, 0, -0.03, 0.2 + lamina / 2);
    for (let i = 0; i < 6; i++) {
      peca(mao, new THREE.ConeGeometry(0.035, 0.12, 4), metal, 0, 0.09, 0.4 + i * (lamina / 6));
    }
  }
  if (grupo >= 2) {
    // runa brilhante ao longo da lâmina
    peca(mao, new THREE.BoxGeometry(0.04, 0.02, lamina * 0.8), brilho, 0, -0.03, 0.25 + lamina * 0.45);
  }
  j.baseArma.position.set(0, -0.03, 0.35);
  j.pontaArma.position.set(0, -0.03, 0.2 + lamina);

  // ---- Armadura ----
  peca(b.corpo, new THREE.BoxGeometry(0.54, 0.38, 0.33), metal, 0, 0.45, 0);
  peca(b.corpo, new THREE.BoxGeometry(0.46, 0.2, 0.3), grupo < 0 ? tecido : metal, 0, 0.2, 0);
  if (grupo >= 1) peca(b.corpo, new THREE.BoxGeometry(0.12, 0.12, 0.02), brilho, 0, 0.5, 0.17, 0, 0, Math.PI / 4);

  // saia de placas
  for (const [x, z] of [[0.13, 0.13], [-0.13, 0.13], [0.2, 0], [-0.2, 0], [0, -0.14]]) {
    peca(b.quadril, new THREE.BoxGeometry(0.17, 0.26, 0.05), grupo < 0 ? tecido : metal, x, -0.15, z, z > 0 ? -0.15 : (z < 0 ? 0.15 : 0), x === 0 ? 0 : Math.sign(x) * (z === 0 ? Math.PI / 2 : 0.3));
  }

  // ombreiras (crescem com o grupo)
  const so = 1 + Math.max(0, grupo) * 0.07;
  for (const [ombro, lado] of [[b.ombroE, 1], [b.ombroD, -1]]) {
    peca(ombro, new THREE.BoxGeometry(0.26 * so, 0.1, 0.3 * so), metal, 0.03 * lado, 0.05, 0, 0, 0, 0.35 * lado);
    if (grupo >= 2) peca(ombro, new THREE.BoxGeometry(0.22 * so, 0.08, 0.26 * so), metal, 0.06 * lado, -0.03, 0, 0, 0, 0.5 * lado);
    if (grupo >= 3) {
      for (let i = 0; i < 3; i++) {
        peca(ombro, new THREE.ConeGeometry(0.035, 0.2 * so, 5), metal, (0.04 + i * 0.03) * lado, 0.13, (i - 1) * 0.09, 0, 0, -0.5 * lado);
      }
    }
  }

  // braçadeiras e grevas
  for (const lado of ['E', 'D']) {
    peca(b['cotovelo' + lado], new THREE.BoxGeometry(0.14, 0.2, 0.15), metal, 0, -0.14, 0);
    peca(b['joelho' + lado], new THREE.BoxGeometry(0.15, 0.3, 0.17), metal, 0, -0.2, 0.01);
    peca(b['pe' + lado], new THREE.BoxGeometry(0.14, 0.1, 0.27), metal, 0, -0.02, 0.05);
  }

  // elmo
  peca(b.cabeca, new THREE.BoxGeometry(0.33, 0.24, 0.34), metal, 0, 0.24, 0);
  peca(b.cabeca, new THREE.BoxGeometry(0.24, 0.03, 0.02), brilho, 0, 0.2, 0.175);
  if (grupo >= 1) {
    const tamanho = 0.25 + grupo * 0.035;
    for (const lado of [1, -1]) {
      peca(b.cabeca, new THREE.ConeGeometry(0.045, tamanho, 5), metal, 0.18 * lado, 0.36, 0.02, 0, 0, -0.6 * lado);
    }
  }
  if (grupo >= 4) {
    // crista (kuwagata)
    peca(b.cabeca, new THREE.BoxGeometry(0.04, 0.3, 0.05), brilho, 0, 0.45, 0.14, -0.2);
  }

  // capa
  if (grupo >= 5) {
    const capa = peca(b.corpo, new THREE.PlaneGeometry(0.55, 1.2).translate(0, -0.6, 0), tecido, 0, 0.62, -0.18);
    j.capas.push({ mesh: capa, base: 0.15 });
  }
}

function equiparLutador(j, info, peca, metal, brilho, tecido, s) {
  const b = j.boneco;
  const grupo = info.grupo;

  // ---- Manoplas / garras nas duas mãos ----
  for (const lado of ['E', 'D']) {
    const mao = b['mao' + lado];
    const cot = b['cotovelo' + lado];
    if (grupo < 0) {
      // faixas de treino
      peca(mao, new THREE.BoxGeometry(0.125, 0.09, 0.135), tecido, 0, -0.02, 0);
      peca(cot, new THREE.CylinderGeometry(0.075, 0.075, 0.12, 6), tecido, 0, -0.2, 0);
      continue;
    }
    const tamanho = info.tipo === 3 ? 0.18 : 0.145;
    peca(mao, new THREE.BoxGeometry(tamanho * s, tamanho * s, (tamanho + 0.01) * s), metal, 0, -0.04, 0);
    peca(cot, new THREE.CylinderGeometry(0.085, 0.075, 0.22, 7), metal, 0, -0.16, 0);
    if (info.tipo === 1 || info.tipo === 4) {
      // garras apontando para onde o soco vai (para baixo da mão)
      for (let i = -1; i <= 1; i++) {
        peca(mao, new THREE.ConeGeometry(0.018, 0.24 * s, 4), brilho, i * 0.04, -0.2, 0.03, Math.PI, 0, 0);
      }
    }
    if (info.tipo === 2) {
      for (const y of [-0.08, -0.2]) {
        peca(cot, new THREE.TorusGeometry(0.09, 0.022, 6, 12), brilho, 0, y, 0, Math.PI / 2);
      }
    }
    if (grupo >= 3) {
      peca(cot, new THREE.ConeGeometry(0.03, 0.18, 4), metal, 0, -0.12, -0.08, -1.9);
    }
  }

  // ---- Botas e caneleiras ----
  for (const lado of ['E', 'D']) {
    peca(b['pe' + lado], new THREE.BoxGeometry(0.15, 0.12, 0.28), grupo < 0 ? tecido : metal, 0, -0.01, 0.05);
    if (grupo >= 0) peca(b['joelho' + lado], new THREE.BoxGeometry(0.13, 0.24, 0.15), metal, 0, -0.24, 0.02);
    if (grupo >= 2) peca(b['joelho' + lado], new THREE.BoxGeometry(0.12, 0.12, 0.12), brilho, 0, 0.0, 0.08, 0.6);
  }

  // ---- Faixa na cabeça e na cintura ----
  peca(b.cabeca, new THREE.BoxGeometry(0.32, 0.05, 0.32), tecido, 0, 0.24, 0);
  peca(b.quadril, new THREE.BoxGeometry(0.42, 0.09, 0.28), tecido, 0, 0.07, 0);
  for (const lado of [1, -1]) {
    const faixa = peca(b.quadril, new THREE.PlaneGeometry(0.09, 0.6 + Math.max(0, grupo) * 0.05).translate(0, -0.3, 0), tecido, 0.07 * lado, 0.05, -0.15);
    j.capas.push({ mesh: faixa, base: 0.3 });
  }

  // ---- Ombreira esquerda ----
  if (grupo >= 0) {
    const so = 1 + grupo * 0.08;
    peca(b.ombroE, new THREE.BoxGeometry(0.24 * so, 0.1, 0.27 * so), metal, 0.03, 0.05, 0, 0, 0, 0.4);
    if (grupo >= 3) peca(b.ombroE, new THREE.ConeGeometry(0.04, 0.22 * so, 5), metal, 0.06, 0.16, 0, 0, 0, -0.4);
  }

  // ---- Capa esvoaçante ----
  if (grupo >= 5) {
    const capa = peca(b.corpo, new THREE.PlaneGeometry(0.4, 0.85).translate(0, -0.42, 0), tecido, 0, 0.6, -0.16);
    j.capas.push({ mesh: capa, base: 0.15 });
  }

  // ---- Auréola de energia ----
  if (grupo >= 4) {
    j.aureola = peca(b.cabeca, new THREE.TorusGeometry(0.24, 0.018, 6, 28), brilho, 0, 0.3, -0.16);
  }
}

// =====================================================
// MOVIMENTO
// =====================================================
const dirTmp = new THREE.Vector3();
const p1 = new THREE.Vector3();
const p2 = new THREE.Vector3();

// Direção das teclas WASD em relação à câmera
export function direcaoEntrada(saida) {
  let frente = 0;
  let lado = 0;
  if (teclas.KeyW || teclas.ArrowUp) frente++;
  if (teclas.KeyS || teclas.ArrowDown) frente--;
  if (teclas.KeyD || teclas.ArrowRight) lado++;
  if (teclas.KeyA || teclas.ArrowLeft) lado--;
  // analógico do controle
  if (jogo.controle) {
    frente -= jogo.controle.y;
    lado += jogo.controle.x;
  }
  const y = jogo.cameraYaw;
  saida.set(Math.sin(y) * frente - Math.cos(y) * lado, 0, Math.cos(y) * frente + Math.sin(y) * lado);
  if (saida.lengthSq() > 1) saida.normalize();
  return saida;
}

// Gira um ângulo aos poucos pelo caminho mais curto
export function suavizarAngulo(atual, alvo, k) {
  let d = alvo - atual;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return atual + d * Math.min(1, k);
}

export function pular() {
  const j = jogo.jogador;
  if (!j || j.estado !== 'livre' || !j.noChao) return;
  j.vel.y = 9.5;
  j.noChao = false;
  somPulo();
  particulas({ x: j.pos.x, y: 0.1, z: j.pos.z }, 8, 0x8a6a5a, 3, { grav: 2, vida: 0.4 });
}

export function esquivar() {
  const j = jogo.jogador;
  if (!j || j.dashRecarga > 0 || j.estado === 'morto' || j.estado === 'especial' || j.estado === 'dash') return;
  const d = direcaoEntrada(dirTmp);
  if (d.lengthSq() === 0) d.set(Math.sin(j.angulo), 0, Math.cos(j.angulo));
  j.dashDir.copy(d);
  j.angulo = Math.atan2(d.x, d.z);
  j.estado = 'dash';
  j.dashTempo = 0.2;
  j.invencivel = Math.max(j.invencivel, 0.32);
  j.dashRecarga = 0.5;
  j.giroExtra = 0;
  j.ataque = null;
  j.fantasmaT = 0;
  if (!j.noChao) j.vel.y = Math.max(j.vel.y, 0);
  somDash();
}

// Dano que o jogador recebe dos inimigos
const MAT_DANO = new THREE.MeshBasicMaterial({ color: 0xff2020 });
const posNum = new THREE.Vector3();
export function danificarJogador(dano, origem) {
  const j = jogo.jogador;
  if (!j || j.estado === 'morto' || j.invencivel > 0 || jogo.estado !== 'jogando') return false;
  let real = Math.max(1, Math.round(dano * 100 / (100 + j.atr.def)));

  // Defendendo e o golpe veio da frente: bloqueia quase tudo
  if (j.defendendo && origem) {
    const dx = origem.x - j.pos.x;
    const dz = origem.z - j.pos.z;
    const d = Math.hypot(dx, dz) || 1;
    if ((dx * Math.sin(j.angulo) + dz * Math.cos(j.angulo)) / d > 0.35) {
      real = Math.max(1, Math.round(real * 0.15));
      j.hp = Math.max(1, j.hp - real);
      j.invencivel = 0.25;
      j.musou = Math.min(100, j.musou + 3);
      j.vel.x -= (dx / d) * 4;
      j.vel.z -= (dz / d) * 4;
      somGuarda();
      jogo.tremor = Math.max(jogo.tremor, 0.12);
      particulas(posNum.set(j.pos.x + dx / d * 0.6, j.pos.y + 1.2, j.pos.z + dz / d * 0.6), 14, 0xffe060, 6, { vida: 0.3 });
      numeroFlutuante(posNum.set(j.pos.x, j.pos.y + 2, j.pos.z), 'BLOQUEIO', 'info');
      return true;
    }
  }

  j.hp -= real;
  j.invencivel = 0.5;
  j.musou = Math.min(100, j.musou + 4);
  piscar(j.boneco, MAT_DANO, 0.1);
  somDano();
  jogo.tremor = Math.max(jogo.tremor, 0.25);
  numeroFlutuante(posNum.set(j.pos.x, j.pos.y + 2, j.pos.z), '-' + real, 'dano');
  particulas(posNum.set(j.pos.x, j.pos.y + 1.2, j.pos.z), 10, 0xff2020, 5);
  if (origem && j.estado === 'livre') {
    const dx = j.pos.x - origem.x;
    const dz = j.pos.z - origem.z;
    const d = Math.hypot(dx, dz) || 1;
    j.vel.x += (dx / d) * 5;
    j.vel.z += (dz / d) * 5;
  }
  if (j.hp <= 0) {
    j.hp = 0;
    j.estado = 'morto';
    j.giroExtra = 0;
    j.rastroAtivo = {};
    if (jogo.aoMorrer) jogo.aoMorrer();
  }
  return true;
}

// =====================================================
// ATUALIZAR (todo quadro)
// parado = true no menu/pausa: só anima, não se move
// =====================================================
export function atualizarJogador(dt, parado) {
  const j = jogo.jogador;
  const b = j.boneco;
  j.invencivel -= dt;
  j.dashRecarga -= dt;

  const dir = parado ? dirTmp.set(0, 0, 0) : direcaoEntrada(dirTmp);
  const movendo = dir.lengthSq() > 0;

  // defender: segurar Q ou LT
  j.defendendo = !parado && j.estado === 'livre' && j.noChao && !!(teclas.KeyQ || (jogo.controle && jogo.controle.lt));

  if (j.estado === 'livre') {
    const k = 1 - Math.exp(-dt * (j.noChao ? 14 : 5));
    const vel = j.atr.vel * (j.defendendo ? 0.35 : 1);
    j.vel.x += (dir.x * vel - j.vel.x) * k;
    j.vel.z += (dir.z * vel - j.vel.z) * k;
    if (j.defendendo) j.angulo = suavizarAngulo(j.angulo, jogo.cameraYaw, dt * 14); // olha para frente da câmera
    else if (movendo) j.angulo = suavizarAngulo(j.angulo, Math.atan2(dir.x, dir.z), dt * 14);
  } else if (j.estado === 'dash') {
    j.dashTempo -= dt;
    j.vel.x = j.dashDir.x * 24;
    j.vel.z = j.dashDir.z * 24;
    j.fantasmaT -= dt;
    if (j.fantasmaT <= 0) {
      j.fantasmaT = 0.045;
      fantasma(j.raiz, j.classe === 'lutador' ? 0xff6a2a : 0x6ab8ff);
    }
    if (j.dashTempo <= 0) {
      j.estado = 'livre';
      j.vel.x *= 0.3;
      j.vel.z *= 0.3;
    }
  } else if (j.estado === 'morto') {
    const a = Math.exp(-dt * 5);
    j.vel.x *= a;
    j.vel.z *= a;
  }

  if (!parado) {
    // gravidade (mais fraca atacando no ar = combos aéreos)
    let g = 26;
    if (j.estado === 'ataque' && !j.noChao) g = 26 * 0.35;
    if (j.estado === 'dash') g = 0;
    if (!j.noChao || j.vel.y > 0) j.vel.y -= g * dt;
    j.pos.addScaledVector(j.vel, dt);
    if (j.pos.y <= 0) {
      if (!j.noChao && j.vel.y < -12) particulas({ x: j.pos.x, y: 0.1, z: j.pos.z }, 10, 0x8a6a5a, 4, { grav: 2, vida: 0.4 });
      j.pos.y = 0;
      if (j.vel.y < 0) j.vel.y = 0;
      j.noChao = true;
    } else {
      j.noChao = false;
    }
    limitarArena(j.pos, 0.5);
  }

  // ---- escolhe a pose ----
  let pose;
  let rapidez = 14;
  if ((j.estado === 'ataque' || j.estado === 'especial') && j.poseAtaque) {
    pose = j.poseAtaque;
    rapidez = 32;
  } else if (j.estado === 'dash') {
    pose = POSE_DASH;
    rapidez = 25;
  } else if (j.estado === 'morto') {
    pose = POSE_CAIDO;
    rapidez = 8;
  } else if (j.defendendo) {
    pose = POSE_DEFESA[j.classe];
    rapidez = 20;
  } else if (!j.noChao) {
    pose = POSE_PULO;
    rapidez = 10;
  } else {
    const v = Math.hypot(j.vel.x, j.vel.z);
    if (v > 1) {
      j.fase += dt * v * 1.55;
      pose = poseCorrida(j.fase, Math.min(1, v / 6), j.classe === 'guerreiro');
    } else {
      // parado: respiração
      const base = POSE_BASE[j.classe];
      const r = Math.sin(jogo.tempo * 2.2) * 0.04;
      pose = Object.assign({}, base, { corpo: [base.corpo[0] + r, base.corpo[1], base.corpo[2]], altura: base.altura + r * 0.5 });
    }
  }
  aplicarPose(b, pose, dt, rapidez);
  b.raiz.rotation.y = j.angulo + j.giroExtra;

  // capa e faixas balançando
  const velH = Math.hypot(j.vel.x, j.vel.z);
  j.capas.forEach((c, i) => {
    c.mesh.rotation.x = c.base + Math.min(1, velH / 8) * 0.7 + Math.sin(jogo.tempo * 7 + i) * 0.08;
  });
  // aura girando
  j.aura.forEach((a, i) => {
    const ang = jogo.tempo * 2.4 + a.fase;
    a.mesh.position.set(Math.cos(ang) * a.raio, a.altura + Math.sin(jogo.tempo * 3 + i) * 0.15, Math.sin(ang) * a.raio);
  });
  if (j.anelAura) j.anelAura.scale.setScalar(1 + Math.sin(jogo.tempo * 4) * 0.08);
  if (j.aureola) j.aureola.rotation.z = jogo.tempo * 1.5;

  atualizarPiscar(b, dt);
  b.raiz.updateMatrixWorld(true);

  // ---- rastros dos golpes ----
  const ativo = j.rastroAtivo;
  if (j.classe === 'guerreiro') {
    j.baseArma.getWorldPosition(p1);
    j.pontaArma.getWorldPosition(p2);
    j.rastros.arma.atualizar(p1, p2, !!ativo.arma, dt);
  } else {
    for (const lado of ['E', 'D']) {
      b['cotovelo' + lado].getWorldPosition(p1);
      b['mao' + lado].getWorldPosition(p2);
      p2.sub(p1).multiplyScalar(1.4).add(p1);
      j.rastros['mao' + lado].atualizar(p1, p2, !!ativo['mao' + lado], dt);
      b['joelho' + lado].getWorldPosition(p1);
      b['pe' + lado].getWorldPosition(p2);
      p2.sub(p1).multiplyScalar(1.3).add(p1);
      j.rastros['pe' + lado].atualizar(p1, p2, !!ativo['pe' + lado], dt);
    }
  }
}
