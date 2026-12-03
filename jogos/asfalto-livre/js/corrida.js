// CORRIDA: largada, checkpoints, voltas, posições e chegada
import { criarCarroFisico } from "./fisica.js";
import { criarPiloto, densificar } from "./ia.js";
import { CARROS, statsDoCarro } from "./dados.js";

export const RAIO_CHECKPOINT = 18;

const NOMES_IA = ["VELOZ", "TROVÃO", "SOMBRA", "FÚRIA", "COMETA", "NEBLINA", "BALA", "TUFÃO"];

// modo: "corrida" (contra a IA) ou "tempo" (sozinho)
export function criarCorrida(def, modo, statsJogador, nivelIA) {
  const pts = def.pontos;
  const fechada = def.voltas > 0;
  // direção da largada
  const dx = pts[1][0] - pts[0][0];
  const dz = pts[1][1] - pts[0][1];
  const comp = Math.hypot(dx, dz);
  const fx = dx / comp;
  const fz = dz / comp;
  const ang = Math.atan2(dx, dz);
  const linha = densificar(pts, fechada);

  const participantes = [];
  const quantos = modo === "corrida" ? 6 : 1;
  for (let i = 0; i < quantos; i++) {
    // grid de largada: duas filas atrás da linha
    const atras = 10 + Math.floor(i / 2) * 9;
    const lado = (i % 2 === 0 ? -1 : 1) * 3.5;
    const x = pts[0][0] - fx * atras + (-fz) * lado;
    const z = pts[0][1] - fz * atras + fx * lado;
    let carro;
    let piloto = null;
    let nome = "VOCÊ";
    let cor = null;
    let modelo = null;
    if (i === quantos - 1) {
      // jogador larga na última fila
      carro = criarCarroFisico(statsJogador, x, z, ang);
    } else {
      // computador usa carros parecidos com o nível do jogador
      const indiceCarro = Math.max(0, Math.min(CARROS.length - 1, nivelIA - (Math.random() < 0.5 ? 1 : 0)));
      modelo = CARROS[indiceCarro];
      const nivel = Math.min(3, Math.max(0, nivelIA - 1));
      carro = criarCarroFisico(statsDoCarro(modelo, { motor: nivel, pneus: nivel, nitro: nivel }), x, z, ang);
      const habilidade = 0.8 + Math.random() * 0.1;
      piloto = criarPiloto(carro, linha, fechada, habilidade, (Math.random() - 0.5) * 5);
      nome = NOMES_IA[i];
      cor = ["#e0a020", "#30b060", "#9a40e0", "#e03a8a", "#30a0e0"][i];
    }
    participantes.push({
      nome: nome, carro: carro, piloto: piloto, modelo: modelo, cor: cor,
      proximo: 1, volta: 1, cpsFeitos: 0, terminou: false, tempoFinal: 0, ultimoCp: 0
    });
  }
  // cada piloto do computador enxerga os outros carros para poder ultrapassar
  const todosCarros = participantes.map(function (p) { return p.carro; });
  participantes.forEach(function (p) { if (p.piloto) p.piloto.outros = todosCarros; });
  return {
    def: def, modo: modo, fechada: fechada, linha: linha,
    participantes: participantes,
    jogador: participantes[participantes.length - 1],
    estado: "contagem", contagem: 3.5, tempo: 0,
    voltaAtual: 0, melhorVolta: Infinity, inicioVolta: 0,
    chegadas: 0
  };
}

export function totalVoltas(corrida) {
  return corrida.fechada ? corrida.def.voltas : 1;
}

// chamado a cada quadro; devolve eventos para o jogo tocar som, mostrar aviso etc.
export function atualizarCorrida(corrida, dt) {
  const eventos = [];
  if (corrida.estado === "contagem") {
    const antes = Math.ceil(corrida.contagem);
    corrida.contagem -= dt;
    const depois = Math.ceil(corrida.contagem);
    if (depois !== antes && depois > 0 && depois <= 3) eventos.push({ tipo: "bip", numero: depois });
    if (corrida.contagem <= 0) {
      corrida.estado = "correndo";
      eventos.push({ tipo: "largada" });
    }
    return eventos;
  }
  if (corrida.estado !== "correndo") return eventos;
  corrida.tempo += dt;
  const pts = corrida.def.pontos;
  const n = pts.length;
  for (const p of corrida.participantes) {
    if (p.terminou) continue;
    const alvo = pts[p.proximo];
    const d = Math.hypot(alvo[0] - p.carro.x, alvo[1] - p.carro.z);
    if (d > RAIO_CHECKPOINT) continue;
    p.cpsFeitos++;
    p.ultimoCp = p.proximo;
    if (corrida.fechada) {
      if (p.proximo === 0) {
        // passou pela linha de chegada
        if (p === corrida.jogador) {
          const tempoVolta = corrida.tempo - corrida.inicioVolta;
          corrida.melhorVolta = Math.min(corrida.melhorVolta, tempoVolta);
          corrida.inicioVolta = corrida.tempo;
        }
        p.volta++;
        if (p.volta > corrida.def.voltas) {
          terminar(corrida, p, eventos);
          continue;
        }
        if (p === corrida.jogador) eventos.push({ tipo: "volta", volta: p.volta });
      }
      p.proximo = (p.proximo + 1) % n;
    } else {
      if (p.proximo === n - 1) {
        terminar(corrida, p, eventos);
        continue;
      }
      p.proximo++;
    }
    if (p === corrida.jogador) eventos.push({ tipo: "checkpoint" });
  }
  return eventos;
}

function terminar(corrida, p, eventos) {
  p.terminou = true;
  corrida.chegadas++;
  p.colocacao = corrida.chegadas;
  p.tempoFinal = corrida.tempo;
  if (p === corrida.jogador) {
    corrida.estado = "fim";
    eventos.push({ tipo: "chegada", colocacao: p.colocacao });
  }
}

// quanto cada um já andou na corrida (para saber as posições)
function progresso(corrida, p) {
  if (p.terminou) return 1e9 - p.colocacao;
  const pts = corrida.def.pontos;
  const alvo = pts[p.proximo];
  const antes = pts[p.ultimoCp];
  const trecho = Math.hypot(alvo[0] - antes[0], alvo[1] - antes[1]) || 1;
  const falta = Math.hypot(alvo[0] - p.carro.x, alvo[1] - p.carro.z);
  return p.cpsFeitos + Math.max(0, 1 - falta / trecho);
}

export function posicoes(corrida) {
  return corrida.participantes.slice().sort(function (a, b) { return progresso(corrida, b) - progresso(corrida, a); });
}

export function posicaoDoJogador(corrida) {
  return posicoes(corrida).indexOf(corrida.jogador) + 1;
}

// Pilotos do computador ficam um pouco mais lentos se estão muito na frente
// e um pouco mais rápidos se estão muito atrás (para a corrida ficar disputada)
export function ajustarBorracha(corrida) {
  const pj = progresso(corrida, corrida.jogador);
  for (const p of corrida.participantes) {
    if (!p.piloto) continue;
    const dif = progresso(corrida, p) - pj;
    p.piloto.borracha = Math.max(0.85, Math.min(1.03, 1 - dif * 0.03));
  }
}

export function proximoCheckpoint(corrida) {
  return corrida.def.pontos[corrida.jogador.proximo];
}

export function premioPorColocacao(def, colocacao) {
  const fator = [1, 0.6, 0.4, 0.25, 0.15, 0.1][colocacao - 1] || 0.1;
  return Math.round(def.premio * fator / 10) * 10;
}
