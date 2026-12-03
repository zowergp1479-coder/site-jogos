// =====================================================
// Descobre qual aparelho está abrindo o site
// Coloca uma classe na tag <html>:
//   aparelho-celular, aparelho-tablet ou aparelho-computador
//   toque (se a tela é de toque)
//   tela-em-pe ou tela-deitada (celular em pé ou deitado)
// O CSS usa essas classes para mostrar os botões de toque, dicas etc.
// =====================================================
(function () {
  const html = document.documentElement;
  const ua = navigator.userAgent;

  const telaDeToque = window.matchMedia("(pointer: coarse)").matches || navigator.maxTouchPoints > 0;
  const nomeCelular = /iPhone|iPod|Android.+Mobile|Windows Phone|Mobile Safari/i.test(ua) ||
    (navigator.userAgentData && navigator.userAgentData.mobile);
  // iPad novo se apresenta como Mac, mas tem tela de toque
  const nomeTablet = /iPad|Tablet|Android(?!.*Mobile)/i.test(ua) ||
    (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  const menorLado = Math.min(screen.width, screen.height);

  let tipo = "computador";
  if (nomeCelular || (telaDeToque && menorLado < 600)) tipo = "celular";
  else if (nomeTablet || (telaDeToque && menorLado < 1100)) tipo = "tablet";

  html.classList.add("aparelho-" + tipo);
  if (tipo !== "computador") html.classList.add("toque"); // celular e tablet são de toque

  function atualizarPosicao() {
    const emPe = window.innerHeight > window.innerWidth;
    html.classList.toggle("tela-em-pe", emPe);
    html.classList.toggle("tela-deitada", !emPe);
  }
  atualizarPosicao();
  window.addEventListener("resize", atualizarPosicao);

  // Os jogos podem perguntar: if (aparelho.tipo === "celular") ...
  window.aparelho = { tipo: tipo, toque: html.classList.contains("toque") };

  // Nas páginas de jogo: dica para girar o celular e
  // botões de toque dentro da área do jogo (aparecem na tela cheia)
  document.addEventListener("DOMContentLoaded", function () {
    const area = document.querySelector(".area-jogo");
    if (!area) return;
    const dica = document.createElement("p");
    dica.className = "dica-celular";
    dica.textContent = "Gire o celular e toque em TELA CHEIA para jogar melhor";
    area.parentNode.insertBefore(dica, area);
    const controles = document.querySelector(".controles-toque");
    if (controles) area.appendChild(controles);
  });
})();
