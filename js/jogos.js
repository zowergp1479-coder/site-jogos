// Lista de jogos do site.
// Para adicionar um jogo novo, copie um bloco { ... } e mude os dados.
const jogos = [
  {
    nome: "Jogo Modelo",
    categoria: "Exemplo",
    pasta: "modelo",          // nome da pasta dentro de /jogos/
    capa: "img/capa-modelo.png"
  }
];

// Pega a div onde os cards vão aparecer
const lista = document.getElementById("lista-jogos");

// Cria um card para cada jogo da lista
jogos.forEach(function (jogo) {
  const card = document.createElement("a");
  card.className = "card";
  card.href = "jogos/" + jogo.pasta + "/index.html";

  card.innerHTML =
    '<img src="' + jogo.capa + '" alt="' + jogo.nome + '">' +
    '<h2>' + jogo.nome + '</h2>' +
    '<span class="categoria">' + jogo.categoria + '</span>';

  lista.appendChild(card);
});
