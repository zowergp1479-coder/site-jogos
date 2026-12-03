// Botão de tela cheia (usado em todas as páginas de jogo)
const botaoTelaCheia = document.getElementById("botao-tela-cheia");
const areaDoJogo = document.querySelector(".area-jogo");

// Botão "X" para sair, que fica dentro do jogo em tela cheia
const botaoSair = document.createElement("button");
botaoSair.className = "sair-tela-cheia";
botaoSair.textContent = "X";
botaoSair.setAttribute("aria-label", "Sair da tela cheia");
areaDoJogo.appendChild(botaoSair);

function estaEmTelaCheia() {
  return document.fullscreenElement || document.webkitFullscreenElement || areaDoJogo.classList.contains("tela-cheia-falsa");
}

function entrarTelaCheia() {
  if (areaDoJogo.requestFullscreen) {
    areaDoJogo.requestFullscreen().then(deitarCelular).catch(telaCheiaFalsa);
  } else if (areaDoJogo.webkitRequestFullscreen) {
    areaDoJogo.webkitRequestFullscreen();
  } else {
    // iPhone não deixa um pedaço da página ocupar a tela toda:
    // então o CSS faz o jogo cobrir a página inteira
    telaCheiaFalsa();
  }
}

function telaCheiaFalsa() {
  areaDoJogo.classList.add("tela-cheia-falsa");
  document.documentElement.classList.add("travar-rolagem");
  atualizarBotao();
}

// No celular, tenta deixar a tela deitada (funciona no Android)
function deitarCelular() {
  if (window.aparelho && window.aparelho.tipo === "celular" && screen.orientation && screen.orientation.lock) {
    screen.orientation.lock("landscape").catch(function () {});
  }
}

function sairTelaCheia() {
  if (areaDoJogo.classList.contains("tela-cheia-falsa")) {
    areaDoJogo.classList.remove("tela-cheia-falsa");
    document.documentElement.classList.remove("travar-rolagem");
    atualizarBotao();
  } else if (document.exitFullscreen) document.exitFullscreen();
  else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
}

botaoTelaCheia.addEventListener("click", function () {
  if (estaEmTelaCheia()) sairTelaCheia();
  else entrarTelaCheia();
  // Tira o foco do botão, senão o espaço do jogo "clicaria" nele de novo
  botaoTelaCheia.blur();
});

botaoSair.addEventListener("click", function () {
  sairTelaCheia();
  botaoSair.blur();
});

// Muda o texto do botão quando entra ou sai da tela cheia
function atualizarBotao() {
  botaoTelaCheia.textContent = estaEmTelaCheia() ? "SAIR DA TELA CHEIA" : "TELA CHEIA";
}

document.addEventListener("fullscreenchange", atualizarBotao);
document.addEventListener("webkitfullscreenchange", atualizarBotao);
