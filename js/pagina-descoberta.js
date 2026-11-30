import { pontuar } from './motor.js';
import {
  CONFIG, LOCAIS, CELULAS, IA, META, VARIAVEIS, COMPAT, REF_POR_ID, LOCAL_POR_ID, NOME_VAR, STATUS,
  fmt, esc, lerEstado, gravarEstado, opcoesReferencia, PLOTLY_LAYOUT, PLOTLY_CFG, baixar, pesosDaUrl, codificarPesos, consulta,
} from './comum.js';
import { VALIDACAO } from './dados.js';

const estado = lerEstado();
const celulaInicial = new URLSearchParams(location.search).get('celula');
const $ = (s) => document.querySelector(s);
const ref = () => REF_POR_ID[estado.ref];
let { pesos: pesosAtuais, personalizado } = pesosDaUrl(estado.obj);
const pesos = () => pesosAtuais;
const CORES_GRUPO = ['#f2793d', '#38c6a8', '#c9d3e6', '#c084fc', '#fbbf24', '#60a5fa'];
const meio = META.grade.passo / 2;
let candidatos = [];

$('#n-cel').textContent = META.n_celulas;
const proximidade = (d) => 100 / (1 + d);
const naCelula = (c) => LOCAIS.filter((l) => Math.abs(l.lat - c.lat) <= meio && Math.abs(l.lon - c.lon) <= meio);

function descreverGrupo(g) {
  const med = (k) => CELULAS.reduce((s, c) => s + (c[k] ?? 0), 0) / CELULAS.length;
  const partes = [];
  partes.push(g.precip < med('precip') * 0.8 ? 'mais seco' : g.precip > med('precip') * 1.2 ? 'mais chuvoso' : 'chuva média');
  partes.push(g.ndvi < med('ndvi') * 0.8 ? 'pouca vegetação' : g.ndvi > med('ndvi') * 1.15 ? 'mais vegetado' : 'vegetação média');
  partes.push(g.rugosidade > med('rugosidade') * 1.4 ? 'relevo acidentado' : g.rugosidade < med('rugosidade') * 0.6 ? 'relevo plano' : 'relevo moderado');
  return partes.join(', ');
}

function atualizar() {
  gravarEstado({ ref: estado.ref, obj: estado.obj, local: null, w: personalizado ? codificarPesos(pesosAtuais) : null });
  const ndviMax = Number($('#ndvi-max').value);
  $('#ndvi-out').value = fmt(ndviMax, 2);
  candidatos = CELULAS
    .filter((c) => c.ndvi !== null && c.ndvi !== undefined && c.ndvi <= ndviMax && (!$('#so-raros').checked || c.anomalo))
    .map((c) => ({ c, ...pontuar(c, ref(), pesos(), VARIAVEIS, COMPAT) }))
    .filter((x) => x.S !== null)
    .sort((a, b) => b.S - a.S)
    .slice(0, Number($('#n-top').value));
  const linhas = candidatos.map((x, i) => [x, i + 1]);
  const pedida = CELULAS.find((c) => c.id === celulaInicial);
  if (pedida && !candidatos.some((x) => x.c.id === celulaInicial)) linhas.push([{ c: pedida, ...pontuar(pedida, ref(), pesos(), VARIAVEIS, COMPAT) }, null]);
  $('#tab-cand tbody').innerHTML = linhas.map(([x, pos]) => {
    const locais = naCelula(x.c);
    const fora = pos === null ? '<br><small style="color:var(--marte)">Aberta pelo mapa; fora dos candidatos com os filtros atuais.</small>' : '';
    return `<tr${x.c.id === celulaInicial ? ' class="sel"' : ''}><td class="n">${pos ?? '—'}</td>
      <td>${esc(x.c.id)} <a href="mapa.html${consulta(estado, pesosAtuais, personalizado, { celula: x.c.id })}">mapa</a>${fora} <small>(${fmt(x.c.lat, 2)}°, ${fmt(x.c.lon, 2)}°)</small><br><small>chuva ${fmt(x.c.precip, 0)} mm · NDVI ${fmt(x.c.ndvi, 2)} · rug. ${fmt(x.c.rugosidade)} m</small></td>
      <td class="n"><b>${fmt(x.S)}</b></td><td class="n">${fmt(x.confianca, 0)}%</td>
      <td>${esc(LOCAL_POR_ID[x.c.vizinho].nome)} <small>(${fmt(proximidade(x.c.dist_vizinho), 0)}%)</small></td>
      <td class="n">${fmt(x.c.raridade * 100, 0)}%${x.c.anomalo ? ' <span class="selo st-hipotetico">rara</span>' : ''}</td>
      <td class="n"><span style="color:${CORES_GRUPO[x.c.cluster]}">●</span> ${x.c.cluster + 1}</td>
      <td>${locais.length ? locais.map((l) => `${esc(l.nome)} <small>(${STATUS[l.status]})</small>`).join('<br>') : '<small>nenhum</small>'}</td></tr>`;
  }).join('') || '<tr><td colspan="8">Nenhuma célula atende aos filtros ou pode ser pontuada com os pesos atuais.</td></tr>';
  pca();
  $('#link-mapa').href = `mapa.html${consulta(estado, pesosAtuais, personalizado)}`;
}

function pca() {
  const ids = new Set(candidatos.map((x) => x.c.id));
  const traços = IA.clusters.map((g) => {
    const cs = CELULAS.filter((c) => c.cluster === g.id);
    return { type: 'scatter', mode: 'markers', name: `Grupo ${g.id + 1}`, x: cs.map((c) => c.pca[0]), y: cs.map((c) => c.pca[1]),
      text: cs.map((c) => `${c.id} (${fmt(c.lat, 1)}°, ${fmt(c.lon, 1)}°)`), hovertemplate: '%{text}<extra>Grupo ' + (g.id + 1) + '</extra>',
      marker: { size: cs.map((c) => (ids.has(c.id) ? 11 : 6)), color: CORES_GRUPO[g.id], opacity: 0.75, line: { width: cs.map((c) => (ids.has(c.id) ? 1.5 : 0)), color: '#fff' } } };
  });
  const grupo = (f, nome, simbolo, cor) => {
    const ls = LOCAIS.filter(f);
    return { type: 'scatter', mode: 'markers+text', name: nome, x: ls.map((l) => l.pca[0]), y: ls.map((l) => l.pca[1]), text: ls.map((l) => l.nome.split(' (')[0].split(' –')[0]),
      textposition: 'top center', textfont: { size: 9, color: cor }, hovertemplate: '%{text}<extra>' + nome + '</extra>', marker: { symbol: simbolo, size: 12, color: cor, line: { width: 1, color: '#0d0f17' } } };
  };
  traços.push(grupo((l) => l.status === 'estabelecido', 'Análogos estabelecidos', 'star', '#4ade80'));
  traços.push(grupo((l) => l.pais === 'Brasil' && l.status !== 'controle', 'Locais brasileiros do catálogo', 'diamond', '#fbbf24'));
  traços.push(grupo((l) => l.status === 'controle', 'Controle negativo', 'x', '#f87171'));
  const [v1, v2] = IA.pca_variancia;
  Plotly.react('graf-pca', traços, { ...PLOTLY_LAYOUT, title: { text: 'Espaço de variáveis (PCA)', font: { size: 15 } },
    xaxis: { title: `Eixo 1 (${fmt(v1 * 100, 0)}% da variância)`, gridcolor: '#303a52', zeroline: false },
    yaxis: { title: `Eixo 2 (${fmt(v2 * 100, 0)}% da variância)`, gridcolor: '#303a52', zeroline: false },
    legend: { orientation: 'h', y: -0.2 } }, PLOTLY_CFG);
}

function tabelasFixas() {
  $('#tab-cargas').innerHTML = `<thead><tr><th>Variável</th><th>Eixo 1</th><th>Eixo 2</th></tr></thead><tbody>${IA.variaveis.map((v) => `<tr><td>${esc(NOME_VAR[v])}</td><td class="n">${fmt(IA.pca_cargas[v][0], 2)}</td><td class="n">${fmt(IA.pca_cargas[v][1], 2)}</td></tr>`).join('')}</tbody>`;
  $('#tab-clusters').innerHTML = `<thead><tr><th>Grupo</th><th>Células</th><th>Leitura automática</th>${IA.variaveis.map((v) => `<th>${esc(NOME_VAR[v])}</th>`).join('')}</tr></thead><tbody>${IA.clusters.map((g) => `<tr><td><span style="color:${CORES_GRUPO[g.id]}">●</span> ${g.id + 1}</td><td class="n">${g.n}</td><td>${descreverGrupo(g)}</td>${IA.variaveis.map((v) => `<td class="n">${fmt(g[v], v === 'ndvi' ? 2 : v === 'precip' ? 0 : 1)}</td>`).join('')}</tr>`).join('')}</tbody>`;
  $('#tab-valid').innerHTML = `<thead><tr><th>Referência</th><th>Posição do controle negativo (Manaus)</th><th>Média dos análogos estabelecidos do mesmo corpo</th><th>Média dos locais brasileiros</th><th>Local brasileiro com maior S</th></tr></thead><tbody>${VALIDACAO.map((v) => `<tr><td>${esc(REF_POR_ID[v.referencia].nome)}</td><td class="n">${v.posicao_controle}º de ${v.total}</td><td class="n">${fmt(v.media_estabelecidos)}</td><td class="n">${fmt(v.media_brasil)}</td><td>${esc(LOCAL_POR_ID[v.melhor_brasil].nome)}</td></tr>`).join('')}</tbody>`;
}

function controles() {
  document.querySelectorAll('[data-corpo]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.corpo === ref().corpo)));
  opcoesReferencia($('#ref'), ref().corpo, estado.ref);
  $('#obj').innerHTML = Object.entries(CONFIG.objetivos).map(([k, o]) => `<option value="${k}"${k === estado.obj ? ' selected' : ''}>${esc(o.nome)}${k === estado.obj && personalizado ? ' (pesos personalizados)' : ''}</option>`).join('');
}

document.querySelectorAll('[data-corpo]').forEach((b) => b.addEventListener('click', () => {
  if (ref().corpo === b.dataset.corpo) return;
  estado.ref = CONFIG.referencias.find((r) => r.corpo === b.dataset.corpo).id;
  controles(); atualizar();
}));
$('#ref').addEventListener('change', (e) => { estado.ref = e.target.value; atualizar(); });
$('#obj').addEventListener('change', (e) => { estado.obj = e.target.value; pesosAtuais = { ...CONFIG.objetivos[estado.obj].pesos }; personalizado = false; controles(); atualizar(); });
['#ndvi-max', '#so-raros', '#n-top'].forEach((s) => $(s).addEventListener('input', atualizar));
$('#exportar').addEventListener('click', () => {
  const cab = ['celula', 'lat', 'lon', 'S', 'confianca', 'analogo_mais_parecido', 'proximidade', 'raridade', 'grupo', 'status', ...IA.variaveis];
  const linhas = candidatos.map((x) => [x.c.id, x.c.lat, x.c.lon, x.S.toFixed(2), x.confianca.toFixed(0), LOCAL_POR_ID[x.c.vizinho].nome, proximidade(x.c.dist_vizinho).toFixed(0), (x.c.raridade * 100).toFixed(0), x.c.cluster + 1, 'hipotetico', ...IA.variaveis.map((v) => x.c[v] ?? '')]);
  baixar(`candidatos-${estado.ref}-${estado.obj}.csv`, [cab, ...linhas].map((l) => l.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n'), 'text/csv');
});

controles();
tabelasFixas();
atualizar();
