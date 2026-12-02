# Mundo Setup

Site de jogos feitos do zero em HTML, CSS e JavaScript.

## Estrutura

```
index.html          página inicial (apresentação do site)
jogos.html          página com todos os jogos
sobre.html          página Sobre
contato.html        página Contato
privacidade.html    Política de Privacidade (exigida pelo AdSense)
css/style.css       estilo de todas as páginas
js/jogos.js         lista de jogos que aparece na página de jogos
img/                capas dos jogos
jogos/modelo/       modelo de página de jogo (copiar para cada jogo novo)
jogos/cobrinha/     jogo da Cobrinha
jogos/pulo-pixel/   jogo de plataforma Pulo Pixel
jogos/moto-turbo/   jogo de moto Moto Turbo
jogos/celula-arena/ Cells Game (tem estilo.css e vários .js próprios)
```

## Como adicionar um jogo

1. Copie a pasta `jogos/modelo` e renomeie (ex.: `jogos/cobrinha`).
2. Troque o nome do jogo no `index.html` da pasta nova e escreva o jogo no `jogo.js`.
3. Coloque a capa em `img/` (ex.: `img/capa-cobrinha.png`).
4. Em `js/jogos.js`, adicione um bloco novo na lista com nome, categoria, pasta e capa.
5. Em `sitemap.xml`, adicione o endereço do jogo novo (para o Google encontrar).

## Publicar no GitHub Pages com o seu domínio

1. Suba os arquivos para um repositório no GitHub.
2. No repositório: Settings → Pages → em "Source", escolha a branch `main` e a pasta `/ (root)`.
3. Em "Custom domain", digite o seu domínio e salve.
4. No painel onde você comprou o domínio, configure o DNS conforme a documentação do GitHub Pages.
5. Depois que o domínio funcionar, marque "Enforce HTTPS".

## Antes de pedir o AdSense

- Colocar o e-mail de contato em contato.html e privacidade.html quando existir.
- Tenha alguns jogos prontos publicados.
