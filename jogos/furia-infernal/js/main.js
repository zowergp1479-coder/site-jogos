// =====================================================
// FÚRIA INFERNAL - arquivo principal
// Liga tudo: tela 3D, câmera, controles, menus e o loop
// =====================================================
import * as THREE from 'three';
import { jogo, teclas } from './estado.js';
import { criarArena } from './arena.js';
import { iniciarEfeitos, atualizarEfeitos, particulas, ondaDeChoque } from './efeitos.js';
import { criarJogador, removerJogador, atualizarJogador, pular, esquivar, aplicarEquipamento, recalcularAtributos } from './player.js';
import { atualizarInimigos, atualizarOrbes, gerarChefe, limparInimigos, surgirGrupo } from './enemies.js';
import { atacar, atacarPesado, habilidade, especial, atualizarCombate, aoMatar, nomesHabilidades, listaDeGolpes } from './combat.js';
import * as ui from './ui.js';
import { progresso, carregar, salvar, ganharXp, subirNiveis, infoTier } from './progression.js';
import { iniciarAudio, somLevelUp, somOrbe, somMorte } from './audio.js';

// Botão de teste "+10 NÍVEIS". Mude para false para esconder.
const DEBUG = false;

// ---------- Tela 3D ----------
const telaJogo = document.getElementById('tela-jogo');
const canvas = document.getElementById('tela');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;

const cena = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(60, 16 / 9, 0.1, 200);
jogo.cena = cena;
jogo.camera = camera;

function ajustarTamanho() {
  const w = telaJogo.clientWidth;
  const h = Math.round(w * 9 / 16);
  // limita a resolução para manter 60 FPS em tela cheia
  let pr = Math.min(window.devicePixelRatio || 1, 1.5);
  if (w * pr > 1920) pr = 1920 / w;
  renderer.setPixelRatio(pr);
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
new ResizeObserver(ajustarTamanho).observe(telaJogo);
ajustarTamanho();

// ---------- Montagem ----------
const arena = criarArena(cena);
iniciarEfeitos(cena);
ui.iniciarUI();
carregar();
trocarClasse(progresso.classe === 'guerreiro' ? 'guerreiro' : 'lutador');
ui.mostrar('menu');
ui.atualizarInfoMenu();
document.getElementById('botao-debug').classList.toggle('escondido', !DEBUG);

// ---------- Ligações entre os arquivos ----------
jogo.aoMatar = aoMatar;

jogo.aoColetar = (orbe) => {
  const j = jogo.jogador;
  const p = orbe.mesh.position;
  somOrbe();
  if (orbe.tipo === 'cura') {
    const cura = Math.round(j.atr.hpMax * orbe.valor);
    j.hp = Math.min(j.atr.hpMax, j.hp + cura);
    ui.numeroFlutuante(p, '+' + cura, 'cura');
    return;
  }
  const xp = Math.max(1, Math.round(orbe.valor));
  jogo.xpPartida += xp;
  ui.numeroFlutuante(p, '+' + xp + ' XP', 'xp');
  tratarSubida(ganharXp(xp), true);
};

jogo.aoMorrer = () => {
  jogo.tempoDerrota = 1.8;
  somMorte();
  salvar();
};

// Subiu de nível / desbloqueou equipamento
function tratarSubida(resultado, podeChefe) {
  if (!resultado.niveisGanhos) return;
  const j = jogo.jogador;
  somLevelUp();
  recalcularAtributos(j, false);
  j.hp = Math.min(j.atr.hpMax, j.hp + j.atr.hpMax * 0.3);
  ui.aviso('NÍVEL ' + progresso.nivel + '!', resultado.niveisGanhos > 1 ? '+' + resultado.niveisGanhos + ' níveis' : '', 'aviso-nivel');
  particulas({ x: j.pos.x, y: j.pos.y + 0.2, z: j.pos.z }, 50, 0xffd040, 5, { subir: 1.5, vida: 1, grav: -1, espalhar: 1.2 });
  ondaDeChoque(j.pos, 3, 0xffd040, 0.6);
  if (resultado.novosTiers.length) {
    const t = resultado.novosTiers[resultado.novosTiers.length - 1];
    const info = infoTier(j.classe, t);
    ui.aviso('NOVO EQUIPAMENTO!', info.nomeArma + ' + ' + info.nomeArmadura, 'aviso-equip');
    progresso.tierEscolhido[j.classe] = -1; // veste o novo automaticamente
    aplicarEquipamento(j);
    recalcularAtributos(j, false);
    if (podeChefe) jogo.chefesPendentes += resultado.novosTiers.length;
  }
  salvar();
}

// ---------- Fluxo do jogo ----------
function trocarClasse(classe) {
  if (jogo.jogador) removerJogador(jogo.jogador);
  progresso.classe = classe;
  jogo.jogador = criarJogador(classe);
  cena.add(jogo.jogador.raiz);
  ui.marcarClasse(classe);
  ui.configurarHabilidades(nomesHabilidades(classe));
  ui.mostrarGolpes(listaDeGolpes(classe));
}

function comecarPartida() {
  iniciarAudio();
  limparInimigos();
  const j = jogo.jogador;
  j.pos.set(0, 0, 0);
  j.vel.set(0, 0, 0);
  j.angulo = 0;
  j.estado = 'livre';
  j.ataque = null;
  j.giroExtra = 0;
  j.musou = 0;
  j.recargas = [0, 0];
  j.invencivel = 1;
  recalcularAtributos(j, true);
  jogo.cameraYaw = 0;
  jogo.cameraPitch = 0.32;
  jogo.combo = 0;
  jogo.comboTempo = 0;
  jogo.maiorComboPartida = 0;
  jogo.abatesPartida = 0;
  jogo.xpPartida = 0;
  jogo.abatesParaChefe = 0;
  jogo.chefesPendentes = 0;
  jogo.tempoDerrota = 0;
  jogo.hitstop = 0;
  ui.atualizarCombo(0, 1);
  jogo.estado = 'jogando';
  ui.mostrar('hud');
  surgirGrupo(12);
  pedirMouse();
  salvar();
}

function pausar() {
  if (jogo.estado !== 'jogando') return;
  jogo.estado = 'pausado';
  ui.mostrar('pausa');
  salvar();
}

function continuar() {
  jogo.estado = 'jogando';
  ui.mostrar('hud');
  pedirMouse();
}

function abrirArsenal() {
  if (jogo.estado !== 'jogando' && jogo.estado !== 'pausado') return;
  jogo.estado = 'arsenal';
  soltarMouse();
  ui.montarArsenal(jogo.jogador.classe, escolherTier);
  ui.mostrar('arsenal');
}

function fecharArsenal() {
  jogo.estado = 'jogando';
  ui.mostrar('hud');
  pedirMouse();
}

function escolherTier(t) {
  const j = jogo.jogador;
  progresso.tierEscolhido[j.classe] = t;
  aplicarEquipamento(j);
  recalcularAtributos(j, false);
  salvar();
  ui.montarArsenal(j.classe, escolherTier);
}

function voltarMenu() {
  salvar();
  limparInimigos();
  soltarMouse();
  const j = jogo.jogador;
  j.pos.set(0, 0, 0);
  j.vel.set(0, 0, 0);
  j.angulo = 0;
  j.estado = 'livre';
  j.giroExtra = 0;
  recalcularAtributos(j, true);
  jogo.estado = 'menu';
  ui.mostrar('menu');
  ui.atualizarInfoMenu();
}

// ---------- Mouse (PointerLock com reserva de arrastar) ----------
let arrastando = false;

function pedirMouse() {
  try {
    const p = canvas.requestPointerLock();
    if (p && p.catch) p.catch(() => {});
  } catch (e) {}
}

function soltarMouse() {
  if (document.pointerLockElement) document.exitPointerLock();
}

function girarCamera(mx, my) {
  jogo.cameraYaw -= mx * 0.0025;
  jogo.cameraPitch = Math.max(-0.1, Math.min(0.85, jogo.cameraPitch + my * 0.002));
}

canvas.addEventListener('mousedown', (e) => {
  if (jogo.estado !== 'jogando') return;
  iniciarAudio();
  if (document.pointerLockElement !== canvas) {
    pedirMouse();
    arrastando = true;
  }
  if (e.button === 0) atacar();
  else if (e.button === 2) atacarPesado();
  else if (e.button === 1) {
    e.preventDefault();
    especial();
  }
});
window.addEventListener('mouseup', () => { arrastando = false; });
document.addEventListener('mousemove', (e) => {
  if (jogo.estado !== 'jogando') return;
  if (document.pointerLockElement === canvas || arrastando) girarCamera(e.movementX || 0, e.movementY || 0);
});
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
telaJogo.addEventListener('contextmenu', (e) => e.preventDefault());

document.addEventListener('pointerlockchange', () => {
  const travado = document.pointerLockElement === canvas;
  // apertou Esc com o mouse preso: pausa
  if (!travado && jogo.estado === 'jogando' && jogo.jogador.estado !== 'morto') pausar();
});

// ---------- Teclado ----------
const TECLAS_DO_JOGO = ['Space', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ShiftLeft', 'ShiftRight'];

window.addEventListener('keydown', (e) => {
  const emJogo = jogo.estado === 'jogando' || jogo.estado === 'pausado' || jogo.estado === 'arsenal';
  if (!emJogo) return;
  if (TECLAS_DO_JOGO.includes(e.code)) e.preventDefault();
  teclas[e.code] = true;
  if (e.repeat) return;
  iniciarAudio();

  if (e.code === 'Tab' || e.code === 'KeyC') {
    if (jogo.estado === 'arsenal') fecharArsenal();
    else abrirArsenal();
    return;
  }
  if (e.code === 'Escape' || e.code === 'KeyP') {
    if (jogo.estado === 'arsenal') fecharArsenal();
    else if (jogo.estado === 'pausado') continuar();
    else pausar();
    return;
  }
  if (jogo.estado !== 'jogando') return;
  if (e.code === 'KeyJ') atacar();
  else if (e.code === 'KeyK') atacarPesado();
  else if (e.code === 'KeyL' || e.code === 'KeyR') especial();
  else if (e.code === 'KeyU') habilidade(0);
  else if (e.code === 'KeyI') habilidade(1);
  else if (e.code === 'Space') pular();
  else if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') esquivar();
});

window.addEventListener('keyup', (e) => { teclas[e.code] = false; });
window.addEventListener('blur', () => {
  for (const k in teclas) teclas[k] = false;
  pausar();
});
document.addEventListener('visibilitychange', () => { if (document.hidden) pausar(); });

// ---------- Botões dos menus ----------
document.querySelectorAll('.classe').forEach((b) => {
  b.addEventListener('click', () => {
    trocarClasse(b.dataset.classe);
    salvar();
  });
});
document.getElementById('botao-jogar').addEventListener('click', comecarPartida);
document.getElementById('botao-continuar').addEventListener('click', continuar);
document.getElementById('botao-arsenal-pausa').addEventListener('click', abrirArsenal);
document.getElementById('botao-menu-pausa').addEventListener('click', voltarMenu);
document.getElementById('botao-fechar-arsenal').addEventListener('click', fecharArsenal);
document.getElementById('botao-melhor').addEventListener('click', () => escolherTier(-1));
document.getElementById('botao-de-novo').addEventListener('click', comecarPartida);
document.getElementById('botao-menu-derrota').addEventListener('click', voltarMenu);
document.getElementById('botao-debug').addEventListener('click', (e) => {
  e.currentTarget.blur();
  tratarSubida(subirNiveis(10), false);
});

// ---------- Controle (Xbox / PlayStation) ----------
// Botões no padrão do navegador:
// 0 = A/✕ pular | 1 = B/○ pesado | 2 = X/□ leve | 3 = Y/△ especial
// 4 = LB esquiva | 5 = RB habilidade 1 | 6 = LT defender | 7 = RT habilidade 2
// 8 = Select/Share arsenal | 9 = Start/Options pausa | 14/15 = direcional esq/dir
const botoesAntes = [];

function lerControle(dt) {
  const lista = navigator.getGamepads ? navigator.getGamepads() : [];
  let gp = null;
  for (const g of lista) {
    if (g && g.connected) {
      gp = g;
      break;
    }
  }
  const c = jogo.controle;
  if (!gp) {
    c.x = 0;
    c.y = 0;
    c.lt = false;
    return;
  }
  const zona = (v) => (Math.abs(v) < 0.2 ? 0 : v);
  const botao = (i) => !!(gp.buttons[i] && (gp.buttons[i].pressed || gp.buttons[i].value > 0.5));
  const apertou = (i) => botao(i) && !botoesAntes[i];

  c.x = zona(gp.axes[0] || 0);
  c.y = zona(gp.axes[1] || 0);
  c.lt = botao(6);
  const rx = zona(gp.axes[2] || 0);
  const ry = zona(gp.axes[3] || 0);
  for (let i = 0; i < gp.buttons.length; i++) {
    if (botao(i)) {
      jogo.usandoControle = true;
      break;
    }
  }

  if (jogo.estado === 'jogando') {
    if (rx || ry) girarCamera(rx * 900 * dt, ry * 600 * dt);
    if (apertou(2)) atacar();
    if (apertou(1)) atacarPesado();
    if (apertou(3)) especial();
    if (apertou(0)) pular();
    if (apertou(4)) esquivar();
    if (apertou(5)) habilidade(0);
    if (apertou(7)) habilidade(1);
    if (apertou(9)) pausar();
    else if (apertou(8)) abrirArsenal();
  } else if (jogo.estado === 'menu') {
    if (apertou(14)) trocarClasse('lutador');
    if (apertou(15)) trocarClasse('guerreiro');
    if (apertou(0) || apertou(9)) comecarPartida();
  } else if (jogo.estado === 'pausado') {
    if (apertou(0) || apertou(9) || apertou(1)) continuar();
    else if (apertou(8)) abrirArsenal();
  } else if (jogo.estado === 'arsenal') {
    if (apertou(1) || apertou(8) || apertou(9)) fecharArsenal();
  } else if (jogo.estado === 'derrota') {
    if (apertou(0) || apertou(9)) comecarPartida();
    else if (apertou(1)) voltarMenu();
  }
  for (let i = 0; i < gp.buttons.length; i++) botoesAntes[i] = botao(i);
}

window.addEventListener('gamepadconnected', () => {
  jogo.usandoControle = true;
  ui.aviso('CONTROLE CONECTADO', '', 'aviso-equip');
});

// ---------- Câmera ----------
const olhar = new THREE.Vector3();
const olharSuave = new THREE.Vector3(0, 1.2, 0);
const posCam = new THREE.Vector3();
let zoomAtual = 0;

function atualizarCamera(dt) {
  const j = jogo.jogador;
  if (jogo.zoomTempo > 0) jogo.zoomTempo -= dt;
  else jogo.zoomAlvo += (0 - jogo.zoomAlvo) * (1 - Math.exp(-dt * 3));
  zoomAtual += (jogo.zoomAlvo - zoomAtual) * (1 - Math.exp(-dt * 6));

  let k;
  if (jogo.estado === 'menu' || jogo.estado === 'arsenal') {
    // de frente para o personagem (vitrine)
    const fx = Math.sin(j.angulo);
    const fz = Math.cos(j.angulo);
    const rx = Math.cos(j.angulo);
    const rz = -Math.sin(j.angulo);
    const lado = jogo.estado === 'menu' ? -1.5 : 1.3;
    posCam.set(j.pos.x + fx * 4.2, 1.55, j.pos.z + fz * 4.2);
    olhar.set(j.pos.x + rx * lado, 1.1, j.pos.z + rz * lado);
    k = 1 - Math.exp(-dt * 4);
  } else {
    // terceira pessoa atrás do ombro
    const y = jogo.cameraYaw;
    const p = jogo.cameraPitch;
    const fx = Math.sin(y);
    const fz = Math.cos(y);
    const dist = (j.classe === 'guerreiro' ? 6.3 : 5.7) + zoomAtual;
    olhar.set(j.pos.x - Math.cos(y) * 0.5, j.pos.y * 0.6 + 1.5, j.pos.z + Math.sin(y) * 0.5);
    posCam.set(olhar.x - fx * dist * Math.cos(p), olhar.y + dist * Math.sin(p), olhar.z - fz * dist * Math.cos(p));
    // se uma coluna ficar entre o jogador e a câmera, aproxima a câmera
    for (const c of jogo.colunas) {
      const sx = posCam.x - olhar.x;
      const sz = posCam.z - olhar.z;
      const tam2 = sx * sx + sz * sz;
      const t = Math.max(0, Math.min(1, ((c.x - olhar.x) * sx + (c.z - olhar.z) * sz) / tam2));
      const px = olhar.x + sx * t - c.x;
      const pz = olhar.z + sz * t - c.z;
      if (px * px + pz * pz < (c.raio + 0.6) * (c.raio + 0.6)) {
        const novo = Math.max(0.15, t - (c.raio + 0.8) / Math.sqrt(tam2));
        posCam.x = olhar.x + sx * novo;
        posCam.z = olhar.z + sz * novo;
        posCam.y = olhar.y + (posCam.y - olhar.y) * novo;
      }
    }
    const r = Math.hypot(posCam.x, posCam.z);
    if (r > 29.5) {
      posCam.x *= 29.5 / r;
      posCam.z *= 29.5 / r;
    }
    posCam.y = Math.max(0.4, posCam.y);
    k = 1 - Math.exp(-dt * 18);
  }
  camera.position.lerp(posCam, k);
  olharSuave.lerp(olhar, k);
  camera.lookAt(olharSuave);

  if (jogo.tremor > 0.002) {
    camera.position.x += (Math.random() - 0.5) * jogo.tremor;
    camera.position.y += (Math.random() - 0.5) * jogo.tremor;
    camera.position.z += (Math.random() - 0.5) * jogo.tremor;
    jogo.tremor *= Math.exp(-dt * 9);
  }
}

// ---------- Loop principal ----------
let ultimo = performance.now();
let tempoSalvar = 0;

function loop(agora) {
  requestAnimationFrame(loop);
  const dt = Math.min((agora - ultimo) / 1000, 0.05);
  ultimo = agora;
  jogo.tempo += dt;
  const j = jogo.jogador;
  lerControle(dt);

  if (jogo.estado === 'jogando') {
    // hitstop: o jogo quase congela por alguns milésimos
    let dtJogo = dt;
    if (jogo.hitstop > 0) {
      jogo.hitstop -= dt;
      dtJogo = dt * 0.05;
    }
    atualizarCombate(dtJogo);
    atualizarJogador(dtJogo, false);
    atualizarInimigos(dtJogo, j.estado !== 'morto');
    atualizarOrbes(dtJogo);
    atualizarEfeitos(dtJogo);

    // chefe a cada 10 níveis ou a cada 100 abates
    if (!jogo.chefeVivo && j.estado !== 'morto') {
      if (jogo.chefesPendentes > 0) {
        jogo.chefesPendentes--;
        jogo.abatesParaChefe = 0;
        gerarChefe();
      } else if (jogo.abatesParaChefe >= 100) {
        jogo.abatesParaChefe = 0;
        gerarChefe();
      }
    }

    if (j.estado === 'morto' && jogo.tempoDerrota > 0) {
      jogo.tempoDerrota -= dt;
      if (jogo.tempoDerrota <= 0) {
        jogo.estado = 'derrota';
        soltarMouse();
        ui.preencherDerrota();
        ui.mostrar('derrota');
      }
    }

    tempoSalvar += dt;
    if (tempoSalvar > 10) {
      tempoSalvar = 0;
      salvar();
    }
  } else if (jogo.estado === 'menu' || jogo.estado === 'arsenal') {
    atualizarJogador(dt, true);
    atualizarEfeitos(dt);
  } else if (jogo.estado === 'derrota') {
    atualizarJogador(dt, true);
    atualizarInimigos(dt, false);
    atualizarEfeitos(dt);
  }

  arena.atualizar(dt, jogo.tempo, j.pos);
  atualizarCamera(dt);

  if (jogo.estado === 'jogando') {
    ui.mostrarDica(document.pointerLockElement !== canvas && !jogo.usandoControle);
    ui.atualizarHUD();
    ui.atualizarNumeros(dt);
    ui.desenharRadar();
  }
  renderer.render(cena, camera);
}
requestAnimationFrame(loop);
