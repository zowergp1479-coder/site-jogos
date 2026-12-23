// =====================================================
// Missões diárias (renovam à meia-noite no horário de São Paulo)
//  1. Check-in diário ...... +20 XP (botão na página da conta)
//  2. Jogue hoje ........... +50 XP (automático ao jogar qualquer jogo)
//  3. Radar de Setup ....... +30 XP (automático ao ver a seção #upgrade
//                                    ou clicar num item de hardware)
//  Bônus Combo ............. +50 XP (botão, depois das 3 missões)
// =====================================================
window.MundoSetupMissoes = (function () {
  const LISTA = [
    { id: "checkin", nome: "Check-in diário", descricao: "Passe na sua conta e resgate.", automatica: false },
    { id: "jogar", nome: "Jogue hoje", descricao: "Jogue qualquer jogo do site.", automatica: true },
    { id: "radar", nome: "Radar de Setup", descricao: "Veja os upgrades na área de Hardware.", automatica: true }
  ];

  // Conclui uma missão automática (sem conta, não faz nada)
  async function concluir(id) {
    if (!(await MundoSetupAuth.usuario())) return null;
    const feitas = await MundoSetupAuth.missoesHoje();
    if (feitas.indexOf(id) >= 0) return null;
    try {
      return await MundoSetupAuth.resgatarMissao(id);
    } catch (e) {
      return null;
    }
  }

  // Segundos que faltam para a meia-noite em São Paulo
  function segundosParaRenovar() {
    const partes = new Intl.DateTimeFormat("en-GB", {
      timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false
    }).formatToParts(new Date());
    const v = {};
    partes.forEach(function (p) { v[p.type] = Number(p.value); });
    return 86400 - ((v.hour % 24) * 3600 + v.minute * 60 + v.second);
  }

  // Radar de Setup: ver a seção #upgrade ou clicar num item de hardware
  function ligarRadar() {
    const upgrade = document.getElementById("upgrade");
    if (upgrade && "IntersectionObserver" in window) {
      const olho = new IntersectionObserver(function (entradas) {
        if (entradas.some(function (e) { return e.isIntersecting; })) {
          olho.disconnect();
          concluir("radar");
        }
      }, { threshold: 0.4 });
      olho.observe(upgrade);
    }
    document.addEventListener("click", function (evento) {
      const alvo = evento.target.closest && evento.target.closest(".recomendacao, #upgrade a, .upgrade-cartao a");
      if (alvo) concluir("radar");
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", ligarRadar);
  } else {
    ligarRadar();
  }

  return { LISTA: LISTA, concluir: concluir, segundosParaRenovar: segundosParaRenovar };
})();
