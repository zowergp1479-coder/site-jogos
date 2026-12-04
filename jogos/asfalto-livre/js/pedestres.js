// PEDESTRES: pessoas andando nas calçadas do centro da cidade
// Cada pessoa dá a volta no quarteirão. Umas levam bolsa, sacolas de compras, mochila,
// pasta de trabalho ou passeiam com o cachorro; de vez em quando alguém para um pouco
// (olhando o celular ou uma vitrine). Se o carro chega perto, a pessoa sai da frente.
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
const SACOLAS = ["#ffffff", "#e74c3c", "#f4d03f", "#5dade2", "#a569bd", "#58d68d", "#c8a878"];
const BOLSAS = ["#5a3a22", "#1a1a1a", "#a0522d", "#c0392b", "#e8d8c0"];
const MOCHILAS = ["#2c3e50", "#c0392b", "#27ae60", "#8e44ad", "#f39c12"];
const CACHORROS = ["#c8a060", "#3a2a1a", "#f0ebe0", "#8a5a30", "#1a1a1a", "#d8b888"];

// o que cada pessoa leva (a soma das chances dá 1)
const ITENS = [
  { nome: "nada", chance: 0.33 },
  { nome: "bolsa", chance: 0.17 },
  { nome: "sacolas", chance: 0.16 },
  { nome: "mochila", chance: 0.12 },
  { nome: "pasta", chance: 0.1 },
  { nome: "cachorro", chance: 0.12 }
];

const pessoas = [];
let partes = null;

function sortear(lista) { return lista[Math.floor(Math.random() * lista.length)]; }

function sortearItem() {
  let r = Math.random();
  for (const it of ITENS) { if (r < it.chance) return it.nome; r -= it.chance; }
  return "nada";
}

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
  return { x: c[0] + d[0] * t, z: c[1] + d[1] * t, fx: d[0] * p.sentido, fz: d[1] * p.sentido, ang: Math.atan2(d[0] * p.sentido, d[1] * p.sentido) };
}

// malha com cópias que se mexem; "donos" diz de quem é cada cópia e "cores" a cor de cada uma
function parte(nome, malha, mat, donos, porDono, corDe) {
  malha.material = mat;
  const n = donos.length * porDono;
  const buffer = new Float32Array(Math.max(1, n) * 16);
  malha.thinInstanceSetBuffer("matrix", buffer, 16, false);
  const cores = new Float32Array(Math.max(1, n) * 4);
  donos.forEach(function (d, i) {
    for (let j = 0; j < porDono; j++) {
      const k = cor(corDe(d, j));
      cores.set([k.r, k.g, k.b, 1], (i * porDono + j) * 4);
    }
  });
  malha.thinInstanceSetBuffer("color", cores, 4, true);
  malha.alwaysSelectAsActiveMesh = true;
  malha.receiveShadows = true;
  if (n === 0) malha.setEnabled(false);
  return { malha: malha, buffer: buffer, donos: donos, porDono: porDono };
}

export function montarPedestres(quanto) {
  const porQuarteirao = quanto >= 1 ? 4 : 2;
  for (let bx = -CIDADE; bx < CIDADE; bx += QUADRA) {
    for (let bz = -CIDADE; bz < CIDADE; bz += QUADRA) {
      const n = porQuarteirao + Math.floor(Math.random() * 2);
      for (let k = 0; k < n; k++) {
        const item = sortearItem();
        pessoas.push({
          bx: bx, bz: bz, s: Math.random() * VOLTA, sentido: Math.random() < 0.5 ? 1 : -1,
          vel: 1.1 + Math.random() * 0.6, passo: Math.random() * 6, altura: 0.9 + Math.random() * 0.2,
          dx: 0, dz: 0, pausa: 0, item: item, duasSacolas: Math.random() < 0.5,
          pele: sortear(PELES), roupa: sortear(ROUPAS), calca: sortear(CALCAS),
          corItem: item === "sacolas" ? sortear(SACOLAS) : item === "bolsa" ? sortear(BOLSAS) :
            item === "mochila" ? sortear(MOCHILAS) : item === "pasta" ? "#2a1c14" : "#000000",
          corCachorro: sortear(CACHORROS), tamCachorro: 0.8 + Math.random() * 0.6, passoCachorro: 0
        });
      }
    }
  }
  const mat = new B.PBRMaterial("matPedestre", cena);
  mat.albedoColor = new B.Color3(1, 1, 1);
  mat.metallic = 0;
  mat.roughness = 0.85;
  mat.maxSimultaneousLights = 4;
  function com(nome) { return pessoas.filter(function (p) { return p.item === nome; }); }
  const caixa = function (nome, l, a, p) { return B.MeshBuilder.CreateBox(nome, { width: l, height: a, depth: p }, cena); };
  const caes = com("cachorro");
  partes = {
    tronco: parte("tronco", caixa("pedTronco", 0.46, 0.62, 0.26), mat, pessoas, 1, function (p) { return p.roupa; }),
    cabeca: parte("cabeca", B.MeshBuilder.CreateSphere("pedCabeca", { diameter: 0.27, segments: 8 }, cena), mat, pessoas, 1, function (p) { return p.pele; }),
    perna: parte("perna", caixa("pedPernas", 0.17, 0.82, 0.19), mat, pessoas, 2, function (p) { return p.calca; }),
    braco: parte("braco", caixa("pedBracos", 0.12, 0.6, 0.13), mat, pessoas, 2, function (p) { return p.roupa; }),
    // coisas que as pessoas levam
    bolsa: parte("bolsa", caixa("pedBolsas", 0.12, 0.28, 0.34), mat, com("bolsa"), 1, function (p) { return p.corItem; }),
    alca: parte("alca", caixa("pedAlcas", 0.04, 0.62, 0.04), mat, com("bolsa"), 1, function (p) { return p.corItem; }),
    sacola: parte("sacola", caixa("pedSacolas", 0.3, 0.36, 0.14), mat, com("sacolas"), 2, function (p) { return p.corItem; }),
    mochila: parte("mochila", caixa("pedMochilas", 0.38, 0.46, 0.18), mat, com("mochila"), 1, function (p) { return p.corItem; }),
    pasta: parte("pasta", caixa("pedPastas", 0.09, 0.3, 0.42), mat, com("pasta"), 1, function (p) { return p.corItem; }),
    // cachorros: corpo, cabeça, rabo, 4 patas e a coleira até a mão do dono
    caoCorpo: parte("caoCorpo", caixa("caoCorpos", 0.26, 0.26, 0.62), mat, caes, 1, function (p) { return p.corCachorro; }),
    caoCabeca: parte("caoCabeca", caixa("caoCabecas", 0.22, 0.22, 0.28), mat, caes, 1, function (p) { return p.corCachorro; }),
    caoRabo: parte("caoRabo", caixa("caoRabos", 0.06, 0.06, 0.26), mat, caes, 1, function (p) { return p.corCachorro; }),
    caoPata: parte("caoPata", caixa("caoPatas", 0.08, 0.3, 0.08), mat, caes, 4, function (p) { return p.corCachorro; }),
    coleira: parte("coleira", caixa("caoColeiras", 0.025, 0.025, 1), mat, caes, 1, function () { return "#d03030"; })
  };
  projetarSombra(partes.tronco.malha);
  projetarSombra(partes.perna.malha);
  projetarSombra(partes.caoCorpo.malha);
  // cada pessoa guarda o número dela dentro de cada lista de itens
  Object.keys(partes).forEach(function (k) {
    partes[k].donos.forEach(function (p, i) { p["n_" + k] = i; });
  });
}

const mundo = new B.Matrix();
const temp = new B.Matrix();
const temp2 = new B.Matrix();
const balanco = new B.Matrix();
const giro = new B.Quaternion();
const escala = new B.Vector3();
const lugar = new B.Vector3();
const descer = { perna: B.Matrix.Translation(0, -0.41, 0), braco: B.Matrix.Translation(0, -0.28, 0) };
const juntas = {
  perna: [B.Matrix.Translation(-0.11, 0.85, 0), B.Matrix.Translation(0.11, 0.85, 0)],
  braco: [B.Matrix.Translation(-0.3, 1.43, 0), B.Matrix.Translation(0.3, 1.43, 0)]
};
const naMao = { sacola: B.Matrix.Translation(0, -0.76, 0), pasta: B.Matrix.Translation(0, -0.72, 0.05) };
const fixos = {
  bolsa: B.Matrix.Translation(0.3, 0.98, 0),
  alca: B.Matrix.RotationZ(-0.35).multiply(B.Matrix.Translation(0.16, 1.2, 0)),
  mochila: B.Matrix.Translation(0, 1.18, -0.22)
};

function gravar(nome, p, j, matrizFinal) {
  const pt = partes[nome];
  matrizFinal.copyToArray(pt.buffer, (p["n_" + nome] * pt.porDono + j) * 16);
}

// peça presa no corpo (bolsa, mochila...)
function noCorpo(nome, p) {
  fixos[nome].multiplyToRef(mundo, temp);
  gravar(nome, p, 0, temp);
}

// peça que balança junto com o braço (lado 0 = esquerdo, 1 = direito)
function naMaoDe(nome, p, lado, ang) {
  B.Matrix.RotationXToRef(ang, balanco);
  naMao[nome].multiplyToRef(balanco, temp);
  temp.multiplyToRef(juntas.braco[lado], temp2);
  temp2.multiplyToRef(mundo, temp);
  gravar(nome, p, nome === "sacola" ? lado : 0, temp);
}

const caoMundo = new B.Matrix();
const peca = new B.Matrix();

// o cachorro anda do lado do dono, um pouco à frente, preso pela coleira
function desenharCachorro(p, x, z, pt) {
  const s = p.tamCachorro;
  // o lado do braço direito do desenho fica em (fz, -fx)
  const cx = x + pt.fx * 0.9 + pt.fz * 0.7;
  const cz = z + pt.fz * 0.9 - pt.fx * 0.7;
  const cy = alturaChao(cx, cz) + 0.3;
  lugar.set(cx, cy, cz);
  escala.set(s, s, s);
  B.Quaternion.RotationAxisToRef(B.Axis.Y, pt.ang, giro);
  B.Matrix.ComposeToRef(escala, giro, lugar, caoMundo);
  B.Matrix.TranslationToRef(0, 0.38, 0, peca);
  peca.multiplyToRef(caoMundo, temp);
  gravar("caoCorpo", p, 0, temp);
  B.Matrix.TranslationToRef(0, 0.56 + (p.pausa > 0 ? 0 : Math.sin(p.passoCachorro * 2) * 0.02), 0.38, peca);
  peca.multiplyToRef(caoMundo, temp);
  gravar("caoCabeca", p, 0, temp);
  // rabo abanando
  B.Matrix.RotationYToRef(Math.sin(performance.now() / 90) * 0.6, balanco);
  B.Matrix.TranslationToRef(0, 0, -0.13, peca);
  peca.multiplyToRef(balanco, temp2);
  B.Matrix.RotationXToRef(-0.7, balanco);
  temp2.multiplyToRef(balanco, peca);
  B.Matrix.TranslationToRef(0, 0.5, -0.3, balanco);
  peca.multiplyToRef(balanco, temp2);
  temp2.multiplyToRef(caoMundo, temp);
  gravar("caoRabo", p, 0, temp);
  const ang = Math.sin(p.passoCachorro) * 0.6;
  [[-0.09, 0.22, 0], [0.09, 0.22, 1], [-0.09, -0.22, 1], [0.09, -0.22, 0]].forEach(function (q, k) {
    B.Matrix.TranslationToRef(0, -0.14, 0, peca);
    B.Matrix.RotationXToRef(q[2] ? ang : -ang, balanco);
    peca.multiplyToRef(balanco, temp2);
    B.Matrix.TranslationToRef(q[0], 0.28, q[1], balanco);
    temp2.multiplyToRef(balanco, peca);
    peca.multiplyToRef(caoMundo, temp);
    gravar("caoPata", p, k, temp);
  });
  // coleira: da mão direita do dono até o pescoço do cachorro
  const ax = x + pt.fz * 0.32 * p.altura;
  const az = z - pt.fx * 0.32 * p.altura;
  const ay = alturaChao(x, z) + 0.3 + 0.85 * p.altura;
  const bx = cx + pt.fx * 0.3 * s;
  const bz = cz + pt.fz * 0.3 * s;
  const by = cy + 0.5 * s;
  linha(ax, ay, az, bx, by, bz);
  gravar("coleira", p, 0, temp);
}

// coloca a caixinha da coleira esticada entre dois pontos (resultado fica em temp)
function linha(ax, ay, az, bx, by, bz) {
  let zx = bx - ax;
  let zy = by - ay;
  let zz = bz - az;
  const L = Math.max(0.01, Math.hypot(zx, zy, zz));
  zx /= L; zy /= L; zz /= L;
  // eixo x = cima × z ; eixo y = z × x
  let xx = zz;
  let xy = 0;
  let xz = -zx;
  const lx = Math.max(0.0001, Math.hypot(xx, xz));
  xx /= lx; xz /= lx;
  const yx = zy * xz - zz * xy;
  const yy = zz * xx - zx * xz;
  const yz = zx * xy - zy * xx;
  B.Matrix.FromValuesToRef(
    xx, xy, xz, 0,
    yx, yy, yz, 0,
    zx * L, zy * L, zz * L, 0,
    (ax + bx) / 2, (ay + by) / 2, (az + bz) / 2, 1, temp);
}

// carro = carro do jogador (as pessoas desviam dele)
export function atualizarPedestres(dt, carro) {
  if (!partes) return;
  const rapido = carro && Math.hypot(carro.vx, carro.vz) > 2;
  pessoas.forEach(function (p, i) {
    // de vez em quando para um pouco (celular, vitrine, esperando alguém)
    if (p.pausa > 0) {
      p.pausa -= dt;
    } else {
      if (Math.random() < dt * 0.025) p.pausa = 2 + Math.random() * 5;
      p.s += p.vel * p.sentido * dt;
      p.passo += p.vel * dt * 4.2;
      p.passoCachorro += p.vel * dt * 7;
    }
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
        p.pausa = 0;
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
    B.Matrix.TranslationToRef(0, 1.16, 0, peca);
    peca.multiplyToRef(mundo, temp);
    temp.copyToArray(partes.tronco.buffer, i * 16);
    B.Matrix.TranslationToRef(0, 1.63, 0, peca);
    peca.multiplyToRef(mundo, temp);
    temp.copyToArray(partes.cabeca.buffer, i * 16);
    // pernas e braços balançam: um para frente e o outro para trás (parado, ficam retos)
    const ang = p.pausa > 0 ? 0 : Math.sin(p.passo) * 0.5;
    const segurando = p.item === "sacolas" || p.item === "pasta" || p.item === "cachorro";
    const angBraco = [-ang * 0.8, segurando ? -ang * 0.25 : ang * 0.8]; // braço com peso balança menos
    if (p.item === "sacolas" && p.duasSacolas) angBraco[0] = -ang * 0.25;
    ["perna", "braco"].forEach(function (nome) {
      for (let lado = 0; lado < 2; lado++) {
        const a = nome === "perna" ? (lado === 0 ? ang : -ang) : angBraco[lado];
        B.Matrix.RotationXToRef(a, balanco);
        descer[nome].multiplyToRef(balanco, temp);
        temp.multiplyToRef(juntas[nome][lado], balanco);
        balanco.multiplyToRef(mundo, temp);
        temp.copyToArray(partes[nome].buffer, (i * 2 + lado) * 16);
      }
    });
    if (p.item === "bolsa") { noCorpo("bolsa", p); noCorpo("alca", p); }
    if (p.item === "mochila") noCorpo("mochila", p);
    if (p.item === "pasta") naMaoDe("pasta", p, 1, angBraco[1]);
    if (p.item === "sacolas") {
      naMaoDe("sacola", p, 1, angBraco[1]);
      if (p.duasSacolas) naMaoDe("sacola", p, 0, angBraco[0]);
      else { B.Matrix.ScalingToRef(0, 0, 0, temp); gravar("sacola", p, 0, temp); }
    }
    if (p.item === "cachorro") desenharCachorro(p, x, z, pt);
  });
  Object.keys(partes).forEach(function (k) { partes[k].malha.thinInstanceBufferUpdated("matrix"); });
}
