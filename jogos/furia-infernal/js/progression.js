// =====================================================
// PROGRESSÃO: nível 1 a 500, XP, 50 tiers de equipamento
// e salvamento no localStorage
// =====================================================

export const NIVEL_MAXIMO = 500;
export const TOTAL_TIERS = 50;
const CHAVE = 'furia-infernal-progresso';

export const progresso = {
  nivel: 1,
  xp: 0,
  classe: 'lutador',
  recordeCombo: 0,
  abates: 0,
  // -1 = usa sempre o melhor equipamento desbloqueado
  tierEscolhido: { lutador: -1, guerreiro: -1 }
};

export function carregar() {
  try {
    const dados = JSON.parse(localStorage.getItem(CHAVE));
    if (dados) {
      Object.assign(progresso, dados);
      progresso.tierEscolhido = Object.assign({ lutador: -1, guerreiro: -1 }, dados.tierEscolhido);
    }
  } catch (e) {
    // sem localStorage: joga sem salvar
  }
}

export function salvar() {
  try {
    localStorage.setItem(CHAVE, JSON.stringify(progresso));
  } catch (e) {}
}

// XP para passar do nível n para o n+1.
// Começa rápido (50 XP) e vai ficando cada vez maior.
export function xpParaProximo(n) {
  return Math.floor(20 * Math.pow(n, 1.45) + 30);
}

// Um tier novo a cada 10 níveis (nível 10 = tier 1 ... nível 500 = tier 50)
export function tierDesbloqueado() {
  return Math.min(TOTAL_TIERS, Math.floor(progresso.nivel / 10));
}

export function tierEquipado(classe) {
  const escolhido = progresso.tierEscolhido[classe];
  const maximo = tierDesbloqueado();
  if (escolhido >= 0 && escolhido <= maximo) return escolhido;
  return maximo;
}

// Soma XP e devolve o que aconteceu (níveis ganhos e tiers novos)
export function ganharXp(quantidade) {
  const resultado = { niveisGanhos: 0, novosTiers: [] };
  if (progresso.nivel >= NIVEL_MAXIMO) return resultado;
  progresso.xp += quantidade;
  while (progresso.nivel < NIVEL_MAXIMO && progresso.xp >= xpParaProximo(progresso.nivel)) {
    progresso.xp -= xpParaProximo(progresso.nivel);
    progresso.nivel++;
    resultado.niveisGanhos++;
    if (progresso.nivel % 10 === 0) resultado.novosTiers.push(progresso.nivel / 10);
  }
  if (progresso.nivel >= NIVEL_MAXIMO) progresso.xp = 0;
  return resultado;
}

// Usado pelo botão de teste "+10 NÍVEIS"
export function subirNiveis(qtd) {
  const resultado = { niveisGanhos: 0, novosTiers: [] };
  for (let i = 0; i < qtd && progresso.nivel < NIVEL_MAXIMO; i++) {
    progresso.nivel++;
    resultado.niveisGanhos++;
    if (progresso.nivel % 10 === 0) resultado.novosTiers.push(progresso.nivel / 10);
  }
  progresso.xp = 0;
  return resultado;
}

// ---------- Equipamentos ----------
// 10 materiais x 5 tipos = 50 tiers
const MATERIAIS = [
  { nome: 'Ferro', cor: 0x8b9099, emissiva: 0x000000 },
  { nome: 'Aço Negro', cor: 0x34383f, emissiva: 0x3a0000 },
  { nome: 'Bronze Rúnico', cor: 0xb5793a, emissiva: 0x4a2400 },
  { nome: 'Prata Lunar', cor: 0xdce6f2, emissiva: 0x2a4a80 },
  { nome: 'Obsidiana', cor: 0x1c1326, emissiva: 0x7a22c8 },
  { nome: 'Sangue Oni', cor: 0x8e1018, emissiva: 0xc01414 },
  { nome: 'Jade Espectral', cor: 0x2a9a76, emissiva: 0x18c88a },
  { nome: 'Chama Abissal', cor: 0x2a0b08, emissiva: 0xff4a00 },
  { nome: 'Relâmpago Celeste', cor: 0x3346ff, emissiva: 0x5ab4ff },
  { nome: 'Ouro Infernal', cor: 0xffc23a, emissiva: 0xff6a00 }
];

const TIPOS_ARMA = {
  guerreiro: ['Katana', 'Montante', 'Machado Duplo', 'Nodachi', 'Lâmina Dentada'],
  lutador: ['Manoplas', 'Garras', 'Braceletes Rúnicos', 'Punhos de Ferro', 'Garras de Dragão']
};

const TIPOS_ARMADURA = {
  guerreiro: ['Armadura', 'Couraça', 'Armadura de Placas', 'Armadura Samurai', 'Armadura Demoníaca'],
  lutador: ['Gi', 'Vestes', 'Kimono de Batalha', 'Traje Rúnico', 'Manto Demoníaco']
};

export function infoTier(classe, t) {
  if (t <= 0) {
    return {
      tier: 0, nivel: 1, tipo: 0, grupo: -1,
      nomeArma: classe === 'lutador' ? 'Faixas de Treino' : 'Katana Gasta',
      nomeArmadura: classe === 'lutador' ? 'Gi de Treino' : 'Armadura de Couro',
      cor: 0x6b5a4a, emissiva: 0x000000, brilho: 0,
      atkMult: 1, def: 0, velMult: 1, crit: 0
    };
  }
  const grupo = Math.floor((t - 1) / 5);
  const tipo = (t - 1) % 5;
  const m = MATERIAIS[grupo];
  return {
    tier: t,
    nivel: t * 10,
    tipo,
    grupo,
    nomeArma: TIPOS_ARMA[classe][tipo] + ' de ' + m.nome,
    nomeArmadura: TIPOS_ARMADURA[classe][tipo] + ' de ' + m.nome,
    cor: m.cor,
    emissiva: m.emissiva,
    brilho: 0.4 + t * 0.05,
    atkMult: 1 + 0.05 * t,
    def: t * 4,
    velMult: 1 + 0.004 * t,
    crit: 0.002 * t
  };
}

// Atributos finais do personagem (nível + equipamento)
export function atributos(classe) {
  const n = progresso.nivel;
  const info = infoTier(classe, tierEquipado(classe));
  const base = classe === 'lutador'
    ? { atk: 11, hp: 260, def: 4, vel: 7.6, crit: 0.12 }
    : { atk: 17, hp: 340, def: 9, vel: 6.6, crit: 0.08 };
  return {
    atk: base.atk * (1 + 0.1 * (n - 1)) * info.atkMult,
    hpMax: Math.round(base.hp * (1 + 0.08 * (n - 1)) + info.def * 6),
    def: base.def + info.def + n * 0.5,
    vel: base.vel * info.velMult,
    velAtaque: info.velMult,
    crit: base.crit + info.crit
  };
}
