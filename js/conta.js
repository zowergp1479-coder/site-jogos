// =====================================================
// Página "Minha Conta" (conta.html)
// =====================================================
(function () {
  const $ = function (id) { return document.getElementById(id); };
  const Auth = window.MundoSetupAuth;
  const Ranks = window.MundoSetupRanks;
  const Missoes = window.MundoSetupMissoes;

  function mensagem(id, texto, erro) {
    const p = $(id);
    p.textContent = texto || "";
    p.classList.toggle("form-erro", !!erro);
  }

  function formatar(n) {
    return Number(n).toLocaleString("pt-BR");
  }

  // ---------- Abas: entrar / criar conta / esqueci a senha ----------
  document.querySelectorAll("[data-aba]").forEach(function (aba) {
    aba.addEventListener("click", function () {
      document.querySelectorAll("[data-aba]").forEach(function (a) { a.classList.toggle("ativa", a === aba); });
      document.querySelectorAll("[data-painel]").forEach(function (f) { f.hidden = f.dataset.painel !== aba.dataset.aba; });
      mensagem("msg-entrar", "");
    });
  });

  // Executa uma ação de formulário mostrando erro/sucesso
  function aoEnviar(formId, msgId, acao) {
    $(formId).addEventListener("submit", async function (evento) {
      evento.preventDefault();
      const botao = this.querySelector("button[type=submit]");
      const dados = Object.fromEntries(new FormData(this));
      botao.disabled = true;
      mensagem(msgId, "Aguarde...");
      try {
        const texto = await acao(dados, this);
        mensagem(msgId, texto || "");
      } catch (e) {
        mensagem(msgId, e.message, true);
      }
      botao.disabled = false;
    });
  }

  aoEnviar("form-entrar", "msg-entrar", async function (d) {
    await Auth.entrar(d.email, d.senha);
  });

  aoEnviar("form-cadastro", "msg-entrar", async function (d) {
    const r = await Auth.cadastrar(d.apelido, d.email, d.senha);
    return r.precisaConfirmar ? "Conta criada! Confirme pelo link enviado ao seu e-mail e depois entre." : "";
  });

  aoEnviar("form-esqueci", "msg-entrar", async function (d) {
    await Auth.recuperarSenha(d.email);
    return "Se o e-mail tiver conta, enviamos um link para criar uma nova senha.";
  });

  aoEnviar("form-nova-senha", "msg-nova-senha", async function (d) {
    await Auth.novaSenha(d.senha);
    $("area-nova-senha").hidden = true;
    mostrar();
    return "Senha alterada.";
  });

  $("botao-google").addEventListener("click", async function () {
    try {
      await Auth.entrarGoogle();
    } catch (e) {
      mensagem("msg-entrar", e.message, true);
    }
  });

  $("botao-sair").addEventListener("click", function () { Auth.sair(); });

  window.addEventListener("mundosetup:nova-senha", function () {
    $("area-entrar").hidden = true;
    $("area-painel").hidden = true;
    $("area-nova-senha").hidden = false;
  });

  // ---------- Painel ----------
  async function desenharPerfil(p) {
    const prog = Ranks.progresso(p.xp);
    const equipada = Ranks.porId(p.frame_equipada || prog.atual.id);
    const avatar = $("perfil-avatar");
    avatar.className = "avatar avatar-grande " + equipada.frame;
    avatar.textContent = Auth.letra(p.nickname);
    $("perfil-apelido").textContent = p.nickname || "Jogador";
    const selo = $("perfil-elo");
    selo.className = "selo-elo selo-" + prog.atual.id;
    selo.textContent = prog.atual.nome;
    $("perfil-xp").textContent = formatar(p.xp) + " XP";
    $("perfil-barra").style.width = prog.porcentagem + "%";
    $("perfil-falta").textContent = prog.proximo
      ? "Faltam " + formatar(prog.falta) + " XP para " + prog.proximo.nome
      : "Elo máximo alcançado!";
    $("perfil-streak").textContent = p.streak || 0;

    // Molduras: liberadas podem ser equipadas, as outras aparecem com cadeado
    const lista = $("lista-molduras");
    lista.textContent = "";
    const liberadas = Ranks.moldurasLiberadas(p.xp).map(function (e) { return e.id; });
    Ranks.ELOS.forEach(function (elo) {
      const livre = liberadas.indexOf(elo.id) >= 0;
      const b = document.createElement("button");
      b.type = "button";
      b.className = "moldura-opcao" + (elo.id === equipada.id ? " equipada" : "");
      b.disabled = !livre;
      b.title = livre ? "Equipar " + elo.nome : "Libera com " + formatar(elo.min) + " XP";
      const a = document.createElement("span");
      a.className = "avatar avatar-medio " + elo.frame;
      a.textContent = Auth.letra(p.nickname);
      const nome = document.createElement("span");
      nome.textContent = livre ? elo.nome : "🔒 " + elo.nome;
      b.append(a, nome);
      b.addEventListener("click", async function () {
        try { await Auth.equiparMoldura(elo.id); } catch (e) { alertaMolduras(e.message); }
      });
      lista.appendChild(b);
    });
  }

  function alertaMolduras(texto) {
    mensagem("msg-missoes", texto, true);
  }

  async function desenharMissoes() {
    const feitas = await Auth.missoesHoje();
    const ul = $("lista-missoes");
    ul.textContent = "";
    let qtd = 0;
    Missoes.LISTA.forEach(function (m) {
      const ok = feitas.indexOf(m.id) >= 0;
      if (ok) qtd++;
      const li = document.createElement("li");
      li.className = "missao" + (ok ? " feita" : "");
      const marca = document.createElement("span");
      marca.className = "missao-marca";
      marca.textContent = ok ? "✓" : "";
      const texto = document.createElement("div");
      texto.innerHTML = "<b></b><small></small>";
      texto.querySelector("b").textContent = m.nome + " +" + Auth.MISSOES[m.id] + " XP";
      texto.querySelector("small").textContent = ok ? "Concluída" : m.descricao;
      li.append(marca, texto);
      if (!ok && m.id === "checkin") {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "botao botao-pequeno";
        b.textContent = "RESGATAR";
        b.addEventListener("click", function () { resgatar("checkin"); });
        li.appendChild(b);
      }
      ul.appendChild(li);
    });
    $("missoes-feitas").textContent = qtd + "/3";
    $("missoes-barra").style.width = Math.round((qtd / 3) * 100) + "%";
    const combo = $("botao-combo");
    const comboFeito = feitas.indexOf("combo") >= 0;
    combo.disabled = qtd < 3 || comboFeito;
    combo.textContent = comboFeito ? "BÔNUS COMBO RESGATADO ✓" : "BÔNUS COMBO +50 XP";
  }

  async function resgatar(id) {
    try {
      const r = await Auth.resgatarMissao(id);
      mensagem("msg-missoes", r.ok ? "+" + Auth.MISSOES[id] + " XP!" : "Essa missão já foi resgatada hoje.");
    } catch (e) {
      mensagem("msg-missoes", e.message, true);
    }
  }
  $("botao-combo").addEventListener("click", function () { resgatar("combo"); });

  // Relógio até a renovação das missões
  function relogio() {
    let s = Missoes.segundosParaRenovar();
    const h = String(Math.floor(s / 3600)).padStart(2, "0");
    const m = String(Math.floor((s % 3600) / 60)).padStart(2, "0");
    s = String(s % 60).padStart(2, "0");
    $("missoes-relogio").textContent = h + ":" + m + ":" + s;
  }
  setInterval(relogio, 1000);
  relogio();

  // ---------- Resgate de XP por compras ----------
  aoEnviar("form-compra", "msg-compra", async function (d, form) {
    await Auth.enviarCompra({
      store: d.store.trim(),
      order_code: d.order_code.trim(),
      order_date: d.order_date,
      approx_value: Number(d.approx_value)
    });
    form.reset();
    desenharCompras();
    return "Pedido enviado! Status: Em análise.";
  });

  async function desenharCompras() {
    const compras = await Auth.listarCompras();
    const ul = $("lista-compras");
    ul.textContent = "";
    compras.forEach(function (c) {
      const li = document.createElement("li");
      const info = document.createElement("span");
      info.textContent = c.store + " · " + c.order_code + " · R$ " + Number(c.approx_value).toLocaleString("pt-BR", { minimumFractionDigits: 2 });
      const status = document.createElement("span");
      status.className = "status-compra";
      status.textContent = c.status + (c.xp_awarded ? " (+" + formatar(c.xp_awarded) + " XP)" : "");
      li.append(info, status);
      ul.appendChild(li);
    });
  }

  // ---------- Mostra a parte certa da página ----------
  async function mostrar() {
    $("aviso-demo").hidden = Auth.modo !== "demo";
    if (!$("area-nova-senha").hidden) return;
    const p = await Auth.perfil();
    $("area-entrar").hidden = !!p;
    $("area-painel").hidden = !p;
    if (p) {
      await desenharPerfil(p);
      await desenharMissoes();
      await desenharCompras();
    }
  }

  window.addEventListener("mundosetup:conta", mostrar);
  mostrar();
})();
