// =====================================================
// EFEITOS: faíscas, rastros dos golpes, ondas de choque,
// explosões, fenda de magma, raios e "fantasmas" da esquiva
// =====================================================
import * as THREE from 'three';
import { jogo } from './estado.js';

// ---------- Partículas (um único objeto para todas) ----------
const MAX_PARTICULAS = 1400;
let sistema = null;
let posicoes = null;
let cores = null;
const parts = [];
let proxima = 0;
let luzFlash = null;
const corTmp = new THREE.Color();

// Lista de efeitos que duram um tempo e somem
const temporarios = [];

// Bolinha brilhante usada como desenho de cada partícula
function texturaBrilho() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.3, 'rgba(255,255,255,0.8)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

export function iniciarEfeitos(cena) {
  const g = new THREE.BufferGeometry();
  posicoes = new Float32Array(MAX_PARTICULAS * 3);
  cores = new Float32Array(MAX_PARTICULAS * 3);
  for (let i = 0; i < MAX_PARTICULAS; i++) {
    posicoes[i * 3 + 1] = -50;
    parts.push({ vida: 0, max: 1, vx: 0, vy: 0, vz: 0, r: 0, g: 0, b: 0, grav: 0, arrasto: 0 });
  }
  g.setAttribute('position', new THREE.BufferAttribute(posicoes, 3));
  g.setAttribute('color', new THREE.BufferAttribute(cores, 3));
  const mat = new THREE.PointsMaterial({
    size: 0.3,
    map: texturaBrilho(),
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });
  sistema = new THREE.Points(g, mat);
  sistema.frustumCulled = false;
  cena.add(sistema);

  // Uma luz só, reaproveitada para os clarões das explosões
  luzFlash = new THREE.PointLight(0xff6a2a, 0, 26, 1.2);
  luzFlash.position.set(0, 2, 0);
  cena.add(luzFlash);
}

// Solta partículas a partir de um ponto
// op: { vida, grav, arrasto, subir, espalhar, vx, vy, vz }
export function particulas(p, qtd, corHex, velocidade = 6, op = {}) {
  corTmp.set(corHex);
  for (let n = 0; n < qtd; n++) {
    const i = proxima;
    proxima = (proxima + 1) % MAX_PARTICULAS;
    const q = parts[i];
    // direção aleatória numa esfera
    const u = Math.random() * 2 - 1;
    const ang = Math.random() * Math.PI * 2;
    const s = Math.sqrt(1 - u * u);
    let dy = u;
    if (op.subir) dy = Math.abs(u) + op.subir;
    const v = velocidade * (0.3 + Math.random() * 0.7);
    q.vx = s * Math.cos(ang) * v + (op.vx || 0);
    q.vy = dy * v + (op.vy || 0);
    q.vz = s * Math.sin(ang) * v + (op.vz || 0);
    q.max = q.vida = (op.vida || 0.6) * (0.6 + Math.random() * 0.6);
    q.grav = op.grav !== undefined ? op.grav : 9;
    q.arrasto = op.arrasto !== undefined ? op.arrasto : 2;
    q.r = corTmp.r;
    q.g = corTmp.g;
    q.b = corTmp.b;
    const e = op.espalhar || 0;
    posicoes[i * 3] = p.x + (Math.random() - 0.5) * e;
    posicoes[i * 3 + 1] = p.y + (Math.random() - 0.5) * e;
    posicoes[i * 3 + 2] = p.z + (Math.random() - 0.5) * e;
  }
}

function atualizarParticulas(dt) {
  for (let i = 0; i < MAX_PARTICULAS; i++) {
    const q = parts[i];
    if (q.vida <= 0) continue;
    q.vida -= dt;
    if (q.vida <= 0) {
      cores[i * 3] = cores[i * 3 + 1] = cores[i * 3 + 2] = 0;
      posicoes[i * 3 + 1] = -50;
      continue;
    }
    const a = Math.exp(-q.arrasto * dt);
    q.vx *= a;
    q.vy = q.vy * a - q.grav * dt;
    q.vz *= a;
    posicoes[i * 3] += q.vx * dt;
    posicoes[i * 3 + 1] += q.vy * dt;
    posicoes[i * 3 + 2] += q.vz * dt;
    const f = q.vida / q.max;
    cores[i * 3] = q.r * f;
    cores[i * 3 + 1] = q.g * f;
    cores[i * 3 + 2] = q.b * f;
  }
  sistema.geometry.attributes.position.needsUpdate = true;
  sistema.geometry.attributes.color.needsUpdate = true;
}

// ---------- Clarão de luz ----------
export function flash(p, corHex, intensidade = 40) {
  luzFlash.position.set(p.x, p.y + 1.5, p.z);
  luzFlash.color.set(corHex);
  luzFlash.intensity = Math.max(luzFlash.intensity, intensidade);
}

// ---------- Onda de choque no chão ----------
const geoAnel = new THREE.RingGeometry(0.8, 1, 48);
geoAnel.rotateX(-Math.PI / 2);

function materialBrilho(corHex) {
  return new THREE.MeshBasicMaterial({
    color: corHex,
    transparent: true,
    opacity: 1,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide
  });
}

export function ondaDeChoque(p, raio, corHex, duracao = 0.5) {
  const m = new THREE.Mesh(geoAnel, materialBrilho(corHex));
  m.position.set(p.x, 0.07, p.z);
  jogo.cena.add(m);
  temporarios.push({
    obj: m, t: 0, dur: duracao,
    atualizar(f) {
      const e = 1 - Math.pow(1 - f, 3);
      m.scale.setScalar(0.3 + raio * e);
      m.material.opacity = 1 - f;
    }
  });
}

// ---------- Explosão ----------
const geoEsfera = new THREE.SphereGeometry(1, 20, 14);

export function explosao(p, raio, corHex) {
  const m = new THREE.Mesh(geoEsfera, materialBrilho(corHex));
  m.position.set(p.x, p.y + 0.6, p.z);
  jogo.cena.add(m);
  temporarios.push({
    obj: m, t: 0, dur: 0.55,
    atualizar(f) {
      m.scale.setScalar(0.3 + raio * 0.8 * (1 - Math.pow(1 - f, 2)));
      m.material.opacity = (1 - f) * 0.8;
    }
  });
  ondaDeChoque(p, raio * 1.2, corHex, 0.6);
  ondaDeChoque(p, raio * 0.7, 0xffffff, 0.35);
  particulas({ x: p.x, y: p.y + 0.6, z: p.z }, 70, corHex, raio * 2.5, { vida: 0.9, grav: 4, subir: 0.3 });
  particulas({ x: p.x, y: p.y + 0.6, z: p.z }, 30, 0xffe9a0, raio * 1.5, { vida: 0.5, grav: 2 });
  flash(p, corHex, 90);
}

// ---------- Fenda de magma (finalizador do Guerreiro) ----------
function texturaFenda() {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 256;
  const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 64, 0);
  g.addColorStop(0, 'rgba(255,60,0,0)');
  g.addColorStop(0.35, 'rgba(255,90,0,1)');
  g.addColorStop(0.5, 'rgba(255,230,120,1)');
  g.addColorStop(0.65, 'rgba(255,90,0,1)');
  g.addColorStop(1, 'rgba(255,60,0,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, 64, 256);
  // bordas irregulares
  x.globalCompositeOperation = 'destination-out';
  for (let y = 0; y < 256; y += 8) {
    const w = 8 + Math.random() * 14;
    x.fillRect(0, y, w, 8);
    x.fillRect(64 - w, y, w, 8);
  }
  return new THREE.CanvasTexture(c);
}
let texFenda = null;

export function fenda(p, angulo, comprimento, largura) {
  if (!texFenda) texFenda = texturaFenda();
  const geo = new THREE.PlaneGeometry(largura, comprimento);
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, 0, comprimento / 2);
  const mat = materialBrilho(0xffffff);
  mat.map = texFenda;
  const m = new THREE.Mesh(geo, mat);
  m.position.set(p.x, 0.08, p.z);
  m.rotation.y = angulo;
  jogo.cena.add(m);
  const fx = Math.sin(angulo);
  const fz = Math.cos(angulo);
  temporarios.push({
    obj: m, t: 0, dur: 1.8, geometria: geo,
    atualizar(f) {
      // abre rápido e depois esfria
      m.scale.x = Math.min(1, f * 8);
      m.material.opacity = f < 0.5 ? 1 : 1 - (f - 0.5) * 2;
      if (f < 0.6 && Math.random() < 0.7) {
        const d = Math.random() * comprimento;
        particulas({ x: p.x + fx * d, y: 0.2, z: p.z + fz * d }, 2, Math.random() < 0.5 ? 0xff5a00 : 0xffc040, 3, { subir: 1.2, vida: 0.8, grav: -1 });
      }
    }
  });
  for (let d = 0; d < comprimento; d += 0.8) {
    particulas({ x: p.x + fx * d, y: 0.3, z: p.z + fz * d }, 6, 0xff6a10, 6, { subir: 1, vida: 0.7, grav: 6 });
  }
}

// ---------- Raio caindo do céu ----------
export function raio(destino) {
  const pontos = [];
  let x = destino.x + (Math.random() - 0.5) * 3;
  let z = destino.z + (Math.random() - 0.5) * 3;
  for (let i = 0; i <= 10; i++) {
    const f = i / 10;
    pontos.push(new THREE.Vector3(
      x + (destino.x - x) * f + (i > 0 && i < 10 ? (Math.random() - 0.5) * 1.2 : 0),
      16 * (1 - f) + destino.y + 0.5,
      z + (destino.z - z) * f + (i > 0 && i < 10 ? (Math.random() - 0.5) * 1.2 : 0)
    ));
  }
  const geo = new THREE.BufferGeometry().setFromPoints(pontos);
  const mat = new THREE.LineBasicMaterial({ color: 0xc8e8ff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  const linha = new THREE.Line(geo, mat);
  jogo.cena.add(linha);
  temporarios.push({
    obj: linha, t: 0, dur: 0.25, geometria: geo,
    atualizar(f) { mat.opacity = Math.random() < 0.5 ? 1 - f : 0.3; }
  });
  particulas({ x: destino.x, y: destino.y + 0.6, z: destino.z }, 18, 0x9fd0ff, 7, { vida: 0.4 });
  ondaDeChoque(destino, 2.2, 0x7ab8ff, 0.35);
  flash(destino, 0x8ac8ff, 60);
}

// ---------- Aviso de área (ataque do chefe) ----------
export function marcador(p, raio, duracao) {
  const grupo = new THREE.Group();
  const anel = new THREE.Mesh(geoAnel, materialBrilho(0xff2010));
  anel.scale.setScalar(raio);
  const disco = new THREE.Mesh(new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2), materialBrilho(0xff2010));
  disco.material.opacity = 0.35;
  grupo.add(anel, disco);
  grupo.position.set(p.x, 0.09, p.z);
  jogo.cena.add(grupo);
  temporarios.push({
    obj: grupo, t: 0, dur: duracao, geometria: disco.geometry, materiais: [anel.material, disco.material],
    atualizar(f) {
      disco.scale.setScalar(raio * f);
      anel.material.opacity = 0.6 + Math.sin(f * 30) * 0.4;
    }
  });
  return grupo;
}

// ---------- "Fantasma" deixado pela esquiva ----------
export function fantasma(objeto, corHex) {
  const copia = objeto.clone(true);
  const mat = new THREE.MeshBasicMaterial({
    color: corHex, transparent: true, opacity: 0.45,
    blending: THREE.AdditiveBlending, depthWrite: false
  });
  copia.traverse((o) => {
    if (o.isMesh) {
      o.material = mat;
      o.castShadow = false;
    }
    if (o.isSprite || o.isPoints) o.visible = false;
  });
  jogo.cena.add(copia);
  temporarios.push({
    obj: copia, t: 0, dur: 0.35, materiais: [mat],
    atualizar(f) { mat.opacity = 0.45 * (1 - f); }
  });
}

// ---------- Rastro luminoso dos golpes ----------
// Guarda as últimas posições de dois pontos (base e ponta)
// e desenha uma "fita" entre elas.
export function criarRastro(corHex, n = 14) {
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(n * 2 * 3);
  const col = new Float32Array(n * 2 * 3);
  const indices = [];
  for (let i = 0; i < n - 1; i++) {
    const a = i * 2, b = i * 2 + 1, c = (i + 1) * 2, d = (i + 1) * 2 + 1;
    indices.push(a, b, c, b, d, c);
  }
  geo.setIndex(indices);
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const mat = new THREE.MeshBasicMaterial({
    vertexColors: true, transparent: true, depthWrite: false,
    blending: THREE.AdditiveBlending, side: THREE.DoubleSide
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.visible = false;
  jogo.cena.add(mesh);

  const historico = [];
  for (let i = 0; i < n; i++) historico.push({ b: new THREE.Vector3(), p: new THREE.Vector3() });
  const cor = new THREE.Color(corHex);

  return {
    mesh, cor, intensidade: 0,
    forca: 1, // brilho máximo do rastro
    // chamar todo quadro com a posição atual da base e da ponta
    atualizar(base, ponta, ativo, dt) {
      for (let i = n - 1; i > 0; i--) {
        historico[i].b.copy(historico[i - 1].b);
        historico[i].p.copy(historico[i - 1].p);
      }
      historico[0].b.copy(base);
      historico[0].p.copy(ponta);
      this.intensidade = ativo ? Math.min(1, this.intensidade + dt * 14) : Math.max(0, this.intensidade - dt * 5);
      mesh.visible = this.intensidade > 0.01;
      if (!mesh.visible) return;
      for (let i = 0; i < n; i++) {
        const h = historico[i];
        const f = (1 - i / (n - 1)) * this.intensidade * this.forca;
        pos.set([h.b.x, h.b.y, h.b.z, h.p.x, h.p.y, h.p.z], i * 6);
        col.set([cor.r * f * 0.25, cor.g * f * 0.25, cor.b * f * 0.25, cor.r * f, cor.g * f, cor.b * f], i * 6);
      }
      geo.attributes.position.needsUpdate = true;
      geo.attributes.color.needsUpdate = true;
    }
  };
}

export function removerRastro(r) {
  jogo.cena.remove(r.mesh);
  r.mesh.geometry.dispose();
  r.mesh.material.dispose();
}

// ---------- Atualiza tudo ----------
export function atualizarEfeitos(dt) {
  if (!sistema) return;
  atualizarParticulas(dt);
  luzFlash.intensity *= Math.exp(-dt * 7);
  for (let i = temporarios.length - 1; i >= 0; i--) {
    const e = temporarios[i];
    e.t += dt;
    const f = e.t / e.dur;
    if (f >= 1) {
      jogo.cena.remove(e.obj);
      if (e.geometria) e.geometria.dispose();
      if (e.materiais) e.materiais.forEach((m) => m.dispose());
      else if (e.obj.material) e.obj.material.dispose();
      temporarios.splice(i, 1);
    } else {
      e.atualizar(f);
    }
  }
}
