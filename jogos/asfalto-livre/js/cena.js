// CENA 3D com Babylon.js: chão, estradas, prédios, natureza, céu, dia/noite e qualidade gráfica
// O Babylon vem do CDN e fica na variável global BABYLON.
import {
  estradas, caixas, circulos, enfeites, regiao, LIMITE, CIDADE, caminhos, rio, LARGURA_RIO, pontes,
  distanciaRio, alturaChao, alturaTerreno, fatorNeve
} from "./mundo.js";

const B = window.BABYLON;
export let cena = null;
export let camera = null;
export let brilho = null;      // GlowLayer: faz as luzes e neons brilharem
let sol = null;
let ceuLuz = null;
let sombras = null;
let materialCeu = null;
let sonda = null;
let qualidadeAtual = "media";
const materiaisJanela = [];
let materialLampada = null;
export let ehNoite = false;

// ---------------- QUALIDADE ----------------
// alta: sombras em cascata e sombreamento nos cantos
// media: sombra só perto do carro e brilho nas luzes
// baixa: sem sombras e sem efeitos, resolução menor (para celular)
export const QUALIDADES = {
  alta: { escala: 1, sombra: "cascata", ssao: true, brilho: true, natureza: 1, msaa: 4, neblina: 950, chao: 400 },
  media: { escala: 1, sombra: "simples", ssao: false, brilho: true, natureza: 1, msaa: 1, neblina: 750, chao: 400 },
  baixa: { escala: 1.6, sombra: "nenhuma", ssao: false, brilho: false, natureza: 0.45, msaa: 1, neblina: 520, chao: 250 }
};

export function qualidadeSugerida() {
  const celular = document.documentElement.classList.contains("aparelho-celular");
  const tablet = document.documentElement.classList.contains("aparelho-tablet");
  if (celular) return "baixa";
  if (tablet) return "media";
  return "alta";
}

function cor(hex) { return B.Color3.FromHexString(hex); }

function pbr(nome, props) {
  const m = new B.PBRMaterial(nome, cena);
  m.metallic = 0;
  m.roughness = 0.85;
  m.maxSimultaneousLights = 4;
  Object.assign(m, props);
  return m;
}

// textura desenhada com canvas
function textura(nome, l, a, desenho) {
  const t = new B.DynamicTexture(nome, { width: l, height: a }, cena, true);
  desenho(t.getContext(), l, a);
  t.update();
  t.anisotropicFilteringLevel = 8;
  return t;
}

// matriz de posição, giro e tamanho para as "thin instances" (muitas cópias de um objeto num só desenho)
function matriz(x, y, z, giro, sx, sy, sz) {
  return B.Matrix.Compose(new B.Vector3(sx, sy === undefined ? sx : sy, sz === undefined ? sx : sz),
    B.Quaternion.RotationAxis(B.Axis.Y, giro || 0), new B.Vector3(x, y, z));
}

function copias(malha, lista, ajuste, recebeSombra) {
  if (lista.length === 0) { malha.dispose(); return null; }
  const buffer = new Float32Array(lista.length * 16);
  lista.forEach(function (o, i) { ajuste(o, i).copyToArray(buffer, i * 16); });
  malha.thinInstanceSetBuffer("matrix", buffer, 16, true);
  malha.receiveShadows = recebeSombra !== false;
  malha.alwaysSelectAsActiveMesh = false;
  return malha;
}

// ---------------- MONTAGEM DA CENA ----------------
export function montarCena(engine, qualidade) {
  qualidadeAtual = qualidade;
  const Q = QUALIDADES[qualidade];
  engine.setHardwareScalingLevel(Q.escala / Math.min(window.devicePixelRatio || 1, 2));
  cena = new B.Scene(engine);
  cena.useRightHandedSystem = true;   // mesmo sentido de giro da nossa física
  cena.clearColor = new B.Color4(0.55, 0.75, 0.95, 1);
  cena.ambientColor = new B.Color3(0.3, 0.3, 0.3);
  cena.fogMode = B.Scene.FOGMODE_LINEAR;
  cena.fogStart = 120;
  cena.fogEnd = Q.neblina;
  cena.skipPointerMovePicking = true;
  cena.imageProcessingConfiguration.toneMappingEnabled = true;
  cena.imageProcessingConfiguration.toneMappingType = B.ImageProcessingConfiguration.TONEMAPPING_ACES;
  cena.imageProcessingConfiguration.contrast = 1.15;
  cena.imageProcessingConfiguration.vignetteEnabled = true;
  cena.imageProcessingConfiguration.vignetteWeight = 1.2;

  camera = new B.UniversalCamera("camera", new B.Vector3(0, 5, -10), cena);
  camera.minZ = 0.3;
  camera.maxZ = 2500;
  camera.fov = 1.1;
  camera.inputs.clear();

  // ---------- luzes ----------
  sol = new B.DirectionalLight("sol", new B.Vector3(-0.5, -1, -0.4), cena);
  sol.position = new B.Vector3(200, 300, 200);
  ceuLuz = new B.HemisphericLight("ceuLuz", new B.Vector3(0, 1, 0), cena);
  ceuLuz.groundColor = cor("#6a5a40");
  if (Q.sombra === "cascata") {
    sombras = new B.CascadedShadowGenerator(2048, sol);
    sombras.numCascades = 3;
    sombras.lambda = 0.85;
    sombras.shadowMaxZ = 320;
    sombras.stabilizeCascades = true;
    sombras.filteringQuality = B.ShadowGenerator.QUALITY_MEDIUM;
    sombras.usePercentageCloserFiltering = true;
    sombras.bias = 0.002;
    sombras.normalBias = 0.02;
  } else if (Q.sombra === "simples") {
    sombras = new B.ShadowGenerator(2048, sol);
    sombras.usePercentageCloserFiltering = true;
    sombras.bias = 0.0008;
    sombras.normalBias = 0.02;
    sol.autoUpdateExtends = false;
    sol.orthoLeft = -70; sol.orthoRight = 70; sol.orthoTop = 70; sol.orthoBottom = -70;
    sol.shadowMinZ = 1; sol.shadowMaxZ = 600;
  } else {
    sombras = null;
  }

  montarChao(Q.chao);
  montarEstradas();
  montarRio();
  montarPontes();
  montarPredios();
  montarCasas();
  montarCasaroes();
  montarIndustrial();
  montarNatureza(Q.natureza);
  montarSelva(Q.natureza);
  montarPostes();
  montarMontanhas();
  montarCeu();
  montarEfeitosDeTela(Q);
  return cena;
}

export function projetarSombra(malha) {
  if (!sombras) return;
  sombras.addShadowCaster(malha, true);
}

function montarChao(divisoes) {
  const tex = textura("texChao", 1024, 1024, function (g, l, a) {
    const img = g.createImageData(l, a);
    for (let py = 0; py < a; py++) {
      for (let px = 0; px < l; px++) {
        const x = px / l * 2000 - 1000;
        const z = 1000 - py / a * 2000; // topo da imagem = z positivo (jeito do Babylon)
        const r = regiao(x, z);
        let c;
        const margem = distanciaRio(x, z);
        if (margem < 8) c = margem < 0 ? [70, 66, 52] : [122, 104, 72]; // barranco do rio
        else if (r === "cidade") c = [150, 150, 146];
        else if (r === "favela") c = [150, 100, 72];
        else if (r === "bairro") c = [112, 168, 80];
        else if (r === "industrial") c = [130, 128, 122];
        else if (r === "mirante") c = [104, 150, 70];
        else if (r === "vila") c = [168, 150, 118];
        else if (r === "selva") c = [52, 98, 40];
        else if (r === "deserto") c = [222, 188, 128];
        else if (r === "neve") c = [236, 240, 246];
        else c = [96, 150, 62];
        // transição para a neve: manchas brancas que vão aumentando
        const fn = fatorNeve(x, z);
        if (fn > 0 && margem >= 8 && (r === "campo" || r === "neve")) {
          const mancha = (Math.sin(x * 0.045 + z * 0.02) + Math.sin(z * 0.06 - x * 0.025)) * 0.18;
          let t = Math.max(0, Math.min(1, fn * 1.5 - 0.15 + mancha));
          t = t * t * (3 - 2 * t);
          c = [96 + (236 - 96) * t, 150 + (240 - 150) * t, 62 + (246 - 62) * t];
        }
        const ruido = 0.9 + Math.random() * 0.14;
        const p = (py * l + px) * 4;
        img.data[p] = c[0] * ruido;
        img.data[p + 1] = c[1] * ruido;
        img.data[p + 2] = c[2] * ruido;
        img.data[p + 3] = 255;
      }
    }
    g.putImageData(img, 0, 0);
  });
  // textura de detalhe repetida por cima (grão do chão)
  const detalhe = textura("texDetalhe", 256, 256, function (g, l, a) {
    g.fillStyle = "#808080"; g.fillRect(0, 0, l, a);
    for (let i = 0; i < 5000; i++) {
      const v = 100 + Math.random() * 60;
      g.fillStyle = "rgb(" + v + "," + v + "," + v + ")";
      g.fillRect(Math.random() * l, Math.random() * a, 2, 2);
    }
  });
  detalhe.uScale = 300;
  detalhe.vScale = 300;
  const chao = B.MeshBuilder.CreateGround("chao", { width: 2000, height: 2000, subdivisions: divisoes, updatable: true }, cena);
  // abaixa o chão onde passa o rio
  const pos = chao.getVerticesData(B.VertexBuffer.PositionKind);
  for (let i = 0; i < pos.length; i += 3) pos[i + 1] = alturaChao(pos[i], pos[i + 2]);
  chao.updateVerticesData(B.VertexBuffer.PositionKind, pos);
  const normais = [];
  B.VertexData.ComputeNormals(pos, chao.getIndices(), normais);
  chao.updateVerticesData(B.VertexBuffer.NormalKind, normais);
  const mat = pbr("matChao", { albedoTexture: tex, roughness: 1 });
  mat.detailMap.texture = detalhe;
  mat.detailMap.isEnabled = true;
  mat.detailMap.diffuseBlendLevel = 0.35;
  chao.material = mat;
  chao.receiveShadows = true;
  chao.freezeWorldMatrix();
  // chão de fora do mundo (até o horizonte)
  const fora = B.MeshBuilder.CreateGround("fora", { width: 8000, height: 8000 }, cena);
  fora.position.y = -0.2;
  fora.material = pbr("matFora", { albedoColor: cor("#556a40"), roughness: 1 });
  fora.freezeWorldMatrix();
}

function montarEstradas() {
  function texEstrada(tipo) {
    return textura("estrada-" + tipo, 128, 256, function (g, l, a) {
      const fundo = { rodovia: "#38383c", beco: "#3a3836", terra: "#8a6a44" };
      g.fillStyle = fundo[tipo] || "#44444a";
      g.fillRect(0, 0, l, a);
      if (tipo === "terra" || tipo === "beco") {
        // terra: marcas de pneu / beco: manchas e remendos, sem faixa pintada
        for (let i = 0; i < 2500; i++) {
          g.fillStyle = Math.random() < 0.5 ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.14)";
          g.fillRect(Math.random() * l, Math.random() * a, 3, 3);
        }
        g.fillStyle = "rgba(0,0,0,0.18)";
        if (tipo === "terra") { g.fillRect(l * 0.22, 0, 14, a); g.fillRect(l * 0.68, 0, 14, a); }
        else for (let i = 0; i < 6; i++) g.fillRect(Math.random() * l, Math.random() * a, 20 + Math.random() * 30, 12 + Math.random() * 30);
        return;
      }
      for (let i = 0; i < 1500; i++) {
        g.fillStyle = Math.random() < 0.5 ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.1)";
        g.fillRect(Math.random() * l, Math.random() * a, 2, 2);
      }
      g.fillStyle = "#e8e8e8";
      g.fillRect(4, 0, 4, a);
      g.fillRect(l - 8, 0, 4, a);
      g.fillStyle = tipo === "rua" ? "#f0f0f0" : "#f0c020";
      if (tipo === "rodovia") {
        g.fillRect(l / 2 - 6, 0, 4, a);
        g.fillRect(l / 2 + 2, 0, 4, a);
      } else {
        g.fillRect(l / 2 - 2, 0, 4, a / 2);
      }
    });
  }
  const materiais = {};
  ["rua", "avenida", "rodovia", "beco", "terra"].forEach(function (tipo) {
    materiais[tipo] = pbr("matEstrada-" + tipo, { albedoTexture: texEstrada(tipo), roughness: 0.7, metallic: 0 });
  });
  // cada estrada vira uma faixa que acompanha os morros; no fim as faixas do mesmo tipo
  // são juntadas numa malha só (fica bem mais leve para desenhar)
  const porTipo = {};
  function guardar(tipo, malha) {
    if (!porTipo[tipo]) porTipo[tipo] = [];
    porTipo[tipo].push(malha);
  }
  estradas.forEach(function (e, i) {
    if (e.curva) return; // as estradas com curva são desenhadas inteiras logo abaixo
    const dx = e.b[0] - e.a[0];
    const dz = e.b[1] - e.a[1];
    const comp = Math.hypot(dx, dz);
    const sobra = e.tipo === "rodovia" ? 0.75 : 0; // os pedaços da rodovia se encostam
    const pontos = [];
    const n = Math.max(1, Math.round(comp / 5));
    for (let k = 0; k <= n; k++) {
      const d = -sobra + (comp + 2 * sobra) * k / n;
      pontos.push([e.a[0] + dx * d / comp, e.a[1] + dz * d / comp]);
    }
    let y = 0.06;
    if (e.tipo === "rua") y = Math.abs(dx) > Math.abs(dz) ? 0.075 : 0.06;
    if (e.tipo === "avenida") y = 0.09;
    if (e.tipo === "rodovia") y = 0.1 + (i % 2) * 0.006;
    if (e.tipo === "beco") y = 0.33; // fica por cima da calçada da quadra
    guardar(e.tipo, faixa("estrada" + i, pontos, e.largura, y, e.largura * 2, true));
  });
  // estradas com curva: uma faixa contínua que segue os pontos
  caminhos.forEach(function (c, i) {
    const y = c.tipo === "rua" ? 0.08 : 0.07;
    guardar(c.tipo, faixa("curva" + i, c.pontos, c.largura, y, c.largura * 2, true));
  });
  Object.keys(porTipo).forEach(function (tipo) {
    const m = B.Mesh.MergeMeshes(porTipo[tipo], true, true);
    m.name = "estradas-" + tipo;
    m.material = materiais[tipo];
    m.receiveShadows = true;
    m.freezeWorldMatrix();
  });
}

// faixa que segue uma lista de pontos (estrada com curva ou rio)
// noTerreno = true: cada ponto sobe junto com o morro
function faixa(nome, pontos, largura, y, repeticao, noTerreno) {
  const esquerda = [];
  const direita = [];
  const uvsEsq = [];
  const uvsDir = [];
  let andado = 0;
  for (let i = 0; i < pontos.length; i++) {
    const antes = pontos[Math.max(0, i - 1)];
    const depois = pontos[Math.min(pontos.length - 1, i + 1)];
    const dx = depois[0] - antes[0];
    const dz = depois[1] - antes[1];
    const comp = Math.hypot(dx, dz);
    const nx = -dz / comp * largura / 2;
    const nz = dx / comp * largura / 2;
    if (i > 0) andado += Math.hypot(pontos[i][0] - pontos[i - 1][0], pontos[i][1] - pontos[i - 1][1]);
    const ex = pontos[i][0] + nx;
    const ez = pontos[i][1] + nz;
    const dx2 = pontos[i][0] - nx;
    const dz2 = pontos[i][1] - nz;
    esquerda.push(new B.Vector3(ex, y + (noTerreno ? alturaTerreno(ex, ez) : 0), ez));
    direita.push(new B.Vector3(dx2, y + (noTerreno ? alturaTerreno(dx2, dz2) : 0), dz2));
    uvsEsq.push(new B.Vector2(0, andado / repeticao));
    uvsDir.push(new B.Vector2(1, andado / repeticao));
  }
  return B.MeshBuilder.CreateRibbon(nome, {
    pathArray: [esquerda, direita], uvs: uvsEsq.concat(uvsDir), sideOrientation: B.Mesh.DOUBLESIDE
  }, cena);
}

function montarRio() {
  const agua = faixa("rio", rio, LARGURA_RIO + 12, -1.2, 40);
  agua.material = pbr("matAgua", {
    albedoColor: cor("#1e5262"), metallic: 0, roughness: 0.06, alpha: 0.86
  });
  agua.freezeWorldMatrix();
}

function montarPontes() {
  const concreto = pbr("matPonte", { albedoColor: cor("#a8a49c"), roughness: 0.8 });
  const lista = pontes.map(function (p) {
    const dx = p.b[0] - p.a[0];
    const dz = p.b[1] - p.a[1];
    return { x: (p.a[0] + p.b[0]) / 2, z: (p.a[1] + p.b[1]) / 2, comp: Math.hypot(dx, dz), ang: Math.atan2(dx, dz), largura: p.largura };
  });
  // piso da ponte (a estrada passa por cima dele)
  const piso = B.MeshBuilder.CreateBox("pisoPonte", { size: 1 }, cena);
  piso.material = concreto;
  copias(piso, lista, function (p) { return matriz(p.x, -0.68 + alturaTerreno(p.x, p.z), p.z, p.ang, p.largura + 1.6, 1.4, p.comp); });
  projetarSombra(piso);
  // muretas dos dois lados
  const muretas = [];
  lista.forEach(function (p) {
    const nx = Math.cos(p.ang);
    const nz = -Math.sin(p.ang);
    [-1, 1].forEach(function (lado) {
      const off = lado * (p.largura / 2 + 0.5);
      muretas.push({ x: p.x + nx * off, z: p.z + nz * off, comp: p.comp, ang: p.ang });
    });
  });
  const mureta = B.MeshBuilder.CreateBox("muretas", { size: 1 }, cena);
  mureta.material = concreto;
  copias(mureta, muretas, function (m) { return matriz(m.x, 0.5 + alturaTerreno(m.x, m.z), m.z, m.ang, 0.4, 1, m.comp); });
  projetarSombra(mureta);
  // pilares dentro da água
  const pilares = [];
  pontes.forEach(function (p) {
    const dx = p.b[0] - p.a[0];
    const dz = p.b[1] - p.a[1];
    const comp = Math.hypot(dx, dz);
    for (let d = 6; d < comp - 4; d += 12) {
      const x = p.a[0] + dx * d / comp;
      const z = p.a[1] + dz * d / comp;
      if (distanciaRio(x, z) < 2) pilares.push({ x: x, z: z });
    }
  });
  const pilar = B.MeshBuilder.CreateCylinder("pilares", { height: 4.5, diameter: 1.8, tessellation: 10 }, cena);
  pilar.material = concreto;
  copias(pilar, pilares, function (p) { return matriz(p.x, -3.2, p.z, 0, 1); });
}

function montarPredios() {
  function janelas(nome, colunas, linhas, acesas) {
    let semente = colunas * 31 + linhas;
    function sorte() { semente = (semente * 16807) % 2147483647; return semente / 2147483647; }
    return textura(nome, 128, 256, function (g, l, a) {
      g.fillStyle = acesas ? "#000000" : "#d8d4cc";
      g.fillRect(0, 0, l, a);
      const jl = l / colunas;
      const ja = a / linhas;
      for (let j = 0; j < linhas; j++) {
        for (let i = 0; i < colunas; i++) {
          const r = sorte();
          if (acesas) g.fillStyle = r < 0.55 ? (r < 0.15 ? "#a0d0ff" : "#ffd890") : "#000000";
          else g.fillStyle = r < 0.5 ? "#55667e" : "#36425a";
          g.fillRect(i * jl + jl * 0.18, j * ja + ja * 0.22, jl * 0.64, ja * 0.52);
        }
      }
    });
  }
  const CORES = ["#d8cfc0", "#a8b8c8", "#c08070", "#e0d8b0", "#8890a0", "#b0a898"];
  const grupos = [
    { filtro: function (c) { return c.a < 30; }, col: 4, lin: 4 },
    { filtro: function (c) { return c.a >= 30 && c.a < 60; }, col: 5, lin: 10 },
    { filtro: function (c) { return c.a >= 60; }, col: 6, lin: 18 }
  ];
  grupos.forEach(function (gr, gi) {
    const tex = janelas("jan" + gi, gr.col, gr.lin, false);
    const luz = janelas("janLuz" + gi, gr.col, gr.lin, true);
    CORES.forEach(function (c, ci) {
      const lista = caixas.filter(function (p) { return p.tipo === "predio" && gr.filtro(p) && p.cor === ci; });
      if (lista.length === 0) return;
      const mat = pbr("matPredio" + gi + "-" + ci, {
        albedoColor: cor(c), albedoTexture: tex, emissiveTexture: luz, emissiveColor: new B.Color3(1, 1, 1),
        emissiveIntensity: 0, roughness: 0.6, metallic: 0.1
      });
      materiaisJanela.push(mat);
      const malha = B.MeshBuilder.CreateBox("predios" + gi + "-" + ci, { size: 1 }, cena);
      malha.material = mat;
      copias(malha, lista, function (p) { return matriz(p.x, alturaChao(p.x, p.z) + p.a / 2 - 1, p.z, 0, p.l, p.a + 2, p.p); });
      projetarSombra(malha);
    });
  });
  // calçadas das quadras
  const lajes = [];
  for (let bx = -CIDADE; bx < CIDADE; bx += 80) {
    for (let bz = -CIDADE; bz < CIDADE; bz += 80) lajes.push({ x: bx + 40, z: bz + 40 });
  }
  const laje = B.MeshBuilder.CreateBox("lajes", { width: 64, height: 0.3, depth: 64 }, cena);
  // calçada de lajotas (com rachaduras e manchas) e o meio-fio mais claro na borda
  const lajota = textura("texCalcada", 256, 256, function (g, l, a) {
    g.fillStyle = "#b8b4ac";
    g.fillRect(0, 0, l, a);
    const n = 8;
    const t = l / n;
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        const v = 168 + Math.random() * 30;
        g.fillStyle = "rgb(" + v + "," + (v - 4) + "," + (v - 10) + ")";
        g.fillRect(i * t + 2, j * t + 2, t - 4, t - 4);
      }
    }
    for (let i = 0; i < 1500; i++) {
      g.fillStyle = Math.random() < 0.5 ? "rgba(0,0,0,0.08)" : "rgba(255,255,255,0.08)";
      g.fillRect(Math.random() * l, Math.random() * a, 2, 2);
    }
    g.strokeStyle = "rgba(60,55,50,0.5)";
    g.lineWidth = 1;
    for (let i = 0; i < 6; i++) {
      let x = Math.random() * l;
      let y = Math.random() * a;
      g.beginPath();
      g.moveTo(x, y);
      for (let k = 0; k < 5; k++) { x += (Math.random() - 0.5) * 30; y += (Math.random() - 0.5) * 30; g.lineTo(x, y); }
      g.stroke();
    }
  });
  lajota.uScale = 16;
  lajota.vScale = 16;
  laje.material = pbr("matLaje", { albedoTexture: lajota, roughness: 0.95 });
  const meioFio = B.MeshBuilder.CreateBox("meioFio", { width: 64.4, height: 0.28, depth: 64.4 }, cena);
  meioFio.material = pbr("matMeioFio", { albedoColor: cor("#d8d6d0"), roughness: 0.8 });
  copias(meioFio, lajes, function (p) { return matriz(p.x, 0.14 + alturaChao(p.x, p.z), p.z, 0, 1); });
  copias(laje, lajes, function (p) { return matriz(p.x, 0.15 + alturaChao(p.x, p.z), p.z, 0, 1); });
  // mesas de pedra do deserto
  const mesas = caixas.filter(function (c) { return c.tipo === "mesa"; });
  const mesa = B.MeshBuilder.CreateBox("mesas", { size: 1 }, cena);
  mesa.material = pbr("matMesa", { albedoColor: cor("#c07a4a"), roughness: 1 });
  copias(mesa, mesas, function (p) { return matriz(p.x, alturaChao(p.x, p.z) + p.a / 2 - 1, p.z, 0, p.l, p.a + 2, p.p); });
  projetarSombra(mesa);
}

function variar(i) { return 0.8 + ((i * 7919) % 100) / 250; }

function montarNatureza(quanto) {
  function filtrar(tipo) {
    return circulos.filter(function (c, i) { return c.tipo === tipo && (quanto >= 1 || (i * 7) % 100 < quanto * 100); });
  }
  const arvores = filtrar("arvore");
  const tronco = B.MeshBuilder.CreateCylinder("troncos", { height: 3, diameterTop: 0.5, diameterBottom: 0.7, tessellation: 6 }, cena);
  tronco.material = pbr("matTronco", { albedoColor: cor("#6a4a2a"), roughness: 1 });
  copias(tronco, arvores, function (o, i) { return matriz(o.x, 1.5 * variar(i) + alturaChao(o.x, o.z), o.z, 0, variar(i)); });
  const copa = B.MeshBuilder.CreateIcoSphere("copas", { radius: 2.4, subdivisions: 1, flat: true }, cena);
  copa.material = pbr("matCopa", { albedoColor: cor("#3f8a36"), roughness: 0.9 });
  copias(copa, arvores, function (o, i) { return matriz(o.x, 4.2 * variar(i) + alturaChao(o.x, o.z), o.z, i, variar(i)); });
  projetarSombra(copa);

  const pinheiros = filtrar("pinheiro");
  const tp = B.MeshBuilder.CreateCylinder("troncosP", { height: 2, diameter: 0.5, tessellation: 6 }, cena);
  tp.material = pbr("matTroncoP", { albedoColor: cor("#5a3a22"), roughness: 1 });
  copias(tp, pinheiros, function (o, i) { return matriz(o.x, variar(i) + alturaChao(o.x, o.z), o.z, 0, variar(i)); });
  const cone = B.MeshBuilder.CreateCylinder("pinheiros", { height: 6.5, diameterTop: 0, diameterBottom: 4.4, tessellation: 7 }, cena);
  cone.material = pbr("matPinho", { albedoColor: cor("#2a5a48"), roughness: 0.9 });
  copias(cone, pinheiros, function (o, i) { return matriz(o.x, 4.6 * variar(i) + alturaChao(o.x, o.z), o.z, i, variar(i)); });
  projetarSombra(cone);
  const neve = B.MeshBuilder.CreateCylinder("neveP", { height: 2.2, diameterTop: 0, diameterBottom: 2.2, tessellation: 7 }, cena);
  neve.material = pbr("matNeveP", { albedoColor: cor("#f4f8ff"), roughness: 0.6 });
  copias(neve, pinheiros, function (o, i) { return matriz(o.x, 7.4 * variar(i) + alturaChao(o.x, o.z), o.z, i, variar(i)); });

  const cactos = filtrar("cacto");
  const cacto = B.MeshBuilder.CreateCylinder("cactos", { height: 4, diameter: 0.95, tessellation: 7 }, cena);
  cacto.material = pbr("matCacto", { albedoColor: cor("#4a8a3a"), roughness: 0.8 });
  copias(cacto, cactos, function (o, i) { return matriz(o.x, 2 * variar(i) + alturaChao(o.x, o.z), o.z, 0, variar(i)); });
  const braco = B.MeshBuilder.CreateBox("bracos", { width: 2.2, height: 0.5, depth: 0.5 }, cena);
  braco.material = cacto.material;
  copias(braco, cactos, function (o, i) { return matriz(o.x, 2.4 * variar(i) + alturaChao(o.x, o.z), o.z, i, variar(i)); });
  projetarSombra(cacto);

  const pedras = filtrar("pedra");
  const pedra = B.MeshBuilder.CreatePolyhedron("pedras", { type: 2, size: 1.8 }, cena);
  pedra.material = pbr("matPedra", { albedoColor: cor("#8a8278"), roughness: 0.95 });
  copias(pedra, pedras, function (o, i) { return matriz(o.x, 0.6 + alturaChao(o.x, o.z), o.z, i, variar(i), variar(i) * 0.7, variar(i)); });
  projetarSombra(pedra);

  // fazendas e praças
  const fazendas = enfeites.filter(function (e) { return e.tipo === "fazenda"; });
  const celeiro = B.MeshBuilder.CreateBox("celeiros", { width: 8, height: 5, depth: 12 }, cena);
  celeiro.material = pbr("matCeleiro", { albedoColor: cor("#a83a2a"), roughness: 0.8 });
  copias(celeiro, fazendas, function (o) { return matriz(o.x, 2.5 + alturaChao(o.x, o.z), o.z, o.ang, 1); });
  projetarSombra(celeiro);
  const telhado = B.MeshBuilder.CreateCylinder("telhados", { height: 12.4, diameter: 6.5, tessellation: 3 }, cena);
  telhado.material = pbr("matTelhado", { albedoColor: cor("#5a3a2a"), roughness: 0.9 });
  copias(telhado, fazendas, function (o) {
    return B.Matrix.RotationZ(Math.PI / 2).multiply(B.Matrix.RotationX(Math.PI / 2))
      .multiply(B.Matrix.RotationY(o.ang)).multiply(B.Matrix.Translation(o.x, 6 + alturaChao(o.x, o.z), o.z));
  });
  const pracas = enfeites.filter(function (e) { return e.tipo === "praca"; });
  const grama = B.MeshBuilder.CreateCylinder("pracas", { height: 0.4, diameter: 60, tessellation: 24 }, cena);
  grama.material = pbr("matPraca", { albedoColor: cor("#5a9a48"), roughness: 1 });
  copias(grama, pracas, function (o) { return matriz(o.x, 0.35 + alturaChao(o.x, o.z), o.z, 0, 1); });
  const fonte = B.MeshBuilder.CreateCylinder("fontes", { height: 1.2, diameter: 8, tessellation: 20 }, cena);
  fonte.material = pbr("matFonte", { albedoColor: cor("#9aa0b0"), roughness: 0.4, metallic: 0.2 });
  copias(fonte, pracas, function (o) { return matriz(o.x, 0.8 + alturaChao(o.x, o.z), o.z, 0, 1); });
}

// prisma: telhado de duas águas (base de -0.5 a 0.5, ponta em cima)
function criarPrisma(nome) {
  const malha = new B.Mesh(nome, cena);
  const pos = [
    -0.5, 0, -0.5, 0.5, 0, -0.5, 0, 1, -0.5,
    -0.5, 0, 0.5, 0, 1, 0.5, 0.5, 0, 0.5,
    -0.5, 0, -0.5, 0, 1, -0.5, 0, 1, 0.5, -0.5, 0, 0.5,
    0.5, 0, -0.5, 0.5, 0, 0.5, 0, 1, 0.5, 0, 1, -0.5
  ];
  const ind = [0, 1, 2, 3, 4, 5, 6, 7, 8, 6, 8, 9, 10, 11, 12, 10, 12, 13];
  const nor = [];
  B.VertexData.ComputeNormals(pos, ind, nor);
  const vd = new B.VertexData();
  vd.positions = pos;
  vd.indices = ind;
  vd.normals = nor;
  vd.applyToMesh(malha);
  return malha;
}

// janelas e porta das casas (andares = linhas de janelas)
function texturaCasa(nome, andares, acesa) {
  return textura(nome, 64, 64 * andares, function (g, l, a) {
    g.fillStyle = acesa ? "#000000" : "#ffffff";
    g.fillRect(0, 0, l, a);
    for (let j = 0; j < andares; j++) {
      const y = j * 64;
      g.fillStyle = acesa ? (j % 2 ? "#ffcf80" : "#000000") : "#3a4450";
      g.fillRect(8, y + 16, 18, 16);
      g.fillStyle = acesa ? "#ffd890" : "#3a4450";
      g.fillRect(38, y + 16, 18, 16);
    }
    if (!acesa) {
      g.fillStyle = "#5a3a2a";
      g.fillRect(24, a - 40, 16, 40); // porta no térreo
    }
  });
}

function montarCasas() {
  // FAVELA: casas coloridas com laje e caixa d'água
  const coresFavela = ["#e07a5f", "#f2cc8f", "#81b29a", "#e9c46a", "#9ec5e8", "#d88cc0"];
  const favela = caixas.filter(function (c) { return c.tipo === "casa"; });
  [1, 2, 3].forEach(function (andares) {
    const tex = texturaCasa("texCasa" + andares, andares, false);
    const luz = texturaCasa("texCasaLuz" + andares, andares, true);
    coresFavela.forEach(function (c, ci) {
      const lista = favela.filter(function (h) { return h.a === andares * 3 && h.cor === ci; });
      if (lista.length === 0) return;
      const mat = pbr("matCasa" + andares + "-" + ci, {
        albedoColor: cor(c), albedoTexture: tex, emissiveTexture: luz, emissiveColor: new B.Color3(1, 1, 1), emissiveIntensity: 0
      });
      materiaisJanela.push(mat);
      const malha = B.MeshBuilder.CreateBox("casas" + andares + "-" + ci, { size: 1 }, cena);
      malha.material = mat;
      copias(malha, lista, function (h) { return matriz(h.x, alturaChao(h.x, h.z) + h.a / 2 - 1, h.z, 0, h.l, h.a + 2, h.p); });
      projetarSombra(malha);
    });
  });
  const laje = B.MeshBuilder.CreateBox("lajesFavela", { size: 1 }, cena);
  laje.material = pbr("matLajeFavela", { albedoColor: cor("#9a958c") });
  copias(laje, favela, function (h) { return matriz(h.x, h.a + 0.12 + alturaChao(h.x, h.z), h.z, 0, h.l + 0.4, 0.25, h.p + 0.4); });
  const caixasDagua = favela.filter(function (h) { return h.caixaDagua; });
  const tanque = B.MeshBuilder.CreateCylinder("caixasDagua", { height: 1.1, diameter: 1.3, tessellation: 10 }, cena);
  tanque.material = pbr("matCaixaDagua", { albedoColor: cor("#2a6ab8"), roughness: 0.5 });
  copias(tanque, caixasDagua, function (h) { return matriz(h.x + h.l / 4, h.a + 0.8 + alturaChao(h.x, h.z), h.z + h.p / 4, 0, 1); });

  // BAIRRO: casas com telhado, viradas para a rua
  const coresBairro = ["#f4e3c1", "#d9e8f5", "#f5d0c5", "#e0eccc"];
  const bairro = caixas.filter(function (c) { return c.tipo === "sobrado"; });
  const texB = texturaCasa("texSobrado", 1, false);
  const luzB = texturaCasa("texSobradoLuz", 1, true);
  coresBairro.forEach(function (c, ci) {
    const lista = bairro.filter(function (h) { return h.cor === ci; });
    if (lista.length === 0) return;
    const mat = pbr("matSobrado" + ci, {
      albedoColor: cor(c), albedoTexture: texB, emissiveTexture: luzB, emissiveColor: new B.Color3(1, 1, 1), emissiveIntensity: 0
    });
    materiaisJanela.push(mat);
    const malha = B.MeshBuilder.CreateBox("sobrados" + ci, { size: 1 }, cena);
    malha.material = mat;
    copias(malha, lista, function (h) { return matriz(h.x, alturaChao(h.x, h.z) + h.a / 2 - 1, h.z, h.ang, h.l, h.a + 2, h.p); });
    projetarSombra(malha);
  });
  const telhado = criarPrisma("telhadosBairro");
  const matTelhado = pbr("matTelhadoBairro", { albedoColor: cor("#9a4a32"), roughness: 0.7 });
  matTelhado.backFaceCulling = false;
  matTelhado.twoSidedLighting = true;
  telhado.material = matTelhado;
  copias(telhado, bairro, function (h) { return matriz(h.x, h.a + alturaChao(h.x, h.z), h.z, h.ang, h.l + 1, 2.6, h.p + 1); });
  projetarSombra(telhado);
}

// VILA ANTIGA: casarões coloridos de dois andares com telhado de telha
function montarCasaroes() {
  const cores = ["#f2c14e", "#e76f51", "#2a9d8f", "#f4a261", "#8ab17d"];
  const casaroes = caixas.filter(function (c) { return c.tipo === "casarao"; });
  [1, 2].forEach(function (andares) {
    const tex = texturaCasa("texCasarao" + andares, andares + 1, false);
    const luz = texturaCasa("texCasaraoLuz" + andares, andares + 1, true);
    cores.forEach(function (c, ci) {
      const lista = casaroes.filter(function (h) { return h.cor === ci && (h.a > 7 ? 2 : 1) === andares; });
      if (lista.length === 0) return;
      const mat = pbr("matCasarao" + andares + "-" + ci, {
        albedoColor: cor(c), albedoTexture: tex, emissiveTexture: luz, emissiveColor: new B.Color3(1, 1, 1), emissiveIntensity: 0
      });
      materiaisJanela.push(mat);
      const malha = B.MeshBuilder.CreateBox("casaroes" + andares + "-" + ci, { size: 1 }, cena);
      malha.material = mat;
      copias(malha, lista, function (h) { return matriz(h.x, alturaChao(h.x, h.z) + h.a / 2 - 1, h.z, h.ang, h.l, h.a + 2, h.p); });
      projetarSombra(malha);
    });
  });
  const telhado = criarPrisma("telhadosVila");
  const mat = pbr("matTelhadoVila", { albedoColor: cor("#b5542f"), roughness: 0.75 });
  mat.backFaceCulling = false;
  mat.twoSidedLighting = true;
  telhado.material = mat;
  copias(telhado, casaroes, function (h) { return matriz(h.x, h.a + alturaChao(h.x, h.z), h.z, h.ang, h.l + 1.2, 2.2, h.p + 1.2); });
  projetarSombra(telhado);
}

// DISTRITO INDUSTRIAL: galpões, contêineres, chaminés; e a torre do mirante
function montarIndustrial() {
  const galpoes = enfeites.filter(function (e) { return e.tipo === "galpao"; });
  const coresGalpao = ["#9aa4ae", "#b8a890", "#7f8c8d"];
  coresGalpao.forEach(function (c, ci) {
    const lista = galpoes.filter(function (g) { return g.cor === ci; });
    if (lista.length === 0) return;
    const malha = B.MeshBuilder.CreateBox("galpoes" + ci, { size: 1 }, cena);
    malha.material = pbr("matGalpao" + ci, { albedoColor: cor(c), roughness: 0.6, metallic: 0.3 });
    copias(malha, lista, function (g) { return matriz(g.x, alturaChao(g.x, g.z) + g.a / 2 - 2, g.z, g.ang, g.p, g.a + 4, g.l); });
    projetarSombra(malha);
  });
  // telhado curvo: um cilindro deitado e achatado; a metade de baixo fica escondida dentro do galpão
  const teto = B.MeshBuilder.CreateCylinder("tetosGalpao", { height: 1, diameter: 1, tessellation: 16 }, cena);
  teto.rotation.x = Math.PI / 2;
  teto.bakeCurrentTransformIntoVertices();
  teto.material = pbr("matTetoGalpao", { albedoColor: cor("#6a7580"), roughness: 0.4, metallic: 0.6 });
  copias(teto, galpoes, function (g) { return matriz(g.x, alturaChao(g.x, g.z) + g.a, g.z, g.ang, g.p, 8, g.l); });
  projetarSombra(teto);
  const coresConteiner = ["#c0392b", "#2471a3", "#d68910", "#1e8449"];
  const conteineres = enfeites.filter(function (e) { return e.tipo === "conteiner"; });
  coresConteiner.forEach(function (c, ci) {
    const lista = [];
    conteineres.forEach(function (k) {
      if (k.cor !== ci) return;
      for (let n = 0; n < k.andares; n++) lista.push({ x: k.x, z: k.z, ang: k.ang, y: 1.3 + n * 2.6 });
    });
    if (lista.length === 0) return;
    const malha = B.MeshBuilder.CreateBox("conteineres" + ci, { size: 1 }, cena);
    malha.material = pbr("matConteiner" + ci, { albedoColor: cor(c), roughness: 0.5, metallic: 0.4 });
    copias(malha, lista, function (k) { return matriz(k.x, k.y + alturaChao(k.x, k.z), k.z, k.ang, 2.5, 2.6, 6); });
    projetarSombra(malha);
  });
  const chamines = circulos.filter(function (c) { return c.tipo === "chamine"; });
  const chamine = B.MeshBuilder.CreateCylinder("chamines", { height: 30, diameterTop: 2, diameterBottom: 3.2, tessellation: 12 }, cena);
  chamine.material = pbr("matChamine", { albedoColor: cor("#8a4a3a"), roughness: 0.9 });
  copias(chamine, chamines, function (c) { return matriz(c.x, 15 + alturaChao(c.x, c.z), c.z, 0, 1); });
  projetarSombra(chamine);
  const torres = circulos.filter(function (c) { return c.tipo === "torre"; });
  const torre = B.MeshBuilder.CreateCylinder("torres", { height: 40, diameterTop: 0.4, diameterBottom: 3, tessellation: 4 }, cena);
  torre.material = pbr("matTorre", { albedoColor: cor("#d04030"), roughness: 0.5, metallic: 0.5 });
  copias(torre, torres, function (c) { return matriz(c.x, 20 + alturaChao(c.x, c.z), c.z, 0, 1); });
  const luzTorre = B.MeshBuilder.CreateSphere("luzTorre", { diameter: 1.2, segments: 8 }, cena);
  luzTorre.material = pbr("matLuzTorre", { albedoColor: cor("#ff2020"), emissiveColor: cor("#ff2020"), emissiveIntensity: 2 });
  copias(luzTorre, torres, function (c) { return matriz(c.x, 40.5 + alturaChao(c.x, c.z), c.z, 0, 1); }, false);
}

function montarSelva(quanto) {
  function filtrar(lista, tipo) {
    return lista.filter(function (c, i) { return c.tipo === tipo && (quanto >= 1 || (i * 7) % 100 < quanto * 100); });
  }
  const casca = pbr("matTroncoSelva", { albedoColor: cor("#5a4030"), roughness: 1 });
  // árvores grandes: tronco alto e copa larga em dois andares
  const grandes = filtrar(circulos, "arvoreSelva");
  const tronco = B.MeshBuilder.CreateCylinder("troncosSelva", { height: 9, diameterTop: 0.8, diameterBottom: 1.4, tessellation: 7 }, cena);
  tronco.material = casca;
  copias(tronco, grandes, function (o, i) { return matriz(o.x, 4.5 * variar(i) + alturaChao(o.x, o.z), o.z, 0, variar(i)); });
  const copa = B.MeshBuilder.CreateIcoSphere("copasSelva", { radius: 5, subdivisions: 1, flat: true }, cena);
  copa.material = pbr("matCopaSelva", { albedoColor: cor("#2d6a2a"), roughness: 0.9 });
  copias(copa, grandes, function (o, i) { return matriz(o.x, 9.5 * variar(i) + alturaChao(o.x, o.z), o.z, i, variar(i), variar(i) * 0.65, variar(i)); });
  const copa2 = B.MeshBuilder.CreateIcoSphere("copasSelva2", { radius: 3.4, subdivisions: 1, flat: true }, cena);
  copa2.material = pbr("matCopaSelva2", { albedoColor: cor("#3f8233"), roughness: 0.9 });
  copias(copa2, grandes, function (o, i) { return matriz(o.x + 1.5, 12 * variar(i) + alturaChao(o.x, o.z), o.z - 1, i * 2, variar(i)); });
  projetarSombra(copa);
  // palmeiras: tronco fino e 6 folhas caídas
  const palmeiras = filtrar(circulos, "palmeira");
  const tp = B.MeshBuilder.CreateCylinder("troncosPalmeira", { height: 8, diameterTop: 0.35, diameterBottom: 0.55, tessellation: 6 }, cena);
  tp.material = casca;
  copias(tp, palmeiras, function (o, i) { return matriz(o.x, 4 * variar(i) + alturaChao(o.x, o.z), o.z, 0, 1, variar(i), 1); });
  const folhasSoltas = [];
  for (let k = 0; k < 6; k++) {
    const f = B.MeshBuilder.CreateBox("folha" + k, { width: 1.2, height: 0.1, depth: 4.5 }, cena);
    f.position.z = 2;
    f.rotation.x = 0.35;
    f.bakeCurrentTransformIntoVertices();
    f.rotation.y = k * Math.PI / 3;
    f.bakeCurrentTransformIntoVertices();
    folhasSoltas.push(f);
  }
  const folhas = B.Mesh.MergeMeshes(folhasSoltas, true);
  folhas.name = "folhasPalmeira";
  const matFolha = pbr("matFolhaPalmeira", { albedoColor: cor("#4a9a36"), roughness: 0.85 });
  matFolha.backFaceCulling = false;
  folhas.material = matFolha;
  copias(folhas, palmeiras, function (o, i) { return matriz(o.x, 8 * variar(i) + alturaChao(o.x, o.z), o.z, i, 1); });
  projetarSombra(folhas);
  // mato baixo (sem batida)
  const arbustos = filtrar(enfeites, "arbusto");
  const mato = B.MeshBuilder.CreateIcoSphere("arbustos", { radius: 1.6, subdivisions: 1, flat: true }, cena);
  mato.material = pbr("matArbusto", { albedoColor: cor("#3a7a2e"), roughness: 0.95 });
  copias(mato, arbustos, function (o, i) { return matriz(o.x, 0.6 + alturaChao(o.x, o.z), o.z, i, variar(i), variar(i) * 0.7, variar(i)); });
}

function montarPostes() {
  const postes = enfeites.filter(function (e) { return e.tipo === "poste"; });
  const poste = B.MeshBuilder.CreateCylinder("postes", { height: 7, diameterTop: 0.22, diameterBottom: 0.3, tessellation: 6 }, cena);
  poste.material = pbr("matPoste", { albedoColor: cor("#4a4a52"), metallic: 0.6, roughness: 0.5 });
  copias(poste, postes, function (o) { return matriz(o.x, 3.5 + alturaChao(o.x, o.z), o.z, 0, 1); }, false);
  const lampada = B.MeshBuilder.CreateBox("lampadas", { width: 0.7, height: 0.22, depth: 0.7 }, cena);
  materialLampada = pbr("matLampada", { albedoColor: cor("#fff4d0"), emissiveColor: cor("#ffd890"), emissiveIntensity: 0 });
  lampada.material = materialLampada;
  copias(lampada, postes, function (o) { return matriz(o.x, 7 + alturaChao(o.x, o.z), o.z, 0, 1); }, false);
}

function montarMontanhas() {
  const lista = [];
  for (let i = 0; i < 90; i++) {
    const ang = i / 90 * Math.PI * 2;
    const r = LIMITE + 60 + (i % 3) * 40;
    lista.push({ x: Math.cos(ang) * r, z: Math.sin(ang) * r, reg: regiao(Math.cos(ang) * 900, Math.sin(ang) * 900), i: i });
  }
  const cores = { deserto: "#b8703a", neve: "#8a96a8", campo: "#4a7a3a", selva: "#2e5a2a" };
  Object.keys(cores).forEach(function (reg) {
    const meus = lista.filter(function (m) { return m.reg === reg; });
    const monte = B.MeshBuilder.CreateCylinder("montes-" + reg, { height: 140, diameterTop: 0, diameterBottom: 180, tessellation: 6 }, cena);
    monte.material = pbr("matMonte-" + reg, { albedoColor: cor(cores[reg]), roughness: 1 });
    copias(monte, meus, function (o) { const s = 0.7 + (o.i % 4) * 0.2; return matriz(o.x, 60 + alturaChao(o.x, o.z), o.z, o.i, s); }, false);
    if (reg === "neve") {
      const pico = B.MeshBuilder.CreateCylinder("picos", { height: 56, diameterTop: 0, diameterBottom: 72, tessellation: 6 }, cena);
      pico.material = pbr("matPico", { albedoColor: cor("#ffffff"), roughness: 0.7 });
      copias(pico, meus, function (o) { const s = 0.7 + (o.i % 4) * 0.2; return matriz(o.x, 60 + 42 * s + alturaChao(o.x, o.z), o.z, o.i, s); }, false);
    }
  });
}

function montarCeu() {
  const caixaCeu = B.MeshBuilder.CreateBox("ceu", { size: 4000 }, cena);
  materialCeu = new B.SkyMaterial("matCeu", cena);
  materialCeu.backFaceCulling = false;
  materialCeu.useSunPosition = true;
  materialCeu.fogEnabled = false;
  caixaCeu.material = materialCeu;
  caixaCeu.infiniteDistance = true;
  // o céu é "fotografado" em volta para os carros refletirem
  sonda = new B.ReflectionProbe("sonda", 256, cena);
  sonda.renderList.push(caixaCeu);
  sonda.refreshRate = B.RenderTargetTexture.REFRESHRATE_RENDER_ONCE;
  cena.environmentTexture = sonda.cubeTexture;
}

let pipeline = null;
function montarEfeitosDeTela(Q) {
  if (Q.brilho) {
    brilho = new B.GlowLayer("brilho", cena, { mainTextureSamples: 2, blurKernelSize: 32 });
    brilho.intensity = 0.45;
  }
  pipeline = new B.DefaultRenderingPipeline("efeitos", true, cena, [camera]);
  pipeline.samples = Q.msaa;
  pipeline.fxaaEnabled = Q.msaa === 1 && qualidadeAtual !== "baixa";
  pipeline.imageProcessingEnabled = true;
  pipeline.imageProcessing.toneMappingEnabled = true;
  pipeline.imageProcessing.toneMappingType = B.ImageProcessingConfiguration.TONEMAPPING_ACES;
  pipeline.imageProcessing.contrast = 1.15;
  pipeline.imageProcessing.vignetteEnabled = true;
  pipeline.imageProcessing.vignetteWeight = 1.4;
  pipeline.sharpenEnabled = qualidadeAtual === "alta";
  if (pipeline.sharpenEnabled) pipeline.sharpen.edgeAmount = 0.25;
  if (Q.ssao) {
    const ssao = new B.SSAO2RenderingPipeline("ssao", cena, { ssaoRatio: 0.5, blurRatio: 0.5 }, [camera], true);
    ssao.radius = 1.6;
    ssao.totalStrength = 0.9;
    ssao.samples = 12;
    ssao.maxZ = 200;
  }
}

// ---------------- DIA E NOITE ----------------
const CEU = [
  { h: 0, luz: 0.06, amb: 0.18, nevoa: "#0a1028" },
  { h: 5, luz: 0.1, amb: 0.22, nevoa: "#1a2040" },
  { h: 6.5, luz: 1.2, amb: 0.5, nevoa: "#e0a080" },
  { h: 9, luz: 3.0, amb: 0.8, nevoa: "#a8c8e8" },
  { h: 16, luz: 3.0, amb: 0.8, nevoa: "#a8c8e8" },
  { h: 18, luz: 1.8, amb: 0.55, nevoa: "#e09060" },
  { h: 19.5, luz: 0.25, amb: 0.25, nevoa: "#2a2050" },
  { h: 24, luz: 0.06, amb: 0.18, nevoa: "#0a1028" }
];
let ultimaHoraSonda = -10;

export function aplicarHora(hora) {
  let i = 0;
  while (i < CEU.length - 2 && CEU[i + 1].h <= hora) i++;
  const a = CEU[i];
  const b = CEU[i + 1];
  const t = Math.max(0, Math.min(1, (hora - a.h) / (b.h - a.h)));
  cena.fogColor = B.Color3.Lerp(cor(a.nevoa), cor(b.nevoa), t);
  cena.clearColor = new B.Color4(cena.fogColor.r, cena.fogColor.g, cena.fogColor.b, 1);
  sol.intensity = a.luz + (b.luz - a.luz) * t;
  ceuLuz.intensity = a.amb + (b.amb - a.amb) * t;
  // posição do sol no céu
  const ang = (hora - 6) / 12 * Math.PI;
  const dir = new B.Vector3(Math.cos(ang) * 0.75, Math.sin(ang), 0.45).normalize();
  materialCeu.sunPosition = dir.scale(100);
  materialCeu.luminance = Math.max(0.05, Math.min(1, Math.sin(ang) * 1.5 + 0.2));
  materialCeu.turbidity = hora > 16 || hora < 8 ? 8 : 3;
  materialCeu.rayleigh = dir.y > 0 ? 2 : 0.4;
  // de noite a "luz do sol" vira luar azulado vindo de cima
  const dirLuz = dir.y > 0.12 ? dir : new B.Vector3(-0.3, 0.9, 0.3).normalize();
  sol.direction = dirLuz.scale(-1);
  sol.diffuse = dir.y > 0.12 ? (hora > 16.5 || hora < 8 ? cor("#ffb070") : cor("#fff2e0")) : cor("#8aa0ff");
  ehNoite = hora < 6.3 || hora > 18.8;
  const janelas = ehNoite ? 1.3 : (hora > 18 || hora < 7 ? 0.5 : 0);
  materiaisJanela.forEach(function (m) { m.emissiveIntensity = janelas; });
  if (materialLampada) materialLampada.emissiveIntensity = ehNoite ? 3 : 0;
  cena.environmentIntensity = ehNoite ? 0.25 : 1;
  // atualiza o reflexo do céu de vez em quando (é caro)
  if (Math.abs(hora - ultimaHoraSonda) > 0.4) {
    ultimaHoraSonda = hora;
    sonda.cubeTexture.resetRefreshCounter();
  }
}

export const HORARIOS = { dia: 12, tarde: 17.6, noite: 22 };

// a área de sombra simples acompanha o carro
export function seguirSol(x, z) {
  if (qualidadeAtual !== "media") return;
  const d = sol.direction;
  sol.position = new B.Vector3(x - d.x * 250, -d.y * 250, z - d.z * 250);
}
