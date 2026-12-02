// =====================================================
// Animações da página inicial
// =====================================================

// 1) Mostra cada parte da página com animação quando ela aparece na tela
const partes = document.querySelectorAll(".revelar");

if ("IntersectionObserver" in window) {
  const observador = new IntersectionObserver(function (entradas) {
    entradas.forEach(function (entrada) {
      if (entrada.isIntersecting) {
        entrada.target.classList.add("visivel");
        observador.unobserve(entrada.target); // anima só uma vez
      }
    });
  }, { threshold: 0.15 });

  partes.forEach(function (parte) {
    observador.observe(parte);
  });
} else {
  // Navegador antigo: mostra tudo sem animação
  partes.forEach(function (parte) {
    parte.classList.add("visivel");
  });
}

// 2) Os desenhos do fundo se mexem um pouco junto com o mouse
const hero = document.querySelector(".inicio-hero");
const flutuantes = document.querySelector(".flutuantes");

hero.addEventListener("mousemove", function (evento) {
  const caixa = hero.getBoundingClientRect();
  const x = (evento.clientX - caixa.left) / caixa.width - 0.5;  // de -0.5 a 0.5
  const y = (evento.clientY - caixa.top) / caixa.height - 0.5;
  flutuantes.style.transform = "translate(" + x * -30 + "px, " + y * -20 + "px)";
});

hero.addEventListener("mouseleave", function () {
  flutuantes.style.transform = "";
});
