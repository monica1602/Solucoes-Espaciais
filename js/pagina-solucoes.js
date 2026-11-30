import { CRITERIOS, SOLUCOES, pontuacao } from './solucoes.js';

const ranking = [...SOLUCOES].map((s) => ({ ...s, p: pontuacao(s.notas) })).sort((a, b) => b.p - a.p);
const f = (x) => x.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

document.querySelector('#cartoes').innerHTML = SOLUCOES.map((s) => `<div class="cartao${s.escolhida ? ' destaque' : ''}">
${s.escolhida ? '<span class="selo marte">Combinada no AnalogBR</span>' : ''}
  <h3>${s.id}. ${s.nome}</h3><p>${s.resumo}</p><p><small><b>Diferencial:</b> ${s.diferencial}<br><b>Risco:</b> ${s.risco}</small></p></div>`).join('');

document.querySelector('#matriz').innerHTML = `<thead><tr><th>#</th><th>Solução</th>${CRITERIOS.map(([, nome, p]) => `<th title="peso ${p}%">${nome}<br><small>${p}%</small></th>`).join('')}<th>Nota final (1–5)</th></tr></thead>
<tbody>${ranking.map((s, i) => `<tr${s.escolhida ? ' class="sel"' : ''}><td class="n">${i + 1}</td><td>${s.nome}</td>${CRITERIOS.map(([k]) => `<td class="n n${s.notas[k]}">${s.notas[k]}</td>`).join('')}<td class="n"><b>${f(s.p)}</b></td></tr>`).join('')}</tbody>`;
