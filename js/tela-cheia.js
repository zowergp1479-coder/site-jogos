// Botão de tela cheia (usado em todas as páginas de jogo)
const botaoTelaCheia = document.getElementById("botao-tela-cheia");
const areaDoJogo = document.querySelector(".area-jogo");

botaoTelaCheia.addEventListener("click", function () {
  if (document.fullscreenElement || document.webkitFullscreenElement) {
    // Já está em tela cheia: sai
    if (document.exitFullscreen) document.exitFullscreen();
    else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
  } else {
    // Entra em tela cheia (webkit é para navegadores da Apple)
    if (areaDoJogo.requestFullscreen) areaDoJogo.requestFullscreen();
    else if (areaDoJogo.webkitRequestFullscreen) areaDoJogo.webkitRequestFullscreen();
  }
  // Tira o foco do botão, senão o espaço do jogo "clicaria" nele de novo
  botaoTelaCheia.blur();
});

// Muda o texto do botão quando entra ou sai da tela cheia
function atualizarBotao() {
  const emTelaCheia = document.fullscreenElement || document.webkitFullscreenElement;
  botaoTelaCheia.textContent = emTelaCheia ? "SAIR DA TELA CHEIA" : "TELA CHEIA";
}

document.addEventListener("fullscreenchange", atualizarBotao);
document.addEventListener("webkitfullscreenchange", atualizarBotao);
