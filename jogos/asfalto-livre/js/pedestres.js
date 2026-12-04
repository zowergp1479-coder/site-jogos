// PEDESTRES: pessoas andando nas calçadas do centro da cidade
// Cada pessoa dá a volta no quarteirão. Se o carro chega perto, ela sai da frente.
import { CIDADE, QUADRA, alturaChao } from "./mundo.js";
import { cena, projetarSombra } from "./cena.js";

const B = window.BABYLON;
function cor(hex) { return B.Color3.FromHexString(hex); }

const AFASTA = 10.5;               // distância da calçada até o meio da rua
const LADO = QUADRA - AFASTA * 2;  // tamanho de cada lado da volta no quarteirão
const VOLTA = LADO * 4;
const PELES = ["#f1c9a5", "#e0ac85", "#c68642", "#8d5524", "#5c3a21", "#ffdbac"];
const ROUPAS = ["#e74c3c", "#3498db", "#f1c40f", "#2ecc71", "#9b59b6", "#ecf0f1", "#34495e", "#e67e22", "#1abc9c", "#c0392b"];
const CALCAS = ["#2c3e50", "#1f3a60", "#4a4a4a", "#6b5b45", "#222222", "#3d5a80"];

const pessoas = [];
let partes = null;

function sortear(lista) { return lista[Math.floor(Math.random() * lista.length)]; }

// ponto da volta no quarteirão (s vai de 0 até VOLTA)
function pontoDaVolta(p) {
  const s = ((p.s % VOLTA) + VOLTA) % VOLTA;
  const lado = Math.floor(s / LADO);
  const t = s - lado * LADO;
  const x0 = p.bx + AFASTA;
  const z0 = p.bz + AFASTA;
  // direção de cada lado: +x, +z, -x, -z
  const cantos = [[x0, z0], [x0 + LADO, z0], [x0 + LADO, z0 + LADO], [x0, z0 + LADO]];
  const dirs = [[1, 0], [0, 1], [-1, 0], [0, -1]];
  const c = cantos[lado];
  const d = dirs[lado];
  return { x: c[0] + d[0] * t, z: c[1] + d[1] * t, ang: Math.atan2(d[0] * p.sentido, d[1] * p.sentido) };
}

function malhaMovel(malha, quantas, cores) {
  const buffer = new Float32Array(quantas * 16);
  for (let i = 0; i < quantas; i++) B.Matrix.IdentityReadOnly.copyToArray(buffer, i * 16);
  malha.thinInstanceSetBuffer("matrix", buffer, 16, false);
  malha.thinInstanceSetBuffer("color", cores, 4, true);
  malha.alwaysSelectAsActiveMesh = true;
  malha.receiveShadows = true;
  return buffer;
}

function corLista(nomes, vezes) {
  const saida = new Float32Array(nomes.length * vezes * 4);
  nomes.forEach(function (n, i) {
    const k = cor(n);
    for (let j = 0; j < vezes; j++) saida.set([k.r, k.g, k.b, 1], (i * vezes + j) * 4);
  });
  return saida;
}

export function montarPedestres(quanto) {
  const porQuarteirao = quanto >= 1 ? 4 : 2;
  for (let bx = -CIDADE; bx < CIDADE; bx += QUADRA) {
    for (let bz = -CIDADE; bz < CIDADE; bz += QUADRA) {
      const n = porQuarteirao + Math.floor(Math.random() * 2);
      for (let k = 0; k < n; k++) {
        pessoas.push({
          bx: bx, bz: bz, s: Math.random() * VOLTA, sentido: Math.random() < 0.5 ? 1 : -1,
          vel: 1.1 + Math.random() * 0.6, passo: Math.random() * 6, altura: 0.9 + Math.random() * 0.2,
          dx: 0, dz: 0, pele: sortear(PELES), roupa: sortear(ROUPAS), calca: sortear(CALCAS)
        });
      }
    }
  }
  const n = pessoas.length;
  const mat = new B.PBRMaterial("matPedestre", cena);
  mat.albedoColor = new B.Color3(1, 1, 1);
  mat.metallic = 0;
  mat.roughness = 0.85;
  mat.maxSimultaneousLights = 4;
  function parte(nome, malha, locais, coresNomes) {
    malha.material = mat;
    return {
      malha: malha, locais: locais,
      buffer: malhaMovel(malha, n * locais.length, corLista(coresNomes, locais.length))
    };
  }
  const tronco = B.MeshBuilder.CreateBox("pedTronco", { width: 0.46, height: 0.62, depth: 0.26 }, cena);
  const cabeca = B.MeshBuilder.CreateSphere("pedCabeca", { diameter: 0.27, segments: 8 }, cena);
  const perna = B.MeshBuilder.CreateBox("pedPernas", { width: 0.17, height: 0.82, depth: 0.19 }, cena);
  const braco = B.MeshBuilder.CreateBox("pedBracos", { width: 0.12, height: 0.6, depth: 0.13 }, cena);
  partes = {
    tronco: parte("tronco", tronco, [B.Matrix.Translation(0, 1.16, 0)], pessoas.map(function (p) { return p.roupa; })),
    cabeca: parte("cabeca", cabeca, [B.Matrix.Translation(0, 1.63, 0)], pessoas.map(function (p) { return p.pele; })),
    perna: parte("perna", perna, [null, null], pessoas.map(function (p) { return p.calca; })),
    braco: parte("braco", braco, [null, null], pessoas.map(function (p) { return p.roupa; }))
  };
  projetarSombra(tronco);
  projetarSombra(perna);
}

const mundo = new B.Matrix();
const temp = new B.Matrix();
const balanco = new B.Matrix();
const giro = new B.Quaternion();
const escala = new B.Vector3();
const lugar = new B.Vector3();
const descer = { perna: B.Matrix.Translation(0, -0.41, 0), braco: B.Matrix.Translation(0, -0.28, 0) };
const juntas = {
  perna: [B.Matrix.Translation(-0.11, 0.85, 0), B.Matrix.Translation(0.11, 0.85, 0)],
  braco: [B.Matrix.Translation(-0.3, 1.43, 0), B.Matrix.Translation(0.3, 1.43, 0)]
};

// carro = carro do jogador (as pessoas desviam dele)
export function atualizarPedestres(dt, carro) {
  if (!partes) return;
  const rapido = carro && Math.hypot(carro.vx, carro.vz) > 2;
  pessoas.forEach(function (p, i) {
    p.s += p.vel * p.sentido * dt;
    p.passo += p.vel * dt * 4.2;
    const pt = pontoDaVolta(p);
    // desvia do carro: dá uns passos para longe dele
    if (rapido) {
      const ax = pt.x + p.dx - carro.x;
      const az = pt.z + p.dz - carro.z;
      const d = Math.hypot(ax, az);
      if (d < 4.5 && d > 0.01) {
        p.dx += ax / d * 6 * dt;
        p.dz += az / d * 6 * dt;
        const tam = Math.hypot(p.dx, p.dz);
        if (tam > 2.2) { p.dx *= 2.2 / tam; p.dz *= 2.2 / tam; }
      }
    }
    // depois volta para o caminho dela devagar
    p.dx *= Math.exp(-dt * 0.8);
    p.dz *= Math.exp(-dt * 0.8);
    const x = pt.x + p.dx;
    const z = pt.z + p.dz;
    lugar.set(x, alturaChao(x, z) + 0.3, z);
    escala.set(p.altura, p.altura, p.altura);
    B.Quaternion.RotationAxisToRef(B.Axis.Y, pt.ang, giro);
    B.Matrix.ComposeToRef(escala, giro, lugar, mundo);
    partes.tronco.locais[0].multiplyToRef(mundo, temp);
    temp.copyToArray(partes.tronco.buffer, i * 16);
    partes.cabeca.locais[0].multiplyToRef(mundo, temp);
    temp.copyToArray(partes.cabeca.buffer, i * 16);
    // pernas e braços balançam: um para frente e o outro para trás
    const ang = Math.sin(p.passo) * 0.5;
    ["perna", "braco"].forEach(function (nome) {
      for (let lado = 0; lado < 2; lado++) {
        const a = (lado === 0 ? ang : -ang) * (nome === "braco" ? -0.8 : 1);
        B.Matrix.RotationXToRef(a, balanco);
        descer[nome].multiplyToRef(balanco, temp);
        temp.multiplyToRef(juntas[nome][lado], balanco);
        balanco.multiplyToRef(mundo, temp);
        temp.copyToArray(partes[nome].buffer, (i * 2 + lado) * 16);
      }
    });
  });
  Object.keys(partes).forEach(function (k) { partes[k].malha.thinInstanceBufferUpdated("matrix"); });
}
