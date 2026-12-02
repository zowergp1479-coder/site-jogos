// =====================================================
// COMBATE: combos de 5 golpes, golpes especiais (Musou),
// mira assistida, hitstop, contador de combo e XP
// =====================================================
import * as THREE from 'three';
import { jogo } from './estado.js';
import { progresso } from './progression.js';
import { POSE_BASE, direcaoEntrada } from './player.js';
import { danificarInimigo, soltarOrbes } from './enemies.js';
import { particulas, ondaDeChoque, explosao, fenda, raio, flash } from './efeitos.js';
import { somSoco, somCorte, somVento, somExplosao, somEspecial, somRaio } from './audio.js';
import { mostrarNomeGolpe, atualizarCombo, aviso } from './ui.js';

// Monta uma pose completa a partir da pose base da classe
function P(classe, parcial) {
  const base = POSE_BASE[classe];
  const pose = {};
  for (const k in base) pose[k] = Array.isArray(base[k]) ? base[k].slice() : base[k];
  for (const k in parcial) pose[k] = Array.isArray(parcial[k]) ? parcial[k].slice() : parcial[k];
  return pose;
}
const L = (p) => P('lutador', p);
const G = (p) => P('guerreiro', p);

// =====================================================
// TABELA DE GOLPES
// dur: duração (s) | janela: a partir de quando aceita o próximo golpe
// quadros: [momento 0-1, pose] | golpes: momentos em que causa dano
// avanco: [início, fim, velocidade] | giro: [início, fim, ângulo]
// =====================================================
const chuteBaixo = { altura: -0.35, corpo: [0.3, 0, 0.2], quadrilE: [-1.0, 0, 0.1], joelhoE: [1.6, 0, 0], quadrilD: [-0.15, 0, -1.35], joelhoD: [0.1, 0, 0], ombroE: [-0.3, 0, 1.2], ombroD: [-0.3, 0, -1.2], cotoveloE: [-0.3, 0, 0], cotoveloD: [-0.3, 0, 0] };
const chuteAlto = { quadrilD: [-2.5, 0, -0.05], joelhoD: [0, 0, 0], corpo: [-0.4, 0, 0], ombroE: [0.4, 0, 0.6], ombroD: [0.4, 0, -0.6], quadrilE: [0.2, 0, 0], joelhoE: [0.3, 0, 0] };
const giroLamina = { ombroD: [-1.45, 0, -1.35], cotoveloD: [0, 0, 0], maoD: [1.45, 0, 0], corpo: [0.15, 0, 0], altura: -0.2, ombroE: [-0.4, 0, 1.0] };
const estocada = { corpo: [0.3, -0.3, 0], ombroD: [-1.6, 0, 0], cotoveloD: [0, 0, 0], maoD: [1.55, 0, 0], quadrilE: [-0.8, 0, 0], joelhoE: [0.6, 0, 0], quadrilD: [0.6, 0, 0], altura: -0.2 };
const fendaPose = { ombroD: [-0.7, 0, 0.1], cotoveloD: [0, 0, 0], maoD: [1.2, 0, 0], ombroE: [-0.7, 0, -0.1], cotoveloE: [0, 0, 0], corpo: [0.7, 0, 0], altura: -0.3, quadrilE: [-0.9, 0, 0], joelhoE: [1.0, 0, 0], quadrilD: [0.5, 0, 0] };

const ATAQUES = {
  lutador: [
    {
      nome: 'Jab', dur: 0.26, janela: 0.5, rastro: ['maoE'], avanco: [0, 0.4, 4],
      quadros: [[0, L({})], [0.3, L({ corpo: [0.1, -0.55, 0], ombroE: [-1.6, 0, 0.05], cotoveloE: [-0.05, 0, 0], ombroD: [-0.7, 0, -0.3], cotoveloD: [-2, 0, 0] })], [1, L({})]],
      golpes: [{ t: 0.3, raio: 2.4, angulo: 90, dano: 0.8, kb: 2.5, som: 'soco' }]
    },
    {
      nome: 'Direto', dur: 0.3, janela: 0.5, rastro: ['maoD'], avanco: [0, 0.45, 5],
      quadros: [[0, L({ corpo: [0.05, -0.4, 0] })], [0.32, L({ corpo: [0.15, 0.6, 0], ombroD: [-1.6, 0, -0.05], cotoveloD: [-0.05, 0, 0], ombroE: [-0.8, 0, 0.3], cotoveloE: [-2, 0, 0], quadrilD: [0.5, 0, -0.1] })], [1, L({})]],
      golpes: [{ t: 0.32, raio: 2.6, angulo: 90, dano: 1.0, kb: 3.5, som: 'soco', fogo: true }]
    },
    {
      nome: 'Chute Giratório', dur: 0.48, janela: 0.68, rastro: ['peD'], giro: [0.1, 0.75, Math.PI * 2],
      quadros: [[0, L({ altura: -0.2 })], [0.2, L(chuteBaixo)], [0.75, L(chuteBaixo)], [1, L({})]],
      golpes: [
        { t: 0.35, raio: 2.9, angulo: 360, dano: 0.7, kb: 4, som: 'soco' },
        { t: 0.6, raio: 2.9, angulo: 360, dano: 0.7, kb: 5, som: 'soco' }
      ]
    },
    {
      nome: 'PRESAS DO INFERNO', mostrarNome: true, dur: 0.45, janela: 0.65, rastro: ['peD', 'peE'], pulo: [0.3, 5],
      quadros: [[0, L({ quadrilD: [0.6, 0, -0.1], joelhoD: [0.8, 0, 0], corpo: [0.25, 0, 0] })], [0.32, L(chuteAlto)], [0.7, L(chuteAlto)], [1, L({})]],
      golpes: [{ t: 0.32, raio: 2.7, angulo: 120, dano: 1.2, kb: 1.5, lanc: 13, som: 'socoForte', fogo: true, pesado: true }]
    },
    {
      nome: 'CHUTE METEORO', mostrarNome: true, dur: 0.8, janela: 0.95, rastro: ['peD', 'peE'], meteoro: true,
      quadros: [
        [0, L({ altura: -0.25, joelhoE: [0.9, 0, 0], joelhoD: [0.9, 0, 0] })],
        [0.25, L({ inclina: -1.2, quadrilE: [-1.6, 0, 0], joelhoE: [2.2, 0, 0], quadrilD: [-1.6, 0, 0], joelhoD: [2.2, 0, 0], ombroE: [-1, 0, 0.4], ombroD: [-1, 0, -0.4] })],
        [0.5, L({ inclina: 0.3, quadrilD: [-0.9, 0, 0], joelhoD: [0, 0, 0], quadrilE: [0.6, 0, 0], joelhoE: [1.2, 0, 0], ombroE: [0.5, 0, 1.0], ombroD: [0.5, 0, -1.0], corpo: [0.3, 0, 0] })],
        [0.7, L({ altura: -0.4, quadrilD: [-0.9, 0, 0], joelhoD: [0.2, 0, 0], quadrilE: [0.3, 0, 0], joelhoE: [1.4, 0, 0] })],
        [1, L({})]
      ],
      golpes: [{ t: 0.62, raio: 4.8, angulo: 360, dano: 2.6, kb: 12, lanc: 8, som: 'explosao', pesado: true, onda: 0xff7a1a }]
    }
  ],
  guerreiro: [
    {
      nome: 'Corte Diagonal', dur: 0.42, janela: 0.6, rastro: ['arma'], avanco: [0.1, 0.45, 4],
      quadros: [[0, G({})], [0.25, G({ corpo: [0, 0.7, 0], ombroD: [-2.7, 0, -0.7], cotoveloD: [-0.6, 0, 0] })], [0.5, G({ corpo: [0.25, -0.7, 0], ombroD: [-0.8, 0, 0.5], cotoveloD: [-0.2, 0, 0], maoD: [0.6, 0, 0] })], [1, G({})]],
      golpes: [{ t: 0.42, raio: 3.7, angulo: 150, dano: 1.0, kb: 4, som: 'corte' }]
    },
    {
      nome: 'Corte Reverso', dur: 0.42, janela: 0.6, rastro: ['arma'], avanco: [0.1, 0.45, 4],
      quadros: [[0, G({ corpo: [0, -0.6, 0], ombroD: [-1.5, 0, 0.8], cotoveloD: [-0.3, 0, 0], maoD: [1.3, 0, 0] })], [0.25, G({ corpo: [0, -0.9, 0], ombroD: [-1.5, 0, 0.9], cotoveloD: [-0.3, 0, 0], maoD: [1.3, 0, 0] })], [0.5, G({ corpo: [0.1, 0.9, 0], ombroD: [-1.5, 0, -1.0], cotoveloD: [-0.1, 0, 0], maoD: [1.3, 0, 0] })], [1, G({})]],
      golpes: [{ t: 0.4, raio: 3.9, angulo: 180, dano: 1.1, kb: 5, som: 'corte' }]
    },
    {
      nome: 'Giro de Lâmina', dur: 0.6, janela: 0.75, rastro: ['arma'], giro: [0.15, 0.7, Math.PI * 2],
      quadros: [[0, G({})], [0.15, G(giroLamina)], [0.75, G(giroLamina)], [1, G({})]],
      golpes: [
        { t: 0.35, raio: 3.9, angulo: 360, dano: 0.9, kb: 5, som: 'corte' },
        { t: 0.6, raio: 3.9, angulo: 360, dano: 0.9, kb: 6, som: 'corte' }
      ]
    },
    {
      nome: 'PRESA PERFURANTE', mostrarNome: true, dur: 0.5, janela: 0.7, rastro: ['arma'], avanco: [0.2, 0.5, 17],
      quadros: [[0, G({ corpo: [0, 0.8, 0], ombroD: [-1.2, 0, 0.3], cotoveloD: [-1.6, 0, 0], maoD: [1.0, 0, 0] })], [0.25, G(estocada)], [0.6, G(estocada)], [1, G({})]],
      golpes: [
        { t: 0.3, tipo: 'linha', comprimento: 3.6, largura: 2.0, dano: 0.9, kb: 7, som: 'corte' },
        { t: 0.45, tipo: 'linha', comprimento: 3.6, largura: 2.0, dano: 0.9, kb: 9, som: 'corteForte', pesado: true }
      ]
    },
    {
      nome: 'FENDA DE MAGMA', mostrarNome: true, dur: 0.85, janela: 0.95, rastro: ['arma'],
      quadros: [
        [0, G({})],
        [0.35, G({ ombroD: [-3.0, 0, -0.15], cotoveloD: [-0.4, 0, 0], maoD: [0, 0, 0], ombroE: [-3.0, 0, 0.15], cotoveloE: [-0.4, 0, 0], corpo: [-0.3, 0, 0] })],
        [0.5, G(fendaPose)], [0.85, G(fendaPose)], [1, G({})]
      ],
      golpes: [{ t: 0.5, tipo: 'linha', comprimento: 8.5, largura: 2.8, dano: 2.8, kb: 13, lanc: 9, som: 'explosao', pesado: true, fenda: true }]
    }
  ]
};

// Poses rápidas da Rajada do Dragão Infernal
const RAJADA = [
  L({ corpo: [0.1, -0.55, 0], ombroE: [-1.6, 0, 0.05], cotoveloE: [-0.05, 0, 0] }),
  L({ corpo: [0.15, 0.6, 0], ombroD: [-1.6, 0, -0.05], cotoveloD: [-0.05, 0, 0] }),
  L({ quadrilD: [-1.7, 0, 0], joelhoD: [0, 0, 0], corpo: [-0.2, 0, 0] }),
  L({ corpo: [0.1, 0.3, 0], ombroE: [-1.5, 0, -0.2], cotoveloE: [0, 0, 0], ombroD: [-1.5, 0, 0.2], cotoveloD: [0, 0, 0] }),
  L({ quadrilE: [-1.7, 0, 0], joelhoE: [0, 0, 0], corpo: [-0.2, 0, 0] })
];
const RAJADA_FIM = L({ corpo: [0.3, 0, 0], ombroE: [-1.6, 0, 0.1], cotoveloE: [0, 0, 0], ombroD: [-1.6, 0, -0.1], cotoveloD: [0, 0, 0], quadrilE: [-0.7, 0, 0], joelhoE: [0.8, 0, 0], quadrilD: [0.6, 0, 0], altura: -0.15 });
const TEMPESTADE = G({ ombroD: [-1.5, 0, -1.4], cotoveloD: [0, 0, 0], maoD: [1.5, 0, 0], ombroE: [-1.5, 0, 1.4], cotoveloE: [0, 0, 0], corpo: [0.1, 0, 0], altura: -0.15 });

// Interpola entre os quadros da animação
function amostrar(quadros, t) {
  let i = 0;
  while (i < quadros.length - 2 && t > quadros[i + 1][0]) i++;
  const [ta, pa] = quadros[i];
  const [tb, pb] = quadros[i + 1];
  let f = Math.max(0, Math.min(1, (t - ta) / Math.max(tb - ta, 0.0001)));
  f = f * f * (3 - 2 * f);
  const r = {};
  for (const k in pa) {
    const a = pa[k];
    const b = pb[k] !== undefined ? pb[k] : a;
    if (Array.isArray(a)) r[k] = [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
    else r[k] = a + (b - a) * f;
  }
  return r;
}

// =====================================================
// COMBO E XP
// =====================================================
export function multiplicadorCombo() {
  const c = jogo.combo;
  if (c >= 300) return 3.0;
  if (c >= 100) return 2.0;
  if (c >= 50) return 1.5;
  if (c >= 10) return 1.2;
  return 1.0;
}

function registrarAcerto() {
  jogo.combo++;
  jogo.comboTempo = 3;
  if (jogo.combo > jogo.maiorComboPartida) jogo.maiorComboPartida = jogo.combo;
  if (jogo.combo > progresso.recordeCombo) progresso.recordeCombo = jogo.combo;
  atualizarCombo(jogo.combo, multiplicadorCombo());
}

// Chamado quando um inimigo morre
export function aoMatar(ini) {
  jogo.abatesPartida++;
  progresso.abates++;
  jogo.abatesParaChefe++;
  const xp = Math.max(1, Math.round(ini.xp * multiplicadorCombo()));
  if (ini.tipo === 'chefe') {
    soltarOrbes(ini.pos, xp, 40, 6);
    jogo.chefeVivo = null;
    aviso('SENHOR DERROTADO!', ini.nome, 'aviso-chefe');
  } else {
    soltarOrbes(ini.pos, xp, xp > 40 ? 3 : (xp > 15 ? 2 : 1), Math.random() < 0.08 ? 1 : 0);
  }
}

// =====================================================
// MIRA ASSISTIDA: vira para o inimigo mais perto num cone de 60°
// =====================================================
const dirTmp = new THREE.Vector3();
function mirar(j) {
  const d = direcaoEntrada(dirTmp);
  let bx;
  let bz;
  if (d.lengthSq() > 0) {
    bx = d.x;
    bz = d.z;
  } else {
    bx = Math.sin(j.angulo);
    bz = Math.cos(j.angulo);
  }
  const cosLimite = Math.cos(Math.PI / 6); // metade de 60°
  let melhor = null;
  let melhorD = 7.5;
  for (const ini of jogo.inimigos) {
    if (ini.morrendo || ini.estado === 'surgindo') continue;
    const dx = ini.pos.x - j.pos.x;
    const dz = ini.pos.z - j.pos.z;
    const dist = Math.hypot(dx, dz);
    if (dist < melhorD && dist > 0.01 && (dx * bx + dz * bz) / dist >= cosLimite) {
      melhor = ini;
      melhorD = dist;
    }
  }
  if (melhor) j.angulo = Math.atan2(melhor.pos.x - j.pos.x, melhor.pos.z - j.pos.z);
  else j.angulo = Math.atan2(bx, bz);
}

// =====================================================
// ATAQUE NORMAL (clique esquerdo / J)
// =====================================================
export function atacar() {
  const j = jogo.jogador;
  if (!j || j.estado === 'morto' || j.estado === 'especial' || j.estado === 'dash') return;
  if (j.estado === 'ataque') {
    j.filaAtaque = true; // guarda o clique para o próximo golpe
    return;
  }
  comecarGolpe(j, j.comboEspera > 0 ? j.comboIndice : 0);
}

function comecarGolpe(j, indice) {
  const lista = ATAQUES[j.classe];
  if (indice >= lista.length) indice = 0;
  const at = lista[indice];
  j.ataque = at;
  j.ataqueT = 0;
  j.comboIndice = indice;
  j.estado = 'ataque';
  j.filaAtaque = false;
  j.impactou = false;
  j.giroExtra = 0;
  mirar(j);
  if (at.mostrarNome) mostrarNomeGolpe(at.nome);
  if (at.meteoro && j.noChao) {
    j.vel.y = 10;
    j.noChao = false;
  }
  if (!j.noChao && !at.meteoro) j.vel.y = Math.max(j.vel.y, 2.5); // segura no ar
  somVento();
}

function atualizarAtaque(j, dt) {
  const at = j.ataque;
  const lista = ATAQUES[j.classe];
  const tAnterior = j.ataqueT;
  j.ataqueT += dt / (at.dur / j.atr.velAtaque);
  const fx = Math.sin(j.angulo);
  const fz = Math.cos(j.angulo);

  // Chute meteoro: sobe, mergulha e só bate quando tocar o chão
  if (at.meteoro && !j.impactou) {
    if (j.ataqueT > 0.3) {
      j.vel.y = -32;
      j.vel.x = fx * 6;
      j.vel.z = fz * 6;
    }
    if (j.ataqueT >= 0.6) {
      if (!j.noChao) {
        j.ataqueT = 0.6;
      } else {
        j.impactou = true;
        j.ataqueT = 0.62;
      }
    }
  }

  // avanço para frente durante o golpe
  if (at.avanco && j.ataqueT >= at.avanco[0] && j.ataqueT <= at.avanco[1]) {
    j.vel.x = fx * at.avanco[2];
    j.vel.z = fz * at.avanco[2];
  } else if (!at.meteoro || j.impactou) {
    const a = Math.exp(-dt * 12);
    j.vel.x *= a;
    j.vel.z *= a;
  }

  // pulinho do chute ascendente
  if (at.pulo && tAnterior < at.pulo[0] && j.ataqueT >= at.pulo[0] && j.noChao) {
    j.vel.y = at.pulo[1];
    j.noChao = false;
  }

  // giro do corpo
  if (at.giro) {
    const f = Math.max(0, Math.min(1, (j.ataqueT - at.giro[0]) / (at.giro[1] - at.giro[0])));
    j.giroExtra = f * at.giro[2];
  }

  j.poseAtaque = amostrar(at.quadros, Math.min(1, j.ataqueT));

  j.rastroAtivo = {};
  if (j.ataqueT > 0.1 && j.ataqueT < 0.8) for (const r of at.rastro) j.rastroAtivo[r] = true;

  for (const g of at.golpes) {
    if (tAnterior < g.t && j.ataqueT >= g.t) executarGolpe(j, g);
  }

  // emenda o próximo golpe do combo
  if (j.ataqueT >= at.janela && j.filaAtaque) {
    comecarGolpe(j, (j.comboIndice + 1) % lista.length);
    return;
  }
  if (j.ataqueT >= 1) {
    j.estado = 'livre';
    j.giroExtra = 0;
    j.ataque = null;
    j.comboEspera = 0.5;
    j.comboIndice = (j.comboIndice + 1) % lista.length;
  }
}

// =====================================================
// ACERTO: procura inimigos na área do golpe
// =====================================================
function executarGolpe(j, g) {
  const fx = Math.sin(j.angulo);
  const fz = Math.cos(j.angulo);
  const cosLimite = Math.cos((g.angulo || 360) / 2 * Math.PI / 180);
  let acertos = 0;
  const base = j.atr.atk * g.dano;

  for (const ini of jogo.inimigos) {
    if (ini.morrendo || ini.estado === 'surgindo') continue;
    if (Math.abs(ini.pos.y - j.pos.y) > (g.altura || 2.8)) continue;
    const dx = ini.pos.x - j.pos.x;
    const dz = ini.pos.z - j.pos.z;
    const dist = Math.hypot(dx, dz);
    if (g.tipo === 'linha') {
      const frente = dx * fx + dz * fz;
      const lado = Math.abs(dx * fz - dz * fx);
      if (frente < -0.6 || frente > g.comprimento + ini.raio || lado > g.largura / 2 + ini.raio) continue;
    } else {
      if (dist > g.raio + ini.raio) continue;
      if ((g.angulo || 360) < 360 && dist > 0.9 && (dx * fx + dz * fz) / dist < cosLimite) continue;
    }
    // empurra para longe do jogador
    let kx = dist > 0.01 ? dx / dist : fx;
    let kz = dist > 0.01 ? dz / dist : fz;
    if (g.tipo === 'linha') {
      kx = fx * 0.7 + kx * 0.3;
      kz = fz * 0.7 + kz * 0.3;
      const n = Math.hypot(kx, kz) || 1;
      kx /= n;
      kz /= n;
    }
    if (g.puxar) {
      kx = -kx;
      kz = -kz;
    }
    const critico = Math.random() < j.atr.crit;
    const dano = Math.max(1, Math.round(base * (0.9 + Math.random() * 0.2) * (critico ? 2.2 : 1)));
    danificarInimigo(ini, dano, critico, kx, kz, g.kb || 0, g.lanc || 0);
    registrarAcerto();
    acertos++;
    const pAlvo = { x: ini.pos.x, y: ini.pos.y + ini.d.escala, z: ini.pos.z };
    if (g.fogo) particulas(pAlvo, 8, 0xff5a10, 6, { vida: 0.5 });
    particulas(pAlvo, critico ? 12 : 6, critico ? 0xffe060 : (j.classe === 'guerreiro' ? 0xcfe8ff : 0xffb040), 8, { vida: 0.3, grav: 12 });
  }

  // efeitos que acontecem mesmo sem acertar
  if (g.onda) {
    ondaDeChoque(j.pos, g.raio * 1.1, g.onda, 0.5);
    ondaDeChoque(j.pos, g.raio * 0.6, 0xffffff, 0.3);
    particulas({ x: j.pos.x, y: 0.3, z: j.pos.z }, 40, 0xff7a1a, 9, { subir: 0.3, vida: 0.6 });
    flash(j.pos, 0xff7a1a, 50);
  }
  if (g.fenda) {
    fenda(j.pos, j.angulo, g.comprimento, g.largura);
    flash(j.pos, 0xff5a00, 60);
  }
  if (g.pesado) jogo.tremor = Math.max(jogo.tremor, 0.35);

  if (acertos > 0) {
    if (!g.semHitstop) jogo.hitstop = Math.max(jogo.hitstop, g.pesado ? 0.065 : 0.03);
    jogo.tremor = Math.max(jogo.tremor, g.pesado ? 0.4 : 0.1);
    const ganho = j.classe === 'lutador' ? 1.1 : 2.0;
    j.musou = Math.min(100, j.musou + acertos * ganho * (g.semMusou ? 0 : 1));
    if (g.som === 'soco') somSoco(false);
    else if (g.som === 'socoForte') somSoco(true);
    else if (g.som === 'corte') somCorte(false);
    else if (g.som === 'corteForte') somCorte(true);
  }
  if (g.som === 'explosao') {
    somExplosao();
    if (acertos > 0) somSoco(true);
  }
  return acertos;
}

// =====================================================
// GOLPE ESPECIAL / MUSOU (botão direito / K / R)
// =====================================================
export function especial() {
  const j = jogo.jogador;
  if (!j || j.musou < 100 || j.estado === 'morto' || j.estado === 'especial') return;
  j.musou = 0;
  j.estado = 'especial';
  j.especialT = 0;
  j.especialHit = 0;
  j.especialFim = false;
  j.invencivel = 3.6;
  j.giroExtra = 0;
  j.ataque = null;
  mirar(j);
  mostrarNomeGolpe(j.classe === 'lutador' ? 'RAJADA DO DRAGÃO INFERNAL' : 'TEMPESTADE ABISSAL', true);
  somEspecial();
  jogo.zoomAlvo = -1.8;
  jogo.zoomTempo = 0.7;
  jogo.tremor = Math.max(jogo.tremor, 0.3);
  const cor = j.classe === 'lutador' ? 0xff5a10 : 0x6ab8ff;
  flash(j.pos, cor, 80);
  ondaDeChoque(j.pos, 5, cor, 0.6);
  particulas({ x: j.pos.x, y: 1, z: j.pos.z }, 50, cor, 7, { vida: 0.8, grav: -3 });
}

function atualizarEspecial(j, dt) {
  j.especialT += dt;
  const t = j.especialT;
  const fx = Math.sin(j.angulo);
  const fz = Math.cos(j.angulo);

  if (j.classe === 'lutador') {
    // ---- RAJADA DO DRAGÃO INFERNAL ----
    if (t < 2.2) {
      j.poseAtaque = RAJADA[Math.floor(t / 0.07) % RAJADA.length];
      j.rastroAtivo = { maoE: true, maoD: true, peE: true, peD: true };
      j.vel.x = fx * 2.2;
      j.vel.z = fz * 2.2;
      j.especialHit -= dt;
      if (j.especialHit <= 0) {
        j.especialHit = 0.06;
        executarGolpe(j, { raio: 4.3, angulo: 120, dano: 0.45, kb: 0.8, lanc: 0, som: 'soco', semHitstop: true, semMusou: true });
        particulas({ x: j.pos.x + fx * 1.6, y: j.pos.y + 1.2, z: j.pos.z + fz * 1.6 }, 6, Math.random() < 0.5 ? 0xff5a10 : 0xffc040, 7, { vida: 0.35, espalhar: 1.5 });
      }
      jogo.tremor = Math.max(jogo.tremor, 0.07);
    } else {
      j.poseAtaque = RAJADA_FIM;
      j.vel.x *= 0.8;
      j.vel.z *= 0.8;
      if (!j.especialFim) {
        j.especialFim = true;
        const centro = { x: j.pos.x + fx * 2.5, y: j.pos.y, z: j.pos.z + fz * 2.5 };
        explosao(centro, 7.5, 0xff5a10);
        executarGolpe(j, { raio: 7.5, angulo: 360, dano: 9, kb: 15, lanc: 12, som: 'explosao', pesado: true, semMusou: true });
        jogo.zoomAlvo = 3;
        jogo.zoomTempo = 0.8;
        jogo.tremor = 0.8;
        jogo.hitstop = 0.1;
      }
    }
    if (t >= 2.7) terminarEspecial(j);
  } else {
    // ---- TEMPESTADE ABISSAL ----
    if (t < 2.6) {
      j.poseAtaque = TEMPESTADE;
      j.giroExtra += dt * 19;
      j.rastroAtivo = { arma: true };
      j.vel.x *= 0.8;
      j.vel.z *= 0.8;
      // puxa os inimigos para o centro
      for (const ini of jogo.inimigos) {
        if (ini.morrendo || ini.tipo === 'chefe') continue;
        const dx = j.pos.x - ini.pos.x;
        const dz = j.pos.z - ini.pos.z;
        const d = Math.hypot(dx, dz);
        if (d < 11 && d > 2.2) {
          ini.pos.x += dx / d * 7 * dt;
          ini.pos.z += dz / d * 7 * dt;
        }
      }
      j.especialHit -= dt;
      if (j.especialHit <= 0) {
        j.especialHit = 0.1;
        executarGolpe(j, { raio: 4.4, angulo: 360, dano: 0.5, kb: 0, lanc: 2.5, som: 'corte', semHitstop: true, semMusou: true });
      }
      const a = jogo.tempo * 12;
      for (let k = 0; k < 2; k++) {
        const ang = a + k * Math.PI;
        particulas({ x: j.pos.x + Math.cos(ang) * 3, y: 0.5 + Math.random() * 2, z: j.pos.z + Math.sin(ang) * 3 }, 2, k ? 0x6ab8ff : 0xff5a10, 3, { vida: 0.5, grav: -2 });
      }
      jogo.zoomAlvo = 1.5;
      jogo.zoomTempo = 0.1;
      jogo.tremor = Math.max(jogo.tremor, 0.06);
    } else {
      j.poseAtaque = G({});
      if (!j.especialFim) {
        j.especialFim = true;
        explosao(j.pos, 9.5, 0x6ab8ff);
        executarGolpe(j, { raio: 9.5, angulo: 360, dano: 10, kb: 15, lanc: 12, som: 'explosao', pesado: true, semMusou: true });
        // raios nos inimigos mais próximos
        const alvos = jogo.inimigos
          .filter((i) => !i.morrendo && Math.hypot(i.pos.x - j.pos.x, i.pos.z - j.pos.z) < 15)
          .sort((a, b) => Math.hypot(a.pos.x - j.pos.x, a.pos.z - j.pos.z) - Math.hypot(b.pos.x - j.pos.x, b.pos.z - j.pos.z))
          .slice(0, 12);
        for (const ini of alvos) {
          raio(ini.pos);
          if (!ini.morrendo) {
            const dano = Math.round(j.atr.atk * 3 * (0.9 + Math.random() * 0.2));
            danificarInimigo(ini, dano, false, 0, 0, 0, 6);
            registrarAcerto();
          }
        }
        somRaio();
        jogo.zoomAlvo = 3.5;
        jogo.zoomTempo = 0.8;
        jogo.tremor = 0.8;
        jogo.hitstop = 0.1;
      }
    }
    if (t >= 3.1) terminarEspecial(j);
  }
}

function terminarEspecial(j) {
  j.estado = 'livre';
  j.giroExtra = 0;
  j.invencivel = 0.4;
  j.rastroAtivo = {};
}

// =====================================================
// ATUALIZAR (todo quadro)
// =====================================================
export function atualizarCombate(dt) {
  const j = jogo.jogador;
  if (j.comboEspera > 0) j.comboEspera -= dt;

  if (j.estado === 'ataque' && j.ataque) atualizarAtaque(j, dt);
  else if (j.estado === 'especial') atualizarEspecial(j, dt);
  else j.rastroAtivo = {};

  if (jogo.combo > 0) {
    jogo.comboTempo -= dt;
    if (jogo.comboTempo <= 0) {
      jogo.combo = 0;
      atualizarCombo(0, 1);
    }
  }
}
