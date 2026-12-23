// =====================================================
// Elos do Mundo Setup (regras em um lugar só)
// Usado pela conta, pelo topo do site e pelo sistema de XP.
// =====================================================
window.MundoSetupRanks = (function () {
  const ELOS = [
    { id: "bronze",   nome: "Bronze",   min: 0,     frame: "frame-bronze" },
    { id: "prata",    nome: "Prata",    min: 500,   frame: "frame-prata" },
    { id: "platina",  nome: "Platina",  min: 1500,  frame: "frame-platina" },
    { id: "diamante", nome: "Diamante", min: 3500,  frame: "frame-diamante" },
    { id: "ruby",     nome: "Ruby",     min: 7000,  frame: "frame-ruby" },
    { id: "obsidian", nome: "Obsidian", min: 12000, frame: "frame-obsidian" }
  ];

  // Elo de acordo com o XP
  function eloDoXP(xp) {
    let atual = ELOS[0];
    ELOS.forEach(function (elo) {
      if (xp >= elo.min) atual = elo;
    });
    return atual;
  }

  // Próximo elo (ou null no Obsidian) e quanto falta
  function progresso(xp) {
    const atual = eloDoXP(xp);
    const i = ELOS.indexOf(atual);
    const proximo = ELOS[i + 1] || null;
    if (!proximo) {
      return { atual: atual, proximo: null, falta: 0, porcentagem: 100 };
    }
    const faixa = proximo.min - atual.min;
    return {
      atual: atual,
      proximo: proximo,
      falta: proximo.min - xp,
      porcentagem: Math.min(100, Math.round(((xp - atual.min) / faixa) * 100))
    };
  }

  // Molduras liberadas: a do elo atual e todas abaixo
  function moldurasLiberadas(xp) {
    const atual = eloDoXP(xp);
    return ELOS.slice(0, ELOS.indexOf(atual) + 1);
  }

  function porId(id) {
    return ELOS.find(function (elo) { return elo.id === id; }) || ELOS[0];
  }

  return { ELOS: ELOS, eloDoXP: eloDoXP, progresso: progresso, moldurasLiberadas: moldurasLiberadas, porId: porId };
})();
