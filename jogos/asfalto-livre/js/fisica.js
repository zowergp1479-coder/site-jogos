// FÍSICA DOS CARROS (estilo arcade)
// O carro tem posição (x, z), direção (ang) e velocidade (vx, vz).
// Frente do carro = (seno do ângulo, cosseno do ângulo).
import { superficie, obstaculosPerto, LIMITE } from "./mundo.js";

export const RAIO_CARRO = 2.1;

export function criarCarroFisico(stats, x, z, ang) {
  return {
    x: x, z: z, ang: ang, vx: 0, vz: 0,
    stats: stats,
    nitro: stats.nitroTanque, usandoNitro: false,
    frente: 0, lado: 0,       // velocidade para a frente e de lado (drift)
    batida: 0,                // força da última batida
    superficie: "asfalto",
    girando: 0                // quanto as rodas giraram (para o desenho)
  };
}

// ent = { acel: 0..1, freio: 0..1, virar: -1..1 (direita positivo), mao: freio de mão, nitro }
export function atualizarCarro(c, ent, dt) {
  const s = c.stats;
  const chao = superficie(c.x, c.z);
  c.superficie = chao.nome;
  // jipe perde menos na terra
  const grip = (chao.grip + (1 - chao.grip) * s.offroad) * s.grip;
  const maxima = chao.maxima + (1 - chao.maxima) * s.offroad;

  // 1) vira o carro
  const rapidez = Math.abs(c.frente);
  let fatorVirar = Math.min(1, rapidez / 5) / (1 + rapidez / 45);
  if (ent.mao) fatorVirar *= 1.35;
  const sentido = c.frente >= 0 ? 1 : -1;
  c.ang -= ent.virar * s.virar * fatorVirar * sentido * (0.75 + 0.25 * Math.min(grip, 1)) * dt;

  // 2) separa a velocidade em "para frente" e "de lado" na nova direção
  const fx = Math.sin(c.ang);
  const fz = Math.cos(c.ang);
  const lx = Math.cos(c.ang);
  const lz = -Math.sin(c.ang);
  let frente = c.vx * fx + c.vz * fz;
  let lado = c.vx * lx + c.vz * lz;

  // 3) motor, freio e nitro
  c.usandoNitro = false;
  let vmax = s.vmax * maxima;
  let forca = s.acel;
  if (ent.nitro && c.nitro > 0 && frente > 5) {
    c.usandoNitro = true;
    c.nitro = Math.max(0, c.nitro - dt);
    vmax *= 1.18;
    forca *= 1.6 * s.nitroForca;
  } else {
    c.nitro = Math.min(s.nitroTanque, c.nitro + dt * 0.06);
  }
  let a = 0;
  if (ent.acel > 0 && frente > -1) {
    const r = Math.max(0, frente) / vmax;
    a += forca * ent.acel * Math.max(0, 1 - r * r);
  }
  if (ent.freio > 0) {
    if (frente > 0.5) a -= 26 * ent.freio;
    else if (frente > -12) a -= 7 * ent.freio; // ré
  }
  if (ent.acel > 0 && frente < -0.5) a += 20; // freia a ré quando acelera
  // atrito do ar e do chão
  a -= frente * 0.008;
  if (ent.acel === 0 && ent.freio === 0) a -= Math.sign(frente) * Math.min(Math.abs(frente) / dt, 1.5);
  // fora da estrada o carro vai perdendo o excesso de velocidade
  if (frente > vmax) a -= (frente - vmax) * 1.2;
  if (ent.mao) a -= Math.sign(frente) * Math.min(Math.abs(frente) / dt, 5);
  frente += a * dt;

  // 4) aderência: segura o carro de lado (com freio de mão ele derrapa)
  const segura = grip * (ent.mao ? 1.6 : 9);
  lado *= Math.exp(-segura * dt);
  // derrapando ganha nitro
  if (Math.abs(lado) > 4 && frente > 10) c.nitro = Math.min(s.nitroTanque, c.nitro + dt * 0.25);

  c.frente = frente;
  c.lado = lado;
  c.vx = fx * frente + lx * lado;
  c.vz = fz * frente + lz * lado;
  c.x += c.vx * dt;
  c.z += c.vz * dt;
  c.girando += frente * dt / 0.35;

  colidirComMundo(c);
}

function colidirComMundo(c) {
  c.batida = 0;
  for (const o of obstaculosPerto(c.x, c.z)) {
    let nx;
    let nz;
    let dist;
    if (o.l !== undefined) {
      // caixa: ponto mais perto da caixa
      const px = Math.max(o.x - o.l / 2, Math.min(c.x, o.x + o.l / 2));
      const pz = Math.max(o.z - o.p / 2, Math.min(c.z, o.z + o.p / 2));
      nx = c.x - px;
      nz = c.z - pz;
      dist = Math.hypot(nx, nz);
      if (dist >= RAIO_CARRO) continue;
      if (dist < 0.001) { nx = 1; nz = 0; dist = 0.001; }
      nx /= dist; nz /= dist;
      empurrar(c, nx, nz, RAIO_CARRO - dist);
    } else {
      nx = c.x - o.x;
      nz = c.z - o.z;
      dist = Math.hypot(nx, nz);
      const minimo = RAIO_CARRO + o.r;
      if (dist >= minimo) continue;
      nx /= dist; nz /= dist;
      empurrar(c, nx, nz, minimo - dist);
    }
  }
  // borda do mundo
  const r = Math.hypot(c.x, c.z);
  if (r > LIMITE) {
    empurrar(c, -c.x / r, -c.z / r, r - LIMITE);
  }
}

function empurrar(c, nx, nz, quanto) {
  c.x += nx * quanto;
  c.z += nz * quanto;
  const vn = c.vx * nx + c.vz * nz;
  if (vn < 0) {
    c.vx -= 1.3 * vn * nx;
    c.vz -= 1.3 * vn * nz;
    // batida tira um pouco da velocidade
    c.vx *= 0.92;
    c.vz *= 0.92;
    c.batida = Math.max(c.batida, -vn);
  }
}

// Carros batendo uns nos outros
export function colidirCarros(lista) {
  for (let i = 0; i < lista.length; i++) {
    for (let j = i + 1; j < lista.length; j++) {
      const a = lista[i];
      const b = lista[j];
      let nx = b.x - a.x;
      let nz = b.z - a.z;
      const dist = Math.hypot(nx, nz);
      if (dist >= RAIO_CARRO * 2 || dist < 0.001) continue;
      nx /= dist; nz /= dist;
      const sobra = (RAIO_CARRO * 2 - dist) / 2;
      a.x -= nx * sobra; a.z -= nz * sobra;
      b.x += nx * sobra; b.z += nz * sobra;
      const rel = (b.vx - a.vx) * nx + (b.vz - a.vz) * nz;
      if (rel < 0) {
        const impulso = -rel * 0.65;
        a.vx -= nx * impulso; a.vz -= nz * impulso;
        b.vx += nx * impulso; b.vz += nz * impulso;
        a.batida = Math.max(a.batida, -rel);
        b.batida = Math.max(b.batida, -rel);
      }
    }
  }
}

export function kmh(c) {
  return Math.round(Math.abs(c.frente) * 3.6);
}
