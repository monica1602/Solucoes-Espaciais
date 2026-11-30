const PAGINAS = [
  ['index.html', 'Início'],
  ['mapa.html', 'Mapa'],
  ['indice.html', 'Índice de similaridade'],
  ['descoberta.html', 'Descoberta com IA'],
  ['solucoes.html', '10 soluções'],
  ['metodo.html', 'Dados e método'],
  ['apresentacao.html', 'Apresentação'],
];

const atual = location.pathname.split('/').pop() || 'index.html';
const pular = document.createElement('a');
pular.className = 'pular';
pular.href = '#conteudo';
pular.textContent = 'Pular para o conteúdo';
const topo = document.createElement('header');
topo.className = 'topo';
topo.innerHTML = `<div class="barra"><a class="marca" href="index.html">Analog<span>BR</span></a><nav aria-label="Páginas">${PAGINAS.map(
  ([href, nome]) => `<a href="${href}"${href === atual ? ' class="ativo" aria-current="page"' : ''}>${nome}</a>`
).join('')}</nav></div>`;
document.body.prepend(pular, topo);
document.querySelector('main')?.setAttribute('id', 'conteudo');

const rodape = document.createElement('footer');
rodape.innerHTML = 'AnalogBR – protótipo para o desafio de análogos terrestres da Lua e de Marte do NASA Space Apps Challenge 2026. Pontuações são estimativas de uma metodologia proposta pela equipe, não resultados científicos validados nem avaliações oficiais da NASA. · <a href="https://github.com/monica1602/Solucoes-Espaciais" target="_blank" rel="noopener">Código no GitHub</a>';
document.body.append(rodape);
