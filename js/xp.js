// =====================================================
// XP do Mundo Setup
//
// Os jogos podem chamar, por exemplo, ao terminar uma partida:
//   window.MundoSetupXP.add(25, "jogo:cobrinha");
//
// Sem conta, não faz nada (o jogo continua normal).
// Limites contra "farm" (o banco de dados também confere):
//  - no máximo 100 XP por chamada;
//  - espera de 60 segundos entre ganhos da mesma origem;
//  - no máximo 200 XP por dia em cada origem.
// =====================================================
window.MundoSetupXP = (function () {
  const MAX_POR_VEZ = 100;
  const ESPERA_MS = 60 * 1000;
  const TETO_DIARIO = 200;
  const CHAVE = "mundosetup_xp_limites";

  function lerLimites() {
    try {
      const d = JSON.parse(localStorage.getItem(CHAVE)) || {};
      return d.dia === MundoSetupAuth.hoje() ? d : { dia: MundoSetupAuth.hoje(), origens: {} };
    } catch (e) {
      return { dia: MundoSetupAuth.hoje(), origens: {} };
    }
  }

  function salvarLimites(d) {
    try { localStorage.setItem(CHAVE, JSON.stringify(d)); } catch (e) { /* sem localStorage */ }
  }

  async function add(quantidade, origem) {
    quantidade = Math.floor(Number(quantidade) || 0);
    origem = String(origem || "desconhecida").slice(0, 60);
    if (quantidade <= 0) return { ok: false, motivo: "quantidade-invalida" };
    quantidade = Math.min(quantidade, MAX_POR_VEZ);

    const usuario = await MundoSetupAuth.usuario();
    if (!usuario) return { ok: false, motivo: "sem-conta" };

    const limites = lerLimites();
    const chaveOrigem = usuario.id + "|" + origem;
    const info = limites.origens[chaveOrigem] || { total: 0, ultimo: 0 };
    if (Date.now() - info.ultimo < ESPERA_MS) return { ok: false, motivo: "espera" };
    if (info.total >= TETO_DIARIO) return { ok: false, motivo: "teto-diario" };
    quantidade = Math.min(quantidade, TETO_DIARIO - info.total);

    const r = await MundoSetupAuth.creditarXP(quantidade, origem);
    if (r.ok) {
      info.total += quantidade;
      info.ultimo = Date.now();
      limites.origens[chaveOrigem] = info;
      salvarLimites(limites);
      window.dispatchEvent(new CustomEvent("mundosetup:xp", { detail: { quantidade: quantidade, origem: origem } }));
      window.dispatchEvent(new CustomEvent("mundosetup:conta"));
      // Jogar qualquer jogo conclui a missão "Jogue hoje"
      if (origem.indexOf("jogo:") === 0 && window.MundoSetupMissoes) MundoSetupMissoes.concluir("jogar");
    }
    return r;
  }

  // Páginas de jogo: a primeira interação com o jogo conta como "jogou hoje"
  function ligarNosJogos() {
    const area = document.querySelector(".area-jogo");
    if (!area) return;
    const partes = location.pathname.split("/").filter(Boolean);
    const i = partes.indexOf("jogos");
    const jogo = i >= 0 && partes[i + 1] ? partes[i + 1] : "jogo";
    let jaContou = false;

    function contou(evento) {
      if (jaContou) return;
      // teclas digitadas em campos de texto não contam
      if (evento.type === "keydown" && evento.target && /INPUT|TEXTAREA|SELECT/.test(evento.target.tagName)) return;
      jaContou = true;
      add(10, "jogo:" + jogo).then(function (r) {
        // mesmo sem ganhar XP agora (espera/teto), jogar ainda conclui a missão do dia
        if (!r.ok && r.motivo !== "sem-conta" && window.MundoSetupMissoes) MundoSetupMissoes.concluir("jogar");
      });
    }
    area.addEventListener("pointerdown", contou, { passive: true });
    document.addEventListener("keydown", contou);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", ligarNosJogos);
  } else {
    ligarNosJogos();
  }

  return { add: add, MAX_POR_VEZ: MAX_POR_VEZ, TETO_DIARIO: TETO_DIARIO };
})();
