import { pontuar, sensibilidade, ranking, explicar, relatorioMarkdown, classeNota } from './motor.js';
import {
  CONFIG, LOCAIS, VARIAVEIS, COMPAT, REF_POR_ID, LOCAL_POR_ID, NOME_VAR, fmt, esc, seloStatus, nomeCorpo,
  valorLegivel, lerEstado, gravarEstado, pesosDaUrl, codificarPesos, consulta, opcoesReferencia, PLOTLY_LAYOUT, PLOTLY_CFG, baixar,
} from './comum.js';

const estado = lerEstado();
let { pesos, personalizado } = pesosDaUrl(estado.obj);
let selecionado = LOCAL_POR_ID[estado.local] ? estado.local : null;
const comparar = new Set();
const $ = (s) => document.querySelector(s);
const DIMS = ['ambiente', 'superficie', 'relevo', 'geologia'];

function ref() { return REF_POR_ID[estado.ref]; }

function montarControles() {
  const corpo = ref().corpo;
  document.querySelectorAll('[data-corpo]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.corpo === corpo)));
  opcoesReferencia($('#ref'), corpo, estado.ref);
  $('#ref-desc').textContent = ref().descricao;
  $('#obj').innerHTML = Object.entries(CONFIG.objetivos).map(([k, o]) => `<option value="${k}"${k === estado.obj ? ' selected' : ''}>${esc(o.nome)}</option>`).join('');
  $('#pesos').innerHTML = VARIAVEIS.map((v) => {
    const na = ref().valores[v.chave] === null;
    return `<label for="w-${v.chave}">${esc(v.nome)}${na ? ' <small>(não se aplica)</small>' : ''}</label>
      <div class="peso"><input type="range" id="w-${v.chave}" min="0" max="5" step="1" value="${pesos[v.chave]}" data-chave="${v.chave}"${na ? ' disabled' : ''}><output for="w-${v.chave}">${pesos[v.chave]}</output></div>`;
  }).join('');
  atualizarLinks();
}

function atualizarLinks() {
  const q = consulta(estado, pesos, personalizado);
  $('#link-mapa').href = `mapa.html${q}`;
  $('#link-desc').href = `descoberta.html${q}`;
}

function filtrar(lista) {
  const f = $('#filtro').value;
  if (f === 'brasil') return lista.filter((l) => l.pais === 'Brasil');
  if (f === 'estabelecido') return lista.filter((l) => l.status === 'estabelecido');
  return lista;
}

const barra = (x) => (x === undefined ? '<td class="n">—</td>' : `<td class="n" title="${fmt(x)}"><div class="barra-s"><i style="width:${x}%"></i></div><small>${fmt(x, 0)}</small></td>`);

function atualizar() {
  gravarEstado({ ref: estado.ref, obj: estado.obj, local: selecionado, w: personalizado ? codificarPesos(pesos) : null });
  atualizarLinks();
  const r = ranking(filtrar(LOCAIS), ref(), pesos, VARIAVEIS, COMPAT);
  if (!filtrar(LOCAIS).some((l) => l.id === selecionado)) selecionado = r.find((x) => x.local.pais === 'Brasil')?.local.id ?? r[0]?.local.id ?? selecionado;
  $('#tabela tbody').innerHTML = r.map((x, i) => {
    const f = sensibilidade(x.local, ref(), pesos, VARIAVEIS, COMPAT, 100);
    return `<tr class="${x.local.id === selecionado ? 'sel' : ''}">
      <td class="n">${i + 1}</td>
      <td><a href="#titulo-ficha" data-id="${x.local.id}">${esc(x.local.nome)}</a><br><small>${esc(x.local.uf ? `${x.local.uf}, ` : '')}${esc(x.local.pais)}</small></td>
      <td>${seloStatus(x.local.status)}</td>
      <td class="n"><b>${fmt(x.S)}</b></td>
      <td class="n">${fmt(f.p10, 0)}–${fmt(f.p90, 0)}</td>
      ${DIMS.map((d) => barra(x.dimensoes[d])).join('')}
      <td class="n">${fmt(x.confianca, 0)}%</td>
      <td class="n"><input type="checkbox" data-comp="${x.local.id}" aria-label="Comparar ${esc(x.local.nome)}"${comparar.has(x.local.id) ? ' checked' : ''}></td>
    </tr>`;
  }).join('') || '<tr><td colspan="11">Nenhum local pode ser pontuado com os pesos atuais.</td></tr>';
  ficha();
  comparacao();
}

function ficha() {
  const local = LOCAL_POR_ID[selecionado];
  if (!local) return;
  const res = pontuar(local, ref(), pesos, VARIAVEIS, COMPAT);
  if (res.S === null) {
    $('#ficha').innerHTML = `<h3>${esc(local.nome)}</h3><p class="aviso-box">Nenhuma variável com peso maior que zero tem dado para este local e esta referência. Aumente outro peso para calcular o índice.</p>`;
    Plotly.react('graf-contrib', [], PLOTLY_LAYOUT, PLOTLY_CFG);
    $('#exportar').disabled = true;
    $('#exportar').onclick = null;
    return;
  }
  $('#exportar').disabled = false;
  const faixa = sensibilidade(local, ref(), pesos, VARIAVEIS, COMPAT);
  const ex = explicar(res, VARIAVEIS);
  const nr = CONFIG.nao_reproduzivel[ref().corpo];
  $('#ficha').innerHTML = `
    <h3>${esc(local.nome)}</h3>
    <p>${seloStatus(local.status)} <span class="selo">${esc(local.uf ? `${local.uf}, ` : '')}${esc(local.pais)}</span></p>
    <p><span class="pontuacao-grande">${fmt(res.S)}</span> <small>de 100 · similaridade ${classeNota(res.S)} com ${esc(ref().nome)}</small><br>
    <small>Faixa de sensibilidade: ${fmt(faixa.p10)}–${fmt(faixa.p90)} · Confiança dos dados: ${fmt(res.confianca, 0)}%</small></p>
    <div class="dims">${DIMS.map((d) => `<div>${esc(CONFIG.dimensoes[d])}<b>${res.dimensoes[d] === undefined ? '—' : fmt(res.dimensoes[d], 0)}</b></div>`).join('')}</div>
    <p><b>A favor:</b> ${ex.favoraveis.map(esc).join(', ') || 'nenhuma variável com similaridade alta'}.<br>
    <b>Contra:</b> ${ex.desfavoraveis.map(esc).join(', ') || 'nenhuma variável com similaridade baixa'}.</p>
    ${res.faltantes.length ? `<p class="aviso-box" style="margin:.5rem 0">Sem dado para ${res.faltantes.map((c) => esc(NOME_VAR[c])).join(', ')}: essas variáveis ficaram de fora e a confiança diminuiu.</p>` : ''}
    <details open><summary>Fato, hipótese e limitação</summary>
      <p><span class="selo st-estabelecido">Fato documentado</span> ${esc(local.fato)}</p>
      ${local.hipotese ? `<p><span class="selo st-hipotetico">Hipótese</span> ${esc(local.hipotese)}</p>` : ''}
      <p><span class="selo st-controle">Limitação</span> ${esc(local.limite)}</p>
    </details>
    <details><summary>Valores medidos × referência</summary>
      <table><thead><tr><th>Variável</th><th>Local</th><th>${esc(nomeCorpo(ref().corpo))}</th><th>s</th></tr></thead><tbody>
      ${VARIAVEIS.map((v) => { const it = res.itens.find((i) => i.chave === v.chave); return `<tr><td>${esc(v.nome)}</td><td>${esc(valorLegivel(v.chave, local[v.chave]))}</td><td>${esc(valorLegivel(v.chave, ref().valores[v.chave]))}</td><td class="n">${it ? fmt(it.s, 2) : '—'}</td></tr>`; }).join('')}
      </tbody></table></details>
    <details><summary>Não reproduzível na Terra (${esc(nomeCorpo(ref().corpo))})</summary><ul>${nr.map((t) => `<li>${esc(t)}</li>`).join('')}</ul></details>`;

  const itens = [...res.itens].sort((a, b) => a.contribuicao - b.contribuicao);
  Plotly.react('graf-contrib', [
    { type: 'bar', orientation: 'h', name: 'Contribuição', y: itens.map((i) => NOME_VAR[i.chave]), x: itens.map((i) => i.contribuicao), marker: { color: '#f2793d' }, hovertemplate: '%{y}: %{x:.1f} pontos<extra></extra>' },
    { type: 'bar', orientation: 'h', name: 'Perda', y: itens.map((i) => NOME_VAR[i.chave]), x: itens.map((i) => i.perda), marker: { color: '#303a52' }, hovertemplate: '%{y}: −%{x:.1f} pontos<extra></extra>' },
  ], { ...PLOTLY_LAYOUT, barmode: 'stack', title: { text: 'De onde vêm os pontos de S', font: { size: 15 } }, margin: { l: 210, r: 20, t: 40, b: 40 }, xaxis: { range: [0, 100], title: 'pontos (soma = 100)' }, legend: { orientation: 'h', y: -0.2 } }, PLOTLY_CFG);

  $('#exportar').onclick = () => baixar(`relatorio-${local.id}-${ref().id}.md`, relatorioMarkdown({
    local, ref: ref(), objetivo: CONFIG.objetivos[estado.obj].nome, pesos, resultado: res, faixa, variaveis: VARIAVEIS,
    nomesLit: CONFIG.litologias, nomesFeicoes: CONFIG.feicoes, naoReproduzivel: nr,
  }));
}

function comparacao() {
  const ids = (comparar.size ? [...comparar] : [selecionado]).filter((id) => LOCAL_POR_ID[id]);
  if (!ids.length) { Plotly.react('graf-radar', [], PLOTLY_LAYOUT, PLOTLY_CFG); $('#tab-comp').innerHTML = ''; return; }
  const res = ids.map((id) => ({ local: LOCAL_POR_ID[id], ...pontuar(LOCAL_POR_ID[id], ref(), pesos, VARIAVEIS, COMPAT) }));
  const dims = DIMS.filter((d) => res.some((r) => r.dimensoes[d] !== undefined));
  if (!dims.length) { Plotly.react('graf-radar', [], PLOTLY_LAYOUT, PLOTLY_CFG); $('#tab-comp').innerHTML = ''; return; }
  const cores = ['#f2793d', '#38c6a8', '#c9d3e6'];
  Plotly.react('graf-radar', res.map((r, i) => ({
    type: 'scatterpolar', fill: 'toself', name: r.local.nome, opacity: 0.75, line: { color: cores[i] },
    r: [...dims, dims[0]].map((d) => r.dimensoes[d] ?? null), theta: [...dims, dims[0]].map((d) => CONFIG.dimensoes[d]),
  })), { ...PLOTLY_LAYOUT, title: { text: 'Similaridade por dimensão (0–100)', font: { size: 15 } }, polar: { bgcolor: 'rgba(0,0,0,0)', radialaxis: { range: [0, 100], gridcolor: '#303a52' }, angularaxis: { gridcolor: '#303a52' } }, legend: { orientation: 'h', y: -0.15 } }, PLOTLY_CFG);
  $('#tab-comp').innerHTML = `<thead><tr><th>Variável</th>${res.map((r) => `<th>${esc(r.local.nome)}</th>`).join('')}</tr></thead><tbody>
    <tr><td><b>Índice S</b></td>${res.map((r) => `<td class="n"><b>${fmt(r.S)}</b></td>`).join('')}</tr>
    ${VARIAVEIS.map((v) => `<tr><td>${esc(v.nome)}</td>${res.map((r) => `<td>${esc(valorLegivel(v.chave, r.local[v.chave]))}</td>`).join('')}</tr>`).join('')}
    <tr><td>Limitação</td>${res.map((r) => `<td><small>${esc(r.local.limite)}</small></td>`).join('')}</tr></tbody>`;
}

document.querySelectorAll('[data-corpo]').forEach((b) => b.addEventListener('click', () => {
  if (ref().corpo === b.dataset.corpo) return;
  estado.ref = CONFIG.referencias.find((r) => r.corpo === b.dataset.corpo).id;
  montarControles(); atualizar();
}));
$('#ref').addEventListener('change', (e) => { estado.ref = e.target.value; montarControles(); atualizar(); });
$('#obj').addEventListener('change', (e) => { estado.obj = e.target.value; pesos = { ...CONFIG.objetivos[estado.obj].pesos }; personalizado = false; montarControles(); atualizar(); });
$('#pesos').addEventListener('input', (e) => {
  if (!e.target.dataset.chave) return;
  pesos[e.target.dataset.chave] = Number(e.target.value);
  personalizado = true;
  e.target.nextElementSibling.value = e.target.value;
  atualizar();
});
$('#filtro').addEventListener('change', atualizar);
$('#tabela').addEventListener('click', (e) => {
  const a = e.target.closest('a[data-id]');
  if (a) { selecionado = a.dataset.id; atualizar(); }
});
$('#tabela').addEventListener('change', (e) => {
  const id = e.target.dataset.comp;
  if (!id) return;
  if (e.target.checked) { if (comparar.size >= 3) { e.target.checked = false; return; } comparar.add(id); } else comparar.delete(id);
  comparacao();
});
$('#imprimir').addEventListener('click', () => window.print());

montarControles();
atualizar();
