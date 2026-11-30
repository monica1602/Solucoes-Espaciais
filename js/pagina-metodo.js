import { CONFIG, META, VARIAVEIS, VALIDACAO, REF_POR_ID, LOCAL_POR_ID, fmt, esc } from './comum.js';

const fontes = {};
VARIAVEIS.forEach((v) => { (fontes[v.fonte] ??= []).push(v.nome); });
document.querySelector('#tab-fontes').innerHTML = `<thead><tr><th>Fonte</th><th>Variáveis</th><th>Qualidade atribuída</th></tr></thead><tbody>${Object.entries(fontes).map(([f, vs]) => `<tr><td>${esc(f)}</td><td>${esc(vs.join(', '))}</td><td class="n">${fmt(VARIAVEIS.find((v) => v.fonte === f).qualidade, 2)}</td></tr>`).join('')}</tbody>`;

const g = META.grade;
document.querySelector('#grade-txt').innerHTML = `Começamos pelo Nordeste e parte do Tocantins e de Minas Gerais: latitudes de ${g.lat_min}° a ${g.lat_max}°, longitudes de ${g.lon_min}° a ${g.lon_max}°, com passo de ${String(g.passo).replace('.', ',')}°. Depois de remover o oceano, sobraram <b>${META.n_celulas} células</b>.`;

const objs = Object.entries(CONFIG.objetivos);
document.querySelector('#tab-vars').innerHTML = `<thead><tr><th>Variável</th><th>Dimensão</th><th>Tipo</th><th>Tolerância τ</th>${objs.map(([, o]) => `<th>${esc(o.nome)}</th>`).join('')}</tr></thead><tbody>${VARIAVEIS.map((v) => `<tr><td>${esc(v.nome)} <small>(${esc(v.unidade)})</small></td><td>${esc(CONFIG.dimensoes[v.dimensao] ?? v.dimensao)}</td><td>${esc(v.tipo)}</td><td class="n">${v.tolerancia ?? '—'}</td>${objs.map(([, o]) => `<td class="n">${o.pesos[v.chave] ?? 0}</td>`).join('')}</tr>`).join('')}</tbody>`;

document.querySelector('#tab-valid').innerHTML = `<thead><tr><th>Referência</th><th>Posição do controle negativo</th><th>Média dos análogos estabelecidos</th><th>Média dos locais brasileiros</th><th>Local brasileiro com maior S</th></tr></thead><tbody>${VALIDACAO.map((v) => `<tr><td>${esc(REF_POR_ID[v.referencia].nome)}</td><td class="n">${v.posicao_controle}º de ${v.total}</td><td class="n">${fmt(v.media_estabelecidos)}</td><td class="n">${fmt(v.media_brasil)}</td><td>${esc(LOCAL_POR_ID[v.melhor_brasil].nome)}</td></tr>`).join('')}</tbody>`;

document.querySelector('#nao-rep').innerHTML = Object.entries(CONFIG.nao_reproduzivel).map(([c, itens]) => `<div class="cartao"><span class="selo ${c}">${c === 'lua' ? 'Lua' : 'Marte'}</span><ul>${itens.map((i) => `<li>${esc(i)}</li>`).join('')}</ul></div>`).join('');
