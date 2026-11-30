import { CONFIG, LOCAIS, CELULAS, IA, META, VALIDACAO, INDICE_PADRAO } from './dados.js';
import { tabelaCompat } from './motor.js';

export { CONFIG, LOCAIS, CELULAS, IA, META, VALIDACAO, INDICE_PADRAO };
export const VARIAVEIS = CONFIG.variaveis;
export const COMPAT = tabelaCompat(CONFIG.compatibilidade);
export const REFS = CONFIG.referencias;
export const REF_POR_ID = Object.fromEntries(REFS.map((r) => [r.id, r]));
export const LOCAL_POR_ID = Object.fromEntries(LOCAIS.map((l) => [l.id, l]));
export const NOME_VAR = Object.fromEntries(VARIAVEIS.map((v) => [v.chave, v.nome]));

export const STATUS = {
  estabelecido: 'Análogo estabelecido',
  parcial: 'Estudos parciais',
  candidato: 'Candidato',
  hipotetico: 'Hipotético (não validado)',
  controle: 'Controle negativo',
};
export const CORES_STATUS = {
  estabelecido: '#4ade80', parcial: '#60a5fa', candidato: '#fbbf24', hipotetico: '#c084fc', controle: '#f87171',
};

export const fmt = (x, c = 1) => (x === null || x === undefined || Number.isNaN(x) ? '—' : Number(x).toLocaleString('pt-BR', { minimumFractionDigits: c, maximumFractionDigits: c }));
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export const seloStatus = (s) => `<span class="selo st-${s}">${STATUS[s]}</span>`;
export const nomeCorpo = (c) => (c === 'lua' ? 'Lua' : 'Marte');

export function valorLegivel(chave, x) {
  if (chave === 'litologia') return (Array.isArray(x) ? x : [x]).map((a) => CONFIG.litologias[a] ?? '—').join(' / ');
  if (chave === 'feicoes') return x && x.length ? x.map((f) => CONFIG.feicoes[f]).join(', ') : '—';
  const v = VARIAVEIS.find((v) => v.chave === chave);
  return x === null || x === undefined ? '—' : `${fmt(x, chave === 'ndvi' ? 2 : chave === 'precip' ? 0 : 1)} ${v.unidade === 'índice' ? '' : v.unidade}`.trim();
}

// Estado compartilhado entre páginas pela URL (?ref=…&obj=…).
export function lerEstado() {
  const p = new URLSearchParams(location.search);
  const ref = REF_POR_ID[p.get('ref')] ? p.get('ref') : 'jezero';
  const obj = CONFIG.objetivos[p.get('obj')] ? p.get('obj') : 'geral';
  return { ref, obj, local: p.get('local') };
}
export function pesosDaUrl(obj) {
  const w = new URLSearchParams(location.search).get('w')?.split(',').map(Number);
  if (w?.length === VARIAVEIS.length && w.every((x) => Number.isInteger(x) && x >= 0 && x <= 5)) {
    return { pesos: Object.fromEntries(VARIAVEIS.map((v, i) => [v.chave, w[i]])), personalizado: true };
  }
  return { pesos: { ...CONFIG.objetivos[obj].pesos }, personalizado: false };
}
export const codificarPesos = (pesos) => VARIAVEIS.map((v) => pesos[v.chave] ?? 0).join(',');
export function consulta(estado, pesos, personalizado, extra = {}) {
  const p = new URLSearchParams({ ref: estado.ref, obj: estado.obj });
  if (personalizado) p.set('w', codificarPesos(pesos));
  for (const [k, v] of Object.entries(extra)) p.set(k, v);
  return `?${p}`;
}
export function gravarEstado(estado) {
  const p = new URLSearchParams(location.search);
  for (const [k, v] of Object.entries(estado)) (v ? p.set(k, v) : p.delete(k));
  history.replaceState(null, '', `${location.pathname}?${p}`);
}

export function opcoesReferencia(select, corpo, atual) {
  select.innerHTML = REFS.filter((r) => r.corpo === corpo).map((r) => `<option value="${r.id}"${r.id === atual ? ' selected' : ''}>${esc(r.nome)}</option>`).join('');
}

export function corEscala(t) {
  // 0 → azul escuro, 1 → amarelo claro
  const paradas = [[44, 53, 80], [122, 75, 140], [242, 121, 61], [253, 230, 138]];
  const x = Math.max(0, Math.min(1, t)) * (paradas.length - 1);
  const i = Math.min(paradas.length - 2, Math.floor(x)), f = x - i;
  const c = paradas[i].map((a, k) => Math.round(a + (paradas[i + 1][k] - a) * f));
  return `rgb(${c.join(',')})`;
}

export const PLOTLY_LAYOUT = {
  paper_bgcolor: 'rgba(0,0,0,0)', plot_bgcolor: 'rgba(0,0,0,0)',
  font: { color: '#eceff6', family: 'system-ui, sans-serif' },
  margin: { l: 50, r: 20, t: 40, b: 50 },
};
export const PLOTLY_CFG = { responsive: true, displaylogo: false, locale: 'pt-BR' };

export function baixar(nome, conteudo, tipo = 'text/markdown') {
  const url = URL.createObjectURL(new Blob([conteudo], { type: `${tipo};charset=utf-8` }));
  const a = Object.assign(document.createElement('a'), { href: url, download: nome });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
