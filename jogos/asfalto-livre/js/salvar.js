// PROGRESSO SALVO NO NAVEGADOR
const CHAVE = "asfalto-livre-dados";

function novoSave() {
  return {
    dinheiro: 1000,
    carros: { faisca: { motor: 0, pneus: 0, nitro: 0, cor: "#e8442a" } },
    carroAtual: "faisca",
    recordes: {},     // melhor tempo de cada corrida no modo contra o tempo
    medalhas: {},     // 1 bronze, 2 prata, 3 ouro
    vitorias: 0,
    campeonato: null, // { etapa, pontos: { nome: pontos } }
    copas: 0
  };
}

export let dados = novoSave();

export function carregar() {
  try {
    const texto = localStorage.getItem(CHAVE);
    if (texto) dados = Object.assign(novoSave(), JSON.parse(texto));
  } catch (e) {
    dados = novoSave();
  }
  return dados;
}

export function salvar() {
  try { localStorage.setItem(CHAVE, JSON.stringify(dados)); } catch (e) {}
}
