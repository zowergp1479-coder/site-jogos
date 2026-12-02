// =====================================================
// ARENA: pátio de templo vulcânico, feito só com código
// =====================================================
import * as THREE from 'three';
import { jogo } from './estado.js';

// Chão de pedras (desenhado num canvas)
function texturaPedra() {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const x = c.getContext('2d');
  x.fillStyle = '#140c0a';
  x.fillRect(0, 0, 512, 512);
  const t = 64;
  for (let i = 0; i < 8; i++) {
    for (let k = 0; k < 8; k++) {
      const v = 34 + Math.random() * 24;
      x.fillStyle = `rgb(${Math.round(v + 14)},${Math.round(v * 0.72)},${Math.round(v * 0.62)})`;
      const desloca = (k % 2) * 32;
      x.fillRect(i * t + 3 + desloca, k * t + 3, t - 6, t - 6);
      if (desloca) x.fillRect(i * t + 3 + desloca - 512, k * t + 3, t - 6, t - 6);
    }
  }
  // sujeira
  for (let i = 0; i < 1500; i++) {
    x.fillStyle = `rgba(0,0,0,${Math.random() * 0.25})`;
    x.fillRect(Math.random() * 512, Math.random() * 512, 2 + Math.random() * 3, 2 + Math.random() * 3);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 8);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

// Rachaduras de lava que brilham
function texturaRachaduras() {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const x = c.getContext('2d');
  x.fillStyle = '#000';
  x.fillRect(0, 0, 512, 512);
  x.strokeStyle = '#ff7a1a';
  x.shadowColor = '#ff3000';
  x.shadowBlur = 8;
  x.lineCap = 'round';
  for (let n = 0; n < 12; n++) {
    let px = Math.random() * 512;
    let py = Math.random() * 512;
    x.lineWidth = 1.5 + Math.random() * 2.5;
    x.beginPath();
    x.moveTo(px, py);
    const passos = 5 + Math.floor(Math.random() * 8);
    let ang = Math.random() * Math.PI * 2;
    for (let i = 0; i < passos; i++) {
      ang += (Math.random() - 0.5) * 1.4;
      px += Math.cos(ang) * (15 + Math.random() * 30);
      py += Math.sin(ang) * (15 + Math.random() * 30);
      x.lineTo(px, py);
    }
    x.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 8);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Redemoinho dentro dos portais
function texturaPortal() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(64, 64, 4, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,220,255,1)');
  g.addColorStop(0.3, 'rgba(200,40,255,0.9)');
  g.addColorStop(0.7, 'rgba(120,0,60,0.7)');
  g.addColorStop(1, 'rgba(60,0,20,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, 128, 128);
  x.strokeStyle = 'rgba(255,120,200,0.8)';
  x.lineWidth = 3;
  for (let b = 0; b < 4; b++) {
    x.beginPath();
    for (let i = 0; i < 60; i++) {
      const a = b * Math.PI / 2 + i * 0.12;
      const r = i * 1.0;
      const px = 64 + Math.cos(a) * r;
      const py = 64 + Math.sin(a) * r;
      if (i === 0) x.moveTo(px, py); else x.lineTo(px, py);
    }
    x.stroke();
  }
  return new THREE.CanvasTexture(c);
}

export function criarArena(cena) {
  cena.background = new THREE.Color(0x140303);
  cena.fog = new THREE.FogExp2(0x2a0806, 0.022);

  // ---------- Luzes ----------
  const hemi = new THREE.HemisphereLight(0xff9a70, 0x1a0505, 1.3);
  cena.add(hemi);

  const sol = new THREE.DirectionalLight(0xffa070, 2.2);
  sol.position.set(8, 18, 6);
  sol.castShadow = true;
  sol.shadow.mapSize.set(1024, 1024);
  sol.shadow.camera.left = -10;
  sol.shadow.camera.right = 10;
  sol.shadow.camera.top = 10;
  sol.shadow.camera.bottom = -10;
  sol.shadow.camera.near = 1;
  sol.shadow.camera.far = 50;
  sol.shadow.bias = -0.0008;
  cena.add(sol);
  cena.add(sol.target);

  const contraLuz = new THREE.DirectionalLight(0x6a70ff, 0.6);
  contraLuz.position.set(-10, 8, -12);
  cena.add(contraLuz);

  // ---------- Céu (esfera por dentro, com degradê) ----------
  const geoCeu = new THREE.SphereGeometry(90, 24, 12);
  const coresCeu = [];
  const posCeu = geoCeu.attributes.position;
  const alto = new THREE.Color(0x070102);
  const horizonte = new THREE.Color(0x6a1606);
  for (let i = 0; i < posCeu.count; i++) {
    const f = Math.max(0, Math.min(1, posCeu.getY(i) / 60));
    const c = horizonte.clone().lerp(alto, f);
    coresCeu.push(c.r, c.g, c.b);
  }
  geoCeu.setAttribute('color', new THREE.Float32BufferAttribute(coresCeu, 3));
  const ceu = new THREE.Mesh(geoCeu, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false }));
  cena.add(ceu);

  // ---------- Chão ----------
  const matChao = new THREE.MeshStandardMaterial({
    map: texturaPedra(),
    emissiveMap: texturaRachaduras(),
    emissive: 0xff5a10,
    emissiveIntensity: 1.2,
    roughness: 0.95
  });
  const chao = new THREE.Mesh(new THREE.CircleGeometry(34, 64), matChao);
  chao.rotation.x = -Math.PI / 2;
  chao.receiveShadow = true;
  cena.add(chao);

  // Círculo ritual no centro
  const matRuna = new THREE.MeshBasicMaterial({ color: 0xff2a10, transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false });
  const runas = new THREE.Group();
  const anel1 = new THREE.Mesh(new THREE.RingGeometry(6.4, 6.8, 64), matRuna);
  const anel2 = new THREE.Mesh(new THREE.RingGeometry(4.0, 4.15, 64), matRuna);
  runas.add(anel1, anel2);
  for (let i = 0; i < 12; i++) {
    const marca = new THREE.Mesh(new THREE.PlaneGeometry(0.35, 1.6), matRuna);
    const a = i / 12 * Math.PI * 2;
    marca.position.set(Math.cos(a) * 5.4, Math.sin(a) * 5.4, 0);
    marca.rotation.z = a;
    runas.add(marca);
  }
  runas.rotation.x = -Math.PI / 2;
  runas.position.y = 0.03;
  cena.add(runas);

  // ---------- Muralhas ----------
  const matMuro = new THREE.MeshStandardMaterial({ color: 0x2c201c, roughness: 0.95, flatShading: true });
  const R = 31;
  const N = 28;
  const larguraSeg = 2 * R * Math.sin(Math.PI / N) + 0.4;
  const geoMuro = new THREE.BoxGeometry(larguraSeg, 7, 2);
  const geoAmeia = new THREE.BoxGeometry(1.1, 1.1, 2.2);
  for (let i = 0; i < N; i++) {
    const a = i / N * Math.PI * 2;
    const muro = new THREE.Mesh(geoMuro, matMuro);
    muro.position.set(Math.sin(a) * R, 3.5, Math.cos(a) * R);
    muro.rotation.y = a;
    cena.add(muro);
    const ameia = new THREE.Mesh(geoAmeia, matMuro);
    ameia.position.set(Math.sin(a) * R, 7.5, Math.cos(a) * R);
    ameia.rotation.y = a;
    cena.add(ameia);
  }

  // ---------- Colunas com fogo ----------
  const matColuna = new THREE.MeshStandardMaterial({ color: 0x3a2a24, roughness: 0.9, flatShading: true });
  const matBraseiro = new THREE.MeshStandardMaterial({ color: 0x1a1210, metalness: 0.6, roughness: 0.5, flatShading: true });
  const matFogo1 = new THREE.MeshBasicMaterial({ color: 0xff5a10, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false });
  const matFogo2 = new THREE.MeshBasicMaterial({ color: 0xffd060, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false });
  const geoFogo = new THREE.ConeGeometry(0.55, 1.8, 8);
  const chamas = [];
  const luzes = [];
  jogo.colunas.length = 0;
  for (let i = 0; i < 8; i++) {
    const a = (i + 0.5) / 8 * Math.PI * 2;
    const x = Math.sin(a) * 21.5;
    const z = Math.cos(a) * 21.5;
    const coluna = new THREE.Group();
    coluna.position.set(x, 0, z);
    const base = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.7, 2.3), matColuna);
    base.position.y = 0.35;
    const corpo = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.95, 7, 8), matColuna);
    corpo.position.y = 4;
    corpo.castShadow = true;
    const topo = new THREE.Mesh(new THREE.BoxGeometry(2, 0.5, 2), matColuna);
    topo.position.y = 7.6;
    const braseiro = new THREE.Mesh(new THREE.CylinderGeometry(1, 0.55, 0.7, 8), matBraseiro);
    braseiro.position.y = 8.2;
    coluna.add(base, corpo, topo, braseiro);
    const fogo = new THREE.Group();
    fogo.position.y = 9.2;
    const f1 = new THREE.Mesh(geoFogo, matFogo1);
    const f2 = new THREE.Mesh(geoFogo, matFogo2);
    f2.scale.set(0.55, 0.7, 0.55);
    f2.position.y = -0.2;
    fogo.add(f1, f2);
    coluna.add(fogo);
    chamas.push(fogo);
    if (i % 2 === 0) {
      const luz = new THREE.PointLight(0xff7a30, 14, 22, 1.3);
      luz.position.set(0, 9.4, 0);
      coluna.add(luz);
      luzes.push(luz);
    }
    cena.add(coluna);
    jogo.colunas.push({ x, z, raio: 1.15 });
  }

  // ---------- Estandartes rasgados ----------
  const matPano = new THREE.MeshStandardMaterial({ color: 0x5a0c0c, roughness: 0.9, side: THREE.DoubleSide, flatShading: true });
  const matSimbolo = new THREE.MeshBasicMaterial({ color: 0xffa020, side: THREE.DoubleSide });
  const estandartes = [];
  for (let i = 0; i < 4; i++) {
    const a = (i + 0.5) / 4 * Math.PI * 2;
    const geo = new THREE.PlaneGeometry(2.2, 4.6, 6, 1);
    const p = geo.attributes.position;
    for (let k = 0; k < p.count; k++) {
      if (p.getY(k) < 0) p.setY(k, p.getY(k) + Math.random() * 1.4); // ponta rasgada
    }
    geo.translate(0, -2.3, 0);
    const pano = new THREE.Mesh(geo, matPano);
    const simbolo = new THREE.Mesh(new THREE.RingGeometry(0.4, 0.55, 3), matSimbolo);
    simbolo.position.set(0, -1.4, 0.02);
    pano.add(simbolo);
    pano.position.set(Math.sin(a) * 29.9, 6.6, Math.cos(a) * 29.9);
    pano.rotation.y = a + Math.PI;
    cena.add(pano);
    estandartes.push(pano);
  }

  // ---------- Portais (de onde os inimigos saem) ----------
  const matAroPortal = new THREE.MeshStandardMaterial({ color: 0x2a1020, emissive: 0x8a10c0, emissiveIntensity: 1.5, roughness: 0.5, flatShading: true });
  const matDentroPortal = new THREE.MeshBasicMaterial({ map: texturaPortal(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const portaisGiro = [];
  jogo.portais.length = 0;
  for (let i = 0; i < 4; i++) {
    const a = i / 4 * Math.PI * 2;
    const g = new THREE.Group();
    g.position.set(Math.sin(a) * 28.6, 2.2, Math.cos(a) * 28.6);
    g.rotation.y = a;
    const aro = new THREE.Mesh(new THREE.TorusGeometry(1.9, 0.18, 8, 32), matAroPortal);
    const dentro = new THREE.Mesh(new THREE.CircleGeometry(1.8, 32), matDentroPortal);
    g.add(aro, dentro);
    cena.add(g);
    portaisGiro.push(dentro);
    jogo.portais.push(new THREE.Vector3(Math.sin(a) * 25.5, 0, Math.cos(a) * 25.5));
  }

  // ---------- Brasas subindo no ar ----------
  const QTD_BRASAS = 260;
  const geoBrasas = new THREE.BufferGeometry();
  const posBrasas = new Float32Array(QTD_BRASAS * 3);
  const velBrasas = [];
  for (let i = 0; i < QTD_BRASAS; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = Math.random() * 30;
    posBrasas[i * 3] = Math.cos(a) * r;
    posBrasas[i * 3 + 1] = Math.random() * 14;
    posBrasas[i * 3 + 2] = Math.sin(a) * r;
    velBrasas.push(0.4 + Math.random() * 1.2);
  }
  geoBrasas.setAttribute('position', new THREE.BufferAttribute(posBrasas, 3));
  const brasas = new THREE.Points(geoBrasas, new THREE.PointsMaterial({ color: 0xff8a30, size: 0.09, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }));
  cena.add(brasas);

  // ---------- Animação da arena ----------
  function atualizar(dt, t, posJogador) {
    // sombra segue o jogador
    sol.position.set(posJogador.x + 8, 18, posJogador.z + 6);
    sol.target.position.set(posJogador.x, 0, posJogador.z);

    matChao.emissiveIntensity = 1.0 + Math.sin(t * 1.5) * 0.35;
    matRuna.opacity = 0.35 + Math.sin(t * 2.2) * 0.12;
    runas.rotation.z = t * 0.05;

    chamas.forEach((c, i) => {
      const s = 1 + Math.sin(t * 13 + i * 2) * 0.12 + Math.sin(t * 7.3 + i) * 0.08;
      c.scale.set(1, s, 1);
      c.rotation.y = t * 2 + i;
    });
    luzes.forEach((l, i) => { l.intensity = 13 + Math.sin(t * 15 + i * 3) * 3; });
    portaisGiro.forEach((p, i) => { p.rotation.z = t * (2 + i * 0.3); });
    estandartes.forEach((e, i) => { e.rotation.x = Math.sin(t * 1.4 + i) * 0.06; });

    for (let i = 0; i < QTD_BRASAS; i++) {
      posBrasas[i * 3 + 1] += velBrasas[i] * dt;
      posBrasas[i * 3] += Math.sin(t + i) * dt * 0.3;
      if (posBrasas[i * 3 + 1] > 14) posBrasas[i * 3 + 1] = 0;
    }
    geoBrasas.attributes.position.needsUpdate = true;
  }

  return { atualizar };
}
