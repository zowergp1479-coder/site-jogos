// =====================================================
// INIMIGOS DO INFERNO: hordas infinitas, IA, física de
// arremesso (juggle), barras de vida e orbes de XP/cura
// =====================================================
import * as THREE from 'three';
import { jogo, limitarArena } from './estado.js';
import { progresso } from './progression.js';
import {
  criarBoneco, geo, aplicarPose, poseCorrida, piscar, atualizarPiscar, danificarJogador,
  POSE_BASE, POSE_ATINGIDO, POSE_CAIDO, suavizarAngulo
} from './player.js';
import { particulas, ondaDeChoque, explosao, marcador } from './efeitos.js';
import { somVento, somExplosao, somGuarda, somChefe } from './audio.js';
import { numeroFlutuante, aviso } from './ui.js';

// ---------- Tipos de inimigo ----------
const TIPOS = {
  diabrete: {
    nome: 'Diabrete', escala: 0.62, hp: 26, dano: 4, vel: 5.4, xp: 5, peso: 0.7, raio: 0.42,
    alcance: 1.3, preparo: 0.42, recarga: 1.3, guarda: 0, magro: 0.8, peitoNu: true, pernaPele: true,
    cores: { pele: 0xc8281e, roupa: 0x3a0d0a, olho: 0xffe040 }, chifres: true, cauda: true, corMorte: 0xff6a20
  },
  esqueleto: {
    nome: 'Soldado Esqueleto', escala: 1, hp: 62, dano: 8, vel: 3.3, xp: 9, peso: 1, raio: 0.5,
    alcance: 2.1, preparo: 0.6, recarga: 1.8, guarda: 0, magro: 0.55, peitoNu: true, pernaPele: true,
    cores: { pele: 0xe6dcc0, roupa: 0x2b2b30, olho: 0xff3010 }, arma: 'lanca', corMorte: 0xd8e8ff
  },
  oni: {
    nome: 'Oni Guerreiro', escala: 1.12, hp: 85, dano: 10, vel: 3.0, xp: 11, peso: 1.3, raio: 0.58,
    alcance: 2.2, preparo: 0.62, recarga: 1.9, guarda: 0, magro: 1.1, peitoNu: true, pernaPele: true,
    cores: { pele: 0x2e58b8, roupa: 0x6a1010, olho: 0xffe040 }, chifres: true, arma: 'clava', corMorte: 0x50a0ff
  },
  bruto: {
    nome: 'Bruto Infernal', escala: 1.7, hp: 320, dano: 18, vel: 2.3, xp: 32, peso: 3, raio: 1.0,
    alcance: 2.8, preparo: 0.85, recarga: 2.4, guarda: 140, magro: 1.3, peitoNu: true, pernaPele: true,
    cores: { pele: 0x6a1f12, roupa: 0x1a0a08, olho: 0xffa000 }, chifres: true, arma: 'clava', corMorte: 0xff3a10
  },
  chefe: {
    nome: 'Senhor do Abismo', escala: 2.5, hp: 2600, dano: 28, vel: 2.9, xp: 450, peso: 7, raio: 1.5,
    alcance: 3.8, preparo: 0.75, recarga: 1.9, guarda: 520, magro: 1.25, peitoNu: false, pernaPele: false,
    cores: { pele: 0x1a0606, roupa: 0x400808, olho: 0xff2000, emissiva: 0x400000 }, chifres: true, arma: 'machado', corMorte: 0xff2a00
  }
};

const NOMES_CHEFE = [
  'Gorath, o Devorador', 'Akuma Kurogane', 'Vhalzar das Cinzas',
  'Morgrim Coração-de-Magma', 'Zhaal, Senhor do Abismo', 'Kagutsuchi Sombrio',
  'Belkar, o Rei Queimado', 'Rasetsu da Lâmina Negra'
];

// ---------- Materiais (um conjunto por tipo) ----------
const materiais = {};
function materiaisDo(tipo) {
  if (!materiais[tipo]) {
    const d = TIPOS[tipo];
    materiais[tipo] = {
      pele: new THREE.MeshStandardMaterial({ color: d.cores.pele, roughness: 0.8, flatShading: true, emissive: d.cores.emissiva || 0x000000 }),
      roupa: new THREE.MeshStandardMaterial({ color: d.cores.roupa, roughness: 0.85, flatShading: true }),
      arma: new THREE.MeshStandardMaterial({ color: 0x4a4440, metalness: 0.6, roughness: 0.45, flatShading: true }),
      olho: new THREE.MeshBasicMaterial({ color: d.cores.olho })
    };
  }
  return materiais[tipo];
}
const MAT_FLASH = new THREE.MeshBasicMaterial({ color: 0xffffff });
const MAT_SOMBRA = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.35, depthWrite: false });

// Barras de vida (sprites sempre virados para a câmera)
const matBorda = new THREE.SpriteMaterial({ color: 0xf2e6c8, depthTest: false, depthWrite: false, fog: false });
const matFundo = new THREE.SpriteMaterial({ color: 0x1a0000, depthTest: false, depthWrite: false, fog: false });
const matVida = new THREE.SpriteMaterial({ color: 0xff2a14, depthTest: false, depthWrite: false, fog: false });

// ---------- Criar um inimigo ----------
export function criarInimigo(tipo, pos) {
  const d = TIPOS[tipo];
  const m = materiaisDo(tipo);
  const b = criarBoneco({ matPele: m.pele, matRoupa: m.roupa, escala: d.escala, magro: d.magro, peitoNu: d.peitoNu, pernaPele: d.pernaPele });
  const add = (pai, malha) => { pai.add(malha); b.malhas.push(malha); return malha; };
  const nova = (g, mat, x, y, z, rx = 0, ry = 0, rz = 0) => {
    const ms = new THREE.Mesh(g, mat);
    ms.position.set(x, y, z);
    ms.rotation.set(rx, ry, rz);
    return ms;
  };

  // olhos brilhando
  for (const s of [1, -1]) add(b.cabeca, nova(geo('olhoIni', () => new THREE.BoxGeometry(0.055, 0.03, 0.02)), m.olho, 0.055 * s, 0.2, 0.15));
  if (d.chifres) {
    for (const s of [1, -1]) add(b.cabeca, nova(geo('chifre', () => new THREE.ConeGeometry(0.035, 0.24, 5)), m.arma, 0.09 * s, 0.33, 0.02, 0, 0, -0.5 * s));
  }
  if (d.cauda) add(b.quadril, nova(geo('cauda', () => new THREE.ConeGeometry(0.04, 0.6, 5)), m.pele, 0, -0.05, -0.32, -2.0));
  if (d.arma === 'lanca') {
    add(b.maoD, nova(geo('haste', () => new THREE.CylinderGeometry(0.025, 0.025, 2.2, 5)), m.arma, 0, -0.03, 0.4, Math.PI / 2));
    add(b.maoD, nova(geo('pontaLanca', () => new THREE.ConeGeometry(0.07, 0.32, 4)), m.arma, 0, -0.03, 1.6, Math.PI / 2));
  } else if (d.arma === 'clava') {
    add(b.maoD, nova(geo('clava', () => new THREE.CylinderGeometry(0.11, 0.05, 1.0, 6)), m.arma, 0, -0.03, 0.45, -Math.PI / 2));
  } else if (d.arma === 'machado') {
    add(b.maoD, nova(geo('haste', () => new THREE.CylinderGeometry(0.025, 0.025, 2.2, 5)), m.arma, 0, -0.03, 0.5, Math.PI / 2));
    add(b.maoD, nova(geo('lamMachado', () => new THREE.BoxGeometry(0.06, 0.7, 0.55)), m.arma, 0, 0.3, 1.35));
    add(b.maoD, nova(geo('lamMachado2', () => new THREE.BoxGeometry(0.07, 0.15, 0.6)), m.olho, 0, 0.62, 1.35));
  }
  if (tipo === 'chefe') {
    // armadura e coroa de chifres
    add(b.corpo, nova(geo('peitoChefe', () => new THREE.BoxGeometry(0.62, 0.42, 0.38)), m.arma, 0, 0.45, 0));
    add(b.corpo, nova(geo('runaChefe', () => new THREE.BoxGeometry(0.14, 0.14, 0.02)), m.olho, 0, 0.48, 0.2, 0, 0, Math.PI / 4));
    for (const s of [1, -1]) {
      add(b['ombro' + (s > 0 ? 'E' : 'D')], nova(geo('ombChefe', () => new THREE.BoxGeometry(0.32, 0.14, 0.36)), m.arma, 0.04 * s, 0.06, 0, 0, 0, 0.4 * s));
      add(b['ombro' + (s > 0 ? 'E' : 'D')], nova(geo('espChefe', () => new THREE.ConeGeometry(0.05, 0.32, 5)), m.olho, 0.08 * s, 0.2, 0, 0, 0, -0.4 * s));
    }
    for (let i = 0; i < 5; i++) {
      add(b.cabeca, nova(geo('coroa', () => new THREE.ConeGeometry(0.03, 0.22, 4)), m.olho, (i - 2) * 0.06, 0.36, 0.06 - Math.abs(i - 2) * 0.03, -0.2, 0, (i - 2) * -0.2));
    }
  }

  const raiz = b.raiz;
  raiz.position.copy(pos);
  raiz.scale.setScalar(0.01);

  // sombra redonda no chão
  const sombra = new THREE.Mesh(geo('sombra', () => new THREE.CircleGeometry(1, 16).rotateX(-Math.PI / 2)), MAT_SOMBRA);
  sombra.scale.setScalar(d.raio * 1.3);
  sombra.position.y = 0.03;
  raiz.add(sombra);

  if (tipo === 'chefe') raiz.traverse((o) => { if (o.isMesh && o !== sombra) o.castShadow = true; });

  const L = progresso.nivel;
  const ini = {
    tipo, d, boneco: b, raiz, pos: raiz.position, sombra,
    vel: new THREE.Vector3(), angulo: Math.random() * Math.PI * 2,
    hpMax: Math.round(d.hp * (1 + 0.2 * (L - 1))),
    dano: d.dano * (1 + 0.08 * (L - 1)),
    xp: Math.round(d.xp * (1 + 0.12 * (L - 1))),
    guardaMax: Math.round(d.guarda * (1 + 0.2 * (L - 1))),
    estado: 'surgindo', t: 0, recarga: 0.6 + Math.random(), atordoado: 0,
    raio: d.raio * (tipo === 'chefe' ? 1 : 1), alcance: d.alcance,
    fase: Math.random() * 6, ultimoDano: 99, noChao: true, morrendo: false, giro: 0,
    ataqueTipo: 'golpe', marcador: null, nome: null
  };
  ini.hp = ini.hpMax;
  ini.guarda = ini.guardaMax;

  if (tipo !== 'chefe') {
    // barra de vida fina estilo Sengoku Basara
    const barra = new THREE.Group();
    const borda = new THREE.Sprite(matBorda);
    borda.scale.set(1.1, 0.13, 1);
    const fundo = new THREE.Sprite(matFundo);
    fundo.scale.set(1.02, 0.07, 1);
    const vida = new THREE.Sprite(matVida);
    vida.scale.set(1.02, 0.07, 1);
    borda.renderOrder = 10;
    fundo.renderOrder = 11;
    vida.renderOrder = 12;
    barra.add(borda, fundo, vida);
    barra.position.y = 2.05 * d.escala + 0.25;
    barra.visible = false;
    raiz.add(barra);
    ini.barra = barra;
    ini.barraVida = vida;
  } else {
    ini.nome = NOMES_CHEFE[Math.floor(Math.random() * NOMES_CHEFE.length)];
  }

  jogo.cena.add(raiz);
  jogo.inimigos.push(ini);
  particulas({ x: pos.x, y: 1, z: pos.z }, tipo === 'chefe' ? 60 : 14, 0xc040ff, tipo === 'chefe' ? 8 : 4, { vida: 0.7, grav: -2 });
  if (tipo === 'chefe') ondaDeChoque(pos, 8, 0xc040ff, 0.9);
  return ini;
}

// ---------- Surgimento das hordas ----------
let tempoSurgir = 0;

function sortearTipo(L) {
  const r = Math.random();
  if (L >= 5 && r < 0.07 + Math.min(L, 200) * 0.0004) return 'bruto';
  if (L >= 3 && r < 0.27) return 'oni';
  if (r < 0.52) return 'esqueleto';
  return 'diabrete';
}

function portalLonge() {
  const j = jogo.jogador;
  const opcoes = jogo.portais.filter((p) => Math.hypot(p.x - j.pos.x, p.z - j.pos.z) > 8);
  const lista = opcoes.length ? opcoes : jogo.portais;
  return lista[Math.floor(Math.random() * lista.length)];
}

export function surgirGrupo(qtd) {
  const L = progresso.nivel;
  for (let i = 0; i < qtd; i++) {
    const p = portalLonge();
    const pos = new THREE.Vector3(p.x + (Math.random() - 0.5) * 3, 0, p.z + (Math.random() - 0.5) * 3);
    criarInimigo(sortearTipo(L), pos);
  }
}

function surgir(dt) {
  const L = progresso.nivel;
  const maximo = Math.min(25 + Math.floor(L * 0.5), 60);
  let vivos = 0;
  for (const ini of jogo.inimigos) if (!ini.morrendo) vivos++;
  tempoSurgir -= dt;
  if (tempoSurgir <= 0 && vivos < maximo) {
    tempoSurgir = Math.max(0.25, 0.9 - L * 0.003);
    surgirGrupo(Math.min(2 + Math.floor(Math.random() * 4), maximo - vivos));
  }
}

export function gerarChefe() {
  const p = portalLonge();
  const ini = criarInimigo('chefe', new THREE.Vector3(p.x * 0.9, 0, p.z * 0.9));
  jogo.chefeVivo = ini;
  somChefe();
  jogo.tremor = Math.max(jogo.tremor, 0.6);
  aviso('SENHOR DO ABISMO!', ini.nome, 'aviso-chefe');
}

export function limparInimigos() {
  for (const ini of jogo.inimigos) jogo.cena.remove(ini.raiz);
  jogo.inimigos.length = 0;
  for (const o of jogo.orbes) jogo.cena.remove(o.mesh);
  jogo.orbes.length = 0;
  jogo.chefeVivo = null;
  tempoSurgir = 0;
}

// ---------- Dano nos inimigos ----------
const posTmp = new THREE.Vector3();

export function danificarInimigo(ini, dano, critico, dirX, dirZ, kb, lanc) {
  if (ini.morrendo) return false;
  ini.hp -= dano;
  // pisca branco (mas não fica branco direto quando apanha muito rápido)
  if (ini.ultimoDano > 0.15) piscar(ini.boneco, MAT_FLASH, 0.06);
  ini.ultimoDano = 0;
  const altura = 2.0 * ini.d.escala;
  numeroFlutuante(posTmp.set(ini.pos.x, ini.pos.y + altura, ini.pos.z), String(dano), critico ? 'critico' : 'normal');

  // Guarda: brutos e chefes não são empurrados até a guarda quebrar
  if (ini.guardaMax > 0 && ini.guarda > 0) {
    ini.guarda -= dano;
    if (ini.guarda <= 0) {
      ini.guarda = 0;
      somGuarda();
      numeroFlutuante(posTmp.set(ini.pos.x, ini.pos.y + altura + 0.6, ini.pos.z), 'GUARDA QUEBRADA!', 'info');
      particulas(posTmp.set(ini.pos.x, ini.pos.y + altura * 0.6, ini.pos.z), 25, 0xffe060, 7);
      ini.estado = 'atingido';
      ini.t = 0;
      ini.atordoado = 2.2;
      cancelarMarcador(ini);
    } else {
      kb *= 0.08;
      lanc = 0;
    }
  }

  if (ini.hp <= 0) {
    morrer(ini, dirX, dirZ, kb, lanc);
    return true;
  }
  if (ini.guardaMax > 0 && ini.guarda > 0) return false; // só pisca

  const peso = ini.d.peso;
  ini.vel.x = dirX * kb / peso;
  ini.vel.z = dirZ * kb / peso;
  if (lanc > 0) {
    ini.vel.y = lanc / Math.sqrt(peso);
    ini.estado = 'ar';
    ini.noChao = false;
  } else if (!ini.noChao || ini.estado === 'ar') {
    // continua no ar (juggle)
    ini.vel.y = Math.max(ini.vel.y, 4);
    ini.estado = 'ar';
  } else if (ini.estado !== 'atingido' || ini.atordoado < 0.35) {
    ini.estado = 'atingido';
    ini.t = 0;
    ini.atordoado = Math.max(ini.atordoado, 0.35);
  }
  cancelarMarcador(ini);
  return false;
}

function cancelarMarcador(ini) {
  if (ini.marcador) {
    ini.marcador.visible = false;
    ini.marcador = null;
  }
}

function morrer(ini, dirX, dirZ, kb, lanc) {
  ini.morrendo = true;
  ini.estado = 'morrendo';
  ini.t = 0;
  if (ini.barra) ini.barra.visible = false;
  cancelarMarcador(ini);
  const peso = Math.min(ini.d.peso, 2);
  ini.vel.x = dirX * Math.max(kb, 4) / peso;
  ini.vel.z = dirZ * Math.max(kb, 4) / peso;
  ini.vel.y = Math.max(lanc, kb > 6 ? 6 : 2) / Math.sqrt(peso);
  ini.noChao = false;
}

// Explode o inimigo e solta os orbes
function estourar(ini) {
  const c = ini.d.corMorte;
  const p = posTmp.set(ini.pos.x, ini.pos.y + ini.d.escala, ini.pos.z);
  particulas(p, ini.tipo === 'chefe' ? 120 : 22, c, ini.tipo === 'chefe' ? 14 : 7, { vida: 0.7 });
  particulas(p, 10, 0xffffff, 4, { vida: 0.3 });
  ondaDeChoque(ini.pos, 1.5 * ini.d.escala, c, 0.4);
  if (ini.tipo === 'chefe') {
    explosao(ini.pos, 7, 0xff4a00);
    somExplosao();
    jogo.tremor = Math.max(jogo.tremor, 0.9);
  }
  if (jogo.aoMatar) jogo.aoMatar(ini);
}

// ---------- Orbes de XP e cura ----------
const geoOrbe = new THREE.IcosahedronGeometry(0.13, 0);
const matXp = new THREE.MeshBasicMaterial({ color: 0x40e8ff });
const matXpGrande = new THREE.MeshBasicMaterial({ color: 0xc060ff });
const matCura = new THREE.MeshBasicMaterial({ color: 0x50ff70 });

export function soltarOrbes(pos, xpTotal, qtd, curas) {
  const valor = xpTotal / qtd;
  for (let i = 0; i < qtd; i++) criarOrbe(pos, 'xp', valor);
  for (let i = 0; i < curas; i++) criarOrbe(pos, 'cura', 0.15);
}

function criarOrbe(pos, tipo, valor) {
  const mat = tipo === 'cura' ? matCura : (valor > 60 ? matXpGrande : matXp);
  const mesh = new THREE.Mesh(geoOrbe, mat);
  mesh.scale.setScalar(tipo === 'cura' ? 1.5 : (valor > 60 ? 1.6 : 1.1));
  mesh.position.set(pos.x, pos.y + 0.8, pos.z);
  jogo.cena.add(mesh);
  const ang = Math.random() * Math.PI * 2;
  const forca = 3 + Math.random() * 5;
  jogo.orbes.push({
    mesh, tipo, valor, t: 0,
    vel: new THREE.Vector3(Math.cos(ang) * forca, 5 + Math.random() * 5, Math.sin(ang) * forca)
  });
}

const alvoOrbe = new THREE.Vector3();
export function atualizarOrbes(dt) {
  const j = jogo.jogador;
  alvoOrbe.set(j.pos.x, j.pos.y + 1.0, j.pos.z);
  for (let i = jogo.orbes.length - 1; i >= 0; i--) {
    const o = jogo.orbes[i];
    o.t += dt;
    const p = o.mesh.position;
    o.mesh.rotation.y += dt * 5;
    o.mesh.rotation.x += dt * 3;
    if (o.t < 0.45 || j.estado === 'morto') {
      // pulinho para fora
      o.vel.y -= 18 * dt;
      p.addScaledVector(o.vel, dt);
      if (p.y < 0.25) {
        p.y = 0.25;
        o.vel.y *= -0.4;
        o.vel.x *= 0.6;
        o.vel.z *= 0.6;
      }
    } else {
      // sugado pelo jogador (ímã)
      const dx = alvoOrbe.x - p.x;
      const dy = alvoOrbe.y - p.y;
      const dz = alvoOrbe.z - p.z;
      const d = Math.hypot(dx, dy, dz);
      const v = (8 + (o.t - 0.45) * 40) * dt;
      if (d < 0.6 || v >= d) {
        jogo.cena.remove(o.mesh);
        jogo.orbes.splice(i, 1);
        if (jogo.aoColetar) jogo.aoColetar(o);
        continue;
      }
      p.x += dx / d * v;
      p.y += dy / d * v;
      p.z += dz / d * v;
    }
  }
}

// ---------- IA e animação de cada inimigo ----------
function poseAtaque(ini, preparando) {
  const base = POSE_BASE.inimigo;
  if (ini.ataqueTipo === 'esmagar') {
    return preparando
      ? Object.assign({}, base, { ombroE: [-2.9, 0, 0.2], cotoveloE: [-0.5, 0, 0], ombroD: [-2.9, 0, -0.2], cotoveloD: [-0.5, 0, 0], corpo: [-0.35, 0, 0] })
      : Object.assign({}, base, { ombroE: [-0.5, 0, 0], cotoveloE: [0, 0, 0], ombroD: [-0.5, 0, 0], cotoveloD: [0, 0, 0], maoD: [1.2, 0, 0], corpo: [0.7, 0, 0], altura: -0.3 });
  }
  if (ini.d.arma === 'lanca') {
    return preparando
      ? Object.assign({}, base, { ombroD: [-1.0, 0, -0.2], cotoveloD: [-1.6, 0, 0], maoD: [1.2, 0, 0], corpo: [0, 0.6, 0] })
      : Object.assign({}, base, { ombroD: [-1.6, 0, 0], cotoveloD: [0, 0, 0], maoD: [1.55, 0, 0], corpo: [0.3, -0.3, 0], quadrilE: [-0.6, 0, 0], joelhoE: [0.5, 0, 0] });
  }
  return preparando
    ? Object.assign({}, base, { ombroD: [-2.7, 0, -0.5], cotoveloD: [-0.7, 0, 0], corpo: [-0.2, 0.5, 0], ombroE: [-0.6, 0, 0.5] })
    : Object.assign({}, base, { ombroD: [-0.7, 0, 0.4], cotoveloD: [-0.2, 0, 0], maoD: [0.8, 0, 0], corpo: [0.35, -0.5, 0] });
}

export function atualizarInimigos(dt, gerar = true) {
  if (gerar) surgir(dt);
  const j = jogo.jogador;
  const L = progresso.nivel;
  const maxAtacantes = 3 + Math.floor(L / 40);
  let atacando = 0;
  for (const ini of jogo.inimigos) if (ini.estado === 'preparar') atacando++;

  for (let i = jogo.inimigos.length - 1; i >= 0; i--) {
    const ini = jogo.inimigos[i];
    const d = ini.d;
    ini.t += dt;
    ini.ultimoDano += dt;
    ini.recarga -= dt;
    const dx = j.pos.x - ini.pos.x;
    const dz = j.pos.z - ini.pos.z;
    const dist = Math.hypot(dx, dz);
    const anguloJogador = Math.atan2(dx, dz);
    let pose = POSE_BASE.inimigo;
    let rapidez = 10;
    let andando = false;

    switch (ini.estado) {
      case 'surgindo':
        ini.raiz.scale.setScalar(Math.min(1, ini.t / 0.5));
        if (ini.t >= 0.5) {
          ini.raiz.scale.setScalar(1);
          ini.estado = 'andar';
        }
        break;

      case 'andar': {
        const perto = dist <= ini.alcance * 0.85 + j.atr.vel * 0.02;
        if (j.estado !== 'morto' && !perto) {
          ini.vel.x = (dx / dist) * d.vel;
          ini.vel.z = (dz / dist) * d.vel;
          andando = true;
        } else {
          ini.vel.x *= 0.8;
          ini.vel.z *= 0.8;
        }
        ini.angulo = suavizarAngulo(ini.angulo, anguloJogador, dt * 8);
        if (j.estado !== 'morto' && dist <= ini.alcance && ini.recarga <= 0 && Math.abs(j.pos.y - ini.pos.y) < 1.6) {
          if (atacando < maxAtacantes || ini.tipo === 'chefe') {
            ini.estado = 'preparar';
            ini.t = 0;
            atacando++;
            ini.ataqueTipo = ini.tipo === 'chefe' && Math.random() < 0.4 ? 'esmagar' : 'golpe';
            if (ini.ataqueTipo === 'esmagar') ini.marcador = marcador(ini.pos, 5.5, d.preparo * 1.4);
          } else {
            ini.recarga = 0.4 + Math.random() * 0.6;
          }
        }
        if (ini.tipo === 'chefe' && dist > ini.alcance) {
          ini.ataqueTipo = 'golpe';
        }
        break;
      }

      case 'preparar': {
        const tempoPreparo = ini.ataqueTipo === 'esmagar' ? d.preparo * 1.4 : d.preparo;
        ini.vel.x *= 0.85;
        ini.vel.z *= 0.85;
        ini.angulo = suavizarAngulo(ini.angulo, anguloJogador, dt * 4);
        pose = poseAtaque(ini, true);
        rapidez = 12;
        if (ini.t >= tempoPreparo) {
          if (ini.ataqueTipo === 'esmagar') {
            if (dist < 5.5) danificarJogador(ini.dano * 1.4, ini.pos);
            ondaDeChoque(ini.pos, 6, 0xff3010, 0.6);
            particulas({ x: ini.pos.x, y: 0.3, z: ini.pos.z }, 40, 0xff5a10, 8, { subir: 0.5 });
            somExplosao();
            jogo.tremor = Math.max(jogo.tremor, 0.5);
            ini.marcador = null;
          } else {
            const frente = Math.cos(ini.angulo - anguloJogador);
            if (dist <= ini.alcance + 0.5 && frente > 0.3) danificarJogador(ini.dano, ini.pos);
            somVento();
          }
          ini.estado = 'recuperar';
          ini.t = 0;
          ini.recarga = d.recarga * (0.8 + Math.random() * 0.4);
        }
        break;
      }

      case 'recuperar':
        pose = poseAtaque(ini, false);
        rapidez = 22;
        ini.vel.x *= 0.85;
        ini.vel.z *= 0.85;
        if (ini.t >= 0.45) ini.estado = 'andar';
        break;

      case 'atingido':
        pose = POSE_ATINGIDO;
        rapidez = 20;
        if (ini.t >= ini.atordoado) {
          ini.estado = 'andar';
          ini.atordoado = 0;
          if (ini.guardaMax > 0 && ini.guarda <= 0) ini.guarda = ini.guardaMax;
        }
        break;

      case 'ar':
        pose = POSE_ATINGIDO;
        ini.giro += dt * 9;
        if (ini.noChao && ini.vel.y <= 0 && ini.t > 0.05) {
          ini.estado = 'caido';
          ini.t = 0;
          ini.giro = 0;
          // deixa o giro entre -180° e 180° para não "desenrolar" no chão
          const r = ini.boneco.quadril.rotation.x;
          ini.boneco.quadril.rotation.x = Math.atan2(Math.sin(r), Math.cos(r));
          particulas({ x: ini.pos.x, y: 0.15, z: ini.pos.z }, 6, 0x8a6a5a, 3, { grav: 3, vida: 0.4 });
        }
        break;

      case 'caido':
        pose = POSE_CAIDO;
        rapidez = 14;
        if (ini.t > 0.75) {
          ini.estado = 'andar';
          ini.recarga = Math.max(ini.recarga, 0.4);
          if (ini.guardaMax > 0 && ini.guarda <= 0) ini.guarda = ini.guardaMax;
        }
        break;

      case 'morrendo':
        pose = POSE_ATINGIDO;
        ini.giro += dt * 12;
        if ((ini.t > 0.15 && ini.noChao) || ini.t > 1.2) {
          estourar(ini);
          jogo.cena.remove(ini.raiz);
          jogo.inimigos.splice(i, 1);
          continue;
        }
        break;
    }

    // ---- física ----
    if (!ini.noChao || ini.vel.y > 0) ini.vel.y -= 24 * dt;
    ini.pos.addScaledVector(ini.vel, dt);
    if (ini.pos.y <= 0) {
      ini.pos.y = 0;
      if (ini.vel.y < 0) ini.vel.y = 0;
      ini.noChao = true;
    } else {
      ini.noChao = false;
    }
    if (!andando && ini.noChao) {
      const a = Math.exp(-7 * dt);
      ini.vel.x *= a;
      ini.vel.z *= a;
    }
    limitarArena(ini.pos, ini.raio);

    // ---- animação ----
    if (andando) {
      ini.fase += dt * d.vel * 1.8;
      pose = poseCorrida(ini.fase, 0.9, !!d.arma);
    }
    aplicarPose(ini.boneco, pose, dt, rapidez);
    ini.raiz.rotation.y = ini.angulo;
    if (ini.estado === 'ar' || ini.estado === 'morrendo') {
      ini.boneco.quadril.rotation.x = -(ini.giro % (Math.PI * 2)); // rodopiando no ar
    }
    atualizarPiscar(ini.boneco, dt);

    // sombra fica no chão
    ini.sombra.position.y = -ini.pos.y + 0.03;
    ini.sombra.scale.setScalar(d.raio * 1.3 * Math.max(0.4, 1 - ini.pos.y * 0.08));

    // barra de vida (só perto ou se levou dano)
    if (ini.barra) {
      // esconde se o inimigo estiver colado na câmera (a barra ficaria enorme)
      const cam = jogo.camera.position;
      const pertoCamera = Math.hypot(cam.x - ini.pos.x, cam.z - ini.pos.z) < 4.5;
      const mostrar = !ini.morrendo && ini.estado !== 'surgindo' && !pertoCamera && (dist < 11 || ini.ultimoDano < 3);
      ini.barra.visible = mostrar;
      if (mostrar) {
        // a barra encolhe para a esquerda: muda o "centro" do sprite
        // (posição de sprite filho anda no mundo, não na tela)
        const r = Math.max(0.02, ini.hp / ini.hpMax);
        ini.barraVida.scale.x = 1.02 * r;
        ini.barraVida.center.x = 0.5 / r;
      }
    }

    // aura de fogo do chefe
    if (ini.tipo === 'chefe' && !ini.morrendo && Math.random() < 0.6) {
      particulas({ x: ini.pos.x, y: ini.pos.y + 1 + Math.random() * 3, z: ini.pos.z }, 2, Math.random() < 0.5 ? 0xff3a00 : 0xff9a20, 2.5, { subir: 1, vida: 0.8, grav: -2, espalhar: 2.2 });
    }
  }

  // ---- empurra uns para longe dos outros ----
  const lista = jogo.inimigos;
  for (let a = 0; a < lista.length; a++) {
    const A = lista[a];
    if (A.morrendo || !A.noChao) continue;
    for (let b = a + 1; b < lista.length; b++) {
      const B = lista[b];
      if (B.morrendo || !B.noChao) continue;
      const ddx = B.pos.x - A.pos.x;
      const ddz = B.pos.z - A.pos.z;
      const minimo = A.raio + B.raio;
      const d2 = ddx * ddx + ddz * ddz;
      if (d2 < minimo * minimo && d2 > 0.0001) {
        const d = Math.sqrt(d2);
        const empurra = (minimo - d) / d;
        const pa = B.d.peso / (A.d.peso + B.d.peso);
        A.pos.x -= ddx * empurra * pa;
        A.pos.z -= ddz * empurra * pa;
        B.pos.x += ddx * empurra * (1 - pa);
        B.pos.z += ddz * empurra * (1 - pa);
      }
    }
    // e para fora do jogador
    const jx = A.pos.x - j.pos.x;
    const jz = A.pos.z - j.pos.z;
    const md = A.raio + 0.45;
    const jd = Math.hypot(jx, jz);
    if (jd < md && jd > 0.001 && Math.abs(j.pos.y - A.pos.y) < 1.5) {
      A.pos.x = j.pos.x + jx / jd * md;
      A.pos.z = j.pos.z + jz / jd * md;
    }
  }
}
