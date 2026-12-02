// =====================================================
// CELLS GAME - LOJA DE EQUIPAMENTOS E PODERES
// Equipamentos: até 3 em uso, dão bônus passivos.
// Poder: 1 em uso, ativado com a tecla E (ou botão no celular).
// =====================================================

const MAX_EQUIPADOS = 3;

// 6 categorias, cada uma com 3 níveis (I, II, III)
const CATEGORIAS = [
  { id: "flagelo", nome: "Flagelos", descricao: "Mais velocidade", icone: "〰" },
  { id: "membrana", nome: "Membranas", descricao: "Mais difícil de ser comido", icone: "◎" },
  { id: "nucleo", nome: "Núcleos", descricao: "Nasce com mais massa", icone: "●" },
  { id: "enzima", nome: "Enzimas", descricao: "Ganha mais massa ao comer células", icone: "✦" },
  { id: "citoplasma", nome: "Citoplasmas", descricao: "Proteção maior ao nascer", icone: "◍" },
  { id: "ima", nome: "Ímãs", descricao: "Puxa as bolinhas por perto", icone: "⊃" }
];

// valor = tamanho do bônus de cada item
const EQUIPAMENTOS = [
  { id: "flagelo1", categoria: "flagelo", nome: "Flagelo I", preco: 150, nivel: 2, valor: 0.04, texto: "+4% velocidade" },
  { id: "flagelo2", categoria: "flagelo", nome: "Flagelo II", preco: 600, nivel: 12, valor: 0.08, texto: "+8% velocidade" },
  { id: "flagelo3", categoria: "flagelo", nome: "Flagelo III", preco: 2000, nivel: 30, valor: 0.12, texto: "+12% velocidade" },

  { id: "membrana1", categoria: "membrana", nome: "Membrana I", preco: 200, nivel: 3, valor: 0.05, texto: "Inimigos precisam ser 30% maiores" },
  { id: "membrana2", categoria: "membrana", nome: "Membrana II", preco: 800, nivel: 15, valor: 0.10, texto: "Inimigos precisam ser 35% maiores" },
  { id: "membrana3", categoria: "membrana", nome: "Membrana III", preco: 2500, nivel: 35, valor: 0.15, texto: "Inimigos precisam ser 40% maiores" },

  { id: "nucleo1", categoria: "nucleo", nome: "Núcleo I", preco: 100, nivel: 1, valor: 5, texto: "Nasce com +5 de massa" },
  { id: "nucleo2", categoria: "nucleo", nome: "Núcleo II", preco: 500, nivel: 10, valor: 12, texto: "Nasce com +12 de massa" },
  { id: "nucleo3", categoria: "nucleo", nome: "Núcleo III", preco: 1800, nivel: 28, valor: 25, texto: "Nasce com +25 de massa" },

  { id: "enzima1", categoria: "enzima", nome: "Enzima I", preco: 250, nivel: 4, valor: 0.05, texto: "+5% massa ao comer células" },
  { id: "enzima2", categoria: "enzima", nome: "Enzima II", preco: 900, nivel: 18, valor: 0.10, texto: "+10% massa ao comer células" },
  { id: "enzima3", categoria: "enzima", nome: "Enzima III", preco: 3000, nivel: 40, valor: 0.15, texto: "+15% massa ao comer células" },

  { id: "citoplasma1", categoria: "citoplasma", nome: "Citoplasma I", preco: 120, nivel: 2, valor: 1000, texto: "+1 s de proteção ao nascer" },
  { id: "citoplasma2", categoria: "citoplasma", nome: "Citoplasma II", preco: 450, nivel: 8, valor: 2000, texto: "+2 s de proteção ao nascer" },
  { id: "citoplasma3", categoria: "citoplasma", nome: "Citoplasma III", preco: 1500, nivel: 25, valor: 3000, texto: "+3 s de proteção ao nascer" },

  { id: "ima1", categoria: "ima", nome: "Ímã I", preco: 300, nivel: 5, valor: 40, texto: "Puxa bolinhas a 40 de distância" },
  { id: "ima2", categoria: "ima", nome: "Ímã II", preco: 1000, nivel: 20, valor: 70, texto: "Puxa bolinhas a 70 de distância" },
  { id: "ima3", categoria: "ima", nome: "Ímã III", preco: 3500, nivel: 45, valor: 100, texto: "Puxa bolinhas a 100 de distância" }
];

// Poderes ativos (tecla E). duracao e recarga em milissegundos.
const PODERES = [
  { id: "turbo", nome: "Turbo", preco: 400, nivel: 5, duracao: 3000, recarga: 20000, texto: "Velocidade x1.7 por 3 s" },
  { id: "escudo", nome: "Escudo", preco: 900, nivel: 12, duracao: 3000, recarga: 30000, texto: "Ninguém te come por 3 s" },
  { id: "superima", nome: "Super Ímã", preco: 1500, nivel: 20, duracao: 5000, recarga: 25000, texto: "Puxa bolinhas de longe por 5 s" }
];

function buscarEquipamento(id) {
  return EQUIPAMENTOS.find(function (e) { return e.id === id; });
}

function buscarPoder(id) {
  return PODERES.find(function (p) { return p.id === id; });
}

// Compra um item (equipamento ou poder). Devolve uma mensagem de erro ou "" se deu certo.
function comprar(item, ehPoder) {
  if (!progresso.temPerfil) return "Crie um perfil para comprar.";
  if (progresso.nivel < item.nivel) return "Precisa do nível " + item.nivel + ".";
  if (progresso.moedas < item.preco) return "Moedas insuficientes.";
  progresso.moedas -= item.preco;
  if (ehPoder) progresso.poderes.push(item.id);
  else progresso.itens.push(item.id);
  salvarProgresso();
  return "";
}

// Coloca ou tira um equipamento. Só um por categoria e no máximo 3.
function alternarEquipamento(id) {
  if (progresso.equipados.includes(id)) {
    progresso.equipados = progresso.equipados.filter(function (e) { return e !== id; });
    salvarProgresso();
    return "";
  }
  const item = buscarEquipamento(id);
  // tira outro da mesma categoria
  progresso.equipados = progresso.equipados.filter(function (e) {
    return buscarEquipamento(e).categoria !== item.categoria;
  });
  if (progresso.equipados.length >= MAX_EQUIPADOS) return "Você só pode usar " + MAX_EQUIPADOS + " equipamentos.";
  progresso.equipados.push(id);
  salvarProgresso();
  return "";
}

// Junta os bônus de tudo que está equipado
function efeitosEquipados() {
  const efeitos = { velocidade: 0, membrana: 0, massaInicial: 0, enzima: 0, protecao: 0, ima: 0 };
  progresso.equipados.forEach(function (id) {
    const item = buscarEquipamento(id);
    if (item.categoria === "flagelo") efeitos.velocidade += item.valor;
    if (item.categoria === "membrana") efeitos.membrana += item.valor;
    if (item.categoria === "nucleo") efeitos.massaInicial += item.valor;
    if (item.categoria === "enzima") efeitos.enzima += item.valor;
    if (item.categoria === "citoplasma") efeitos.protecao += item.valor;
    if (item.categoria === "ima") efeitos.ima += item.valor;
  });
  return efeitos;
}
