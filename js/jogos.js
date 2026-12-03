// Lista de jogos do site.
// Para adicionar um jogo novo, copie um bloco { ... } e mude os dados.
const jogos = [
  {
    nome: "Asfalto Livre (Beta)",
    categoria: "Corrida 3D",
    pasta: "asfalto-livre",
    capa: "img/capa-asfalto-livre.png"
  },
  {
    nome: "Pixel Deus",
    categoria: "Simulação",
    pasta: "pixel-deus",
    capa: "img/capa-pixel-deus.png"
  },
  {
    nome: "Fúria Infernal",
    categoria: "Ação 3D",
    pasta: "furia-infernal",
    capa: "img/capa-furia-infernal.png"
  },
  {
    nome: "Cells Game",
    categoria: "Arena",
    pasta: "celula-arena",
    capa: "img/capa-celula-arena.png"
  },
  {
    nome: "Cobrinha",
    categoria: "Clássico",
    pasta: "cobrinha",        // nome da pasta dentro de /jogos/
    capa: "img/capa-cobrinha.png"
  },
  {
    nome: "Pulo Pixel",
    categoria: "Plataforma",
    pasta: "pulo-pixel",
    capa: "img/capa-pulo-pixel.png"
  },
  {
    nome: "Moto Turbo",
    categoria: "Corrida",
    pasta: "moto-turbo",
    capa: "img/capa-moto-turbo.png"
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
