// =====================================================
// ESTADO: dados compartilhados entre todos os arquivos
// =====================================================

export const jogo = {
  cena: null,
  camera: null,
  jogador: null,
  inimigos: [],
  orbes: [],

  // 'menu', 'jogando', 'pausado', 'arsenal', 'derrota'
  estado: 'menu',

  hitstop: 0,        // congelamento rápido no impacto (segundos)
  tremor: 0,         // força do tremor da câmera
  zoomAlvo: 0,       // afasta (+) ou aproxima (-) a câmera nos especiais
  zoomTempo: 0,      // quanto tempo o zoom fica segurado
  cameraYaw: 0,      // giro da câmera (esquerda/direita)
  cameraPitch: 0.32, // inclinação da câmera (cima/baixo)

  combo: 0,
  comboTempo: 0,     // segundos até o combo zerar
  maiorComboPartida: 0,
  abatesPartida: 0,
  xpPartida: 0,
  abatesParaChefe: 0,
  chefesPendentes: 0,
  chefeVivo: null,

  raioArena: 26.5,   // até onde dá para andar
  colunas: [],       // { x, z, raio }
  portais: [],       // pontos onde os inimigos nascem

  tempo: 0,

  // controle (gamepad): analógico esquerdo e gatilho LT
  controle: { x: 0, y: 0, lt: false },
  usandoControle: false,

  // funções que o main.js preenche (para os arquivos conversarem)
  aoMatar: null,
  aoColetar: null,
  aoMorrer: null
};

// Teclas apertadas agora (usa e.code, ex: "KeyW")
export const teclas = {};

// Mantém um ponto dentro da arena e fora das colunas
export function limitarArena(pos, raio) {
  const limite = jogo.raioArena - raio;
  const d = Math.hypot(pos.x, pos.z);
  if (d > limite) {
    pos.x *= limite / d;
    pos.z *= limite / d;
  }
  for (const c of jogo.colunas) {
    const dx = pos.x - c.x;
    const dz = pos.z - c.z;
    const dist = Math.hypot(dx, dz);
    const minimo = c.raio + raio;
    if (dist < minimo && dist > 0.001) {
      pos.x = c.x + (dx / dist) * minimo;
      pos.z = c.z + (dz / dist) * minimo;
    }
  }
}
