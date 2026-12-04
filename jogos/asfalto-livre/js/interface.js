// INTERFACE: HUD, minimapa, garagem e telas de menu
import { estradas, regiao, rio, LARGURA_RIO } from "./mundo.js";
import { CARROS, MELHORIAS, CORES_PINTURA, PERSONALIZACAO, VISUAL_PADRAO, statsDoCarro } from "./dados.js";
import { dados, salvar } from "./salvar.js";

export function $(id) { return document.getElementById(id); }
export function mostrar(id) { $(id).classList.remove("escondido"); }
export function esconder(id) { $(id).classList.add("escondido"); }

export const MENUS = ["menu-principal", "menu-garagem", "menu-corrida", "menu-resultado", "menu-campeonato", "menu-pausa"];
export function abrirMenu(id) {
  MENUS.forEach(function (m) { if (m === id) mostrar(m); else esconder(m); });
}

export function formatarTempo(seg) {
  if (!isFinite(seg)) return "-";
  const m = Math.floor(seg / 60);
  const s = seg - m * 60;
  return m + ":" + (s < 10 ? "0" : "") + s.toFixed(1);
}

// ---------------- AVISOS ----------------
let tempoAviso = 0;
export function avisar(texto, segundos) {
  $("aviso").textContent = texto;
  tempoAviso = segundos || 2;
}

export function atualizarAvisos(dt) {
  if (tempoAviso > 0) {
    tempoAviso -= dt;
    if (tempoAviso <= 0) $("aviso").textContent = "";
  }
}

// ---------------- VELOCÍMETRO ----------------
export function atualizarVelocimetro(fis) {
  const kmh = Math.round(Math.abs(fis.frente) * 3.6);
  $("hud-kmh").textContent = kmh;
  $("hud-barra-vel").style.width = Math.min(100, Math.abs(fis.frente) / (fis.stats.vmax * 1.18) * 100) + "%";
  $("hud-nitro").style.width = (fis.nitro / fis.stats.nitroTanque * 100) + "%";
}

const NOMES_REGIAO = {
  cidade: "CENTRO", deserto: "DESERTO", neve: "MONTANHAS NEVADAS", campo: "CAMPO",
  favela: "FAVELA", bairro: "BAIRRO", selva: "SELVA",
  industrial: "DISTRITO INDUSTRIAL", mirante: "MORRO DO MIRANTE", vila: "VILA ANTIGA"
};
export function atualizarRegiao(x, z) {
  $("hud-regiao").textContent = NOMES_REGIAO[regiao(x, z)];
  $("hud-dinheiro").textContent = dados.dinheiro.toLocaleString("pt-BR");
}

// ---------------- MINIMAPA ----------------
// O mapa inteiro é desenhado uma vez numa imagem; depois só recortamos o pedaço perto do carro.
const ESCALA_FUNDO = 0.5; // pixels por metro
const fundoMapa = document.createElement("canvas");
fundoMapa.width = 2000 * ESCALA_FUNDO;
fundoMapa.height = 2000 * ESCALA_FUNDO;
{
  const g = fundoMapa.getContext("2d");
  const cores = {
    cidade: "#3a3e48", deserto: "#6a5030", neve: "#7a8494", campo: "#2e4a28",
    favela: "#6a4636", bairro: "#3e6234", selva: "#1c3418",
    industrial: "#4a4a4e", mirante: "#3a5a2c", vila: "#6a5a44"
  };
  for (let y = 0; y < fundoMapa.height; y += 4) {
    for (let x = 0; x < fundoMapa.width; x += 4) {
      g.fillStyle = cores[regiao(x / ESCALA_FUNDO - 1000, y / ESCALA_FUNDO - 1000)];
      g.fillRect(x, y, 4, 4);
    }
  }
  // rio
  g.strokeStyle = "#2a5a8a";
  g.lineCap = "round";
  g.lineWidth = LARGURA_RIO * ESCALA_FUNDO;
  g.beginPath();
  rio.forEach(function (p, i) {
    if (i === 0) g.moveTo((p[0] + 1000) * ESCALA_FUNDO, (p[1] + 1000) * ESCALA_FUNDO);
    else g.lineTo((p[0] + 1000) * ESCALA_FUNDO, (p[1] + 1000) * ESCALA_FUNDO);
  });
  g.stroke();
  g.strokeStyle = "#e8e8f0";
  for (const e of estradas) {
    g.lineWidth = e.largura * ESCALA_FUNDO * 0.9;
    g.beginPath();
    g.moveTo((e.a[0] + 1000) * ESCALA_FUNDO, (e.a[1] + 1000) * ESCALA_FUNDO);
    g.lineTo((e.b[0] + 1000) * ESCALA_FUNDO, (e.b[1] + 1000) * ESCALA_FUNDO);
    g.stroke();
  }
}

const mapa = $("mapa");
const gm = mapa.getContext("2d");
const METROS_VISTOS = 420;

export function desenharMapa(jogador, extras) {
  const L = mapa.width;
  const esc = L / METROS_VISTOS; // pixels do minimapa por metro
  gm.save();
  gm.clearRect(0, 0, L, L);
  gm.beginPath();
  gm.arc(L / 2, L / 2, L / 2, 0, Math.PI * 2);
  gm.clip();
  gm.fillStyle = "#0a0e1a";
  gm.fillRect(0, 0, L, L);
  // recorte do mapa grande em volta do carro
  const tamFundo = METROS_VISTOS * ESCALA_FUNDO;
  gm.drawImage(fundoMapa,
    (jogador.x + 1000) * ESCALA_FUNDO - tamFundo / 2, (jogador.z + 1000) * ESCALA_FUNDO - tamFundo / 2, tamFundo, tamFundo,
    0, 0, L, L);
  function tela(x, z) { return [L / 2 + (x - jogador.x) * esc, L / 2 + (z - jogador.z) * esc]; }
  // rota da corrida
  if (extras.rota) {
    gm.strokeStyle = "rgba(48,224,255,0.8)";
    gm.lineWidth = 3;
    gm.beginPath();
    extras.rota.forEach(function (p, i) {
      const t = tela(p[0], p[1]);
      if (i === 0) gm.moveTo(t[0], t[1]); else gm.lineTo(t[0], t[1]);
    });
    if (extras.fechada) gm.closePath();
    gm.stroke();
  }
  if (extras.proximo) {
    const t = tela(extras.proximo[0], extras.proximo[1]);
    gm.fillStyle = "#ffd040";
    gm.beginPath();
    gm.arc(t[0], t[1], 5, 0, Math.PI * 2);
    gm.fill();
  }
  (extras.marcadores || []).forEach(function (m) {
    const t = tela(m.x, m.z);
    gm.fillStyle = m.cor;
    gm.fillRect(t[0] - 4, t[1] - 4, 8, 8);
  });
  (extras.rivais || []).forEach(function (r) {
    const t = tela(r.x, r.z);
    gm.fillStyle = r.cor || "#ff4040";
    gm.beginPath();
    gm.arc(t[0], t[1], 3.5, 0, Math.PI * 2);
    gm.fill();
  });
  // seta do jogador
  gm.translate(L / 2, L / 2);
  gm.rotate(-jogador.ang + Math.PI);
  gm.fillStyle = "#ff7a1a";
  gm.strokeStyle = "#000";
  gm.lineWidth = 1.5;
  gm.beginPath();
  gm.moveTo(0, -8);
  gm.lineTo(6, 7);
  gm.lineTo(0, 3);
  gm.lineTo(-6, 7);
  gm.closePath();
  gm.fill();
  gm.stroke();
  gm.restore();
}

// ---------------- GARAGEM ----------------
let carroVisto = null;

export function montarGaragem(aoMudar) {
  carroVisto = carroVisto || dados.carroAtual;
  $("gar-dinheiro").textContent = dados.dinheiro.toLocaleString("pt-BR");
  const lista = $("gar-lista");
  lista.innerHTML = "";
  CARROS.forEach(function (c) {
    const meu = dados.carros[c.id];
    const b = document.createElement("button");
    b.className = "carro-item" + (c.id === carroVisto ? " escolhido" : "");
    const cor = meu ? meu.cor : c.cor;
    let direita = meu ? (c.id === dados.carroAtual ? "<small>USANDO</small>" : "<small>SEU</small>")
      : "<span class='preco'>$ " + c.preco.toLocaleString("pt-BR") + "</span>";
    b.innerHTML = "<span><i class='cor-amostra' style='background:" + cor + "'></i>" + c.nome + "</span>" + direita;
    b.addEventListener("click", function () { carroVisto = c.id; montarGaragem(aoMudar); aoMudar(c.id, false); });
    lista.appendChild(b);
  });

  const carro = CARROS.find(function (c) { return c.id === carroVisto; });
  const meu = dados.carros[carro.id];
  $("gar-nome").textContent = carro.nome;
  $("gar-desc").textContent = carro.descricao;
  const st = statsDoCarro(carro, meu || null);
  const itens = [
    ["VELOCIDADE", st.vmax / 90, Math.round(st.vmax * 3.6) + " km/h"],
    ["ACELERAÇÃO", st.acel / 18, ""],
    ["ADERÊNCIA", st.grip / 1.4, ""],
    ["FORA DA PISTA", 0.2 + st.offroad * 0.8, ""]
  ];
  $("gar-stats").innerHTML = itens.map(function (it) {
    return "<div class='stat'><span>" + it[0] + "</span><div class='barra'><i style='width:" +
      Math.min(100, it[1] * 100) + "%'></i></div></div>";
  }).join("") + "<div class='stat'><span>MÁXIMA</span><b>" + Math.round(st.vmax * 3.6) + " km/h</b></div>";

  // melhorias
  const caixaMelhorias = $("gar-melhorias");
  caixaMelhorias.innerHTML = "";
  if (meu) {
    MELHORIAS.forEach(function (m) {
      const nivel = meu[m.id];
      const linha = document.createElement("div");
      linha.className = "melhoria";
      const preco = m.precos[nivel];
      linha.innerHTML = "<span>" + m.nome + " <span class='nivel'>" + "■".repeat(nivel) + "□".repeat(3 - nivel) + "</span></span>";
      const botao = document.createElement("button");
      botao.textContent = nivel >= 3 ? "MÁXIMO" : "$ " + preco.toLocaleString("pt-BR");
      botao.disabled = nivel >= 3 || dados.dinheiro < preco;
      botao.addEventListener("click", function () {
        dados.dinheiro -= preco;
        meu[m.id]++;
        salvar();
        montarGaragem(aoMudar);
        aoMudar(carro.id, true);
      });
      linha.appendChild(botao);
      caixaMelhorias.appendChild(linha);
    });
  }

  // cores
  const cores = $("gar-cores");
  cores.innerHTML = "";
  if (meu) {
    CORES_PINTURA.forEach(function (cor) {
      const b = document.createElement("button");
      b.style.background = cor;
      if (meu.cor === cor) b.className = "escolhida";
      b.addEventListener("click", function () {
        meu.cor = cor;
        salvar();
        montarGaragem(aoMudar);
        aoMudar(carro.id, true);
      });
      cores.appendChild(b);
    });
  }

  // personalização: rodas, aerofólio, kits, adesivos, vidro e neon
  const visual = $("gar-visual");
  visual.innerHTML = "";
  if (meu) {
    if (!meu.visual) meu.visual = Object.assign({}, VISUAL_PADRAO);
    PERSONALIZACAO.forEach(function (item) {
      const linha = document.createElement("div");
      linha.className = "visual-linha";
      linha.innerHTML = "<span>" + item.nome + "</span>";
      const botoes = document.createElement("div");
      botoes.className = "visual-opcoes";
      (item.opcoes || item.cores).forEach(function (op, k) {
        const valor = item.cores ? op : k;
        const b = document.createElement("button");
        if (item.cores) {
          b.className = "visual-cor";
          b.style.background = op;
        } else {
          b.textContent = op;
        }
        if (meu.visual[item.id] === valor) b.classList.add("escolhida");
        b.addEventListener("click", function () {
          meu.visual[item.id] = valor;
          salvar();
          montarGaragem(aoMudar);
          aoMudar(carro.id, true);
        });
        botoes.appendChild(b);
      });
      linha.appendChild(botoes);
      visual.appendChild(linha);
    });
  }

  // botão de comprar ou usar
  const acao = $("gar-acao");
  if (!meu) {
    acao.textContent = "COMPRAR $ " + carro.preco.toLocaleString("pt-BR");
    acao.disabled = dados.dinheiro < carro.preco;
    acao.onclick = function () {
      dados.dinheiro -= carro.preco;
      dados.carros[carro.id] = { motor: 0, pneus: 0, nitro: 0, cor: carro.cor };
      dados.carroAtual = carro.id;
      salvar();
      montarGaragem(aoMudar);
      aoMudar(carro.id, true);
    };
  } else if (dados.carroAtual === carro.id) {
    acao.textContent = "USANDO ESTE CARRO";
    acao.disabled = true;
    acao.onclick = null;
  } else {
    acao.textContent = "USAR ESTE CARRO";
    acao.disabled = false;
    acao.onclick = function () {
      dados.carroAtual = carro.id;
      salvar();
      montarGaragem(aoMudar);
      aoMudar(carro.id, true);
    };
  }
}

// ---------------- TABELAS ----------------
export function tabela(linhas, destaque) {
  return "<table class='tabela'>" + linhas.map(function (l) {
    return "<tr" + (l[1] === destaque ? " class='voce'" : "") + ">" + l.map(function (c) { return "<td>" + c + "</td>"; }).join("") + "</tr>";
  }).join("") + "</table>";
}
