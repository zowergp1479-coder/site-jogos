// CARROS 3D, PARTÍCULAS, MARCAS DE PNEU, PORTAIS E MARCADORES (Babylon.js)
import { cena, brilho, projetarSombra } from "./cena.js";
import { alturaDoCarro, alturaTerreno } from "./mundo.js";
import { VISUAL_PADRAO, CORES_NEON } from "./dados.js";

const B = window.BABYLON;
function cor(hex) { return B.Color3.FromHexString(hex); }

let materiaisComuns = null;
function comuns() {
  if (materiaisComuns) return materiaisComuns;
  function pbr(nome, p) {
    const m = new B.PBRMaterial(nome, cena);
    m.maxSimultaneousLights = 4;
    Object.assign(m, p);
    return m;
  }
  const vidro = pbr("vidro", { albedoColor: cor("#0e141e"), metallic: 0.3, roughness: 0.05 });
  vidro.clearCoat.isEnabled = true;
  materiaisComuns = {
    vidro: vidro,
    pneu: pbr("pneu", { albedoColor: cor("#141416"), metallic: 0, roughness: 0.9 }),
    aro: pbr("aro", { albedoColor: cor("#d0d0d8"), metallic: 1, roughness: 0.25 }),
    preto: pbr("plastico", { albedoColor: cor("#1c1c20"), metallic: 0, roughness: 0.6 })
  };
  return materiaisComuns;
}

let contador = 0;

// ---------- MODELOS 3D DOS CARROS (feitos na Tripo, arquivos .json na pasta modelos) ----------
// Cada arquivo traz as peças do carro já separadas por material (pintura, vidro, farol...),
// onde ficam as rodas e os pontos onde encaixam aerofólio, kits, adesivos e neon.
const moldes = {};

// os números vêm em base64 dentro do json; aqui viram uma lista de números de novo
function decodificar(texto, Tipo) {
  const bytes = Uint8Array.from(atob(texto), function (c) { return c.charCodeAt(0); });
  return new Tipo(bytes.buffer);
}

export async function carregarModelos(listaCarros) {
  for (const carro of listaCarros) {
    if (!carro.arquivo || moldes[carro.arquivo]) continue;
    try {
      const info = await (await fetch("modelos/" + carro.arquivo + ".json")).json();
      const pecas = info.pecas.map(function (p) {
        // posições guardadas como números inteiros: voltam para metros com "min" e "passo"
        const q = decodificar(p.pos, Int16Array);
        const pos = new Float32Array(q.length);
        for (let i = 0; i < q.length; i++) pos[i] = (q[i] + 32767) * p.passo[i % 3] + p.min[i % 3];
        const n8 = decodificar(p.nor, Int8Array);
        const nor = new Float32Array(n8.length);
        for (let i = 0; i < n8.length; i++) nor[i] = n8[i] / 127;
        const malha = new B.Mesh("molde-" + carro.arquivo + "-" + p.tipo, cena);
        const vd = new B.VertexData();
        vd.positions = pos;
        vd.normals = nor;
        vd.indices = decodificar(p.idx, p.idx32 ? Uint32Array : Uint16Array);
        vd.applyToMesh(malha);
        malha.setEnabled(false); // o molde fica escondido, os carros usam cópias
        return { tipo: p.tipo, malha: malha };
      });
      moldes[carro.arquivo] = { pecas: pecas, info: info };
    } catch (e) {
      // se o arquivo não carregar, o carro usa o desenho feito de caixas
      console.warn("Modelo não carregou:", carro.arquivo, e);
      carro.arquivo = null;
    }
  }
}

// materiais usados por todos os carros de modelo (mostram os dois lados das faces)
function materiaisDoModelo() {
  const M = comuns();
  if (M.doModelo) return M.doModelo;
  function pbr(nome, p) {
    const m = new B.PBRMaterial(nome, cena);
    m.maxSimultaneousLights = 4;
    m.backFaceCulling = false;
    Object.assign(m, p);
    return m;
  }
  const vidro = pbr("vidro-modelo", { albedoColor: cor("#1a2230"), metallic: 0.4, roughness: 0.05, alpha: 0.85 });
  const vidroEscuro = pbr("vidro-escuro", { albedoColor: cor("#050608"), metallic: 0.5, roughness: 0.05 });
  vidro.clearCoat.isEnabled = true;
  vidroEscuro.clearCoat.isEnabled = true;
  M.doModelo = {
    vidro: vidro, vidroEscuro: vidroEscuro,
    preto: pbr("preto-modelo", { albedoColor: cor("#18181c"), metallic: 0.1, roughness: 0.55 }),
    cromado: pbr("cromado-modelo", { albedoColor: cor("#e0e2e8"), metallic: 1, roughness: 0.15 }),
    pneu: pbr("pneu-modelo", { albedoColor: cor("#121214"), metallic: 0, roughness: 0.9 })
  };
  return M.doModelo;
}

function criarCarroDeModelo(modelo, corHex, visual) {
  const v = Object.assign({}, VISUAL_PADRAO, visual || {});
  const MM = materiaisDoModelo();
  const molde = moldes[modelo.arquivo];
  const info = molde.info;
  const P = info.pontos;
  const L = 2 * Math.max(P.lateral, P.soleira); // largura da carroceria (sem os retrovisores)
  const id = "carro" + (contador++);
  const raiz = new B.TransformNode(id, cena);
  const pecas = [];

  // materiais só deste carro (pintura, faróis, lanternas, rodas, adesivos)
  const pintura = new B.PBRMaterial(id + "-pintura", cena);
  pintura.albedoColor = cor(corHex);
  pintura.metallic = 0.55;
  pintura.roughness = 0.28;
  pintura.clearCoat.isEnabled = true;
  pintura.clearCoat.intensity = 1;
  pintura.clearCoat.roughness = 0.04;
  pintura.maxSimultaneousLights = 4;
  pintura.backFaceCulling = false;
  const farolMat = new B.PBRMaterial(id + "-farol", cena);
  farolMat.albedoColor = cor("#ffffff");
  farolMat.emissiveColor = cor("#fff4d8");
  farolMat.emissiveIntensity = 0.3;
  farolMat.backFaceCulling = false;
  const lanternaMat = new B.PBRMaterial(id + "-lanterna", cena);
  lanternaMat.albedoColor = cor("#600000");
  lanternaMat.emissiveColor = cor("#ff1010");
  lanternaMat.emissiveIntensity = 0.4;
  lanternaMat.backFaceCulling = false;
  const aroMat = new B.PBRMaterial(id + "-aro", cena);
  aroMat.albedoColor = cor(v.corAro);
  aroMat.metallic = 0.9;
  aroMat.roughness = 0.25;

  const materialDe = {
    pintura: pintura, vidro: v.vidro ? MM.vidroEscuro : MM.vidro, farol: farolMat, lanterna: lanternaMat,
    preto: MM.preto, cromado: MM.cromado
  };
  for (const p of molde.pecas) {
    const copia = p.malha.clone(id + "-" + p.tipo);
    copia.setEnabled(true);
    copia.material = materialDe[p.tipo];
    copia.parent = raiz;
    pecas.push(copia);
  }

  // ajudante: cria uma caixa presa ao carro
  function caixa(l, a, p, mat, x, y, z) {
    const m = B.MeshBuilder.CreateBox(id + "-x" + pecas.length, { width: l, height: a, depth: p }, cena);
    m.material = mat;
    m.position.set(x, y, z);
    m.parent = raiz;
    pecas.push(m);
    return m;
  }
  function cano(d, h, mat, x, y, z) {
    const m = B.MeshBuilder.CreateCylinder(id + "-c" + pecas.length, { diameter: d, height: h, tessellation: 10 }, cena);
    m.material = mat;
    m.position.set(x, y, z);
    m.parent = raiz;
    pecas.push(m);
    return m;
  }

  // faróis e lanternas que o modelo não trouxe
  (info.luzes.farol || []).forEach(function (l) { caixa(0.36, 0.12, 0.08, farolMat, l[0], l[1], l[2] - 0.02); });
  (info.luzes.lanterna || []).forEach(function (l) { caixa(0.38, 0.1, 0.08, lanternaMat, l[0], l[1], l[2] + 0.02); });

  // RODAS: pneu + aro no estilo escolhido
  const rodas = info.rodas.map(function (r, k) {
    const suporte = new B.TransformNode(id + "-sup" + k, cena);
    suporte.parent = raiz;
    suporte.position.set(r.x, r.y, r.z);
    const giro = new B.TransformNode(id + "-giro" + k, cena);
    giro.parent = suporte;
    montarRoda(id + "-roda" + k, r, v.aro, aroMat, MM, giro, pecas);
    return { suporte: suporte, giro: giro, frente: r.z > 0 };
  });

  // AEROFÓLIO: fica em cima da tampa traseira
  const ay = P.aerofolio[1];
  const az = P.aerofolio[2];
  if (v.aerofolio === 1) {
    const lamina = caixa(L * 0.7, 0.05, 0.26, pintura, 0, ay + 0.03, az);
    lamina.rotation.x = -0.18;
  } else if (v.aerofolio >= 2) {
    const alto = v.aerofolio === 2 ? 0.3 : 0.55;
    caixa(L * 0.88, 0.05, 0.4, MM.preto, 0, ay + alto, az - 0.05);
    [-1, 1].forEach(function (lado) {
      caixa(0.05, alto, 0.12, MM.preto, lado * L * 0.27, ay + alto / 2, az);
      caixa(0.03, 0.2, 0.46, MM.preto, lado * L * 0.44, ay + alto + 0.05, az - 0.05);
    });
  }

  // KIT DE PARA-CHOQUES E SAIAS
  const frenteRodas = Math.max.apply(null, info.rodas.map(function (r) { return r.z; }));
  const trasRodas = Math.min.apply(null, info.rodas.map(function (r) { return r.z; }));
  const raio = info.rodas[0].raio;
  if (v.kit === 1) {
    // esportivo: lâmina na frente, saias laterais e difusor atrás
    caixa(L * 0.86, 0.05, 0.32, MM.preto, 0, 0.15, P.frente - 0.14);
    const compSaia = frenteRodas - trasRodas - raio * 2 - 0.2;
    [-1, 1].forEach(function (lado) {
      caixa(0.1, 0.14, compSaia, MM.preto, lado * (P.soleira - 0.02), 0.22, (frenteRodas + trasRodas) / 2);
    });
    caixa(L * 0.62, 0.07, 0.3, MM.preto, 0, 0.2, P.tras + 0.14);
    for (let k = -2; k <= 2; k++) caixa(0.03, 0.16, 0.3, MM.preto, k * L * 0.13, 0.26, P.tras + 0.14);
  } else if (v.kit === 2) {
    // rally: protetor na frente, para-barros atrás das rodas e barra de luzes no teto
    const zb = P.frente + 0.1;
    [-1, 1].forEach(function (lado) { cano(0.07, 0.75, MM.preto, lado * L * 0.3, 0.6, zb); });
    const barra = cano(0.07, L * 0.66, MM.preto, 0, 0.95, zb);
    barra.rotation.z = Math.PI / 2;
    const barra2 = cano(0.07, L * 0.66, MM.preto, 0, 0.45, zb);
    barra2.rotation.z = Math.PI / 2;
    info.rodas.forEach(function (r) {
      caixa(r.largura + 0.04, 0.32, 0.02, MM.preto, r.x, 0.25, r.z - r.raio - 0.08);
    });
    caixa(L * 0.55, 0.08, 0.12, MM.preto, 0, P.teto + 0.06, P.tetoZ + 0.25);
    for (let k = 0; k < 4; k++) {
      const luz = cano(0.13, 0.04, farolMat, (k - 1.5) * L * 0.13, P.teto + 0.08, P.tetoZ + 0.32);
      luz.rotation.x = Math.PI / 2;
    }
  }

  // ADESIVOS: faixas por cima do carro e número nas portas
  const corAdesivo = new B.PBRMaterial(id + "-adesivo", cena);
  corAdesivo.albedoColor = cor(v.corAdesivo);
  corAdesivo.roughness = 0.35;
  corAdesivo.backFaceCulling = false;
  if (v.adesivo === 1 || v.adesivo === 3) {
    [-0.17, 0.17].forEach(function (x, k) {
      const esq = [];
      const dir = [];
      info.perfil.forEach(function (pz) {
        esq.push(new B.Vector3(x - 0.08, pz[1] + 0.012, pz[0]));
        dir.push(new B.Vector3(x + 0.08, pz[1] + 0.012, pz[0]));
      });
      const faixa = B.MeshBuilder.CreateRibbon(id + "-faixa" + k, { pathArray: [esq, dir], sideOrientation: B.Mesh.DOUBLESIDE }, cena);
      faixa.material = corAdesivo;
      faixa.parent = raiz;
      pecas.push(faixa);
    });
  }
  if (v.adesivo === 2 || v.adesivo === 3) {
    const numeroMat = new B.PBRMaterial(id + "-numero", cena);
    numeroMat.albedoTexture = texturaNumero(v.corAdesivo, 7 + (contador % 80));
    numeroMat.albedoTexture.hasAlpha = true;
    numeroMat.useAlphaFromAlbedoTexture = true;
    numeroMat.roughness = 0.4;
    numeroMat.backFaceCulling = false;
    [-1, 1].forEach(function (lado) {
      const placa = B.MeshBuilder.CreatePlane(id + "-num" + lado, { size: 0.62 }, cena);
      placa.material = numeroMat;
      placa.parent = raiz;
      placa.position.set(lado * (P.lateral + 0.02), P.numeroY, 0);
      placa.rotation.y = lado * Math.PI / 2; // o número fica virado para fora do carro
      pecas.push(placa);
    });
  }

  // NEON: uma placa que brilha embaixo do carro
  if (v.neon > 0) {
    const neonMat = new B.PBRMaterial(id + "-neon", cena);
    neonMat.albedoColor = cor("#000000");
    neonMat.emissiveColor = cor(CORES_NEON[v.neon]);
    neonMat.emissiveIntensity = 2.5;
    neonMat.alpha = 0.85;
    neonMat.backFaceCulling = false;
    const neon = B.MeshBuilder.CreateGround(id + "-neon", { width: L + 0.3, height: info.medidas.comprimento * 0.8 }, cena);
    neon.material = neonMat;
    neon.parent = raiz;
    neon.position.y = 0.09;
  }

  pecas.forEach(function (m) { projetarSombra(m); });
  const fumaca = criarFumaca(raiz, P.tras + 0.3);
  const chama = criarChamaNitro(raiz, 0.35, P.tras - 0.15);
  raiz.metadata = {
    rodas: rodas, farolMat: farolMat, lanternaMat: lanternaMat, pintura: pintura, modelo: modelo,
    fumaca: fumaca, chama: chama, pecas: pecas
  };
  return raiz;
}

// uma roda: pneu e aro. Estilos: 0 esportiva (5 raios), 1 raios finos (10), 2 disco, 3 off-road
function montarRoda(nome, r, estilo, aroMat, MM, giro, pecas) {
  const partes = [];
  const pneu = B.MeshBuilder.CreateCylinder(nome + "-pneu", { height: r.largura, diameter: r.raio * 2, tessellation: 22 }, cena);
  pneu.rotation.z = Math.PI / 2;
  pneu.material = MM.pneu;
  pneu.parent = giro;
  pecas.push(pneu);
  const lado = r.x > 0 ? 1 : -1;
  const fora = lado * (r.largura / 2 + 0.005);   // face de fora da roda
  const R = r.raio * (estilo === 3 ? 0.58 : 0.7);  // raio do aro
  // fundo do aro (escuro, aparece entre os raios)
  const fundo = B.MeshBuilder.CreateCylinder(nome + "-fundo", { height: 0.03, diameter: R * 2, tessellation: 20 }, cena);
  fundo.rotation.z = Math.PI / 2;
  fundo.position.x = fora - lado * 0.03;
  fundo.material = estilo === 2 ? aroMat : MM.preto;
  fundo.parent = giro;
  pecas.push(fundo);
  // borda do aro
  const borda = B.MeshBuilder.CreateTorus(nome + "-borda", { diameter: R * 2, thickness: 0.05, tessellation: 24 }, cena);
  borda.rotation.z = Math.PI / 2;
  borda.position.x = fora;
  partes.push(borda);
  // raios
  const qtd = [5, 10, 0, 6][estilo];
  const grossura = [0.07, 0.035, 0, 0.1][estilo];
  for (let k = 0; k < qtd; k++) {
    const raioAro = B.MeshBuilder.CreateBox(nome + "-raio" + k, { width: 0.04, height: R * 0.92, depth: grossura }, cena);
    raioAro.position.y = R * 0.46;
    raioAro.bakeCurrentTransformIntoVertices(); // o raio sai do centro
    raioAro.rotation.x = k * Math.PI * 2 / qtd;
    raioAro.position.x = fora;
    partes.push(raioAro);
  }
  if (estilo === 2) {
    // disco: furos escuros em volta
    for (let k = 0; k < 8; k++) {
      const a = k * Math.PI / 4;
      const furo = B.MeshBuilder.CreateCylinder(nome + "-furo" + k, { height: 0.01, diameter: R * 0.32, tessellation: 10 }, cena);
      furo.rotation.z = Math.PI / 2;
      furo.position.set(fora + lado * 0.005, Math.cos(a) * R * 0.62, Math.sin(a) * R * 0.62);
      furo.material = MM.preto;
      furo.parent = giro;
      pecas.push(furo);
    }
  }
  if (estilo === 3) {
    // off-road: anel grosso com parafusos (beadlock)
    const anel = B.MeshBuilder.CreateTorus(nome + "-anel", { diameter: R * 2.2, thickness: 0.07, tessellation: 24 }, cena);
    anel.rotation.z = Math.PI / 2;
    anel.position.x = fora;
    partes.push(anel);
  }
  // tampinha do meio
  const tampa = B.MeshBuilder.CreateCylinder(nome + "-tampa", { height: 0.06, diameter: R * 0.35, tessellation: 12 }, cena);
  tampa.rotation.z = Math.PI / 2;
  tampa.position.x = fora;
  partes.push(tampa);
  // junta as partes do aro numa malha só (fica mais leve)
  const aro = B.Mesh.MergeMeshes(partes, true);
  aro.name = nome + "-aro";
  aro.material = aroMat;
  aro.parent = giro;
  pecas.push(aro);
}

// número de corrida: um círculo com o número dentro
function texturaNumero(corHex, numero) {
  const tex = new B.DynamicTexture("numero" + numero + corHex, { width: 128, height: 128 }, cena, true);
  const g = tex.getContext();
  g.clearRect(0, 0, 128, 128);
  g.fillStyle = corHex;
  g.beginPath();
  g.arc(64, 64, 60, 0, Math.PI * 2);
  g.fill();
  const escuro = parseInt(corHex.slice(1, 3), 16) + parseInt(corHex.slice(3, 5), 16) + parseInt(corHex.slice(5, 7), 16) < 300;
  g.fillStyle = escuro ? "#ffffff" : "#111111";
  g.font = "bold 72px sans-serif";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText(String(numero), 64, 68);
  tex.update();
  return tex;
}

// Monta um carro com caixas e cilindros. Cada tipo tem seu formato.
export function criarCarro3D(modelo, corHex, visual) {
  if (modelo.arquivo && moldes[modelo.arquivo]) return criarCarroDeModelo(modelo, corHex, visual);
  const M = comuns();
  const id = "carro" + (contador++);
  const raiz = new B.TransformNode(id, cena);
  const pintura = new B.PBRMaterial(id + "-pintura", cena);
  pintura.albedoColor = cor(corHex);
  pintura.metallic = 0.55;
  pintura.roughness = 0.28;
  pintura.clearCoat.isEnabled = true;
  pintura.clearCoat.intensity = 1;
  pintura.clearCoat.roughness = 0.04;
  pintura.maxSimultaneousLights = 4;
  const C = modelo.comprimento;
  const L = modelo.largura;
  const A = modelo.altura;
  const tipo = modelo.tipo;
  const rodaR = tipo === "jipe" ? 0.48 : 0.36;
  const vao = tipo === "jipe" ? 0.55 : 0.28;
  const pecas = [];

  function caixa(l, a, p, mat, x, y, z) {
    const m = B.MeshBuilder.CreateBox(id + "-b" + pecas.length, { width: l, height: a, depth: p }, cena);
    m.material = mat;
    m.position.set(x, y, z);
    m.parent = raiz;
    pecas.push(m);
    return m;
  }

  const corpoA = A * 0.42;
  caixa(L, corpoA, C, pintura, 0, vao + corpoA / 2, 0);
  const capo = caixa(L * 0.96, corpoA * 0.5, C * 0.3, pintura, 0, vao + corpoA + 0.02, C * 0.3);
  capo.rotation.x = tipo === "super" || tipo === "esportivo" ? 0.12 : 0.05;
  let cabC = C * 0.45;
  let cabZ = -C * 0.05;
  let cabA = A - corpoA - vao * 0.4;
  if (tipo === "compacto") { cabC = C * 0.55; cabZ = -C * 0.02; }
  if (tipo === "super") { cabC = C * 0.36; cabZ = -C * 0.04; cabA *= 0.85; }
  if (tipo === "jipe") { cabC = C * 0.6; cabZ = -C * 0.1; }
  caixa(L * 0.86, cabA, cabC, M.vidro, 0, vao + corpoA + cabA / 2, cabZ);
  caixa(L * 0.88, 0.08, cabC * 0.9, pintura, 0, vao + corpoA + cabA, cabZ);
  if (tipo === "muscle") {
    const faixa = new B.PBRMaterial(id + "-faixa", cena);
    faixa.albedoColor = cor("#f4f4f4");
    faixa.metallic = 0.3;
    faixa.roughness = 0.3;
    caixa(0.18, 0.02, C, faixa, -0.2, vao + corpoA + 0.01, 0);
    caixa(0.18, 0.02, C, faixa, 0.2, vao + corpoA + 0.01, 0);
  }
  if (tipo === "esportivo" || tipo === "super") {
    caixa(L * 0.9, 0.06, 0.35, M.preto, 0, vao + corpoA + 0.45, -C / 2 + 0.25);
    caixa(0.08, 0.4, 0.08, M.preto, -L * 0.3, vao + corpoA + 0.22, -C / 2 + 0.25);
    caixa(0.08, 0.4, 0.08, M.preto, L * 0.3, vao + corpoA + 0.22, -C / 2 + 0.25);
  }
  if (tipo === "jipe") {
    caixa(L * 0.8, 0.08, cabC * 0.7, M.preto, 0, vao + corpoA + cabA + 0.15, cabZ);
    caixa(L * 1.04, 0.2, 0.25, M.preto, 0, vao + 0.25, C / 2 + 0.05);
  }
  // faróis e lanternas (brilham com o GlowLayer)
  const farolMat = new B.PBRMaterial(id + "-farol", cena);
  farolMat.albedoColor = cor("#ffffff");
  farolMat.emissiveColor = cor("#fff4d8");
  farolMat.emissiveIntensity = 0.3;
  const lanternaMat = new B.PBRMaterial(id + "-lanterna", cena);
  lanternaMat.albedoColor = cor("#600000");
  lanternaMat.emissiveColor = cor("#ff1010");
  lanternaMat.emissiveIntensity = 0.4;
  caixa(0.4, 0.14, 0.05, farolMat, -L * 0.34, vao + corpoA * 0.7, C / 2 + 0.01);
  caixa(0.4, 0.14, 0.05, farolMat, L * 0.34, vao + corpoA * 0.7, C / 2 + 0.01);
  caixa(0.45, 0.12, 0.05, lanternaMat, -L * 0.33, vao + corpoA * 0.75, -C / 2 - 0.01);
  caixa(0.45, 0.12, 0.05, lanternaMat, L * 0.33, vao + corpoA * 0.75, -C / 2 - 0.01);

  // rodas
  const rodas = [];
  [[-1, 1], [1, 1], [-1, -1], [1, -1]].forEach(function (p, k) {
    const suporte = new B.TransformNode(id + "-sup" + k, cena);
    suporte.parent = raiz;
    suporte.position.set(p[0] * (L / 2 - 0.08), rodaR, p[1] * C * 0.33);
    const giro = new B.TransformNode(id + "-giro" + k, cena);
    giro.parent = suporte;
    const pneu = B.MeshBuilder.CreateCylinder(id + "-pneu" + k, { height: 0.3, diameter: rodaR * 2, tessellation: 16 }, cena);
    pneu.rotation.z = Math.PI / 2;
    pneu.material = M.pneu;
    pneu.parent = giro;
    const aro = B.MeshBuilder.CreateCylinder(id + "-aro" + k, { height: 0.32, diameter: rodaR * 1.2, tessellation: 10 }, cena);
    aro.rotation.z = Math.PI / 2;
    aro.material = M.aro;
    aro.parent = giro;
    const risco = B.MeshBuilder.CreateBox(id + "-risco" + k, { width: 0.33, height: rodaR * 1.1, depth: 0.1 }, cena);
    risco.material = M.preto;
    risco.parent = giro;
    pecas.push(pneu);
    rodas.push({ suporte: suporte, giro: giro, frente: p[1] > 0 });
  });
  pecas.forEach(function (m) { projetarSombra(m); });

  // partículas: fumaça dos pneus e chama do nitro
  const fumaca = criarFumaca(raiz, -C / 2 + 0.3);
  const chama = criarChamaNitro(raiz, vao + 0.25, -C / 2 - 0.2);

  raiz.metadata = {
    rodas: rodas, farolMat: farolMat, lanternaMat: lanternaMat, pintura: pintura, modelo: modelo,
    fumaca: fumaca, chama: chama, pecas: pecas
  };
  return raiz;
}

export function trocarCor(raiz, corHex) {
  raiz.metadata.pintura.albedoColor = cor(corHex);
}

export function apagarCarro3D(raiz) {
  raiz.metadata.fumaca.dispose();
  raiz.metadata.chama.dispose();
  raiz.dispose(false, true);
}

// Põe o desenho do carro na posição da física
export function atualizarCarro3D(raiz, fis, ent, noite) {
  raiz.position.set(fis.x, alturaDoCarro(fis.x, fis.z), fis.z);
  // inclina o carro conforme o morro: mede a altura 2 m à frente/atrás e dos lados
  const giro = B.Matrix.RotationY(fis.ang);
  const frente = B.Vector3.TransformNormal(B.Axis.Z, giro);
  const lado = B.Vector3.TransformNormal(B.Axis.X, giro);
  const subidaFrente = (alturaDoCarro(fis.x + frente.x * 2, fis.z + frente.z * 2) - alturaDoCarro(fis.x - frente.x * 2, fis.z - frente.z * 2)) / 4;
  const subidaLado = (alturaDoCarro(fis.x + lado.x, fis.z + lado.z) - alturaDoCarro(fis.x - lado.x, fis.z - lado.z)) / 2;
  const eixoFrente = new B.Vector3(frente.x, subidaFrente, frente.z).normalize();
  let eixoLado = new B.Vector3(lado.x, subidaLado, lado.z).normalize();
  let eixoCima = B.Vector3.Cross(eixoFrente, eixoLado).normalize();
  // balanço do carro nas curvas
  const balanco = Math.max(-0.08, Math.min(0.08, -fis.lado * 0.01));
  eixoLado = eixoLado.scale(Math.cos(balanco)).add(eixoCima.scale(Math.sin(balanco))).normalize();
  eixoCima = B.Vector3.Cross(eixoFrente, eixoLado).normalize();
  eixoLado = B.Vector3.Cross(eixoCima, eixoFrente).normalize();
  raiz.rotationQuaternion = B.Quaternion.RotationQuaternionFromAxis(eixoLado, eixoCima, eixoFrente);
  const d = raiz.metadata;
  for (const r of d.rodas) {
    r.giro.rotation.x = fis.girando;
    if (r.frente) r.suporte.rotation.y = -(ent ? ent.virar : 0) * 0.45;
  }
  d.lanternaMat.emissiveIntensity = ent && ent.freio > 0 ? 3 : (noite ? 1.4 : 0.4);
  d.farolMat.emissiveIntensity = noite ? 4 : 0.3;
  // fumaça quando derrapa ou arranca forte
  const derrapando = Math.abs(fis.lado) > 4 && Math.abs(fis.frente) > 6;
  d.fumaca.emitRate = derrapando ? 70 : 0;
  d.chama.emitRate = fis.usandoNitro ? 260 : 0;
}

// ---------- faróis de verdade só no carro do jogador ----------
export function criarFarois(raiz) {
  const luz = new B.SpotLight("farois", new B.Vector3(0, 1, 1.6), new B.Vector3(0, -0.12, 1), 1.0, 8, cena);
  luz.parent = raiz;
  luz.diffuse = cor("#fff0d0");
  luz.range = 90;
  luz.intensity = 0;
  return luz;
}

// ---------- PARTÍCULAS ----------
let texturaFumaca = null;
function texFumaca() {
  if (texturaFumaca) return texturaFumaca;
  texturaFumaca = new B.DynamicTexture("texFumaca", { width: 64, height: 64 }, cena, false);
  const g = texturaFumaca.getContext();
  const grad = g.createRadialGradient(32, 32, 2, 32, 32, 30);
  grad.addColorStop(0, "rgba(255,255,255,1)");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  texturaFumaca.hasAlpha = true;
  texturaFumaca.update();
  return texturaFumaca;
}

function criarFumaca(raiz, z) {
  const ps = new B.ParticleSystem("fumaca", 400, cena);
  ps.particleTexture = texFumaca();
  // o emissor precisa ser uma malha (fica invisível)
  const emissor = B.MeshBuilder.CreateBox("emissorFumaca", { size: 0.01 }, cena);
  emissor.isVisible = false;
  emissor.parent = raiz;
  emissor.position.set(0, 0.3, z);
  ps.emitter = emissor;
  ps.minEmitBox = new B.Vector3(-0.9, 0, 0);
  ps.maxEmitBox = new B.Vector3(0.9, 0, 0);
  ps.color1 = new B.Color4(0.85, 0.85, 0.85, 0.5);
  ps.color2 = new B.Color4(0.7, 0.7, 0.72, 0.4);
  ps.colorDead = new B.Color4(0.6, 0.6, 0.6, 0);
  ps.minSize = 0.8;
  ps.maxSize = 1.6;
  ps.minLifeTime = 0.8;
  ps.maxLifeTime = 1.6;
  ps.addSizeGradient(0, 0.6);
  ps.addSizeGradient(1, 3.5);
  ps.direction1 = new B.Vector3(-0.5, 0.6, -0.5);
  ps.direction2 = new B.Vector3(0.5, 1.2, 0.5);
  ps.minEmitPower = 0.5;
  ps.maxEmitPower = 1.5;
  ps.gravity = new B.Vector3(0, 0.6, 0);
  ps.blendMode = B.ParticleSystem.BLENDMODE_STANDARD;
  ps.emitRate = 0;
  ps.start();
  return ps;
}

function criarChamaNitro(raiz, y, z) {
  const ps = new B.ParticleSystem("nitro", 300, cena);
  ps.particleTexture = texFumaca();
  const emissor = B.MeshBuilder.CreateBox("emissorNitro", { size: 0.01 }, cena);
  emissor.isVisible = false;
  emissor.parent = raiz;
  emissor.position.set(0, y, z);
  ps.emitter = emissor;
  ps.minEmitBox = new B.Vector3(-0.35, 0, 0);
  ps.maxEmitBox = new B.Vector3(0.35, 0, 0);
  ps.color1 = new B.Color4(0.3, 0.6, 1, 1);
  ps.color2 = new B.Color4(0.6, 0.9, 1, 1);
  ps.colorDead = new B.Color4(1, 0.4, 0.1, 0);
  ps.minSize = 0.25;
  ps.maxSize = 0.55;
  ps.minLifeTime = 0.06;
  ps.maxLifeTime = 0.16;
  ps.isLocal = true;
  ps.direction1 = new B.Vector3(-0.1, 0, -1);
  ps.direction2 = new B.Vector3(0.1, 0.1, -1);
  ps.minEmitPower = 8;
  ps.maxEmitPower = 14;
  ps.blendMode = B.ParticleSystem.BLENDMODE_ADD;
  ps.emitRate = 0;
  ps.start();
  return ps;
}

// faíscas de batida: um sistema só, que dispara rajadas no lugar da batida
let faiscas = null;
export function soltarFaiscas(x, z, quantas) {
  if (!faiscas) {
    faiscas = new B.ParticleSystem("faiscas", 300, cena);
    faiscas.particleTexture = texFumaca();
    faiscas.emitter = new B.Vector3(0, 0, 0);
    faiscas.color1 = new B.Color4(1, 0.9, 0.4, 1);
    faiscas.color2 = new B.Color4(1, 0.6, 0.1, 1);
    faiscas.colorDead = new B.Color4(1, 0.2, 0, 0);
    faiscas.minSize = 0.08;
    faiscas.maxSize = 0.2;
    faiscas.minLifeTime = 0.2;
    faiscas.maxLifeTime = 0.5;
    faiscas.direction1 = new B.Vector3(-6, 4, -6);
    faiscas.direction2 = new B.Vector3(6, 8, 6);
    faiscas.gravity = new B.Vector3(0, -20, 0);
    faiscas.blendMode = B.ParticleSystem.BLENDMODE_ADD;
    faiscas.emitRate = 0;
    faiscas.start();
  }
  faiscas.emitter = new B.Vector3(x, 0.8 + alturaDoCarro(x, z), z);
  faiscas.manualEmitCount = quantas;
}

// ---------- MARCAS DE PNEU (thin instances reaproveitadas em círculo) ----------
const MAX_MARCAS = 600;
let marcas = null;
let bufferMarcas = null;
let proximaMarca = 0;

export function deixarMarca(x, z, ang) {
  if (!marcas) {
    marcas = B.MeshBuilder.CreateGround("marcas", { width: 0.28, height: 0.8 }, cena);
    const mat = new B.StandardMaterial("matMarca", cena);
    mat.diffuseColor = new B.Color3(0.05, 0.05, 0.05);
    mat.specularColor = new B.Color3(0, 0, 0);
    mat.alpha = 0.55;
    mat.zOffset = -2;
    marcas.material = mat;
    bufferMarcas = new Float32Array(MAX_MARCAS * 16);
    const zero = B.Matrix.Scaling(0, 0, 0);
    for (let i = 0; i < MAX_MARCAS; i++) zero.copyToArray(bufferMarcas, i * 16);
    marcas.thinInstanceSetBuffer("matrix", bufferMarcas, 16, false);
    marcas.alwaysSelectAsActiveMesh = true;
  }
  B.Matrix.Compose(new B.Vector3(1, 1, 1), B.Quaternion.RotationAxis(B.Axis.Y, ang), new B.Vector3(x, 0.12 + alturaDoCarro(x, z), z))
    .copyToArray(bufferMarcas, proximaMarca * 16);
  proximaMarca = (proximaMarca + 1) % MAX_MARCAS;
  marcas.thinInstanceBufferUpdated("matrix");
}

// ---------- PORTAIS DE CHECKPOINT ----------
function criarPortal(nome, corHex, forca) {
  const raiz = new B.TransformNode(nome, cena);
  const mat = new B.StandardMaterial(nome + "-mat", cena);
  mat.emissiveColor = cor(corHex).scale(forca);
  mat.disableLighting = true;
  const esq = B.MeshBuilder.CreateCylinder(nome + "-e", { height: 9, diameter: 0.8, tessellation: 10 }, cena);
  esq.position.set(-11, 4.5, 0);
  const dir = B.MeshBuilder.CreateCylinder(nome + "-d", { height: 9, diameter: 0.8, tessellation: 10 }, cena);
  dir.position.set(11, 4.5, 0);
  const topo = B.MeshBuilder.CreateBox(nome + "-t", { width: 22.8, height: 1, depth: 0.6 }, cena);
  topo.position.set(0, 9, 0);
  [esq, dir, topo].forEach(function (m) { m.material = mat; m.parent = raiz; });
  const cortina = B.MeshBuilder.CreatePlane(nome + "-c", { width: 22, height: 9, sideOrientation: B.Mesh.DOUBLESIDE }, cena);
  const matC = new B.StandardMaterial(nome + "-matc", cena);
  matC.emissiveColor = cor(corHex);
  matC.disableLighting = true;
  matC.alpha = 0.12;
  cortina.material = matC;
  cortina.position.set(0, 4.5, 0);
  cortina.parent = raiz;
  raiz.setEnabled(false);
  raiz.metadata = { mat: mat, corOriginal: cor(corHex).scale(forca) };
  return raiz;
}

let portalProximo = null;
let portalDepois = null;
export function portais() {
  if (!portalProximo) {
    portalProximo = criarPortal("portal1", "#30e0ff", 1.4);
    portalDepois = criarPortal("portal2", "#ffd040", 0.6);
  }
  return { proximo: portalProximo, depois: portalDepois };
}

export function posicionarPortal(portal, ponto, seguinte, chegada) {
  if (!ponto) { portal.setEnabled(false); return; }
  portal.setEnabled(true);
  portal.position.set(ponto[0], alturaTerreno(ponto[0], ponto[1]), ponto[1]);
  if (seguinte) portal.rotation.y = Math.atan2(seguinte[0] - ponto[0], seguinte[1] - ponto[1]);
  portal.metadata.mat.emissiveColor = chegada ? new B.Color3(1.4, 1.4, 1.4) : portal.metadata.corOriginal;
}

// ---------- MARCADORES DAS CORRIDAS NO MUNDO ABERTO ----------
export function criarMarcador(corrida) {
  const raiz = new B.TransformNode("marcador-" + corrida.id, cena);
  const corHex = corrida.horario === "noite" ? "#a060ff" : corrida.regiao === "deserto" ? "#ffa030" : "#30e0ff";
  const feixe = B.MeshBuilder.CreateCylinder("feixe-" + corrida.id, { height: 70, diameter: 12, tessellation: 24, cap: B.Mesh.NO_CAP, sideOrientation: B.Mesh.DOUBLESIDE }, cena);
  const matF = new B.StandardMaterial("matFeixe-" + corrida.id, cena);
  matF.emissiveColor = cor(corHex);
  matF.disableLighting = true;
  matF.alpha = 0.18;
  feixe.material = matF;
  feixe.position.y = 35;
  feixe.parent = raiz;
  const anel = B.MeshBuilder.CreateTorus("anel-" + corrida.id, { diameter: 12, thickness: 0.5, tessellation: 40 }, cena);
  const matA = new B.StandardMaterial("matAnel-" + corrida.id, cena);
  matA.emissiveColor = cor(corHex).scale(1.5);
  matA.disableLighting = true;
  anel.material = matA;
  anel.position.y = 0.3;
  anel.parent = raiz;
  // placa com o nome
  const placa = B.MeshBuilder.CreatePlane("placa-" + corrida.id, { width: 24, height: 6 }, cena);
  const tex = new B.DynamicTexture("texPlaca-" + corrida.id, { width: 512, height: 128 }, cena, true);
  const g = tex.getContext();
  g.fillStyle = "rgba(10,10,20,0.8)";
  g.fillRect(0, 0, 512, 128);
  g.strokeStyle = corHex;
  g.lineWidth = 8;
  g.strokeRect(4, 4, 504, 120);
  g.fillStyle = "#ffffff";
  g.font = "bold 46px Arial";
  g.textAlign = "center";
  g.fillText(corrida.nome, 256, 80);
  tex.update();
  tex.hasAlpha = true;
  const matP = new B.StandardMaterial("matPlaca-" + corrida.id, cena);
  matP.diffuseTexture = tex;
  matP.emissiveTexture = tex;
  matP.disableLighting = true;
  matP.useAlphaFromDiffuseTexture = true;
  placa.material = matP;
  placa.billboardMode = B.Mesh.BILLBOARDMODE_ALL;
  placa.position.y = 20;
  placa.parent = raiz;
  if (brilho) brilho.addExcludedMesh(placa);
  raiz.position.set(corrida.pontos[0][0], alturaTerreno(corrida.pontos[0][0], corrida.pontos[0][1]), corrida.pontos[0][1]);
  raiz.metadata = { anel: anel };
  return raiz;
}
