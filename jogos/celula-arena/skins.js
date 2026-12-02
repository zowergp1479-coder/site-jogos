// =====================================================
// CELLS GAME - SKINS (aba Evolução)
// Cada skin é liberada ao chegar num nível.
// =====================================================

const SKINS = [
  { id: "basica", nome: "Básica", nivel: 1 },
  { id: "listras", nome: "Listras", nivel: 3 },
  { id: "bolinhas", nome: "Bolinhas", nivel: 6 },
  { id: "olhos", nome: "Olhudo", nivel: 10 },
  { id: "nucleo", nome: "Núcleo", nivel: 15 },
  { id: "estrela", nome: "Estrela", nivel: 22 },
  { id: "galaxia", nome: "Galáxia", nivel: 30 },
  { id: "arcoiris", nome: "Arco-íris", nivel: 40 },
  { id: "rei", nome: "Rei da Arena", nivel: 59 }
];

const CORES_PERFIL = ["#4ECDC4", "#FF6B6B", "#FFD93D", "#6C5CE7", "#FF9F43", "#54A0FF", "#1DD1A1", "#F368E0"];

function skinLiberada(skin) {
  return progresso.temPerfil && progresso.nivel >= skin.nivel;
}

// Desenha uma célula com skin em qualquer canvas ("c" é o contexto)
// olhar = direção para onde os olhos olham ({ x, y })
function desenharSkin(c, x, y, r, skin, cor, olhar) {
  const agora = performance.now();

  // Cor de fundo de algumas skins especiais
  let corBase = cor;
  if (skin === "galaxia") corBase = "#2B1B5A";
  if (skin === "arcoiris") corBase = "hsl(" + (Math.floor(agora / 20) % 360) + ", 80%, 62%)";
  if (skin === "rei") corBase = "#FFC93C";

  c.fillStyle = corBase;
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.fill();

  // Tudo que for desenhado agora fica "preso" dentro do círculo
  c.save();
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.clip();

  if (skin === "listras") {
    c.strokeStyle = "rgba(255, 255, 255, 0.35)";
    c.lineWidth = r * 0.2;
    for (let i = -3; i <= 3; i++) {
      c.beginPath();
      c.moveTo(x + i * r * 0.55 - r, y + r);
      c.lineTo(x + i * r * 0.55 + r, y - r);
      c.stroke();
    }
  }

  if (skin === "bolinhas") {
    c.fillStyle = "rgba(255, 255, 255, 0.4)";
    for (let i = -2; i <= 2; i++) {
      for (let j = -2; j <= 2; j++) {
        c.beginPath();
        c.arc(x + i * r * 0.45 + (j % 2) * r * 0.22, y + j * r * 0.45, r * 0.1, 0, Math.PI * 2);
        c.fill();
      }
    }
  }

  if (skin === "nucleo") {
    c.fillStyle = "rgba(255, 255, 255, 0.35)";
    c.beginPath();
    c.arc(x, y, r * 0.5, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = "rgba(0, 0, 0, 0.25)";
    c.beginPath();
    c.arc(x, y, r * 0.25, 0, Math.PI * 2);
    c.fill();
  }

  if (skin === "estrela") {
    c.fillStyle = "rgba(255, 255, 255, 0.85)";
    c.beginPath();
    for (let i = 0; i < 10; i++) {
      const angulo = -Math.PI / 2 + (i * Math.PI) / 5;
      const distancia = i % 2 === 0 ? r * 0.6 : r * 0.25;
      const px = x + Math.cos(angulo) * distancia;
      const py = y + Math.sin(angulo) * distancia;
      if (i === 0) c.moveTo(px, py);
      else c.lineTo(px, py);
    }
    c.closePath();
    c.fill();
  }

  if (skin === "galaxia") {
    c.fillStyle = "rgba(140, 90, 255, 0.5)";
    c.beginPath();
    c.arc(x - r * 0.2, y + r * 0.1, r * 0.6, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = "#FFFFFF";
    for (let k = 0; k < 16; k++) {
      // posições "sorteadas" sempre iguais (para não ficar piscando)
      const angulo = k * 2.4 + agora / 4000;
      const distancia = r * (((k * 37) % 100) / 110);
      c.beginPath();
      c.arc(x + Math.cos(angulo) * distancia, y + Math.sin(angulo) * distancia, Math.max(1, r * 0.04), 0, Math.PI * 2);
      c.fill();
    }
  }

  c.restore();

  // Borda
  c.strokeStyle = "rgba(0, 0, 0, 0.2)";
  c.lineWidth = Math.max(2, r * 0.08);
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.stroke();

  // Olhos que seguem a direção
  if (skin === "olhos" || skin === "rei") {
    const tamanho = Math.hypot(olhar.x, olhar.y) || 1;
    const ox = (olhar.x / tamanho) * r * 0.08;
    const oy = (olhar.y / tamanho) * r * 0.08;
    [-1, 1].forEach(function (lado) {
      const ex = x + lado * r * 0.3;
      const ey = y - r * 0.12;
      c.fillStyle = "#FFFFFF";
      c.beginPath();
      c.arc(ex, ey, r * 0.2, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = "#1B1F33";
      c.beginPath();
      c.arc(ex + ox, ey + oy, r * 0.1, 0, Math.PI * 2);
      c.fill();
    });
  }

  // Coroa em cima
  if (skin === "rei") {
    const base = y - r * 0.95;
    c.fillStyle = "#FFB400";
    c.strokeStyle = "#B87A00";
    c.lineWidth = Math.max(1, r * 0.04);
    c.beginPath();
    c.moveTo(x - r * 0.4, base);
    c.lineTo(x - r * 0.45, base - r * 0.35);
    c.lineTo(x - r * 0.2, base - r * 0.15);
    c.lineTo(x, base - r * 0.45);
    c.lineTo(x + r * 0.2, base - r * 0.15);
    c.lineTo(x + r * 0.45, base - r * 0.35);
    c.lineTo(x + r * 0.4, base);
    c.closePath();
    c.fill();
    c.stroke();
  }
}
