// =====================================================
// Recomendações (links de afiliados) abaixo do jogo
// Os links ficam em data/affiliates.json:
//  - "jogos": lista própria de cada jogo (pela pasta do jogo)
//  - "padrao": usada quando o jogo não tem lista própria
// Itens com "url" vazio não aparecem. Sem nenhum link, o bloco fica escondido.
// =====================================================
(function () {
  const caixa = document.querySelector("[data-recomendacoes]");
  if (!caixa) return;

  // o JSON fica em data/, ao lado da pasta js/ deste arquivo
  const arquivo = new URL("../data/affiliates.json", document.currentScript.src);
  const jogo = caixa.dataset.recomendacoes;

  fetch(arquivo)
    .then(function (resposta) { return resposta.json(); })
    .then(function (dados) {
      const proprios = (dados.jogos && dados.jogos[jogo]) || [];
      const lista = (proprios.length ? proprios : dados.padrao || []).filter(function (item) {
        return item.url && item.url !== "#";
      });
      if (!lista.length) return; // ainda sem links: não mostra nada

      const titulo = document.createElement("h2");
      titulo.textContent = dados.titulo || "Recomendados";
      const grade = document.createElement("div");
      grade.className = "recomendacoes-lista";

      lista.forEach(function (item) {
        const link = document.createElement("a");
        link.className = "recomendacao";
        link.href = item.url;
        link.target = "_blank";
        link.rel = "sponsored nofollow noopener";
        if (item.tag) {
          const tag = document.createElement("span");
          tag.className = "upgrade-tag";
          tag.textContent = item.tag;
          link.appendChild(tag);
        }
        const nome = document.createElement("b");
        nome.textContent = item.titulo;
        link.appendChild(nome);
        if (item.texto) {
          const texto = document.createElement("span");
          texto.className = "texto-rec";
          texto.textContent = item.texto;
          link.appendChild(texto);
        }
        grade.appendChild(link);
      });

      const aviso = document.createElement("p");
      aviso.className = "upgrade-aviso";
      aviso.textContent = dados.aviso || "";

      caixa.append(titulo, grade, aviso);
      caixa.hidden = false;
    })
    .catch(function () { /* sem o arquivo, o jogo continua normal */ });
})();
