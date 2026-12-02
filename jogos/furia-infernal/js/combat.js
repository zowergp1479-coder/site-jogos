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

const POSE_DASH_ATAQUE = { corpo: [0.6, 0, 0], ombroE: [0.8, 0, 0.3], cotoveloE: [-0.4, 0, 0], ombroD: [-1.6, 0, -0.1], cotoveloD: [0, 0, 0], quadrilE: [-0.5, 0, 0], joelhoE: [1.0, 0, 0], quadrilD: [0.7, 0, 0], joelhoD: [0.4, 0, 0], altura: -0.25 };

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
      nome: 'CHUTE METEORO', mostrarNome: true, dur: 0.8, janela: 0.95, rastro: ['peD', 'peE'], meteoro: { queda: 0.3, toque: 0.6, vel: 6, subida: 10 },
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

// Todos os golpes da tabela acima são do combo leve (□ / J)
for (const c in ATAQUES) ATAQUES[c].forEach((a) => { a.tipo = 'leve'; });

// Cria golpes em sequência rápida (rajadas)
function rajada(inicio, fim, qtd, dados) {
  const lista = [];
  for (let i = 0; i < qtd; i++) lista.push(Object.assign({ t: inicio + (fim - inicio) * i / (qtd - 1) }, dados));
  return lista;
}
// Alterna duas poses várias vezes (socos ou estocadas seguidas)
function alternar(inicio, fim, vezes, poseA, poseB, final) {
  const q = [];
  for (let i = 0; i <= vezes; i++) q.push([inicio + (fim - inicio) * i / vezes, i % 2 ? poseB : poseA]);
  q.push([1, final]);
  return q;
}

// =====================================================
// FINALIZADORES PESADOS (○ / K / botão direito)
// índice = quantos golpes leves vieram antes
// 0: ○ sozinho | 1: □○ | 2: □□○ | 3: □□□○ | 4: □□□□○
// =====================================================
const socoPuxado = { corpo: [0, -0.8, 0], ombroD: [0.7, 0, -0.3], cotoveloD: [-2.0, 0, 0], ombroE: [-1.0, 0, 0.3], cotoveloE: [-1.8, 0, 0], altura: -0.15 };
const socoFinal = { corpo: [0.25, 0.7, 0], ombroD: [-1.6, 0, 0], cotoveloD: [0, 0, 0], ombroE: [0.3, 0, 0.4], quadrilE: [-0.8, 0, 0], joelhoE: [0.8, 0, 0], quadrilD: [0.7, 0, 0], altura: -0.2 };
const jabE = { corpo: [0.1, -0.55, 0], ombroE: [-1.6, 0, 0.05], cotoveloE: [-0.05, 0, 0] };
const jabD = { corpo: [0.15, 0.6, 0], ombroD: [-1.6, 0, -0.05], cotoveloD: [-0.05, 0, 0] };
const tufao = { quadrilD: [-1.3, 0, -1.4], joelhoD: [0, 0, 0], quadrilE: [-0.2, 0, 0], joelhoE: [0.5, 0, 0], ombroE: [-0.3, 0, 1.3], ombroD: [-0.3, 0, -1.3], cotoveloE: [-0.2, 0, 0], cotoveloD: [-0.2, 0, 0], corpo: [-0.2, 0, -0.3] };
const punhosAlto = { ombroE: [-2.9, 0, 0.1], cotoveloE: [-0.4, 0, 0], ombroD: [-2.9, 0, -0.1], cotoveloD: [-0.4, 0, 0], corpo: [-0.3, 0, 0], quadrilE: [-0.5, 0, 0], joelhoE: [0.9, 0, 0], quadrilD: [-0.5, 0, 0], joelhoD: [0.9, 0, 0] };
const punhosChao = { ombroE: [-1.0, 0, -0.1], cotoveloE: [0, 0, 0], ombroD: [-1.0, 0, 0.1], cotoveloD: [0, 0, 0], corpo: [0.9, 0, 0], altura: -0.45, quadrilE: [-1.1, 0, 0], joelhoE: [1.6, 0, 0], quadrilD: [0.6, 0, 0], joelhoD: [0.9, 0, 0] };
const acimaDaCabeca = { ombroD: [-3.0, 0, -0.15], cotoveloD: [-0.4, 0, 0], maoD: [0, 0, 0], ombroE: [-3.0, 0, 0.15], cotoveloE: [-0.4, 0, 0], corpo: [-0.3, 0, 0] };
const laminaBaixa = { ombroD: [-0.3, 0, -0.3], cotoveloD: [-0.2, 0, 0], maoD: [1.3, 0, 0], corpo: [0.4, 0.5, 0], altura: -0.35, quadrilE: [-0.8, 0, 0], joelhoE: [1.0, 0, 0] };
const laminaAlta = { ombroD: [-3.0, 0, -0.1], cotoveloD: [0, 0, 0], maoD: [0.3, 0, 0], corpo: [-0.35, -0.3, 0], altura: 0.05 };
const recolhe = { corpo: [0, 0.6, 0], ombroD: [-1.2, 0, 0.3], cotoveloD: [-1.6, 0, 0], maoD: [1.0, 0, 0] };
const cravar = { ombroD: [-2.6, 0, 0], cotoveloD: [-0.6, 0, 0], maoD: [-1.2, 0, 0], ombroE: [-2.6, 0, 0], cotoveloE: [-0.6, 0, 0], corpo: [-0.2, 0, 0], quadrilE: [-0.6, 0, 0], joelhoE: [1.2, 0, 0], quadrilD: [-0.6, 0, 0], joelhoD: [1.2, 0, 0] };
const cravado = { ombroD: [-0.6, 0, 0.1], cotoveloD: [-0.3, 0, 0], maoD: [2.3, 0, 0], ombroE: [-0.6, 0, -0.1], cotoveloE: [-0.3, 0, 0], corpo: [0.8, 0, 0], altura: -0.5, quadrilE: [-1.0, 0, 0], joelhoE: [1.5, 0, 0], quadrilD: [0.5, 0, 0], joelhoD: [1.0, 0, 0] };

const PESADOS = {
  lutador: [
    {
      nome: 'PUNHO CARREGADO', dur: 0.7, janela: 0.85, rastro: ['maoD'], avanco: [0.45, 0.6, 9],
      quadros: [[0, L({})], [0.4, L(socoPuxado)], [0.55, L(socoFinal)], [0.85, L(socoFinal)], [1, L({})]],
      golpes: [{ t: 0.55, tipo: 'linha', comprimento: 4, largura: 2.2, dano: 2.2, kb: 12, som: 'socoForte', fogo: true, pesado: true }]
    },
    {
      nome: 'PRESA ASCENDENTE', dur: 0.5, janela: 0.7, rastro: ['maoD'], pulo: [0.3, 9],
      quadros: [[0, L({ corpo: [0.3, 0, 0], ombroD: [-0.3, 0, -0.2], cotoveloD: [-2.2, 0, 0], altura: -0.3 })], [0.32, L({ ombroD: [-2.9, 0, -0.1], cotoveloD: [-0.3, 0, 0], corpo: [-0.3, 0.4, 0], altura: 0.05 })], [0.8, L({ ombroD: [-2.9, 0, -0.1], cotoveloD: [-0.3, 0, 0], corpo: [-0.3, 0.4, 0] })], [1, L({})]],
      golpes: [{ t: 0.32, raio: 2.8, angulo: 120, dano: 1.4, kb: 1, lanc: 14, som: 'socoForte', fogo: true, pesado: true }]
    },
    {
      nome: 'TUFÃO DE CHUTES', dur: 0.8, janela: 0.85, rastro: ['peD', 'peE'], giro: [0.1, 0.85, Math.PI * 4],
      quadros: [[0, L({})], [0.12, L(tufao)], [0.85, L(tufao)], [1, L({})]],
      golpes: rajada(0.2, 0.8, 5, { raio: 3.4, angulo: 360, dano: 0.75, kb: 5, lanc: 3, som: 'soco' })
    },
    {
      nome: 'CEM PUNHOS', dur: 1.0, janela: 0.92, rastro: ['maoE', 'maoD'], avanco: [0.05, 0.75, 2.5],
      quadros: alternar(0.05, 0.8, 12, L(jabE), L(jabD), L(socoFinal)),
      golpes: rajada(0.08, 0.76, 10, { raio: 3, angulo: 100, dano: 0.4, kb: 0.6, som: 'soco', semHitstop: true })
        .concat([{ t: 0.86, raio: 3.4, angulo: 110, dano: 1.8, kb: 13, som: 'socoForte', fogo: true, pesado: true }])
    },
    {
      nome: 'PUNHO SÍSMICO', dur: 0.85, janela: 0.95, rastro: ['maoE', 'maoD'], meteoro: { queda: 0.32, toque: 0.6, vel: 4, subida: 11 },
      quadros: [[0, L({ altura: -0.3 })], [0.3, L(punhosAlto)], [0.62, L(punhosChao)], [0.85, L(punhosChao)], [1, L({})]],
      golpes: [{ t: 0.62, raio: 5.8, angulo: 360, dano: 3.0, kb: 13, lanc: 10, som: 'explosao', pesado: true, explosao: 0xff5a10 }]
    }
  ],
  guerreiro: [
    {
      nome: 'CORTE PESADO', dur: 0.75, janela: 0.85, rastro: ['arma'], avanco: [0.45, 0.6, 5],
      quadros: [[0, G({})], [0.42, G(acimaDaCabeca)], [0.56, G(fendaPose)], [0.85, G(fendaPose)], [1, G({})]],
      golpes: [{ t: 0.56, raio: 4.2, angulo: 120, dano: 2.4, kb: 10, som: 'corteForte', pesado: true }]
    },
    {
      nome: 'LÂMINA ASCENDENTE', dur: 0.55, janela: 0.72, rastro: ['arma'], pulo: [0.32, 9],
      quadros: [[0, G({})], [0.2, G(laminaBaixa)], [0.36, G(laminaAlta)], [0.8, G(laminaAlta)], [1, G({})]],
      golpes: [{ t: 0.34, raio: 3.8, angulo: 130, dano: 1.5, kb: 1, lanc: 14, som: 'corteForte', pesado: true }]
    },
    {
      nome: 'REDEMOINHO DE AÇO', dur: 0.9, janela: 0.9, rastro: ['arma'], giro: [0.1, 0.85, Math.PI * 4],
      quadros: [[0, G({})], [0.1, G(giroLamina)], [0.85, G(giroLamina)], [1, G({})]],
      golpes: rajada(0.2, 0.82, 5, { raio: 4.2, angulo: 360, dano: 0.8, kb: 5, lanc: 3, som: 'corte' })
    },
    {
      nome: 'ESTOCADAS DEMONÍACAS', dur: 0.95, janela: 0.92, rastro: ['arma'], avanco: [0.05, 0.75, 5],
      quadros: alternar(0.05, 0.75, 8, G(recolhe), G(estocada), G(estocada)),
      golpes: rajada(0.12, 0.72, 5, { tipo: 'linha', comprimento: 3.8, largura: 2, dano: 0.7, kb: 2, som: 'corte', semHitstop: true })
        .concat([{ t: 0.82, tipo: 'linha', comprimento: 4.5, largura: 2.4, dano: 2.0, kb: 14, som: 'corteForte', pesado: true }])
    },
    {
      nome: 'IMPACTO VULCÂNICO', dur: 0.9, janela: 0.95, rastro: ['arma'], meteoro: { queda: 0.32, toque: 0.6, vel: 4, subida: 11 },
      quadros: [[0, G({ altura: -0.3 })], [0.3, G(cravar)], [0.62, G(cravado)], [0.88, G(cravado)], [1, G({})]],
      golpes: [{ t: 0.62, raio: 6.2, angulo: 360, dano: 3.2, kb: 13, lanc: 11, som: 'explosao', pesado: true, explosao: 0xff4a00, fendas: 4 }]
    }
  ]
};
for (const c in PESADOS) PESADOS[c].forEach((a) => { a.tipo = 'pesado'; a.mostrarNome = true; });

// =====================================================
// HABILIDADES (RB/U e RT/I) com tempo de recarga
// =====================================================
const HABILIDADES = {
  lutador: [
    {
      nome: 'PASSO DO DRAGÃO', recarga: 6, dur: 0.6, janela: 0.9, rastro: ['peE', 'peD', 'maoE', 'maoD'], avanco: [0.05, 0.5, 26], invencivel: true, trilhaFogo: true,
      quadros: [[0, L({})], [0.08, L(POSE_DASH_ATAQUE)], [0.55, L(POSE_DASH_ATAQUE)], [1, L({})]],
      golpes: rajada(0.12, 0.5, 5, { raio: 2.6, angulo: 360, dano: 0.9, kb: 6, lanc: 5, som: 'socoForte', fogo: true })
    },
    {
      nome: 'PALMA INFERNAL', recarga: 10, dur: 0.75, janela: 0.95, rastro: ['maoE', 'maoD'],
      quadros: [[0, L({})], [0.35, L(socoPuxado)], [0.5, L({ corpo: [0.3, 0, 0], ombroE: [-1.55, 0, -0.2], cotoveloE: [0, 0, 0], ombroD: [-1.55, 0, 0.2], cotoveloD: [0, 0, 0], quadrilE: [-0.8, 0, 0], joelhoE: [0.8, 0, 0], quadrilD: [0.7, 0, 0], altura: -0.2 })], [0.85, L({ corpo: [0.3, 0, 0], ombroE: [-1.55, 0, -0.2], cotoveloE: [0, 0, 0], ombroD: [-1.55, 0, 0.2], cotoveloD: [0, 0, 0], altura: -0.2 })], [1, L({})]],
      golpes: [{ t: 0.5, tipo: 'linha', comprimento: 9, largura: 4.5, dano: 3.2, kb: 18, lanc: 4, som: 'explosao', pesado: true, chamaFrente: 0xff5a10 }]
    }
  ],
  guerreiro: [
    {
      nome: 'SALTO DO ONI', recarga: 7, dur: 0.9, janela: 0.95, rastro: ['arma'], meteoro: { queda: 0.35, toque: 0.6, vel: 12, subida: 13 }, invencivel: true,
      quadros: [[0, G({ altura: -0.3 })], [0.3, G(acimaDaCabeca)], [0.62, G(fendaPose)], [0.88, G(fendaPose)], [1, G({})]],
      golpes: [{ t: 0.62, raio: 5, angulo: 360, dano: 3, kb: 12, lanc: 9, som: 'explosao', pesado: true, explosao: 0xff6a20 }]
    },
    {
      nome: 'LÂMINAS DE RAIO', recarga: 12, dur: 0.8, janela: 0.95, rastro: ['arma'],
      quadros: [[0, G({})], [0.3, G(laminaAlta)], [0.85, G(laminaAlta)], [1, G({})]],
      golpes: [{ t: 0.35, raios: 8, alcance: 14, dano: 3.5, som: 'raio' }]
    }
  ]
};
for (const c in HABILIDADES) HABILIDADES[c].forEach((a) => { a.tipo = 'habilidade'; a.mostrarNome = true; });

export function nomesHabilidades(classe) {
  return HABILIDADES[classe].map((h) => h.nome);
}

// Lista para mostrar no menu de pausa
export function listaDeGolpes(classe) {
  const seq = ['○', '□ ○', '□ □ ○', '□ □ □ ○', '□ □ □ □ ○'];
  const lista = [['□ □ □ □ □', 'Combo leve: ' + ATAQUES[classe][3].nome + ' e ' + ATAQUES[classe][4].nome]];
  PESADOS[classe].forEach((p, i) => lista.push([seq[i], p.nome]));
  lista.push(['RB / U', HABILIDADES[classe][0].nome]);
  lista.push(['RT / I', HABILIDADES[classe][1].nome]);
  lista.push(['△ / L', classe === 'lutador' ? 'RAJADA DO DRAGÃO INFERNAL' : 'TEMPESTADE ABISSAL']);
  return lista;
}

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
// ATAQUE LEVE (□ / J / clique esquerdo)
// =====================================================
function podeAtacar(j) {
  return j && j.estado !== 'morto' && j.estado !== 'especial' && j.estado !== 'dash';
}

export function atacar() {
  const j = jogo.jogador;
  if (!podeAtacar(j)) return;
  if (j.estado === 'ataque') {
    j.filaAtaque = true; // guarda o aperto para o próximo golpe
    j.filaPesado = false;
    return;
  }
  comecarLeve(j, j.comboEspera > 0 ? j.comboIndice : 0);
}

// =====================================================
// ATAQUE PESADO (○ / K / botão direito)
// O finalizador depende de quantos leves vieram antes
// =====================================================
export function atacarPesado() {
  const j = jogo.jogador;
  if (!podeAtacar(j)) return;
  if (j.estado === 'ataque') {
    if (j.ataque && j.ataque.tipo === 'leve') {
      j.filaPesado = true;
      j.filaAtaque = false;
    }
    return;
  }
  comecarPesado(j, j.comboEspera > 0 ? j.comboIndice : 0);
}

// =====================================================
// HABILIDADES (RB/U e RT/I)
// =====================================================
export function habilidade(n) {
  const j = jogo.jogador;
  if (!podeAtacar(j) || j.recargas[n] > 0) return;
  const h = HABILIDADES[j.classe][n];
  j.recargas[n] = h.recarga;
  j.comboIndice = 0;
  j.comboEspera = 0;
  iniciarGolpe(j, h);
}

function comecarLeve(j, indice) {
  const lista = ATAQUES[j.classe];
  if (indice >= lista.length) indice = 0;
  j.comboIndice = indice;
  iniciarGolpe(j, lista[indice]);
}

function comecarPesado(j, leves) {
  if (leves >= 5) leves = 0;
  j.comboIndice = 0;
  iniciarGolpe(j, PESADOS[j.classe][leves]);
}

function iniciarGolpe(j, at) {
  j.ataque = at;
  j.ataqueT = 0;
  j.estado = 'ataque';
  j.filaAtaque = false;
  j.filaPesado = false;
  j.impactou = false;
  j.giroExtra = 0;
  j.defendendo = false;
  mirar(j);
  if (at.mostrarNome) mostrarNomeGolpe(at.nome);
  if (at.invencivel) j.invencivel = Math.max(j.invencivel, at.dur + 0.15);
  if (at.meteoro && j.noChao) {
    j.vel.y = at.meteoro.subida || 10;
    j.noChao = false;
  }
  if (!j.noChao && !at.meteoro) j.vel.y = Math.max(j.vel.y, 2.5); // segura no ar
  somVento();
}

function atualizarAtaque(j, dt) {
  const at = j.ataque;
  const tAnterior = j.ataqueT;
  j.ataqueT += dt / (at.dur / j.atr.velAtaque);
  const fx = Math.sin(j.angulo);
  const fz = Math.cos(j.angulo);

  // Golpes de mergulho: sobe, desce e só bate quando tocar o chão
  const m = at.meteoro;
  if (m && !j.impactou) {
    if (j.ataqueT > m.queda) {
      j.vel.y = -32;
      j.vel.x = fx * m.vel;
      j.vel.z = fz * m.vel;
    }
    if (j.ataqueT >= m.toque) {
      if (!j.noChao) {
        j.ataqueT = m.toque;
      } else {
        j.impactou = true;
        j.ataqueT = m.toque + 0.02;
      }
    }
  }

  // avanço para frente durante o golpe
  if (at.avanco && j.ataqueT >= at.avanco[0] && j.ataqueT <= at.avanco[1]) {
    j.vel.x = fx * at.avanco[2];
    j.vel.z = fz * at.avanco[2];
    if (at.trilhaFogo) {
      particulas({ x: j.pos.x, y: j.pos.y + 0.6, z: j.pos.z }, 4, Math.random() < 0.5 ? 0xff5a10 : 0xffc040, 2, { vida: 0.6, grav: -2, espalhar: 0.8 });
    }
  } else if (!m || j.impactou) {
    const a = Math.exp(-dt * 12);
    j.vel.x *= a;
    j.vel.z *= a;
  }

  // pulinho (lançadores)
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
  if (j.ataqueT > 0.08 && j.ataqueT < 0.88) for (const r of at.rastro) j.rastroAtivo[r] = true;

  for (const g of at.golpes) {
    if (tAnterior < g.t && j.ataqueT >= g.t) executarGolpe(j, g);
  }

  // emenda o próximo golpe
  if (j.ataqueT >= at.janela) {
    if (j.filaPesado && at.tipo === 'leve') {
      comecarPesado(j, j.comboIndice + 1);
      return;
    }
    if (j.filaAtaque) {
      if (at.tipo === 'leve') comecarLeve(j, (j.comboIndice + 1) % ATAQUES[j.classe].length);
      else comecarLeve(j, 0);
      return;
    }
  }
  if (j.ataqueT >= 1) {
    j.estado = 'livre';
    j.giroExtra = 0;
    if (at.tipo === 'leve') {
      j.comboEspera = 0.5;
      j.comboIndice = (j.comboIndice + 1) % ATAQUES[j.classe].length;
    } else {
      j.comboEspera = 0;
      j.comboIndice = 0;
    }
    j.ataque = null;
  }
}

// =====================================================
// ACERTO: procura inimigos na área do golpe
// =====================================================
function executarGolpe(j, g) {
  const fx = Math.sin(j.angulo);
  const fz = Math.cos(j.angulo);

  // Raios caindo nos inimigos mais perto
  if (g.raios) {
    const alvos = jogo.inimigos
      .filter((i) => !i.morrendo && i.estado !== 'surgindo' && Math.hypot(i.pos.x - j.pos.x, i.pos.z - j.pos.z) < g.alcance)
      .sort((a, b) => Math.hypot(a.pos.x - j.pos.x, a.pos.z - j.pos.z) - Math.hypot(b.pos.x - j.pos.x, b.pos.z - j.pos.z))
      .slice(0, g.raios);
    for (const ini of alvos) {
      raio(ini.pos);
      const dano = Math.max(1, Math.round(j.atr.atk * g.dano * (0.9 + Math.random() * 0.2)));
      danificarInimigo(ini, dano, false, 0, 0, 0, 7);
      registrarAcerto();
    }
    somRaio();
    jogo.tremor = Math.max(jogo.tremor, 0.4);
    if (alvos.length) jogo.hitstop = Math.max(jogo.hitstop, 0.06);
    return alvos.length;
  }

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
  if (g.explosao) explosao(j.pos, g.raio * 0.8, g.explosao);
  if (g.fendas) {
    for (let k = 0; k < g.fendas; k++) fenda(j.pos, j.angulo + k * Math.PI * 2 / g.fendas, 6, 1.6);
  }
  if (g.chamaFrente) {
    for (let d = 1; d < g.comprimento; d += 0.7) {
      particulas({ x: j.pos.x + fx * d, y: j.pos.y + 1, z: j.pos.z + fz * d }, 6, Math.random() < 0.5 ? g.chamaFrente : 0xffc040, 4 + d * 0.4, { vida: 0.6, grav: -1, espalhar: d * 0.35, vx: fx * 8, vz: fz * 8 });
    }
    ondaDeChoque({ x: j.pos.x + fx * 3, y: 0, z: j.pos.z + fz * 3 }, 4, g.chamaFrente, 0.5);
    flash(j.pos, g.chamaFrente, 60);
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
  j.recargas[0] = Math.max(0, j.recargas[0] - dt);
  j.recargas[1] = Math.max(0, j.recargas[1] - dt);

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
