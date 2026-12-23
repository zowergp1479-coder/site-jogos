// =====================================================
// Contas do Mundo Setup (login opcional: ninguém precisa entrar para jogar)
//
// Funciona de dois jeitos:
//  - SUPABASE: quando js/auth-config.js tem a URL e a chave preenchidas;
//  - DEMONSTRAÇÃO: sem as chaves, tudo fica salvo só neste navegador (localStorage).
//
// As outras partes do site usam só window.MundoSetupAuth, sem saber qual dos
// dois modos está ligado.
// =====================================================
window.MundoSetupAuth = (function () {
  const config = window.MUNDO_SETUP_AUTH || {};
  const usarSupabase = !!(config.SUPABASE_URL && config.SUPABASE_ANON_KEY);

  // Endereço da raiz do site (este arquivo fica em /js/)
  const RAIZ = new URL("../", document.currentScript.src).href;

  // XP de cada missão diária (o banco de dados usa os mesmos valores)
  const MISSOES = {
    checkin: 20,
    jogar: 50,
    radar: 30,
    combo: 50
  };

  // Data de hoje no fuso de São Paulo, no formato AAAA-MM-DD
  function hoje(deslocamentoDias) {
    const agora = new Date(Date.now() + (deslocamentoDias || 0) * 86400000);
    return new Intl.DateTimeFormat("en-CA", {
      timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit"
    }).format(agora);
  }

  // Avisa a página (topo, conta) que algo mudou no perfil
  function avisar() {
    window.dispatchEvent(new CustomEvent("mundosetup:conta"));
  }

  // ---------------------------------------------------
  // MODO DEMONSTRAÇÃO (localStorage)
  // ---------------------------------------------------
  const demo = (function () {
    const CHAVE = "mundosetup_demo";

    function ler() {
      try {
        return JSON.parse(localStorage.getItem(CHAVE)) || {};
      } catch (e) {
        return {};
      }
    }

    function salvar(dados) {
      try {
        localStorage.setItem(CHAVE, JSON.stringify(dados));
      } catch (e) { /* navegador sem localStorage: só não salva */ }
    }

    function base() {
      const d = ler();
      d.usuarios = d.usuarios || {};
      d.perfis = d.perfis || {};
      d.eventos = d.eventos || {};
      d.missoes = d.missoes || {};
      d.compras = d.compras || {};
      return d;
    }

    // Guarda só um "resumo" da senha (SHA-256), nunca a senha em texto
    async function resumo(texto) {
      if (!window.crypto || !crypto.subtle) return "x" + texto.length;
      const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(texto));
      return Array.from(new Uint8Array(bytes)).map(function (b) { return b.toString(16).padStart(2, "0"); }).join("");
    }

    function usuarioAtual(d) {
      const email = d.sessao;
      return email && d.usuarios[email] ? { id: d.usuarios[email].id, email: email } : null;
    }

    return {
      async usuario() {
        return usuarioAtual(base());
      },

      async cadastrar(apelido, email, senha) {
        const d = base();
        email = email.trim().toLowerCase();
        if (d.usuarios[email]) throw new Error("Já existe uma conta com esse e-mail.");
        const id = "demo-" + Date.now().toString(36);
        d.usuarios[email] = { id: id, senha: await resumo(senha) };
        d.perfis[id] = { nickname: apelido.trim(), xp: 0, frame_equipada: "bronze", streak: 0, last_task_day: null };
        d.sessao = email;
        salvar(d);
        return { precisaConfirmar: false };
      },

      async entrar(email, senha) {
        const d = base();
        email = email.trim().toLowerCase();
        const u = d.usuarios[email];
        if (!u || u.senha !== await resumo(senha)) throw new Error("E-mail ou senha incorretos.");
        d.sessao = email;
        salvar(d);
      },

      async entrarGoogle() {
        throw new Error("O login com Google funciona depois de configurar o Supabase (js/auth-config.js).");
      },

      async recuperarSenha() {
        throw new Error("No modo demonstração não há envio de e-mail. Configure o Supabase para recuperar senhas.");
      },

      async novaSenha() {
        throw new Error("Indisponível no modo demonstração.");
      },

      async sair() {
        const d = base();
        delete d.sessao;
        salvar(d);
      },

      async perfil() {
        const d = base();
        const u = usuarioAtual(d);
        return u ? Object.assign({ id: u.id, email: u.email }, d.perfis[u.id]) : null;
      },

      async equiparMoldura(idElo) {
        const d = base();
        const u = usuarioAtual(d);
        if (!u) throw new Error("Entre na sua conta.");
        const p = d.perfis[u.id];
        const liberadas = MundoSetupRanks.moldurasLiberadas(p.xp).map(function (e) { return e.id; });
        if (liberadas.indexOf(idElo) < 0) throw new Error("Essa moldura ainda está bloqueada.");
        p.frame_equipada = idElo;
        salvar(d);
      },

      // Soma XP (os limites contra farm ficam no js/xp.js e no banco)
      async creditarXP(quantidade, origem) {
        const d = base();
        const u = usuarioAtual(d);
        if (!u) return { ok: false, motivo: "sem-conta" };
        const p = d.perfis[u.id];
        p.xp += quantidade;
        d.eventos[u.id] = (d.eventos[u.id] || []).slice(-199);
        d.eventos[u.id].push({ amount: quantidade, source: origem, created_at: new Date().toISOString() });
        salvar(d);
        return { ok: true, xp: p.xp };
      },

      async missoesHoje() {
        const d = base();
        const u = usuarioAtual(d);
        if (!u) return [];
        return ((d.missoes[u.id] || {})[hoje()] || []).slice();
      },

      // Mesmas regras da função claim_daily_task do banco
      async resgatarMissao(tarefa) {
        const d = base();
        const u = usuarioAtual(d);
        if (!u) throw new Error("Entre na sua conta.");
        if (!(tarefa in MISSOES)) throw new Error("Missão desconhecida.");
        const dia = hoje();
        d.missoes[u.id] = d.missoes[u.id] || {};
        const feitas = d.missoes[u.id][dia] = d.missoes[u.id][dia] || [];
        if (feitas.indexOf(tarefa) >= 0) return { ok: false, motivo: "ja-resgatada" };
        if (tarefa === "combo" && !["checkin", "jogar", "radar"].every(function (t) { return feitas.indexOf(t) >= 0; })) {
          throw new Error("Complete as 3 missões para liberar o bônus.");
        }
        const p = d.perfis[u.id];
        // Sequência: conta dias seguidos com pelo menos 1 missão feita
        if (p.last_task_day !== dia) {
          p.streak = p.last_task_day === hoje(-1) ? (p.streak || 0) + 1 : 1;
          p.last_task_day = dia;
        }
        feitas.push(tarefa);
        p.xp += MISSOES[tarefa];
        d.eventos[u.id] = (d.eventos[u.id] || []).slice(-199);
        d.eventos[u.id].push({ amount: MISSOES[tarefa], source: "missao:" + tarefa, created_at: new Date().toISOString() });
        salvar(d);
        return { ok: true, xp: p.xp };
      },

      async enviarCompra(dados) {
        const d = base();
        const u = usuarioAtual(d);
        if (!u) throw new Error("Entre na sua conta.");
        d.compras[u.id] = d.compras[u.id] || [];
        d.compras[u.id].unshift(Object.assign({}, dados, {
          status: "Em análise", xp_awarded: 0, created_at: new Date().toISOString()
        }));
        salvar(d);
      },

      async listarCompras() {
        const d = base();
        const u = usuarioAtual(d);
        return u ? (d.compras[u.id] || []).slice() : [];
      }
    };
  })();

  // ---------------------------------------------------
  // MODO SUPABASE
  // ---------------------------------------------------
  function criarSupabase(cliente) {
    async function uid() {
      const sessao = (await cliente.auth.getSession()).data.session;
      return sessao ? sessao.user : null;
    }
    function erro(r) {
      if (r.error) throw new Error(r.error.message);
      return r.data;
    }

    return {
      async usuario() {
        const u = await uid();
        return u ? { id: u.id, email: u.email } : null;
      },
      async cadastrar(apelido, email, senha) {
        const dados = erro(await cliente.auth.signUp({
          email: email.trim(),
          password: senha,
          options: { data: { nickname: apelido.trim() }, emailRedirectTo: RAIZ + "conta.html" }
        }));
        return { precisaConfirmar: !dados.session };
      },
      async entrar(email, senha) {
        erro(await cliente.auth.signInWithPassword({ email: email.trim(), password: senha }));
      },
      async entrarGoogle() {
        erro(await cliente.auth.signInWithOAuth({ provider: "google", options: { redirectTo: RAIZ + "conta.html" } }));
      },
      async recuperarSenha(email) {
        erro(await cliente.auth.resetPasswordForEmail(email.trim(), { redirectTo: RAIZ + "conta.html" }));
      },
      async novaSenha(senha) {
        erro(await cliente.auth.updateUser({ password: senha }));
      },
      async sair() {
        await cliente.auth.signOut();
      },
      async perfil() {
        const u = await uid();
        if (!u) return null;
        const p = erro(await cliente.from("profiles").select("*").eq("id", u.id).maybeSingle());
        return p ? Object.assign({ email: u.email }, p) : null;
      },
      async equiparMoldura(idElo) {
        erro(await cliente.rpc("equip_frame", { p_frame: idElo }));
      },
      async creditarXP(quantidade, origem) {
        if (!(await uid())) return { ok: false, motivo: "sem-conta" };
        const r = await cliente.rpc("credit_xp", { p_amount: quantidade, p_source: origem });
        if (r.error) return { ok: false, motivo: r.error.message };
        return { ok: true, xp: r.data };
      },
      async missoesHoje() {
        const u = await uid();
        if (!u) return [];
        const linhas = erro(await cliente.from("daily_task_claims").select("task_id").eq("claim_date", hoje()));
        return linhas.map(function (l) { return l.task_id; });
      },
      async resgatarMissao(tarefa) {
        const r = await cliente.rpc("claim_daily_task", { p_task: tarefa });
        if (r.error) {
          if (/ja-resgatada/.test(r.error.message)) return { ok: false, motivo: "ja-resgatada" };
          throw new Error(r.error.message);
        }
        return { ok: true, xp: r.data };
      },
      async enviarCompra(dados) {
        const u = await uid();
        if (!u) throw new Error("Entre na sua conta.");
        erro(await cliente.from("purchase_claims").insert(Object.assign({ user_id: u.id }, dados)));
      },
      async listarCompras() {
        const u = await uid();
        if (!u) return [];
        return erro(await cliente.from("purchase_claims").select("*").order("created_at", { ascending: false }));
      }
    };
  }

  // Carrega a biblioteca do Supabase só quando as chaves existem
  const pronto = new Promise(function (resolver) {
    if (!usarSupabase) {
      resolver(demo);
      return;
    }
    const s = document.createElement("script");
    s.src = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2";
    s.onload = function () {
      const cliente = window.supabase.createClient(config.SUPABASE_URL, config.SUPABASE_ANON_KEY);
      cliente.auth.onAuthStateChange(function (evento) {
        if (evento === "PASSWORD_RECOVERY") window.dispatchEvent(new CustomEvent("mundosetup:nova-senha"));
        avisar();
      });
      resolver(criarSupabase(cliente));
    };
    s.onerror = function () {
      console.warn("Mundo Setup: não deu para carregar o Supabase; usando o modo demonstração.");
      resolver(demo);
    };
    document.head.appendChild(s);
  });

  // Cada função pública espera o modo certo ficar pronto
  const api = { modo: usarSupabase ? "supabase" : "demo", RAIZ: RAIZ, MISSOES: MISSOES, hoje: hoje, pronto: pronto };
  ["usuario", "cadastrar", "entrar", "entrarGoogle", "recuperarSenha", "novaSenha", "sair", "perfil",
   "equiparMoldura", "creditarXP", "missoesHoje", "resgatarMissao", "enviarCompra", "listarCompras"].forEach(function (nome) {
    api[nome] = async function () {
      const backend = await pronto;
      const resultado = await backend[nome].apply(null, arguments);
      if (["cadastrar", "entrar", "sair", "equiparMoldura", "resgatarMissao"].indexOf(nome) >= 0) avisar();
      return resultado;
    };
  });

  // ---------------------------------------------------
  // Botão do topo: "Entrar" ou avatar com moldura + apelido
  // ---------------------------------------------------
  function letra(apelido) {
    return (apelido || "?").trim().charAt(0).toUpperCase() || "?";
  }

  async function atualizarTopo() {
    const botao = document.querySelector("[data-conta-topo]");
    if (!botao) return;
    let p = null;
    try { p = await api.perfil(); } catch (e) { p = null; }
    botao.textContent = "";
    if (!p) {
      botao.textContent = "Entrar";
      botao.classList.remove("conta-logada");
      botao.setAttribute("aria-label", "Entrar ou criar conta");
      return;
    }
    const elo = MundoSetupRanks.eloDoXP(p.xp);
    const moldura = MundoSetupRanks.porId(p.frame_equipada || elo.id);
    const avatar = document.createElement("span");
    avatar.className = "avatar avatar-mini " + moldura.frame;
    avatar.textContent = letra(p.nickname);
    const nome = document.createElement("span");
    nome.className = "conta-apelido";
    nome.textContent = p.nickname || "Conta";
    botao.append(avatar, nome);
    botao.classList.add("conta-logada");
    botao.setAttribute("aria-label", "Minha conta: " + (p.nickname || "") + ", elo " + elo.nome);
  }

  window.addEventListener("mundosetup:conta", atualizarTopo);
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", atualizarTopo);
  } else {
    atualizarTopo();
  }

  api.letra = letra;
  return api;
})();
