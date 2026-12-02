// =====================================================
// CELLS GAME - PROGRESSO DO JOGADOR
// Perfil, XP, níveis (até o 59), moedas, estatísticas,
// conquistas e ranking. Tudo salvo no navegador (localStorage).
// =====================================================

const NIVEL_MAXIMO = 59;
const CHAVE_PROGRESSO = "cells-progresso";

function progressoPadrao() {
  return {
    temPerfil: false,      // quem não criou perfil joga, mas não sobe de nível
    nome: "",
    cor: "#4ECDC4",
    skin: "basica",
    som: true,
    xp: 0,                 // XP dentro do nível atual
    nivel: 1,
    moedas: 0,
    itens: [],             // equipamentos comprados (ids)
    equipados: [],         // até 3 equipamentos em uso
    poderes: [],           // poderes comprados
    poder: null,           // poder em uso
    resgatadas: [],        // conquistas cuja recompensa já foi pega
    ranking: [],           // 10 melhores partidas
    estatisticas: {
      partidas: 0,
      comidosTotal: 0,     // células comidas em todas as partidas
      recordeComidos: 0,   // mais células comidas numa partida só
      maiorMassa: 0,
      maiorTempo: 0,       // em segundos
      estouros: 0,
      divisoes: 0,
      vitoriasEquipe: 0
    }
  };
}

function carregarProgresso() {
  try {
    const salvo = JSON.parse(localStorage.getItem(CHAVE_PROGRESSO)) || {};
    const padrao = progressoPadrao();
    const resultado = Object.assign(padrao, salvo);
    resultado.estatisticas = Object.assign(progressoPadrao().estatisticas, salvo.estatisticas || {});
    return resultado;
  } catch (erro) {
    return progressoPadrao();
  }
}

function salvarProgresso() {
  if (!progresso.temPerfil) return; // sem perfil, nada fica salvo
  try {
    localStorage.setItem(CHAVE_PROGRESSO, JSON.stringify(progresso));
  } catch (erro) {
    // se o navegador bloquear, o jogo continua sem salvar
  }
}

let progresso = carregarProgresso();

function criarPerfil(nome, cor) {
  progresso.temPerfil = true;
  progresso.nome = nome;
  progresso.cor = cor;
  salvarProgresso();
}

// ---------- XP e níveis ----------

// XP para passar do nível "nivel" para o próximo
// (nível 1: 53 XP, nível 10: 300 XP, nível 58: 8460 XP)
function xpParaProximo(nivel) {
  return Math.round(50 + nivel * nivel * 2.5);
}

// Soma XP e sobe de nível quantas vezes precisar. Devolve quantos níveis subiu.
function ganharXP(quantidade) {
  if (progresso.nivel >= NIVEL_MAXIMO) return 0;
  progresso.xp += Math.round(quantidade);
  let subiu = 0;
  while (progresso.nivel < NIVEL_MAXIMO && progresso.xp >= xpParaProximo(progresso.nivel)) {
    progresso.xp -= xpParaProximo(progresso.nivel);
    progresso.nivel++;
    subiu++;
  }
  if (progresso.nivel >= NIVEL_MAXIMO) progresso.xp = 0;
  return subiu;
}

// ---------- Conquistas ----------
// Cada conquista olha um número das estatísticas (valor) e uma meta.
// Quando valor >= meta, ela fica pronta para resgatar a recompensa em moedas.
const CONQUISTAS = [
  { id: "primeira", nome: "Primeiros passos", descricao: "Jogue sua primeira partida.", meta: 1, moedas: 50, valor: function (e) { return e.partidas; } },
  { id: "cacador", nome: "Caçador", descricao: "Coma outra célula.", meta: 1, moedas: 50, valor: function (e) { return e.comidosTotal; } },
  { id: "crescendo", nome: "Crescendo", descricao: "Chegue a 100 de massa.", meta: 100, moedas: 100, valor: function (e) { return e.maiorMassa; } },
  { id: "gigante", nome: "Gigante", descricao: "Chegue a 500 de massa.", meta: 500, moedas: 300, valor: function (e) { return e.maiorMassa; } },
  { id: "colosso", nome: "Colosso", descricao: "Chegue a 1000 de massa.", meta: 1000, moedas: 800, valor: function (e) { return e.maiorMassa; } },
  { id: "sobrevivente", nome: "Sobrevivente", descricao: "Fique vivo por 2 minutos.", meta: 120, moedas: 200, valor: function (e) { return e.maiorTempo; } },
  { id: "estouro", nome: "Que dor!", descricao: "Estoure em um vírus.", meta: 1, moedas: 50, valor: function (e) { return e.estouros; } },
  { id: "predador", nome: "Predador", descricao: "Coma 10 células em uma partida.", meta: 10, moedas: 400, valor: function (e) { return e.recordeComidos; } },
  { id: "serial", nome: "Devorador", descricao: "Coma 100 células no total.", meta: 100, moedas: 600, valor: function (e) { return e.comidosTotal; } },
  { id: "divisor", nome: "Mitose", descricao: "Divida-se 100 vezes.", meta: 100, moedas: 200, valor: function (e) { return e.divisoes; } },
  { id: "dedicado", nome: "Dedicado", descricao: "Jogue 50 partidas.", meta: 50, moedas: 500, valor: function (e) { return e.partidas; } },
  { id: "equipe", nome: "Trabalho em equipe", descricao: "Vença uma partida no modo Equipes.", meta: 1, moedas: 400, valor: function (e) { return e.vitoriasEquipe; } },
  { id: "veterano", nome: "Veterano", descricao: "Chegue ao nível 10.", meta: 10, moedas: 300, valor: function () { return progresso.nivel; } },
  { id: "mestre", nome: "Mestre", descricao: "Chegue ao nível 30.", meta: 30, moedas: 1000, valor: function () { return progresso.nivel; } },
  { id: "lenda", nome: "Lenda", descricao: "Chegue ao nível 59.", meta: 59, moedas: 5000, valor: function () { return progresso.nivel; } }
];

function conquistaCompleta(conquista) {
  return conquista.valor(progresso.estatisticas) >= conquista.meta;
}

function conquistaResgatada(conquista) {
  return progresso.resgatadas.includes(conquista.id);
}

// Quantas conquistas estão completas mas ainda não foram resgatadas
function conquistasParaResgatar() {
  return CONQUISTAS.filter(function (c) {
    return conquistaCompleta(c) && !conquistaResgatada(c);
  }).length;
}

function resgatarConquista(id) {
  const conquista = CONQUISTAS.find(function (c) { return c.id === id; });
  if (!conquistaCompleta(conquista) || conquistaResgatada(conquista)) return;
  progresso.resgatadas.push(id);
  progresso.moedas += conquista.moedas;
  salvarProgresso();
}

// ---------- Ranking (10 melhores partidas) ----------
function registrarNoRanking(massa, modo) {
  progresso.ranking.push({
    nome: progresso.nome || "Visitante",
    massa: Math.round(massa),
    modo: modo === "equipes" ? "Equipes" : "Todos",
    data: new Date().toLocaleDateString("pt-BR")
  });
  progresso.ranking.sort(function (a, b) { return b.massa - a.massa; });
  progresso.ranking = progresso.ranking.slice(0, 10);
}
