// ASFALTO LIVRE - arquivo principal: junta mundo, carros, corridas, menus e controles
import { carregar, salvar, dados } from "./salvar.js";
import { CARROS, CORRIDAS, CAMPEONATO, corridaPorId, statsDoCarro, visualAleatorio } from "./dados.js";
import { criarCarroFisico, atualizarCarro, colidirCarros } from "./fisica.js";
import { pensar, precisaResgate, resgatar } from "./ia.js";
import {
  criarCorrida, atualizarCorrida, posicoes, posicaoDoJogador, ajustarBorracha,
  premioPorColocacao, totalVoltas
} from "./corrida.js";
import { estradaMaisPerto, alturaDoCarro, alturaChao } from "./mundo.js";
import * as CENA from "./cena.js";
import {
  criarCarro3D, atualizarCarro3D, apagarCarro3D, criarFarois, soltarFaiscas, deixarMarca,
  portais, posicionarPortal, criarMarcador, carregarModelos
} from "./carros3d.js";
import * as UI from "./interface.js";
import * as SOM from "./audio.js";
import { montarTrafego, atualizarTrafego, mostrarTrafego, colidirTrafego } from "./trafego.js";
import { montarPedestres, atualizarPedestres } from "./pedestres.js";
import { montarBiomas, atualizarBiomas } from "./biomas.js";
import { montarAnuncios, atualizarAnuncios } from "./anuncios.js";
import { montarParque, atualizarParque } from "./parque.js";
import { montarBecos, atualizarBecos } from "./becos.js";
import { montarCidade, atualizarCidade } from "./cidade.js";

const B = window.BABYLON;
const $ = UI.$;

// ---------------- MOTOR GRÁFICO ----------------
const CHAVE_QUALIDADE = "asfalto-livre-qualidade";
let qualidade = null;
try { qualidade = localStorage.getItem(CHAVE_QUALIDADE); } catch (e) {}
if (!CENA.QUALIDADES[qualidade]) qualidade = CENA.qualidadeSugerida();

const canvas = $("tela");
const engine = new B.Engine(canvas, qualidade !== "baixa", { stencil: true }, false);
CENA.montarCena(engine, qualidade);
const cena = CENA.cena;
const camera = CENA.camera;
montarTrafego(CENA.QUALIDADES[qualidade].natureza);
montarPedestres(CENA.QUALIDADES[qualidade].natureza);
montarBiomas(CENA.QUALIDADES[qualidade].natureza);
montarAnuncios(CENA.QUALIDADES[qualidade].natureza);
montarParque();
montarBecos(CENA.QUALIDADES[qualidade].natureza);
montarCidade();
carregar();
// se o carro salvo não existe mais, volta para o primeiro
if (!CARROS.some(function (c) { return c.id === dados.carroAtual; })) dados.carroAtual = CARROS[0].id;
// carrega os modelos 3D prontos antes de montar os carros
await carregarModelos(CARROS);

// ---------------- ESTADO DO JOGO ----------------
let modo = "menu";        // menu, livre, corrida, pausa
let hora = 10;
let corrida = null;
let campeonatoAtivo = false;
let menuDeVolta = "menu-principal";
const jogador = { fis: null, malha: null, farol: null, ent: { acel: 0, freio: 0, virar: 0, mao: false, nitro: false } };
let rivais = [];          // participantes do computador com desenho 3D

function carroAtual() {
  return CARROS.find(function (c) { return c.id === dados.carroAtual; });
}

function statsAtuais() {
  return statsDoCarro(carroAtual(), dados.carros[dados.carroAtual]);
}

// cria (ou recria) o carro do jogador mantendo o lugar onde ele está
function montarJogador(x, z, ang) {
  if (jogador.malha) apagarCarro3D(jogador.malha);
  const modelo = carroAtual();
  const antigo = jogador.fis;
  jogador.fis = criarCarroFisico(statsAtuais(),
    x !== undefined ? x : (antigo ? antigo.x : 0),
    z !== undefined ? z : (antigo ? antigo.z : 40),
    ang !== undefined ? ang : (antigo ? antigo.ang : Math.PI));
  const meu = dados.carros[dados.carroAtual];
  jogador.malha = criarCarro3D(modelo, meu.cor, meu.visual);
  jogador.farol = criarFarois(jogador.malha);
}
montarJogador(0, 40, Math.PI);

const marcadores = CORRIDAS.map(function (c) { return { corrida: c, malha: criarMarcador(c) }; });
function mostrarMarcadores(sim) {
  marcadores.forEach(function (m) { m.malha.setEnabled(sim); });
}

// ---------------- CONTROLES ----------------
const teclas = {};
const toque = { esquerda: false, direita: false, acel: false, freio: false, nitro: false, mao: false };
let virarSuave = 0;
let botoesControleAntes = [];

document.addEventListener("keydown", function (e) {
  const t = e.key.toLowerCase();
  if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(t) && modo !== "menu") e.preventDefault();
  teclas[t] = true;
  if (e.repeat) return;
  if (t === "escape" || t === "p") alternarPausa();
  if (t === "c") trocarCamera();
  if (t === "r") voltarParaPista();
  if (t === "m") SOM.alternarSom();
  if (t === "e" || t === "enter") entrarNaCorridaPerto();
  if (t === "f") alternarTelaCheia();
});
document.addEventListener("keyup", function (e) { teclas[e.key.toLowerCase()] = false; });
window.addEventListener("blur", function () { for (const k in teclas) teclas[k] = false; });

document.querySelectorAll("[data-controle]").forEach(function (b) {
  const nome = b.dataset.controle;
  function apertar(e) { e.preventDefault(); toque[nome] = true; b.classList.add("apertado"); SOM.iniciarSom(); }
  function soltar() { toque[nome] = false; b.classList.remove("apertado"); }
  b.addEventListener("pointerdown", apertar);
  b.addEventListener("pointerup", soltar);
  b.addEventListener("pointerleave", soltar);
  b.addEventListener("pointercancel", soltar);
});

function lerControle() {
  const lista = navigator.getGamepads ? navigator.getGamepads() : [];
  for (const g of lista) {
    if (!g) continue;
    const botao = function (i) { return g.buttons[i] ? g.buttons[i].value : 0; };
    const apertou = function (i) { return g.buttons[i] && g.buttons[i].pressed && !botoesControleAntes[i]; };
    if (apertou(9)) alternarPausa();
    if (apertou(3)) trocarCamera();
    if (apertou(2)) entrarNaCorridaPerto();
    botoesControleAntes = g.buttons.map(function (b) { return b.pressed; });
    let eixo = g.axes[0] || 0;
    if (Math.abs(eixo) < 0.15) eixo = 0;
    return { acel: botao(7), freio: botao(6), virar: eixo, nitro: botao(0) > 0.5, mao: botao(1) > 0.5 };
  }
  return null;
}

function lerEntrada(dt) {
  const ctrl = lerControle();
  let acel = (teclas["w"] || teclas["arrowup"] || toque.acel) ? 1 : 0;
  let freio = (teclas["s"] || teclas["arrowdown"] || toque.freio) ? 1 : 0;
  let alvo = 0;
  if (teclas["a"] || teclas["arrowleft"] || toque.esquerda) alvo -= 1;
  if (teclas["d"] || teclas["arrowright"] || toque.direita) alvo += 1;
  // teclado vira aos poucos (fica mais fácil de controlar)
  const rapidez = alvo === 0 ? 7 : 4.5;
  virarSuave += Math.max(-rapidez * dt, Math.min(rapidez * dt, alvo - virarSuave));
  let virar = virarSuave;
  let mao = teclas[" "] || toque.mao;
  let nitro = teclas["shift"] || toque.nitro;
  if (ctrl) {
    acel = Math.max(acel, ctrl.acel);
    freio = Math.max(freio, ctrl.freio);
    if (ctrl.virar !== 0) virar = ctrl.virar;
    mao = mao || ctrl.mao;
    nitro = nitro || ctrl.nitro;
  }
  return { acel: acel, freio: freio, virar: virar, mao: mao, nitro: nitro };
}

// ---------------- CÂMERA ----------------
const CAMERAS = [{ dist: 7.5, alt: 2.6 }, { dist: 11.5, alt: 4 }, { dist: -0.4, alt: 1.25 }];
let camModo = 0;
let tremor = 0;
const camPos = new B.Vector3(0, 6, 50);
// câmera 360: giro em volta do carro (camGiro) e altura do olhar (camAltura)
let camGiro = 0;
let camAltura = 0;
let semMexerCamera = 99;   // segundos sem mexer na câmera (depois ela volta para trás do carro)

function trocarCamera() { camModo = (camModo + 1) % CAMERAS.length; }

function girarCamera(giro, altura) {
  camGiro += giro;
  camAltura = Math.max(-0.35, Math.min(1.2, camAltura + altura));
  semMexerCamera = 0;
}

// mouse ou dedo arrastando na tela gira a câmera
let arrastando = null;
canvas.addEventListener("pointerdown", function (e) {
  if (modo !== "livre" && modo !== "corrida") return;
  arrastando = { id: e.pointerId, x: e.clientX, y: e.clientY };
  canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener("pointermove", function (e) {
  if (!arrastando || arrastando.id !== e.pointerId) return;
  girarCamera(-(e.clientX - arrastando.x) * 0.006, (e.clientY - arrastando.y) * 0.004);
  arrastando.x = e.clientX;
  arrastando.y = e.clientY;
});
function soltarCamera(e) { if (arrastando && arrastando.id === e.pointerId) arrastando = null; }
canvas.addEventListener("pointerup", soltarCamera);
canvas.addEventListener("pointercancel", soltarCamera);
canvas.style.touchAction = "none";

// teclas I J K L (W A S D já dirigem o carro) e o analógico direito do controle
function girarCameraPeloTeclado(dt) {
  let g = 0;
  let a = 0;
  if (teclas["j"]) g += 1;
  if (teclas["l"]) g -= 1;
  if (teclas["i"]) a += 1;
  if (teclas["k"]) a -= 1;
  const lista = navigator.getGamepads ? navigator.getGamepads() : [];
  for (const pad of lista) {
    if (!pad) continue;
    const ex = pad.axes[2] || 0;
    const ey = pad.axes[3] || 0;
    if (Math.abs(ex) > 0.2) g -= ex;
    if (Math.abs(ey) > 0.2) a += ey;
    break;
  }
  if (g !== 0 || a !== 0) girarCamera(g * 2.4 * dt, a * 1.2 * dt);
}

function atualizarCamera(dt, instantanea) {
  const f = jogador.fis;
  const c = CAMERAS[camModo];
  // sem mexer por um tempo, a câmera volta sozinha para trás do carro
  if (!instantanea) {
    girarCameraPeloTeclado(dt);
    semMexerCamera += dt;
    if (semMexerCamera > 2.5 && !arrastando) {
      camGiro = Math.atan2(Math.sin(camGiro), Math.cos(camGiro));
      const volta = 1 - Math.exp(-dt * 3);
      camGiro -= camGiro * volta;
      camAltura -= camAltura * volta;
    }
  }
  const fx = Math.sin(f.ang + camGiro);
  const fz = Math.cos(f.ang + camGiro);
  const alturaCarro = alturaDoCarro(f.x, f.z);
  const alvo = new B.Vector3(f.x - fx * c.dist, alturaCarro + c.alt + camAltura * Math.max(1, Math.abs(c.dist)), f.z - fz * c.dist);
  // a câmera não pode entrar dentro do morro
  alvo.y = Math.max(alvo.y, alturaChao(alvo.x, alvo.z) + 1);
  const suave = instantanea || semMexerCamera < 0.2 ? 1 : 1 - Math.exp(-dt * (camModo === 2 ? 30 : 6));
  camPos.x += (alvo.x - camPos.x) * suave;
  camPos.y += (alvo.y - camPos.y) * suave;
  camPos.z += (alvo.z - camPos.z) * suave;
  camera.position.copyFrom(camPos);
  if (tremor > 0) {
    camera.position.x += (Math.random() - 0.5) * tremor;
    camera.position.y += (Math.random() - 0.5) * tremor;
    tremor = Math.max(0, tremor - dt * 3);
  }
  const olhar = camModo === 2 ? 30 : 6;
  const alturaLonge = alturaDoCarro(f.x + fx * olhar, f.z + fz * olhar);
  const olharAltura = camModo === 2 ? -camAltura * olhar * 0.6 : 0;
  camera.setTarget(new B.Vector3(f.x + fx * olhar, (alturaCarro + alturaLonge) / 2 + (camModo === 2 ? 1.1 : 1.2) + olharAltura, f.z + fz * olhar));
  const vel = Math.abs(f.frente) / f.stats.vmax;
  const fovAlvo = 1.0 + vel * 0.22 + (f.usandoNitro ? 0.12 : 0);
  camera.fov += (fovAlvo - camera.fov) * Math.min(1, dt * 4);
}

// ---------------- MUNDO ABERTO ----------------
let corridaPerto = null;
let drift = 0;
let semDrift = 0;

function irParaMundoAberto() {
  modo = "livre";
  UI.abrirMenu(null);
  UI.mostrar("hud");
  UI.mostrar("info-livre");
  UI.esconder("info-corrida");
  UI.esconder("seta");
  UI.esconder("contagem");
  mostrarToque(true);
  mostrarMarcadores(true);
  mostrarTrafego(true);
  posicionarPortal(portais().proximo, null);
  posicionarPortal(portais().depois, null);
}

function atualizarLivre(dt) {
  const ent = lerEntrada(dt);
  jogador.ent = ent;
  atualizarCarro(jogador.fis, ent, dt);
  colidirTrafego(jogador.fis);
  // perto de alguma corrida?
  corridaPerto = null;
  for (const m of marcadores) {
    const p = m.corrida.pontos[0];
    if (Math.hypot(p[0] - jogador.fis.x, p[1] - jogador.fis.z) < 9) corridaPerto = m.corrida;
  }
  // pontos de drift viram dinheiro
  const f = jogador.fis;
  if (Math.abs(f.lado) > 4 && f.frente > 10) {
    drift += Math.abs(f.lado) * dt * 20;
    semDrift = 0;
  } else if (drift > 0) {
    semDrift += dt;
    if (semDrift > 0.6) {
      if (drift > 100) {
        const ganho = Math.floor(drift / 10);
        dados.dinheiro += ganho;
        salvar();
        UI.avisar("DRIFT! +$ " + ganho, 1.8);
        SOM.bip(880, 0.12);
      }
      drift = 0;
    }
  }
}

function entrarNaCorridaPerto() {
  if (modo !== "livre" || !corridaPerto) return;
  abrirMenuCorrida(corridaPerto);
}

// ---------------- CORRIDAS ----------------
let corridaEscolhida = null;

function abrirMenuCorrida(def) {
  corridaEscolhida = def;
  modo = "pausa";
  mostrarToque(false);
  UI.abrirMenu("menu-corrida");
  $("mc-nome").textContent = def.nome;
  const horario = { dia: "DE DIA", tarde: "NO PÔR DO SOL", noite: "À NOITE" }[def.horario];
  const voltas = def.voltas > 0 ? def.voltas + " VOLTAS" : "IDA (SPRINT)";
  $("mc-info").textContent = voltas + " · " + horario + " · PRÊMIO $ " + def.premio.toLocaleString("pt-BR");
  const recorde = dados.recordes[def.id];
  const medalha = dados.medalhas[def.id] || 0;
  const nomes = ["OURO", "PRATA", "BRONZE"];
  $("mc-medalhas").innerHTML = def.medalhas.map(function (t, i) {
    const ganha = medalha >= 3 - i;
    return "<span class='" + (ganha ? "ganha" : "") + "'>" + (ganha ? "★ " : "☆ ") + nomes[i] + " " + UI.formatarTempo(t) + "</span>";
  }).join("") + "<span>RECORDE " + (recorde ? UI.formatarTempo(recorde) : "-") + "</span>";
}

function iniciarCorrida(def, tipo) {
  limparCorrida();
  corridaEscolhida = def;
  const nivelIA = CARROS.findIndex(function (c) { return c.id === dados.carroAtual; });
  corrida = criarCorrida(def, tipo, statsAtuais(), nivelIA);
  // o carro do jogador passa a ser o da corrida
  jogador.fis = corrida.jogador.carro;
  rivais = corrida.participantes.filter(function (p) { return p.piloto; });
  rivais.forEach(function (p) { p.malha = criarCarro3D(p.modelo, p.cor, visualAleatorio()); });
  hora = CENA.HORARIOS[def.horario];
  CENA.aplicarHora(hora);
  modo = "corrida";
  UI.abrirMenu(null);
  UI.mostrar("hud");
  UI.mostrar("info-corrida");
  UI.esconder("info-livre");
  UI.esconder("dica");
  UI.mostrar("seta");
  UI.mostrar("contagem");
  $("hud-total").textContent = "/" + corrida.participantes.length;
  mostrarToque(true);
  mostrarMarcadores(false);
  mostrarTrafego(false); // o trânsito some durante as corridas
  atualizarCamera(0, true);
  SOM.iniciarSom();
}

function limparCorrida() {
  rivais.forEach(function (p) { if (p.malha) apagarCarro3D(p.malha); });
  rivais = [];
  corrida = null;
}

function atualizarCorridaPasso(dt) {
  const eventos = atualizarCorrida(corrida, dt);
  for (const ev of eventos) {
    if (ev.tipo === "bip") { $("contagem").textContent = ev.numero; SOM.bip(440, 0.25, 0.12); }
    if (ev.tipo === "largada") { $("contagem").textContent = "VAI!"; SOM.bip(880, 0.5, 0.14); setTimeout(function () { UI.esconder("contagem"); }, 800); }
    if (ev.tipo === "checkpoint") SOM.bip(1200, 0.08);
    if (ev.tipo === "volta") { UI.avisar(ev.volta === corrida.def.voltas ? "ÚLTIMA VOLTA!" : "VOLTA " + ev.volta, 2); SOM.bip(990, 0.2); }
    if (ev.tipo === "chegada") { setTimeout(terminarCorrida, 900); SOM.bip(660, 0.15); SOM.bip(990, 0.4); }
  }
  if (corrida.estado === "contagem" && corrida.contagem <= 3) $("contagem").textContent = Math.ceil(corrida.contagem);
  if (Math.random() < 0.05) ajustarBorracha(corrida);
  for (const p of corrida.participantes) {
    let ent = { acel: 0, freio: 1, virar: 0, mao: false, nitro: false };
    if (p === corrida.jogador) {
      if (corrida.estado === "correndo") ent = lerEntrada(dt);
      else if (corrida.estado === "fim") ent = { acel: 0.3, freio: 0, virar: 0, mao: false, nitro: false };
      jogador.ent = ent;
    } else if (corrida.estado !== "contagem") {
      ent = pensar(p.piloto, dt);
      if (precisaResgate(p.piloto)) resgatar(p.piloto);
    }
    p.ent = ent;
    atualizarCarro(p.carro, ent, dt);
  }
  colidirCarros(corrida.participantes.map(function (p) { return p.carro; }));
}

function terminarCorrida() {
  if (!corrida) return;
  const def = corrida.def;
  const j = corrida.jogador;
  let premio = 0;
  let titulo;
  let linhas;
  if (corrida.modo === "corrida") {
    const ordem = posicoes(corrida);
    const colocacao = ordem.indexOf(j) + 1;
    premio = premioPorColocacao(def, colocacao);
    if (colocacao === 1) dados.vitorias++;
    titulo = colocacao === 1 ? "VITÓRIA!" : colocacao + "º LUGAR";
    linhas = ordem.map(function (p, i) {
      return [(i + 1) + "º", p.nome, p.terminou ? UI.formatarTempo(p.tempoFinal) : "correndo"];
    });
    if (campeonatoAtivo) {
      ordem.forEach(function (p, i) {
        dados.campeonato.pontos[p.nome] = (dados.campeonato.pontos[p.nome] || 0) + (CAMPEONATO.pontos[i] || 0);
      });
      dados.campeonato.etapa++;
    }
  } else {
    const t = j.tempoFinal;
    const antes = dados.medalhas[def.id] || 0;
    let medalha = 0;
    if (t <= def.medalhas[2]) medalha = 1;
    if (t <= def.medalhas[1]) medalha = 2;
    if (t <= def.medalhas[0]) medalha = 3;
    // prêmio só pela medalha nova (não dá para ganhar a mesma várias vezes)
    const valores = [0, 0.15, 0.3, 0.5];
    if (medalha > antes) {
      premio = Math.round(def.premio * (valores[medalha] - valores[antes]) / 10) * 10;
      dados.medalhas[def.id] = medalha;
    }
    const recordeAntes = dados.recordes[def.id];
    const novoRecorde = !recordeAntes || t < recordeAntes;
    if (novoRecorde) dados.recordes[def.id] = t;
    titulo = ["SEM MEDALHA", "BRONZE!", "PRATA!", "OURO!"][medalha];
    linhas = [
      ["", "SEU TEMPO", UI.formatarTempo(t) + (novoRecorde ? " (RECORDE)" : "")],
      ["★", "OURO", UI.formatarTempo(def.medalhas[0])],
      ["★", "PRATA", UI.formatarTempo(def.medalhas[1])],
      ["★", "BRONZE", UI.formatarTempo(def.medalhas[2])]
    ];
    if (isFinite(corrida.melhorVolta) && def.voltas > 1) linhas.push(["", "MELHOR VOLTA", UI.formatarTempo(corrida.melhorVolta)]);
  }
  dados.dinheiro += premio;
  salvar();
  modo = "pausa";
  mostrarToque(false);
  SOM.pararMotor();
  UI.abrirMenu("menu-resultado");
  $("res-titulo").textContent = titulo;
  $("res-tabela").innerHTML = UI.tabela(linhas, corrida.modo === "corrida" ? "VOCÊ" : "SEU TEMPO");
  $("res-premio").textContent = premio > 0 ? "+ $ " + premio.toLocaleString("pt-BR") : "";
  $("res-repetir").classList.toggle("escondido", campeonatoAtivo);
}

function sairDaCorrida() {
  const def = corridaEscolhida;
  limparCorrida();
  campeonatoAtivo = false;
  // volta para o mundo aberto ao lado do marcador da corrida
  const p = def ? def.pontos[0] : [0, 40];
  const prox = def ? def.pontos[1] : [0, 0];
  montarJogador(p[0] - (prox[0] - p[0]) * 0.1, p[1] - (prox[1] - p[1]) * 0.1, Math.atan2(prox[0] - p[0], prox[1] - p[1]));
  atualizarCamera(0, true);
  irParaMundoAberto();
}

// ---------------- CAMPEONATO ----------------
function abrirCampeonato() {
  if (!dados.campeonato) dados.campeonato = { etapa: 0, pontos: {} };
  salvar();
  modo = "pausa";
  mostrarToque(false);
  UI.abrirMenu("menu-campeonato");
  const c = dados.campeonato;
  const total = CAMPEONATO.corridas.length;
  const tabela = Object.keys(c.pontos).map(function (n) { return [n, c.pontos[n]]; })
    .sort(function (a, b) { return b[1] - a[1]; })
    .map(function (l, i) { return [(i + 1) + "º", l[0], l[1] + " pts"]; });
  $("camp-titulo").textContent = CAMPEONATO.nome;
  $("camp-tabela").innerHTML = tabela.length ? UI.tabela(tabela, "VOCÊ") : "<p>5 corridas. Quem somar mais pontos leva a copa e $ " + CAMPEONATO.premio.toLocaleString("pt-BR") + ".</p>";
  $("camp-premio").textContent = "";
  if (c.etapa >= total) {
    // fim do campeonato
    const campeao = tabela[0][1];
    $("camp-etapa").textContent = "CAMPEONATO ENCERRADO · CAMPEÃO: " + campeao;
    if (campeao === "VOCÊ") {
      dados.dinheiro += CAMPEONATO.premio;
      dados.copas++;
      $("camp-premio").textContent = "🏆 VOCÊ GANHOU A COPA! + $ " + CAMPEONATO.premio.toLocaleString("pt-BR");
    } else {
      $("camp-premio").textContent = "Não foi dessa vez. Melhore o carro na garagem e tente de novo!";
    }
    dados.campeonato = null;
    salvar();
    $("camp-proxima").textContent = "NOVO CAMPEONATO";
    $("camp-proxima").onclick = function () { abrirCampeonato(); };
    return;
  }
  const proxima = corridaPorId(CAMPEONATO.corridas[c.etapa]);
  $("camp-etapa").textContent = "ETAPA " + (c.etapa + 1) + " DE " + total + " · " + proxima.nome;
  $("camp-proxima").textContent = "CORRER: " + proxima.nome;
  $("camp-proxima").onclick = function () {
    campeonatoAtivo = true;
    iniciarCorrida(proxima, "corrida");
  };
}

// ---------------- MENUS ----------------
function mostrarToque(sim) {
  const ehToque = document.documentElement.classList.contains("toque");
  $("toque").classList.toggle("escondido", !(sim && ehToque));
}

function atualizarInfoSave() {
  $("info-save").textContent = "$ " + dados.dinheiro.toLocaleString("pt-BR") + " · " + carroAtual().nome +
    " · " + dados.vitorias + " vitórias · " + dados.copas + " copas";
  $("botao-qualidade").textContent = "GRÁFICOS: " + { alta: "ALTOS", media: "MÉDIOS", baixa: "BAIXOS" }[qualidade];
}

function abrirMenuPrincipal() {
  limparCorrida();
  campeonatoAtivo = false;
  modo = "menu";
  mostrarTrafego(true);
  mostrarToque(false);
  UI.esconder("hud");
  SOM.pararMotor();
  UI.abrirMenu("menu-principal");
  atualizarInfoSave();
}

function abrirGaragem(deOnde) {
  menuDeVolta = deOnde;
  UI.abrirMenu("menu-garagem");
  UI.montarGaragem(function (id, mudou) {
    if (mudou) montarJogador();
  });
}

function alternarPausa() {
  if (modo === "livre" || modo === "corrida") {
    const emCorrida = modo === "corrida";
    modo = "pausa";
    mostrarToque(false);
    SOM.pararMotor();
    UI.abrirMenu("menu-pausa");
    $("pausa-reiniciar").classList.toggle("escondido", !emCorrida || campeonatoAtivo);
    $("pausa-sair").classList.toggle("escondido", !emCorrida);
    $("pausa-garagem").classList.toggle("escondido", emCorrida);
    $("menu-pausa").dataset.volta = emCorrida ? "corrida" : "livre";
  } else if (modo === "pausa" && !$("menu-pausa").classList.contains("escondido")) {
    continuar();
  }
}

function continuar() {
  modo = $("menu-pausa").dataset.volta || "livre";
  UI.abrirMenu(null);
  mostrarToque(true);
}

function clicar(id, funcao) {
  $(id).addEventListener("click", function () { SOM.iniciarSom(); funcao(); });
}
clicar("botao-dirigir", function () { atualizarCamera(0, true); irParaMundoAberto(); });
clicar("botao-campeonato", abrirCampeonato);
clicar("botao-garagem", function () { abrirGaragem("menu-principal"); });
clicar("botao-qualidade", function () {
  const ordem = ["alta", "media", "baixa"];
  const nova = ordem[(ordem.indexOf(qualidade) + 1) % 3];
  try { localStorage.setItem(CHAVE_QUALIDADE, nova); } catch (e) {}
  location.reload();
});
clicar("gar-voltar", function () {
  if (menuDeVolta === "menu-pausa") { UI.abrirMenu("menu-pausa"); } else abrirMenuPrincipal();
});
clicar("mc-corrida", function () { iniciarCorrida(corridaEscolhida, "corrida"); });
clicar("mc-tempo", function () { iniciarCorrida(corridaEscolhida, "tempo"); });
clicar("mc-sair", function () { irParaMundoAberto(); });
clicar("res-continuar", function () { if (campeonatoAtivo) { limparCorrida(); abrirCampeonato(); } else sairDaCorrida(); });
clicar("res-repetir", function () { iniciarCorrida(corridaEscolhida, corrida ? corrida.modo : "corrida"); });
clicar("camp-sair", abrirMenuPrincipal);
clicar("pausa-continuar", continuar);
clicar("pausa-reiniciar", function () { iniciarCorrida(corridaEscolhida, corrida.modo); });
clicar("pausa-sair", sairDaCorrida);
clicar("pausa-garagem", function () { abrirGaragem("menu-pausa"); });
clicar("pausa-menu", abrirMenuPrincipal);
clicar("botao-pausa", alternarPausa);

// ---------------- TELA CHEIA ----------------
// os botões de dentro do jogo usam o mesmo botão TELA CHEIA que fica embaixo do jogo
function alternarTelaCheia() {
  $("botao-tela-cheia").click();
}
["menu-tela-cheia", "pausa-tela-cheia", "hud-tela-cheia"].forEach(function (id) {
  $(id).addEventListener("click", function () { alternarTelaCheia(); $(id).blur(); });
});
function atualizarBotoesTelaCheia() {
  const cheia = document.fullscreenElement || document.webkitFullscreenElement ||
    document.querySelector(".area-jogo").classList.contains("tela-cheia-falsa");
  document.querySelectorAll(".botao-tela-cheia-jogo").forEach(function (b) {
    b.textContent = cheia ? "SAIR DA TELA CHEIA" : "TELA CHEIA";
  });
}
document.addEventListener("fullscreenchange", atualizarBotoesTelaCheia);
document.addEventListener("webkitfullscreenchange", atualizarBotoesTelaCheia);
$("botao-tela-cheia").addEventListener("click", function () { setTimeout(atualizarBotoesTelaCheia, 50); });

// ---------------- VOLTAR PARA A PISTA (R) ----------------
function voltarParaPista() {
  const f = jogador.fis;
  if (modo === "livre") {
    const e = estradaMaisPerto(f.x, f.z);
    const angAtual = f.ang;
    // escolhe o sentido da estrada mais parecido com o do carro
    let ang = e.ang;
    if (Math.cos(ang - angAtual) < 0) ang += Math.PI;
    f.x = e.x; f.z = e.z; f.ang = ang;
  } else if (modo === "corrida" && corrida.estado === "correndo") {
    const pts = corrida.def.pontos;
    const a = pts[corrida.jogador.ultimoCp];
    const b = pts[corrida.jogador.proximo];
    f.x = a[0]; f.z = a[1];
    f.ang = Math.atan2(b[0] - a[0], b[1] - a[1]);
  } else {
    return;
  }
  f.vx = 0; f.vz = 0; f.frente = 0; f.lado = 0;
  atualizarCamera(0, true);
}

// ---------------- HUD ----------------
let quadro = 0;
function atualizarHUD(dt) {
  const f = jogador.fis;
  UI.atualizarVelocimetro(f);
  UI.atualizarAvisos(dt);
  quadro++;
  if (modo === "livre") {
    if (quadro % 15 === 0) UI.atualizarRegiao(f.x, f.z);
    if (corridaPerto) {
      UI.mostrar("dica");
      $("dica").innerHTML = "<button id='botao-entrar'>" + corridaPerto.nome + " · ENTRAR (E)</button>";
      $("botao-entrar").onclick = entrarNaCorridaPerto;
    } else {
      UI.esconder("dica");
    }
    if (drift > 30) { UI.mostrar("drift"); $("drift").textContent = "DRIFT " + Math.floor(drift); } else UI.esconder("drift");
    if (quadro % 3 === 0) {
      UI.desenharMapa(f, {
        marcadores: marcadores.map(function (m) { return { x: m.corrida.pontos[0][0], z: m.corrida.pontos[0][1], cor: "#30e0ff" }; })
      });
    }
  } else if (modo === "corrida" && corrida) {
    UI.esconder("drift");
    const j = corrida.jogador;
    $("hud-posicao").textContent = corrida.modo === "corrida" ? posicaoDoJogador(corrida) : "-";
    const n = corrida.def.pontos.length;
    $("hud-volta").textContent = corrida.fechada
      ? Math.min(j.volta, corrida.def.voltas) + "/" + totalVoltas(corrida)
      : Math.min(j.cpsFeitos, n - 1) + "/" + (n - 1);
    $("hud-tempo").textContent = UI.formatarTempo(corrida.tempo);
    $("hud-melhor").textContent = UI.formatarTempo(corrida.melhorVolta);
    // seta apontando para o próximo checkpoint
    const alvo = corrida.def.pontos[j.proximo];
    const rel = Math.atan2(alvo[0] - f.x, alvo[1] - f.z) - f.ang;
    $("seta").style.transform = "rotate(" + (-rel) + "rad)";
    if (quadro % 3 === 0) {
      UI.desenharMapa(f, {
        rota: corrida.def.pontos, fechada: corrida.fechada, proximo: alvo,
        rivais: rivais.map(function (p) { return { x: p.carro.x, z: p.carro.z, cor: p.cor }; })
      });
    }
    // portais: o próximo checkpoint e o seguinte
    const pts = corrida.def.pontos;
    const ultimoDaVolta = corrida.fechada ? j.proximo === 0 && j.volta === corrida.def.voltas : j.proximo === n - 1;
    const p2 = corrida.fechada ? (j.proximo + 1) % n : Math.min(n - 1, j.proximo + 1);
    posicionarPortal(portais().proximo, pts[j.proximo], pts[(j.proximo + 1) % n], ultimoDaVolta);
    posicionarPortal(portais().depois, p2 !== j.proximo ? pts[p2] : null, pts[(p2 + 1) % n], false);
  }
}

// ---------------- EFEITOS DO CARRO ----------------
function efeitosDoCarro(f, malha, ent, ehJogador) {
  atualizarCarro3D(malha, f, ent, CENA.ehNoite);
  if (Math.abs(f.lado) > 4.5 && Math.abs(f.frente) > 6 && quadro % 2 === 0) {
    // marcas das duas rodas de trás
    const lx = Math.cos(f.ang);
    const lz = -Math.sin(f.ang);
    const tx = f.x - Math.sin(f.ang) * 1.4;
    const tz = f.z - Math.cos(f.ang) * 1.4;
    deixarMarca(tx + lx * 0.8, tz + lz * 0.8, f.ang);
    deixarMarca(tx - lx * 0.8, tz - lz * 0.8, f.ang);
  }
  if (f.batida > 7) {
    soltarFaiscas(f.x, f.z, Math.min(60, Math.floor(f.batida * 3)));
    if (ehJogador) { SOM.batida(f.batida); tremor = Math.min(1.2, f.batida * 0.05); }
  }
}

// ---------------- LOOP ----------------
const PASSO = 1 / 60;
let acumulado = 0;
let tempoHora = 0;
CENA.aplicarHora(hora);
atualizarCamera(0, true);
UI.abrirMenu("menu-principal");
atualizarInfoSave();

engine.runRenderLoop(function () {
  const dt = Math.min(engine.getDeltaTime() / 1000, 0.1);
  // trânsito, semáforos e pedestres andam sempre (menos com o jogo pausado)
  if (modo !== "pausa") {
    atualizarTrafego(dt, modo === "corrida" ? null : jogador.fis, CENA.ehNoite);
    atualizarPedestres(dt, modo === "menu" ? null : jogador.fis, camera.position.x, camera.position.z);
    atualizarParque(dt);
    atualizarBecos(CENA.ehNoite);
    atualizarCidade(CENA.ehNoite);
    atualizarBiomas(dt, modo === "menu" ? null : jogador.fis, camera.position.x, camera.position.z);
    atualizarAnuncios(dt, CENA.ehNoite);
  }
  if (modo === "livre" || modo === "corrida") {
    acumulado += dt;
    while (acumulado >= PASSO) {
      if (modo === "livre") atualizarLivre(PASSO);
      else if (modo === "corrida" && corrida) atualizarCorridaPasso(PASSO);
      acumulado -= PASSO;
    }
    // o dia passa no mundo aberto (24 horas em 8 minutos)
    if (modo === "livre") {
      hora = (hora + dt * 24 / 480) % 24;
      tempoHora += dt;
      if (tempoHora > 0.5) { tempoHora = 0; CENA.aplicarHora(hora); }
    }
    const f = jogador.fis;
    efeitosDoCarro(f, jogador.malha, jogador.ent, true);
    rivais.forEach(function (p) { efeitosDoCarro(p.carro, p.malha, p.ent, false); });
    jogador.farol.intensity = CENA.ehNoite ? 3.5 : 0;
    atualizarCamera(dt, false);
    CENA.seguirSol(f.x, f.z);
    atualizarHUD(dt);
    SOM.atualizarMotor(f.frente, jogador.ent.acel > 0, Math.abs(f.lado) > 4 ? Math.abs(f.lado) : 0, f.usandoNitro);
  } else {
    // nos menus a câmera gira devagar em volta do carro
    const f = jogador.fis;
    const t = performance.now() / 6000;
    const h = alturaDoCarro(f.x, f.z);
    camera.position.set(f.x + Math.sin(t) * 9, h + 3, f.z + Math.cos(t) * 9);
    camera.setTarget(new B.Vector3(f.x, h + 0.8, f.z));
    atualizarCarro3D(jogador.malha, f, null, CENA.ehNoite);
  }
  cena.render();
});

window.addEventListener("resize", function () { engine.resize(); });
document.addEventListener("fullscreenchange", function () { setTimeout(function () { engine.resize(); }, 100); });
