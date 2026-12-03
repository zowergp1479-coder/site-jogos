// PILOTOS DO COMPUTADOR
// Seguem a rota da corrida olhando um ponto mais à frente e freiam antes das curvas.

// Transforma os pontos da corrida numa linha com um ponto a cada 5 metros
export function densificar(pontos, fechada) {
  const linha = [];
  const n = fechada ? pontos.length : pontos.length - 1;
  for (let i = 0; i < n; i++) {
    const a = pontos[i];
    const b = pontos[(i + 1) % pontos.length];
    const comp = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const partes = Math.max(1, Math.round(comp / 5));
    for (let k = 0; k < partes; k++) {
      linha.push([a[0] + (b[0] - a[0]) * k / partes, a[1] + (b[1] - a[1]) * k / partes]);
    }
  }
  if (!fechada) linha.push(pontos[pontos.length - 1]);
  return linha;
}

function anguloEntre(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export function criarPiloto(carro, linha, fechada, habilidade, desvio) {
  return {
    carro: carro, linha: linha, fechada: fechada,
    habilidade: habilidade, desvio: desvio,
    indice: 0, parado: 0, re: 0, borracha: 1,
    outros: [], ultrapassar: 0, tempoUltrapassar: 0
  };
}

function pontoDaLinha(p, i) {
  const n = p.linha.length;
  if (p.fechada) return p.linha[((i % n) + n) % n];
  return p.linha[Math.min(n - 1, Math.max(0, i))];
}

export function pensar(p, dt) {
  const c = p.carro;
  // acha o ponto da linha mais perto (procurando só um pouco à frente)
  let melhor = p.indice;
  let menor = Infinity;
  for (let k = -3; k < 25; k++) {
    const pt = pontoDaLinha(p, p.indice + k);
    const d = Math.hypot(pt[0] - c.x, pt[1] - c.z);
    if (d < menor) { menor = d; melhor = p.indice + k; }
  }
  p.indice = p.fechada ? ((melhor % p.linha.length) + p.linha.length) % p.linha.length : Math.max(0, melhor);

  const vel = Math.max(0, c.frente);
  // tem carro logo à frente? muda de faixa para ultrapassar
  if (p.tempoUltrapassar > 0) p.tempoUltrapassar -= dt;
  else p.ultrapassar = 0;
  const fx = Math.sin(c.ang);
  const fz = Math.cos(c.ang);
  for (const o of p.outros) {
    if (o === c) continue;
    const ox = o.x - c.x;
    const oz = o.z - c.z;
    const frenteDele = ox * fx + oz * fz;
    const ladoDele = ox * fz - oz * fx;
    if (frenteDele > 0 && frenteDele < 10 + vel * 0.4 && Math.abs(ladoDele) < 3.2 && o.frente < vel + 1) {
      p.ultrapassar = ladoDele > 0 ? -4.5 : 4.5;
      p.tempoUltrapassar = 1.5;
      break;
    }
  }
  const olhar = Math.round((8 + vel * 0.5) / 5);
  const alvo = pontoDaLinha(p, p.indice + olhar);
  const depois = pontoDaLinha(p, p.indice + olhar + 1);
  // desloca um pouco para o lado, cada piloto tem sua faixa
  const dx = depois[0] - alvo[0];
  const dz = depois[1] - alvo[1];
  const comp = Math.hypot(dx, dz) || 1;
  const faixa = p.desvio + p.ultrapassar;
  const tx = alvo[0] + (-dz / comp) * faixa;
  const tz = alvo[1] + (dx / comp) * faixa;

  const desejado = Math.atan2(tx - c.x, tz - c.z);
  const diferenca = anguloEntre(desejado - c.ang);
  // no carro, virar para a direita diminui o ângulo
  let virar = Math.max(-1, Math.min(1, -diferenca * 2.4));

  // mede a curva lá na frente para frear antes
  let curva = 0;
  const alcance = Math.round((30 + vel * 1.3) / 5);
  for (let k = 1; k < alcance; k += 2) {
    const a = pontoDaLinha(p, p.indice + k);
    const b = pontoDaLinha(p, p.indice + k + 2);
    const cc = pontoDaLinha(p, p.indice + k + 4);
    if ((b[0] === a[0] && b[1] === a[1]) || (cc[0] === b[0] && cc[1] === b[1])) continue; // fim da rota
    const a1 = Math.atan2(b[0] - a[0], b[1] - a[1]);
    const a2 = Math.atan2(cc[0] - b[0], cc[1] - b[1]);
    curva = Math.max(curva, Math.abs(anguloEntre(a2 - a1)));
  }
  const vmax = c.stats.vmax * p.habilidade * p.borracha;
  const desejada = vmax * Math.max(0.3, Math.min(1, 1.15 - curva * 1.6));
  let acel = 1;
  let freio = 0;
  if (vel > desejada + 0.5) { acel = 0; freio = Math.min(1, (vel - desejada) / 6); }
  if (Math.abs(diferenca) > 1.2 && vel > 12) { acel = 0; freio = 0.6; }

  // preso? dá ré
  if (vel < 1.5) p.parado += dt; else p.parado = 0;
  if (p.parado > 1.5 && p.re <= 0) p.re = 1.2;
  if (p.re > 0) {
    p.re -= dt;
    return { acel: 0, freio: 1, virar: -virar, mao: false, nitro: false };
  }
  const nitro = curva < 0.12 && vel > 18 && vel < vmax * 0.97 && c.nitro > 1;
  return { acel: acel, freio: freio, virar: virar, mao: false, nitro: nitro };
}

// Se ficou muito tempo preso, volta para a linha
export function precisaResgate(p) {
  return p.parado > 6;
}

export function resgatar(p) {
  const c = p.carro;
  const pt = pontoDaLinha(p, p.indice + 2);
  const prox = pontoDaLinha(p, p.indice + 3);
  c.x = pt[0];
  c.z = pt[1];
  c.ang = Math.atan2(prox[0] - pt[0], prox[1] - pt[1]);
  c.vx = 0; c.vz = 0; c.frente = 0; c.lado = 0;
  p.parado = 0;
  p.re = 0;
}
