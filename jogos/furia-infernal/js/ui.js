// =====================================================
// INTERFACE: HUD estilo PS2/Musou, números de dano,
// contador de combo, radar, avisos, arsenal e menus
// =====================================================
import * as THREE from 'three';
import { jogo } from './estado.js';
import { progresso, xpParaProximo, infoTier, tierDesbloqueado, tierEquipado, atributos, NIVEL_MAXIMO, TOTAL_TIERS } from './progression.js';

const $ = (id) => document.getElementById(id);
let el = {};

export function iniciarUI() {
  el = {
    hud: $('hud'),
    menu: $('menu-inicial'),
    pausa: $('menu-pausa'),
    arsenal: $('arsenal'),
    derrota: $('tela-derrota'),
    numeros: $('numeros'),
    avisos: $('avisos'),
    combo: $('combo'),
    comboNum: $('combo-num'),
    comboMult: $('combo-mult'),
    comboTempo: $('combo-tempo'),
    nomeGolpe: $('nome-golpe'),
    barraHp: $('barra-hp'),
    textoHp: $('texto-hp'),
    barraMusou: $('barra-musou'),
    caixaMusou: $('caixa-musou'),
    barraXp: $('barra-xp'),
    hudNivel: $('hud-nivel'),
    hudClasse: $('hud-classe'),
    retratoLutador: $('retrato-lutador'),
    retratoGuerreiro: $('retrato-guerreiro'),
    radar: $('radar'),
    chefe: $('chefe'),
    chefeNome: $('chefe-nome'),
    chefeVida: $('chefe-vida'),
    chefeGuarda: $('chefe-guarda'),
    dica: $('dica-camera'),
    habilidades: [$('hab-1'), $('hab-2')],
    listaGolpes: $('lista-golpes'),
    infoSalvo: $('info-salvo')
  };
  el.ctxRadar = el.radar.getContext('2d');

  for (let i = 0; i < POOL; i++) {
    const div = document.createElement('div');
    div.className = 'num';
    el.numeros.appendChild(div);
    numeros.push({ div, vivo: false, pos: new THREE.Vector3(), t: 0, dur: 1, vx: 0 });
  }
}

// Mostra uma tela e esconde as outras
export function mostrar(nome) {
  el.hud.classList.toggle('escondido', nome !== 'hud');
  el.menu.classList.toggle('escondido', nome !== 'menu');
  el.pausa.classList.toggle('escondido', nome !== 'pausa');
  el.arsenal.classList.toggle('escondido', nome !== 'arsenal');
  el.derrota.classList.toggle('escondido', nome !== 'derrota');
  if (nome !== 'hud') {
    for (const n of numeros) {
      n.vivo = false;
      n.div.style.display = 'none';
    }
  }
}

export function mostrarDica(sim) {
  el.dica.classList.toggle('escondido', !sim);
}

// ---------- Menu inicial ----------
export function marcarClasse(classe) {
  document.querySelectorAll('.classe').forEach((b) => b.classList.toggle('escolhida', b.dataset.classe === classe));
}

export function atualizarInfoMenu() {
  el.infoSalvo.textContent = 'NÍVEL ' + progresso.nivel + '  ·  RECORDE DE COMBO ' + progresso.recordeCombo + '  ·  ABATES ' + progresso.abates;
}

// ---------- Habilidades (RB/U e RT/I) ----------
export function configurarHabilidades(nomes) {
  el.habilidades.forEach((h, i) => { h.querySelector('.hab-nome').textContent = nomes[i]; });
}

// Lista de golpes no menu de pausa
export function mostrarGolpes(lista) {
  el.listaGolpes.textContent = '';
  for (const [seq, nome] of lista) {
    const linha = document.createElement('div');
    const a = document.createElement('b');
    a.textContent = seq;
    const b = document.createElement('span');
    b.textContent = nome;
    linha.append(a, b);
    el.listaGolpes.appendChild(linha);
  }
}

// ---------- Números flutuantes (3D -> tela) ----------
const POOL = 60;
const numeros = [];
let proxNumero = 0;
const v = new THREE.Vector3();

export function numeroFlutuante(pos, texto, tipo) {
  const n = numeros[proxNumero];
  if (!n) return;
  proxNumero = (proxNumero + 1) % POOL;
  n.vivo = true;
  n.pos.copy(pos);
  n.t = 0;
  n.dur = tipo === 'critico' ? 1.1 : (tipo === 'info' ? 1.4 : 0.8);
  n.vx = (Math.random() - 0.5) * 1.2;
  n.div.textContent = texto;
  n.div.className = 'num num-' + tipo;
  n.div.style.display = 'block';
}

export function atualizarNumeros(dt) {
  for (const n of numeros) {
    if (!n.vivo) continue;
    n.t += dt;
    if (n.t >= n.dur) {
      n.vivo = false;
      n.div.style.display = 'none';
      continue;
    }
    n.pos.y += dt * 1.4;
    n.pos.x += n.vx * dt;
    v.copy(n.pos).project(jogo.camera);
    if (v.z > 1) {
      n.div.style.display = 'none';
      continue;
    }
    n.div.style.display = 'block';
    const p = n.t / n.dur;
    const escala = p < 0.12 ? 0.5 + (p / 0.12) * 1.0 : 1.5 - Math.min(0.5, (p - 0.12) * 1.2);
    n.div.style.left = ((v.x * 0.5 + 0.5) * 100).toFixed(2) + '%';
    n.div.style.top = ((-v.y * 0.5 + 0.5) * 100).toFixed(2) + '%';
    n.div.style.transform = 'translate(-50%,-50%) scale(' + escala.toFixed(2) + ')';
    n.div.style.opacity = p > 0.65 ? ((1 - p) / 0.35).toFixed(2) : '1';
  }
}

// ---------- Contador de combo ----------
export function atualizarCombo(combo, mult) {
  if (combo <= 0) {
    el.combo.classList.add('sumindo');
    return;
  }
  el.combo.classList.remove('escondido', 'sumindo');
  el.comboNum.textContent = combo;
  el.comboMult.textContent = 'XP x' + mult.toFixed(1);
  let nivel = 0;
  if (combo >= 300) nivel = 4;
  else if (combo >= 100) nivel = 3;
  else if (combo >= 50) nivel = 2;
  else if (combo >= 10) nivel = 1;
  el.combo.dataset.nivel = nivel;
  // reinicia a animação de pulsar
  el.comboNum.classList.remove('pulsa');
  void el.comboNum.offsetWidth;
  el.comboNum.classList.add('pulsa');
}

// ---------- Nome do golpe ----------
let tempoNome = null;
export function mostrarNomeGolpe(nome, especial) {
  el.nomeGolpe.textContent = nome;
  el.nomeGolpe.className = '';
  void el.nomeGolpe.offsetWidth;
  el.nomeGolpe.className = especial ? 'mostrar especial' : 'mostrar';
  clearTimeout(tempoNome);
  tempoNome = setTimeout(() => { el.nomeGolpe.className = ''; }, especial ? 2600 : 1500);
}

// ---------- Avisos no meio da tela ----------
export function aviso(titulo, subtitulo, classe) {
  const d = document.createElement('div');
  d.className = 'aviso ' + (classe || '');
  const b = document.createElement('b');
  b.textContent = titulo;
  d.appendChild(b);
  if (subtitulo) {
    const s = document.createElement('span');
    s.textContent = subtitulo;
    d.appendChild(s);
  }
  el.avisos.appendChild(d);
  while (el.avisos.children.length > 3) el.avisos.firstChild.remove();
  setTimeout(() => d.remove(), 2800);
}

// ---------- HUD (barras) ----------
function largura(e, f) {
  const w = (Math.max(0, Math.min(1, f)) * 100).toFixed(1) + '%';
  if (e._w !== w) {
    e._w = w;
    e.style.width = w;
  }
}

function texto(e, t) {
  if (e._t !== t) {
    e._t = t;
    e.textContent = t;
  }
}

export function atualizarHUD() {
  const j = jogo.jogador;
  largura(el.barraHp, j.hp / j.atr.hpMax);
  texto(el.textoHp, Math.ceil(j.hp) + ' / ' + j.atr.hpMax);
  largura(el.barraMusou, j.musou / 100);
  el.caixaMusou.classList.toggle('cheio', j.musou >= 100);
  const xpFrac = progresso.nivel >= NIVEL_MAXIMO ? 1 : progresso.xp / xpParaProximo(progresso.nivel);
  largura(el.barraXp, xpFrac);
  texto(el.hudNivel, 'NV ' + progresso.nivel);
  texto(el.hudClasse, j.classe === 'lutador' ? 'LUTADOR' : 'GUERREIRO');
  el.retratoLutador.classList.toggle('escondido', j.classe !== 'lutador');
  el.retratoGuerreiro.classList.toggle('escondido', j.classe !== 'guerreiro');
  largura(el.comboTempo, jogo.combo > 0 ? jogo.comboTempo / 3 : 0);

  // recarga das habilidades (o escuro vai sumindo)
  el.habilidades.forEach((h, i) => {
    const r = j.recargas[i];
    const frac = r > 0 ? Math.min(1, r / (h._max || (h._max = r))) : 0;
    if (r <= 0) h._max = 0;
    h.style.setProperty('--recarga', frac.toFixed(3));
    h.classList.toggle('pronta', r <= 0);
    texto(h.querySelector('.hab-tempo'), r > 0 ? Math.ceil(r) : '');
  });

  const c = jogo.chefeVivo;
  if (c && !c.morrendo) {
    el.chefe.classList.remove('escondido');
    texto(el.chefeNome, c.nome);
    largura(el.chefeVida, c.hp / c.hpMax);
    largura(el.chefeGuarda, c.guardaMax ? c.guarda / c.guardaMax : 0);
  } else {
    el.chefe.classList.add('escondido');
  }
}

// ---------- Radar ----------
export function desenharRadar() {
  const x = el.ctxRadar;
  const T = el.radar.width;
  const c = T / 2;
  const escala = (c - 6) / jogo.raioArena;
  const j = jogo.jogador;
  const y = jogo.cameraYaw;
  const sy = Math.sin(y);
  const cy = Math.cos(y);
  x.clearRect(0, 0, T, T);
  x.save();
  x.beginPath();
  x.arc(c, c, c - 2, 0, Math.PI * 2);
  x.fillStyle = 'rgba(25,4,4,0.72)';
  x.fill();
  x.clip();
  // anéis
  x.strokeStyle = 'rgba(255,160,80,0.25)';
  x.lineWidth = 1;
  for (const r of [0.33, 0.66]) {
    x.beginPath();
    x.arc(c, c, (c - 2) * r, 0, Math.PI * 2);
    x.stroke();
  }
  // a câmera sempre aponta para cima no radar
  const ponto = (px, pz) => {
    const dx = px - j.pos.x;
    const dz = pz - j.pos.z;
    const frente = dx * sy + dz * cy;
    const lado = -dx * cy + dz * sy;
    return [c + lado * escala, c - frente * escala];
  };
  // portais
  x.fillStyle = '#c040ff';
  for (const p of jogo.portais) {
    const [px, py] = ponto(p.x, p.z);
    x.fillRect(px - 2.5, py - 2.5, 5, 5);
  }
  // inimigos
  for (const ini of jogo.inimigos) {
    if (ini.morrendo) continue;
    const [px, py] = ponto(ini.pos.x, ini.pos.z);
    if (ini.tipo === 'chefe') {
      x.fillStyle = '#ffc23a';
      x.beginPath();
      x.arc(px, py, 6, 0, Math.PI * 2);
      x.fill();
    } else {
      x.fillStyle = ini.tipo === 'bruto' ? '#ff7a3a' : '#ff2a1a';
      x.fillRect(px - 2, py - 2, ini.tipo === 'bruto' ? 5 : 4, ini.tipo === 'bruto' ? 5 : 4);
    }
  }
  x.restore();
  // jogador (seta)
  const a = j.angulo + j.giroExtra - y;
  x.save();
  x.translate(c, c);
  x.rotate(-a);
  x.fillStyle = '#5ae8ff';
  x.beginPath();
  x.moveTo(0, -8);
  x.lineTo(5.5, 6);
  x.lineTo(0, 3);
  x.lineTo(-5.5, 6);
  x.closePath();
  x.fill();
  x.restore();
  // borda
  x.strokeStyle = '#ffc23a';
  x.lineWidth = 3;
  x.beginPath();
  x.arc(c, c, c - 2, 0, Math.PI * 2);
  x.stroke();
}

// ---------- Arsenal ----------
function hex(n) {
  return '#' + n.toString(16).padStart(6, '0');
}

export function montarArsenal(classe, aoEscolher) {
  const atr = atributos(classe);
  const tEquip = tierEquipado(classe);
  const tMax = tierDesbloqueado();
  const atual = infoTier(classe, tEquip);
  const n = progresso.nivel;
  const xpTexto = n >= NIVEL_MAXIMO ? 'MÁXIMO' : progresso.xp + ' / ' + xpParaProximo(n);

  $('ars-classe').textContent = classe === 'lutador' ? 'LUTADOR' : 'GUERREIRO';
  $('ars-nivel').textContent = n + ' / ' + NIVEL_MAXIMO;
  $('ars-xp').textContent = xpTexto;
  $('ars-atk').textContent = Math.round(atr.atk);
  $('ars-def').textContent = Math.round(atr.def);
  $('ars-hp').textContent = atr.hpMax;
  $('ars-vel').textContent = atr.vel.toFixed(1);
  $('ars-crit').textContent = Math.round(atr.crit * 100) + '%';
  $('ars-recorde').textContent = progresso.recordeCombo;
  $('ars-abates').textContent = progresso.abates;
  $('ars-arma').textContent = atual.nomeArma;
  $('ars-armadura').textContent = atual.nomeArmadura;

  const proximo = $('ars-proximo');
  if (tMax < TOTAL_TIERS) {
    const p = infoTier(classe, tMax + 1);
    proximo.textContent = 'Nível ' + p.nivel + ': ' + p.nomeArma + ' + ' + p.nomeArmadura;
  } else {
    proximo.textContent = 'Todos os 50 tiers desbloqueados!';
  }

  const grade = $('ars-grade');
  grade.innerHTML = '';
  const detalhe = $('ars-detalhe');
  const mostrarDetalhe = (info, bloqueado) => {
    detalhe.textContent = '';
    const t = document.createElement('b');
    t.textContent = 'TIER ' + info.tier + (bloqueado ? '  (nível ' + info.nivel + ')' : '');
    const a = document.createElement('span');
    a.textContent = info.nomeArma;
    const r = document.createElement('span');
    r.textContent = info.nomeArmadura;
    const s = document.createElement('small');
    s.textContent = 'ATK x' + info.atkMult.toFixed(2) + '  ·  DEF +' + info.def + '  ·  VEL x' + info.velMult.toFixed(2);
    detalhe.append(t, a, r, s);
  };

  for (let t = 1; t <= TOTAL_TIERS; t++) {
    const info = infoTier(classe, t);
    const bloqueado = t > tMax;
    const botao = document.createElement('button');
    botao.className = 'tier' + (bloqueado ? ' bloqueado' : '') + (t === tEquip ? ' equipado' : '');
    botao.style.setProperty('--cor', hex(info.cor));
    botao.style.setProperty('--brilho', hex(info.emissiva || 0x333333));
    const num = document.createElement('b');
    num.textContent = t;
    const nv = document.createElement('small');
    nv.textContent = bloqueado ? '🔒 ' + info.nivel : 'Nv ' + info.nivel;
    botao.append(num, nv);
    botao.addEventListener('mouseenter', () => mostrarDetalhe(info, bloqueado));
    botao.addEventListener('click', () => {
      mostrarDetalhe(info, bloqueado);
      if (!bloqueado) aoEscolher(t);
    });
    grade.appendChild(botao);
  }
  mostrarDetalhe(tEquip > 0 ? atual : infoTier(classe, 1), tEquip === 0);
}

// ---------- Tela de derrota ----------
export function preencherDerrota() {
  $('der-abates').textContent = jogo.abatesPartida;
  $('der-combo').textContent = jogo.maiorComboPartida;
  $('der-xp').textContent = jogo.xpPartida;
  $('der-nivel').textContent = progresso.nivel;
}
