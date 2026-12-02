// =====================================================
// CELLS GAME - MENU
// Tela inicial, painéis (perfil, ranking, conquistas,
// amigos, evolução, loja, ajustes) e o resultado da partida.
// =====================================================

// ---------- Elementos da página ----------
const avatar = document.getElementById("avatar");
const ctxAvatar = avatar.getContext("2d");
const perfilNome = document.getElementById("perfil-nome");
const perfilNivel = document.getElementById("perfil-nivel");
const nomeModo = document.getElementById("nome-modo");
const textoResultado = document.getElementById("resultado");
const moedasTexto = document.getElementById("moedas-texto");
const alertaConquistas = document.getElementById("alerta-conquistas");
const botaoSom = document.getElementById("botao-som");
const xpPreenchido = document.getElementById("xp-preenchido");
const xpTexto = document.getElementById("xp-texto");
const painel = document.getElementById("painel");
const painelTitulo = document.getElementById("painel-titulo");
const painelConteudo = document.getElementById("painel-conteudo");
const painelMoedas = document.getElementById("painel-moedas");
const aviso = document.getElementById("aviso");

const MODOS_MENU = [
  { id: "todos", nome: "Todos contra todos" },
  { id: "equipes", nome: "Equipes" }
];
let modoMenu = 0;
let voltarPara = null; // painel para onde o botão "voltar" leva (ou null = fecha)
let animandoXP = false; // enquanto a barra de XP está enchendo, o menu não mexe nela

// ---------- Ícones (SVG) das categorias da loja e dos poderes ----------
const ICONES = {
  flagelo: '<circle cx="24" cy="32" r="14"/><path d="M38 32c6-8 10 8 16 0s6-6 8-2" fill="none" stroke-width="5" stroke-linecap="round"/>',
  membrana: '<circle cx="32" cy="32" r="24" fill="none" stroke-width="6"/><circle cx="32" cy="32" r="12"/>',
  nucleo: '<circle cx="32" cy="32" r="24" fill="none" stroke-width="5"/><circle cx="32" cy="32" r="14"/>',
  enzima: '<path d="M32 6l7 18 19 1-15 12 5 19-16-11-16 11 5-19L6 25l19-1z"/>',
  citoplasma: '<circle cx="32" cy="32" r="24" fill="none" stroke-width="5"/><circle cx="24" cy="26" r="5"/><circle cx="40" cy="30" r="5"/><circle cx="30" cy="42" r="5"/>',
  ima: '<path d="M14 10v22a18 18 0 0 0 36 0V10H38v22a6 6 0 0 1-12 0V10z"/>',
  turbo: '<path d="M36 4L12 36h16l-4 24 24-32H32z"/>',
  escudo: '<path d="M32 6l22 8v16c0 14-10 24-22 28C20 54 10 44 10 30V14z"/>',
  superima: '<path d="M14 10v22a18 18 0 0 0 36 0V10H38v22a6 6 0 0 1-12 0V10z"/><circle cx="54" cy="8" r="4"/><circle cx="8" cy="8" r="4"/>'
};

// Evita que um nome com < > " quebre a página
function escapar(texto) {
  return String(texto).replace(/[&<>"']/g, function (c) {
    return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
  });
}

function icone(nome, tamanho) {
  return '<svg viewBox="0 0 64 64" class="icone" style="width:' + tamanho + ';height:' + tamanho + '">' + ICONES[nome] + "</svg>";
}

// =====================================================
// ATUALIZAR O MENU
// =====================================================
function atualizarMenu() {
  menu.classList.toggle("logado", progresso.temPerfil);

  perfilNome.textContent = progresso.nome;
  if (!animandoXP) {
    perfilNivel.textContent = "nível " + progresso.nivel + (progresso.nivel >= NIVEL_MAXIMO ? " (máx)" : "");
  }
  nomeModo.textContent = MODOS_MENU[modoMenu].nome;
  moedasTexto.textContent = progresso.moedas;
  alertaConquistas.textContent = conquistasParaResgatar();
  botaoSom.classList.toggle("mudo", !progresso.som);

  // Espaços de equipamento
  for (let i = 0; i < MAX_EQUIPADOS; i++) {
    const slot = document.querySelector('[data-slot="' + i + '"]');
    const id = progresso.equipados[i];
    slot.textContent = id ? buscarEquipamento(id).nome : "+";
    slot.classList.toggle("equipado", Boolean(id));
  }
  const slotPoder = document.querySelector('[data-slot="poder"]');
  slotPoder.textContent = progresso.poder ? buscarPoder(progresso.poder).nome : "+";
  slotPoder.classList.toggle("equipado", Boolean(progresso.poder));

  // Barra de XP
  if (animandoXP) {
    // a animação cuida da barra
  } else if (!progresso.temPerfil) {
    xpPreenchido.style.width = "0%";
    xpTexto.textContent = "CRIE UM PERFIL para subir de nível";
  } else if (progresso.nivel >= NIVEL_MAXIMO) {
    xpPreenchido.style.width = "100%";
    xpTexto.textContent = "NÍVEL MÁXIMO";
  } else {
    const precisa = xpParaProximo(progresso.nivel);
    xpPreenchido.style.width = (progresso.xp / precisa) * 100 + "%";
    xpTexto.textContent = "XP " + progresso.xp + " / " + precisa;
  }
}

// Avatar animado (algumas skins se mexem)
setInterval(function () {
  if (menu.classList.contains("escondido") || !progresso.temPerfil) return;
  ctxAvatar.clearRect(0, 0, avatar.width, avatar.height);
  desenharSkin(ctxAvatar, 60, 66, 46, progresso.skin, progresso.cor, { x: 1, y: 0.3 });
}, 50);

function mostrarAviso(texto) {
  aviso.textContent = texto;
  aviso.classList.remove("escondido");
  clearTimeout(mostrarAviso.timer);
  mostrarAviso.timer = setTimeout(function () { aviso.classList.add("escondido"); }, 2200);
}

// =====================================================
// FIM DA PARTIDA: XP, moedas, estatísticas
// (chamado pelo jogo.js)
// =====================================================
function fimDePartida(dados) {
  const est = progresso.estatisticas;
  let texto = dados.motivo + " Massa máxima: " + Math.round(dados.massaMaxima) + ".";
  registrarNoRanking(dados.massaMaxima, dados.modo);

  // Guardados aqui fora porque a animação da barra usa depois
  let nivelAntes = progresso.nivel;
  let xpAntes = progresso.xp;
  let xp = 0;

  if (progresso.temPerfil) {
    est.partidas++;
    est.comidosTotal += dados.comidos;
    est.recordeComidos = Math.max(est.recordeComidos, dados.comidos);
    est.maiorMassa = Math.max(est.maiorMassa, Math.round(dados.massaMaxima));
    est.maiorTempo = Math.max(est.maiorTempo, dados.segundos);
    if (dados.venceu && dados.modo === "equipes") est.vitoriasEquipe++;

    xp = Math.round(dados.massaMaxima * 0.8 + dados.segundos * 1.5 + dados.comidos * 40 + (dados.venceu ? 300 : 0));
    const moedas = Math.round(dados.massaMaxima / 10 + dados.comidos * 5 + (dados.venceu ? 50 : 0));
    nivelAntes = progresso.nivel;
    xpAntes = progresso.xp;
    ganharXP(xp); // a barra de XP mostra os níveis que subiu (animarXP)
    progresso.moedas += moedas;
    salvarProgresso();

    texto += " +" + xp + " XP · +" + moedas + " moedas.";
    const prontas = conquistasParaResgatar();
    if (prontas > 0) texto += " " + prontas + " conquista(s) para resgatar!";
  } else {
    texto += " Crie um perfil para ganhar XP e moedas.";
  }

  textoResultado.textContent = texto;
  if (progresso.temPerfil) animandoXP = true;
  menu.classList.remove("escondido");
  atualizarMenu();
  if (progresso.temPerfil) animarXP(nivelAntes, xpAntes, xp);
}

// =====================================================
// ANIMAÇÃO DA BARRA DE XP DEPOIS DA PARTIDA
// Começa de onde a barra estava e vai somando o XP ganho.
// Se completar a barra, sobe de nível e recomeça do zero.
// =====================================================
function animarXP(nivelInicial, xpInicial, ganho) {
  let nivel = nivelInicial;
  let xp = xpInicial;
  let somado = 0;
  // Divide o XP em pedacinhos para a animação durar uns 2 segundos
  const porQuadro = Math.max(1, Math.ceil(ganho / 120));

  xpPreenchido.style.transition = "none";
  mostrarBarra();

  function mostrarBarra() {
    const precisa = xpParaProximo(nivel);
    xpPreenchido.style.width = (xp / precisa) * 100 + "%";
    xpTexto.textContent = "XP " + xp + " / " + precisa + "   +" + somado + " XP";
    perfilNivel.textContent = "nível " + nivel;
  }

  function passo() {
    if (nivel >= NIVEL_MAXIMO) {
      terminarAnimacao();
      return;
    }
    const precisa = xpParaProximo(nivel);
    const quanto = Math.min(porQuadro, ganho - somado, precisa - xp);
    xp += quanto;
    somado += quanto;

    // Encheu a barra: sobe de nível
    if (xp >= precisa) {
      nivel++;
      xp = 0;
      mostrarAviso("Subiu para o nível " + nivel + "!");
      perfilNivel.classList.remove("subiu");
      void perfilNivel.offsetWidth; // reinicia a animação do CSS
      perfilNivel.classList.add("subiu");
      tocar(660, 0.1, "sine");
      tocar(990, 0.2, "sine", 0.1);
    }

    mostrarBarra();

    if (somado < ganho && nivel < NIVEL_MAXIMO) requestAnimationFrame(passo);
    else terminarAnimacao();
  }

  function terminarAnimacao() {
    // Deixa o "+XP" na tela um pouquinho e volta ao normal
    setTimeout(function () {
      animandoXP = false;
      xpPreenchido.style.transition = "";
      atualizarMenu();
    }, 1800);
  }

  // Espera meio segundo antes de começar, para a pessoa ver a barra
  setTimeout(function () { requestAnimationFrame(passo); }, 500);
}

// =====================================================
// PAINÉIS
// =====================================================
function abrirPainel(tipo, extra) {
  painel.classList.remove("escondido");
  painelMoedas.textContent = progresso.temPerfil ? "$ " + progresso.moedas : "";
  voltarPara = null;

  if (tipo === "perfil") painelPerfil();
  if (tipo === "ranking") painelRanking();
  if (tipo === "conquistas") painelConquistas();
  if (tipo === "amigos") painelAmigos();
  if (tipo === "evolucao") painelEvolucao();
  if (tipo === "loja") painelLoja();
  if (tipo === "categoria") painelCategoria(extra);
  if (tipo === "poderes") painelPoderes();
  if (tipo === "ajustes") painelAjustes();
}

function fecharPainel() {
  if (voltarPara) {
    abrirPainel(voltarPara);
    return;
  }
  painel.classList.add("escondido");
  atualizarMenu();
}

document.getElementById("fechar-painel").addEventListener("click", fecharPainel);

// ---------- Perfil (criar ou editar) ----------
function painelPerfil() {
  const editando = progresso.temPerfil;
  painelTitulo.textContent = editando ? "Seu perfil" : "Criar perfil";
  let corEscolhida = progresso.cor;

  painelConteudo.innerHTML =
    '<div class="texto-painel">' +
    "<p>" + (editando ? "Mude seu nome ou sua cor." : "Crie seu perfil para ganhar XP, subir até o nível 59, juntar moedas e liberar skins. O perfil fica salvo neste navegador.") + "</p>" +
    '<input id="campo-nome" maxlength="12" placeholder="Seu nome" value="' + escapar(progresso.nome || "") + '">' +
    '<p id="erro-nome" style="color:#FF6B6B;min-height:1.2em;margin:0.5em 0 0"></p>' +
    '<div class="cores">' +
    CORES_PERFIL.map(function (cor) {
      return '<button data-cor="' + cor + '" style="background:' + cor + '" class="' + (cor === corEscolhida ? "escolhida" : "") + '" aria-label="Cor"></button>';
    }).join("") +
    "</div>" +
    '<button id="salvar-perfil" class="botao-acao">' + (editando ? "SALVAR" : "CRIAR PERFIL") + "</button>" +
    "</div>";

  painelConteudo.querySelectorAll("[data-cor]").forEach(function (botao) {
    botao.addEventListener("click", function () {
      corEscolhida = botao.dataset.cor;
      painelConteudo.querySelectorAll("[data-cor]").forEach(function (b) { b.classList.remove("escolhida"); });
      botao.classList.add("escolhida");
    });
  });

  const campo = document.getElementById("campo-nome");
  campo.addEventListener("input", function () { document.getElementById("erro-nome").textContent = ""; });

  document.getElementById("salvar-perfil").addEventListener("click", function () {
    const nome = campo.value.trim();
    if (nome.length < 2) {
      document.getElementById("erro-nome").textContent = "Digite um nome com pelo menos 2 letras.";
      return;
    }
    if (editando) {
      progresso.nome = nome;
      progresso.cor = corEscolhida;
      salvarProgresso();
      mostrarAviso("Perfil salvo");
    } else {
      criarPerfil(nome, corEscolhida);
      mostrarAviso("Perfil criado! Bem-vindo, " + nome);
    }
    fecharPainel();
  });
}

// ---------- Ranking ----------
function painelRanking() {
  painelTitulo.textContent = "Ranking";
  if (progresso.ranking.length === 0) {
    painelConteudo.innerHTML = '<p class="texto-painel">Nenhuma partida ainda. Jogue para aparecer aqui!</p>';
    return;
  }
  painelConteudo.innerHTML =
    '<table class="tabela"><tr><th>#</th><th>Nome</th><th>Massa máxima</th><th>Modo</th><th>Data</th></tr>' +
    progresso.ranking.map(function (linha, i) {
      return "<tr><td>" + (i + 1) + "</td><td>" + escapar(linha.nome) + "</td><td>" + linha.massa + "</td><td>" + linha.modo + "</td><td>" + linha.data + "</td></tr>";
    }).join("") +
    "</table>";
}

// ---------- Conquistas ----------
function painelConquistas() {
  painelTitulo.textContent = "Conquistas";
  let html = progresso.temPerfil ? "" : '<p class="texto-painel">Crie um perfil para resgatar as recompensas.</p>';
  html += '<div class="grade-cartoes">';
  CONQUISTAS.forEach(function (c) {
    const atual = Math.min(Math.floor(c.valor(progresso.estatisticas)), c.meta);
    const completa = conquistaCompleta(c);
    const resgatada = conquistaResgatada(c);
    let botao = '<span class="progresso-texto">' + atual + " de " + c.meta + "</span>";
    if (completa && resgatada) botao = '<button class="botao-acao cinza">Resgatada</button>';
    else if (completa && progresso.temPerfil) botao = '<button class="botao-acao verde" data-resgatar="' + c.id + '">Resgatar</button>';

    html +=
      '<div class="cartao ' + (completa && !resgatada ? "pronto" : "") + '">' +
      "<h4>" + c.nome + "</h4>" +
      "<p>" + c.descricao + "</p>" +
      '<span class="recompensa">$ ' + c.moedas + "</span>" +
      botao +
      "</div>";
  });
  html += "</div>";
  painelConteudo.innerHTML = html;

  painelConteudo.querySelectorAll("[data-resgatar]").forEach(function (botao) {
    botao.addEventListener("click", function () {
      resgatarConquista(botao.dataset.resgatar);
      mostrarAviso("Recompensa resgatada!");
      abrirPainel("conquistas");
    });
  });
}

// ---------- Amigos (precisa de contas online) ----------
function painelAmigos() {
  painelTitulo.textContent = "Amigos";
  painelConteudo.innerHTML =
    '<div class="amigos-vazio">' +
    icone("membrana", "8cqw") +
    "<p>Lista de amigos, chat e convites chegam junto com as contas online.<br>Por enquanto o seu perfil fica salvo só neste navegador.</p>" +
    '<button class="botao-acao cinza">+ ADICIONAR AMIGO (em breve)</button>' +
    "</div>";
}

// ---------- Evolução (skins) ----------
function painelEvolucao() {
  painelTitulo.textContent = "Evolução";
  let html = progresso.temPerfil ? "" : '<p class="texto-painel">Crie um perfil e suba de nível para liberar as skins.</p>';
  html += '<div class="grade-cartoes">';
  SKINS.forEach(function (skin) {
    const liberada = skinLiberada(skin);
    const emUso = progresso.skin === skin.id;
    let botao = '<span class="progresso-texto">Nível ' + skin.nivel + "</span>";
    if (liberada) botao = emUso ? '<button class="botao-acao cinza">Em uso</button>' : '<button class="botao-acao verde" data-skin="' + skin.id + '">Usar</button>';
    html +=
      '<div class="cartao ' + (liberada ? "" : "bloqueado") + '">' +
      '<canvas width="120" height="120" data-previa="' + skin.id + '"></canvas>' +
      "<h4>" + skin.nome + "</h4>" +
      botao +
      "</div>";
  });
  html += "</div>";
  painelConteudo.innerHTML = html;

  // Desenha a prévia de cada skin
  painelConteudo.querySelectorAll("[data-previa]").forEach(function (canvas) {
    desenharSkin(canvas.getContext("2d"), 60, 66, 46, canvas.dataset.previa, progresso.cor, { x: 1, y: 0.3 });
  });

  painelConteudo.querySelectorAll("[data-skin]").forEach(function (botao) {
    botao.addEventListener("click", function () {
      progresso.skin = botao.dataset.skin;
      salvarProgresso();
      abrirPainel("evolucao");
    });
  });
}

// ---------- Loja: categorias ----------
function painelLoja() {
  painelTitulo.textContent = "Loja de equipamentos";
  let html = progresso.temPerfil ? "" : '<p class="texto-painel">Crie um perfil para comprar equipamentos.</p>';
  html += '<p class="texto-painel">Você pode usar até ' + MAX_EQUIPADOS + " equipamentos (um de cada categoria).</p>";
  html += '<div class="loja-categorias">';
  CATEGORIAS.forEach(function (cat) {
    html += '<button class="loja-categoria" data-categoria="' + cat.id + '">' + icone(cat.id, "5cqw") +
      "<span>" + cat.nome + "<small>" + cat.descricao + "</small></span></button>";
  });
  html += "</div>";
  painelConteudo.innerHTML = html;

  painelConteudo.querySelectorAll("[data-categoria]").forEach(function (botao) {
    botao.addEventListener("click", function () { abrirPainel("categoria", botao.dataset.categoria); });
  });
}

// ---------- Loja: itens de uma categoria ----------
function painelCategoria(categoriaId) {
  const categoria = CATEGORIAS.find(function (c) { return c.id === categoriaId; });
  painelTitulo.textContent = categoria.nome;
  voltarPara = "loja";

  const itens = EQUIPAMENTOS.filter(function (e) { return e.categoria === categoriaId; });
  painelConteudo.innerHTML = '<div class="grade-cartoes tres">' + itens.map(function (item) {
    return cartaoItem(item, false, categoriaId);
  }).join("") + "</div>";
  ligarBotoesLoja(false, function () { abrirPainel("categoria", categoriaId); });
}

// ---------- Poderes ----------
function painelPoderes() {
  painelTitulo.textContent = "Poderes";
  let html = '<p class="texto-painel">Use o poder com a tecla <b>E</b> (no celular, o botão PODER). Você pode ter um poder equipado.</p>';
  html += '<div class="grade-cartoes tres">' + PODERES.map(function (poder) {
    return cartaoItem(poder, true, poder.id);
  }).join("") + "</div>";
  painelConteudo.innerHTML = html;
  ligarBotoesLoja(true, function () { abrirPainel("poderes"); });
}

// Monta o cartão de um item da loja (equipamento ou poder)
function cartaoItem(item, ehPoder, nomeIcone) {
  const comprado = ehPoder ? progresso.poderes.includes(item.id) : progresso.itens.includes(item.id);
  const emUso = ehPoder ? progresso.poder === item.id : progresso.equipados.includes(item.id);
  let botao;
  if (emUso) botao = '<button class="botao-acao cinza" data-usar="' + item.id + '">Tirar</button>';
  else if (comprado) botao = '<button class="botao-acao verde" data-usar="' + item.id + '">Equipar</button>';
  else botao = '<button class="botao-acao" data-comprar="' + item.id + '">$ ' + item.preco + "</button>";

  const bloqueado = progresso.nivel < item.nivel && !comprado;
  return '<div class="cartao ' + (bloqueado ? "bloqueado" : "") + '">' +
    icone(nomeIcone, "6cqw") +
    "<h4>" + item.nome + "</h4>" +
    "<p>" + item.texto + "</p>" +
    '<span class="progresso-texto">Nível ' + item.nivel + "</span>" +
    botao +
    "</div>";
}

function ligarBotoesLoja(ehPoder, recarregar) {
  const lista = ehPoder ? PODERES : EQUIPAMENTOS;

  painelConteudo.querySelectorAll("[data-comprar]").forEach(function (botao) {
    botao.addEventListener("click", function () {
      const item = lista.find(function (i) { return i.id === botao.dataset.comprar; });
      const erro = comprar(item, ehPoder);
      mostrarAviso(erro || item.nome + " comprado!");
      recarregar();
    });
  });

  painelConteudo.querySelectorAll("[data-usar]").forEach(function (botao) {
    botao.addEventListener("click", function () {
      const id = botao.dataset.usar;
      if (ehPoder) {
        progresso.poder = progresso.poder === id ? null : id;
        salvarProgresso();
      } else {
        const erro = alternarEquipamento(id);
        if (erro) mostrarAviso(erro);
      }
      recarregar();
    });
  });
}

// ---------- Ajustes ----------
function painelAjustes() {
  painelTitulo.textContent = "Ajustes";
  const est = progresso.estatisticas;
  painelConteudo.innerHTML =
    '<div class="texto-painel">' +
    '<p><button id="alternar-som" class="botao-acao verde">Som: ' + (progresso.som ? "LIGADO" : "DESLIGADO") + "</button> " +
    (progresso.temPerfil ? '<button id="editar-perfil" class="botao-acao">Editar perfil</button>' : "") + "</p>" +
    (progresso.temPerfil ?
      '<table class="tabela">' +
      "<tr><td>Partidas jogadas</td><td>" + est.partidas + "</td></tr>" +
      "<tr><td>Células comidas</td><td>" + est.comidosTotal + "</td></tr>" +
      "<tr><td>Maior massa</td><td>" + est.maiorMassa + "</td></tr>" +
      "<tr><td>Maior tempo vivo</td><td>" + est.maiorTempo + " s</td></tr>" +
      "<tr><td>Divisões</td><td>" + est.divisoes + "</td></tr>" +
      "</table>" : "<p>Crie um perfil para ver suas estatísticas.</p>") +
    "<p>Controles: mouse move · Espaço divide · W solta massa · E usa o poder · M liga/desliga o som</p>" +
    "</div>";

  document.getElementById("alternar-som").addEventListener("click", function () {
    progresso.som = !progresso.som;
    salvarProgresso();
    abrirPainel("ajustes");
  });
  const editar = document.getElementById("editar-perfil");
  if (editar) editar.addEventListener("click", function () { abrirPainel("perfil"); });
}

// =====================================================
// BOTÕES DO MENU
// =====================================================
document.getElementById("botao-criar-perfil").addEventListener("click", function () { abrirPainel("perfil"); });
document.getElementById("botao-perfil").addEventListener("click", function () { abrirPainel("perfil"); });

document.querySelectorAll(".menu-cells [data-painel]").forEach(function (botao) {
  botao.addEventListener("click", function () { abrirPainel(botao.dataset.painel); });
});

// Espaços EQUIP abrem a loja; o espaço PODER abre os poderes
document.querySelectorAll("[data-slot]").forEach(function (slot) {
  slot.addEventListener("click", function () {
    abrirPainel(slot.dataset.slot === "poder" ? "poderes" : "loja");
  });
});

document.getElementById("modo-anterior").addEventListener("click", function () {
  modoMenu = (modoMenu + MODOS_MENU.length - 1) % MODOS_MENU.length;
  atualizarMenu();
});

document.getElementById("modo-proximo").addEventListener("click", function () {
  modoMenu = (modoMenu + 1) % MODOS_MENU.length;
  atualizarMenu();
});

botaoSom.addEventListener("click", function () {
  progresso.som = !progresso.som;
  salvarProgresso();
  atualizarMenu();
});

function jogar() {
  textoResultado.textContent = "";
  iniciar(MODOS_MENU[modoMenu].id); // iniciar() fica em jogo.js
}

document.getElementById("botao-jogar").addEventListener("click", function () {
  this.blur();
  jogar();
});

// Enter também começa a partida (se nenhum painel estiver aberto)
document.addEventListener("keydown", function (evento) {
  const noMenu = !menu.classList.contains("escondido") && painel.classList.contains("escondido");
  if (evento.key === "Enter" && noMenu) jogar();
});

atualizarMenu();
