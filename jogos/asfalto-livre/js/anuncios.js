// ANÚNCIOS DA CIDADE (estilo Shibuya / Akihabara, no Japão)
// telões animados nas fachadas, placas de neon verticais saindo das paredes,
// painéis nas paredes e outdoors em cima dos prédios. Todas as marcas são inventadas.
import { caixas, criarSorte, alturaChao, QUADRA } from "./mundo.js";
import { cena } from "./cena.js";

const B = window.BABYLON;

// propagandas inventadas: nome, frase, texto em japonês e cores
const PROPAGANDAS = [
  { nome: "SORA COLA", frase: "Refresca a alma!", jp: "ソーラ・コーラ", fundo: ["#d81e2c", "#8a0010"], texto: "#ffffff", destaque: "#ffe14d" },
  { nome: "NEKO RAMEN", frase: "Aberto 24 horas", jp: "ラーメン", fundo: ["#ff8a1f", "#b34a00"], texto: "#1a1a1a", destaque: "#ffffff" },
  { nome: "HIKARI 5G", frase: "Internet na velocidade da luz", jp: "ひかり", fundo: ["#1e6bff", "#0a1f66"], texto: "#ffffff", destaque: "#7ff3ff" },
  { nome: "PIXEL ARCADE", frase: "Fliperama no 3º andar", jp: "ゲームセンター", fundo: ["#6a1bb3", "#1c0640"], texto: "#ff7af5", destaque: "#7affc6" },
  { nome: "SAKURA CAFÉ", frase: "Café, chá e mochi", jp: "さくらカフェ", fundo: ["#ffb7d5", "#e0558f"], texto: "#5a1030", destaque: "#ffffff" },
  { nome: "TURBO FONE X", frase: "O celular mais rápido", jp: "ターボ", fundo: ["#101418", "#000000"], texto: "#38f0ff", destaque: "#ffffff" },
  { nome: "MUNDO SETUP", frase: "Jogos grátis no navegador", jp: "ゲーム", fundo: ["#b9a6f2", "#6b4fcf"], texto: "#ffe14d", destaque: "#ffffff" },
  { nome: "ASFALTO LIVRE", frase: "Copa Asfalto Livre: inscreva-se!", jp: "レース", fundo: ["#222831", "#0b0d10"], texto: "#ff9a1f", destaque: "#ffffff" }
];
// placas verticais de neon (como as das ruas de Tóquio)
const PLACAS = [
  { txt: "ラーメン", cor: "#ff3b3b", fundo: "#1a0505" },
  { txt: "カラオケ", cor: "#ff4df0", fundo: "#14031a" },
  { txt: "寿司", cor: "#ffd23b", fundo: "#1a1405" },
  { txt: "ゲーム", cor: "#3bf6ff", fundo: "#03161a" },
  { txt: "居酒屋", cor: "#ff8c2b", fundo: "#1a0c03" },
  { txt: "ホテル", cor: "#7dff5a", fundo: "#071a03" },
  { txt: "CAFÉ", cor: "#ffffff", fundo: "#3a1a10" },
  { txt: "薬", cor: "#5aa0ff", fundo: "#ffffff" }
];

const materiais = [];   // { mat, dia, noite }
const telas = [];       // texturas animadas dos telões
let relogio = 0;
let ultimoDesenho = 0;

function material(nome, tex, dia, noite) {
  const m = new B.PBRMaterial(nome, cena);
  m.albedoTexture = tex;
  m.emissiveTexture = tex;
  m.emissiveColor = new B.Color3(1, 1, 1);
  m.metallic = 0;
  m.roughness = 0.5;
  m.maxSimultaneousLights = 4;
  materiais.push({ mat: m, dia: dia, noite: noite });
  return m;
}

// retângulo de 1 x 1 virado para +z (a imagem fica certa olhando de frente)
function quadro(nome) {
  const malha = new B.Mesh(nome, cena);
  const pos = [-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0];
  let ind = [0, 1, 2, 0, 2, 3];
  let nor = [];
  B.VertexData.ComputeNormals(pos, ind, nor);
  if (nor[2] < 0) { ind = [0, 2, 1, 0, 3, 2]; nor = []; B.VertexData.ComputeNormals(pos, ind, nor); }
  const vd = new B.VertexData();
  vd.positions = pos;
  vd.indices = ind;
  vd.normals = nor;
  vd.uvs = [0, 0, 1, 0, 1, 1, 0, 1];
  vd.applyToMesh(malha);
  return malha;
}

function copias(malha, lista) {
  if (lista.length === 0) { malha.dispose(); return; }
  const buffer = new Float32Array(lista.length * 16);
  lista.forEach(function (o, i) {
    B.Matrix.Compose(new B.Vector3(o.l, o.a, o.p || 1), B.Quaternion.RotationAxis(B.Axis.Y, o.giro), new B.Vector3(o.x, o.y, o.z))
      .copyToArray(buffer, i * 16);
  });
  malha.thinInstanceSetBuffer("matrix", buffer, 16, true);
}

// ---------------- DESENHOS ----------------
function desenharPropaganda(g, l, a, ad, t) {
  const grad = g.createLinearGradient(0, 0, l, a);
  grad.addColorStop(0, ad.fundo[0]);
  grad.addColorStop(1, ad.fundo[1]);
  g.fillStyle = grad;
  g.fillRect(0, 0, l, a);
  // listras diagonais andando (só nos telões t muda)
  g.fillStyle = "rgba(255,255,255,0.07)";
  for (let x = -a + ((t * 60) % 60); x < l; x += 60) {
    g.beginPath();
    g.moveTo(x, a); g.lineTo(x + 30, a); g.lineTo(x + 30 + a, 0); g.lineTo(x + a, 0);
    g.fill();
  }
  // círculo de destaque (o "logo")
  g.fillStyle = ad.destaque;
  g.globalAlpha = 0.9;
  g.beginPath();
  g.arc(a * 0.42, a * 0.5, a * 0.3 * (1 + Math.sin(t * 3) * 0.04), 0, Math.PI * 2);
  g.fill();
  g.globalAlpha = 1;
  g.fillStyle = ad.fundo[1];
  g.font = "bold " + Math.round(a * 0.2) + "px sans-serif";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText(ad.jp.slice(0, 2), a * 0.42, a * 0.5);
  // nome e frase
  const x0 = a * 0.82;
  g.textAlign = "left";
  g.fillStyle = ad.texto;
  let tam = Math.round(a * 0.24);
  g.font = "900 " + tam + "px sans-serif";
  while (g.measureText(ad.nome).width > l - x0 - 16 && tam > 12) { tam -= 2; g.font = "900 " + tam + "px sans-serif"; }
  g.fillText(ad.nome, x0, a * 0.38);
  g.font = "bold " + Math.round(tam * 0.42) + "px sans-serif";
  g.fillStyle = ad.destaque;
  g.fillText(ad.frase, x0, a * 0.62);
  g.font = "bold " + Math.round(tam * 0.38) + "px sans-serif";
  g.fillStyle = ad.texto;
  g.fillText(ad.jp, x0, a * 0.82);
}

function desenharPlaca(g, l, a, placa) {
  g.fillStyle = placa.fundo;
  g.fillRect(0, 0, l, a);
  g.strokeStyle = placa.cor;
  g.lineWidth = 6;
  g.strokeRect(6, 6, l - 12, a - 12);
  g.fillStyle = placa.cor;
  g.textAlign = "center";
  g.textBaseline = "middle";
  // letras uma embaixo da outra
  const letras = Array.from(placa.txt);
  const passo = (a - 30) / letras.length;
  g.font = "900 " + Math.round(Math.min(l * 0.7, passo * 0.8)) + "px sans-serif";
  letras.forEach(function (c, i) { g.fillText(c, l / 2, 15 + passo * (i + 0.5)); });
}

// telão: troca de propaganda a cada 6 segundos, com uma faixa de notícias passando embaixo
function desenharTela(tela, t) {
  const g = tela.tex.getContext();
  const l = 512;
  const a = 288;
  const lista = tela.lista;
  const tempo = t + tela.atraso;
  const ad = PROPAGANDAS[lista[Math.floor(tempo / 6) % lista.length]];
  desenharPropaganda(g, l, a - 40, ad, tempo);
  // entrada da propaganda: a tela "acende" da esquerda para a direita
  const entrada = (tempo % 6) / 0.5;
  if (entrada < 1) {
    g.fillStyle = "#000000";
    g.fillRect(l * entrada, 0, l, a - 40);
  }
  g.fillStyle = "#000000";
  g.fillRect(0, a - 40, l, 40);
  g.fillStyle = "#ffe14d";
  g.font = "bold 24px sans-serif";
  g.textAlign = "left";
  g.textBaseline = "middle";
  const noticia = "ASFALTO NEWS ・ Copa Asfalto Livre começa hoje ・ Trânsito bom no centro ・ Neve na serra ao sul ・ ";
  const largura = g.measureText(noticia).width;
  const x = -((tempo * 90) % largura);
  g.fillText(noticia + noticia, x, a - 20);
  tela.tex.update();
}

// ---------------- MONTAGEM ----------------
export function montarAnuncios(quanto) {
  const sorte = criarSorte(31415);
  const predios = caixas.filter(function (c) { return c.tipo === "predio"; });
  const nos = { telao: [[], [], [], []], painel: PROPAGANDAS.map(function () { return []; }), placa: PLACAS.map(function () { return []; }) };
  const molduras = [];
  const pernas = [];
  for (const pr of predios) {
    if (sorte() > 0.75) continue;
    const chao = alturaChao(pr.x, pr.z);
    const topo = chao + pr.a;
    // fachada virada para a rua mais perto
    const ruaX = Math.round(pr.x / QUADRA) * QUADRA - pr.x;
    const ruaZ = Math.round(pr.z / QUADRA) * QUADRA - pr.z;
    const noX = Math.abs(ruaX) < Math.abs(ruaZ);
    const nx = noX ? Math.sign(ruaX) || 1 : 0;
    const nz = noX ? 0 : Math.sign(ruaZ) || 1;
    const meia = noX ? pr.l / 2 : pr.p / 2;    // distância do meio do prédio até a fachada
    const largura = noX ? pr.p : pr.l;          // largura da fachada
    const giro = Math.atan2(nx, nz);
    const tx = nz;                               // direção ao longo da fachada
    const tz = -nx;
    const fx = pr.x + nx * meia;
    const fz = pr.z + nz * meia;
    if (largura < 9) continue;
    let temTelao = false;
    // telão nos prédios altos
    if (pr.a > 38 && sorte() < 0.5) {
      const l = Math.min(largura * 0.8, 22);
      const a = Math.min(l * 0.56, pr.a * 0.4);
      const y = topo - a / 2 - 3;
      nos.telao[Math.floor(sorte() * 4)].push({ x: fx + nx * 0.45, y: y, z: fz + nz * 0.45, l: l, a: a, giro: giro });
      molduras.push({ x: fx + nx * 0.2, y: y, z: fz + nz * 0.2, l: l + 0.8, a: a + 0.8, p: 0.4, giro: giro });
      temTelao = true;
    }
    // painel com propaganda na parede
    if (!temTelao && sorte() < 0.55) {
      const l = Math.min(largura * 0.7, 14);
      const a = l * 0.5;
      const alto = topo - a / 2 - 2;
      if (alto > chao + 7) {
        const y = chao + 7 + sorte() * (alto - chao - 7);
        nos.painel[Math.floor(sorte() * PROPAGANDAS.length)].push({ x: fx + nx * 0.12, y: y, z: fz + nz * 0.12, l: l, a: a, giro: giro });
      }
    }
    // placas verticais saindo da parede (dos dois lados dá para ler)
    const nPlacas = sorte() < 0.75 ? 1 + Math.floor(sorte() * 2) : 0;
    for (let k = 0; k < nPlacas; k++) {
      const ao = (k === 0 ? -1 : 1) * largura * (0.3 + sorte() * 0.12);
      const a = Math.min(9, Math.max(4, pr.a * 0.35));
      const y = chao + 5 + a / 2 + sorte() * Math.max(0, Math.min(10, pr.a - a - 8));
      if (y + a / 2 > topo - 1) continue;
      const qual = Math.floor(sorte() * PLACAS.length);
      const px = fx + tx * ao + nx * 1.1;
      const pz = fz + tz * ao + nz * 1.1;
      const giroLado = Math.atan2(tx, tz);
      nos.placa[qual].push({ x: px + tx * 0.04, y: y, z: pz + tz * 0.04, l: 1.8, a: a, giro: giroLado });
      nos.placa[qual].push({ x: px - tx * 0.04, y: y, z: pz - tz * 0.04, l: 1.8, a: a, giro: giroLado + Math.PI });
      molduras.push({ x: px, y: y, z: pz, l: 1.9, a: a + 0.2, p: 0.06, giro: giroLado });
    }
    // outdoor em cima do prédio
    if (pr.a < 70 && sorte() < 0.3) {
      const l = Math.min(largura * 0.8, 16);
      const a = l * 0.45;
      const ox = pr.x + nx * (meia - 2);
      const oz = pr.z + nz * (meia - 2);
      const y = topo + 2 + a / 2;
      nos.painel[Math.floor(sorte() * PROPAGANDAS.length)].push({ x: ox + nx * 0.2, y: y, z: oz + nz * 0.2, l: l, a: a, giro: giro });
      molduras.push({ x: ox, y: y, z: oz, l: l + 0.6, a: a + 0.6, p: 0.3, giro: giro });
      for (const lado of [-0.35, 0.35]) {
        pernas.push({ x: ox + tx * l * lado - nx * 0.3, y: topo + 1, z: oz + tz * l * lado - nz * 0.3, l: 0.35, a: 2.2, p: 0.35, giro: giro });
      }
    }
  }

  // telões animados (4 canais, cada um com sua sequência de propagandas)
  nos.telao.forEach(function (lista, k) {
    const tex = new B.DynamicTexture("telao" + k, { width: 512, height: 288 }, cena, true);
    const tela = { tex: tex, lista: [k, (k + 4) % 8, (k + 2) % 8, (k + 6) % 8], atraso: k * 1.7 };
    telas.push(tela);
    desenharTela(tela, 0);
    const malha = quadro("teloes" + k);
    malha.material = material("matTelao" + k, tex, 1.1, 1.8);
    copias(malha, lista);
  });
  // painéis e outdoors (desenho fixo)
  nos.painel.forEach(function (lista, k) {
    const tex = new B.DynamicTexture("painel" + k, { width: 512, height: 256 }, cena, true);
    desenharPropaganda(tex.getContext(), 512, 256, PROPAGANDAS[k], 0);
    tex.update();
    const malha = quadro("paineis" + k);
    malha.material = material("matPainel" + k, tex, 0.25, 1.1);
    copias(malha, lista);
  });
  // placas de neon
  nos.placa.forEach(function (lista, k) {
    const tex = new B.DynamicTexture("placa" + k, { width: 96, height: 448 }, cena, true);
    desenharPlaca(tex.getContext(), 96, 448, PLACAS[k]);
    tex.update();
    const malha = quadro("placas" + k);
    malha.material = material("matPlaca" + k, tex, 0.35, 2.2);
    copias(malha, lista);
  });
  // molduras escuras e pernas dos outdoors
  const metal = new B.PBRMaterial("matMolduraAnuncio", cena);
  metal.albedoColor = B.Color3.FromHexString("#1c1e22");
  metal.metallic = 0.6;
  metal.roughness = 0.4;
  const moldura = B.MeshBuilder.CreateBox("moldurasAnuncio", { size: 1 }, cena);
  moldura.material = metal;
  copias(moldura, molduras);
  const perna = B.MeshBuilder.CreateBox("pernasOutdoor", { size: 1 }, cena);
  perna.material = metal;
  copias(perna, pernas);
  if (quanto < 1) telas.forEach(function (t) { t.devagar = true; });
}

export function atualizarAnuncios(dt, noite) {
  relogio += dt;
  // os telões são redesenhados 12 vezes por segundo (6 no gráfico baixo)
  const intervalo = telas.length && telas[0].devagar ? 1 / 6 : 1 / 12;
  if (relogio - ultimoDesenho > intervalo) {
    ultimoDesenho = relogio;
    telas.forEach(function (t) { desenharTela(t, relogio); });
  }
  for (const m of materiais) m.mat.emissiveIntensity = noite ? m.noite : m.dia;
}
