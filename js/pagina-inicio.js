import { ranking } from './motor.js';
import { CONFIG, LOCAIS, CELULAS, VARIAVEIS, COMPAT, REF_POR_ID, fmt, esc, seloStatus } from './comum.js';

const brasil = LOCAIS.filter((l) => l.pais === 'Brasil' && l.status !== 'controle');
document.querySelector('#indicadores').innerHTML = [
  [CELULAS.length, 'células analisadas no Nordeste'], [brasil.length, 'locais brasileiros no catálogo'],
  [LOCAIS.filter((l) => l.status === 'estabelecido').length, 'análogos internacionais para comparação'], [CONFIG.referencias.length, 'ambientes de referência (Lua e Marte)'],
].map(([n, t]) => `<div class="indicador"><b>${n}</b><small>${t}</small></div>`).join('');

const casos = [['jezero', 'mobilidade'], ['meridiani', 'instrumentos'], ['mare', 'geologia']];
document.querySelector('#destaques').innerHTML = casos.map(([r, o]) => {
  const ref = REF_POR_ID[r];
  const top = ranking(brasil, ref, CONFIG.objetivos[o].pesos, VARIAVEIS, COMPAT)[0];
  return `<div class="cartao"><span class="selo ${ref.corpo}">${ref.corpo === 'lua' ? 'Lua' : 'Marte'}</span><span class="selo">${esc(CONFIG.objetivos[o].nome)}</span>
    <h3>${esc(ref.nome)}</h3><p>Local brasileiro com maior índice: <b>${esc(top.local.nome)}</b> (S = ${fmt(top.S)}, confiança ${fmt(top.confianca, 0)}%). ${seloStatus(top.local.status)}</p>
    <p><small>${esc(top.local.limite)}</small></p><a href="indice.html?ref=${r}&obj=${o}&local=${top.local.id}">Ver explicação →</a></div>`;
}).join('');
