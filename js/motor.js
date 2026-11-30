// Índice de Similaridade Planetária explicável.
// S = 100 × Σ(wᵢ·sᵢ) / Σ(wᵢ), somando apenas as variáveis com dado disponível.
// Proposta metodológica da equipe: não é um índice científico validado.

export function similaridade(v, x, r, compat = {}) {
  if (x === null || x === undefined || r === null || r === undefined) return null;
  switch (v.tipo) {
    case 'menor_melhor': return Math.exp(-Math.max(0, x - r) / v.tolerancia);
    case 'gaussiana': return Math.exp(-0.5 * ((x - r) / v.tolerancia) ** 2);
    case 'gaussiana_log': return Math.exp(-0.5 * ((Math.log1p(Math.max(0, x)) - Math.log1p(r)) / v.tolerancia) ** 2);
    case 'razao': {
      const a = Math.abs(x), b = Math.abs(r);
      return a === 0 && b === 0 ? 1 : Math.min(a, b) / Math.max(a, b);
    }
    case 'categorica': {
      const alvos = Array.isArray(r) ? r : [r];
      return Math.max(...alvos.map((a) => (a === x ? 1 : compat[chaveCompat(a, x)] ?? 0)));
    }
    case 'conjunto': {
      if (!r.length) return null;
      const conj = new Set(x);
      return r.filter((f) => conj.has(f)).length / r.length;
    }
    default: throw new Error(`tipo desconhecido: ${v.tipo}`);
  }
}

export const chaveCompat = (a, b) => (a < b ? `${a}|${b}` : `${b}|${a}`);

export function tabelaCompat(lista) {
  const t = {};
  for (const [a, b, s] of lista) t[chaveCompat(a, b)] = s;
  return t;
}

export function pontuar(local, ref, pesos, variaveis, compat) {
  let somaW = 0, somaWs = 0, somaWq = 0, somaWtotal = 0;
  const itens = [], faltantes = [], naoAplicaveis = [];
  const porDim = {};
  for (const v of variaveis) {
    const w = pesos[v.chave] ?? 0;
    if (w <= 0) continue;
    const r = ref.valores[v.chave];
    if (r === null || r === undefined) { naoAplicaveis.push(v.chave); continue; }
    somaWtotal += w;
    const s = similaridade(v, local[v.chave], r, compat);
    if (s === null) { faltantes.push(v.chave); continue; }
    somaW += w; somaWs += w * s; somaWq += w * v.qualidade;
    itens.push({ chave: v.chave, w, s });
    const d = (porDim[v.dimensao] ??= { w: 0, ws: 0 });
    d.w += w; d.ws += w * s;
  }
  const S = somaW ? (100 * somaWs) / somaW : null;
  for (const it of itens) {
    it.contribuicao = (100 * it.w * it.s) / somaW;
    it.perda = (100 * it.w * (1 - it.s)) / somaW;
  }
  const dimensoes = Object.fromEntries(Object.entries(porDim).map(([k, d]) => [k, (100 * d.ws) / d.w]));
  const confianca = somaWtotal ? (100 * somaWq) / somaWtotal : 0;
  return { S, dimensoes, itens, faltantes, naoAplicaveis, confianca };
}

// Gerador pseudoaleatório determinístico (mulberry32) para a análise de sensibilidade.
export function aleatorio(semente) {
  let a = semente >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function percentil(lista, p) {
  const o = [...lista].sort((a, b) => a - b);
  if (!o.length) return null;
  const i = (o.length - 1) * p, lo = Math.floor(i), hi = Math.ceil(i);
  return o[lo] + (o[hi] - o[lo]) * (i - lo);
}

// Perturba cada peso por um fator entre 0,5 e 1,5 e devolve a faixa P10–P90 de S.
export function sensibilidade(local, ref, pesos, variaveis, compat, n = 200, semente = 42) {
  const rnd = aleatorio(semente);
  const valores = [];
  for (let k = 0; k < n; k++) {
    const p = Object.fromEntries(Object.entries(pesos).map(([c, w]) => [c, w * (0.5 + rnd())]));
    const r = pontuar(local, ref, p, variaveis, compat).S;
    if (r !== null) valores.push(r);
  }
  return { p10: percentil(valores, 0.1), p90: percentil(valores, 0.9) };
}

export function ranking(locais, ref, pesos, variaveis, compat) {
  return locais
    .map((l) => ({ local: l, ...pontuar(l, ref, pesos, variaveis, compat) }))
    .filter((r) => r.S !== null)
    .sort((a, b) => b.S - a.S);
}

export function classeNota(S) {
  if (S === null) return 'sem dado';
  if (S >= 70) return 'alta';
  if (S >= 45) return 'moderada';
  return 'baixa';
}

export function explicar(resultado, variaveis) {
  const nome = Object.fromEntries(variaveis.map((v) => [v.chave, v.nome]));
  const fortes = [...resultado.itens].sort((a, b) => b.contribuicao - a.contribuicao).filter((i) => i.s >= 0.6).slice(0, 3);
  const fracos = [...resultado.itens].sort((a, b) => b.perda - a.perda).filter((i) => i.s < 0.5).slice(0, 3);
  return {
    favoraveis: fortes.map((i) => nome[i.chave]),
    desfavoraveis: fracos.map((i) => nome[i.chave]),
  };
}

const fmt = (x, c = 1) => (x === null || x === undefined ? '—' : Number(x).toFixed(c).replace('.', ','));

export function relatorioMarkdown({ local, ref, objetivo, pesos, resultado, faixa, variaveis, nomesLit, nomesFeicoes, naoReproduzivel }) {
  const nome = Object.fromEntries(variaveis.map((v) => [v.chave, v]));
  const valor = (c, x) => (c === 'litologia' ? (Array.isArray(x) ? x.map((a) => nomesLit[a]).join(' / ') : nomesLit[x])
    : c === 'feicoes' ? x.map((f) => nomesFeicoes[f]).join(', ') || '—' : fmt(x, c === 'ndvi' ? 2 : 1));
  const linhas = resultado.itens.map((i) => `| ${nome[i.chave].nome} | ${valor(i.chave, local[i.chave])} | ${valor(i.chave, ref.valores[i.chave])} | ${i.w} | ${fmt(i.s, 2)} |`);
  const ex = explicar(resultado, variaveis);
  return `# Relatório de similaridade planetária – ${local.nome}

> Relatório gerado pelo protótipo AnalogBR (NASA Space Apps Challenge 2026). O índice é uma proposta metodológica da equipe, **não um resultado científico validado**.

- **Local:** ${local.nome}${local.uf ? ` (${local.uf})` : ''}, ${local.pais} – ${fmt(local.lat, 2)}°, ${fmt(local.lon, 2)}°
- **Status do local:** ${local.status}
- **Referência:** ${ref.nome} (${ref.corpo === 'lua' ? 'Lua' : 'Marte'})
- **Objetivo:** ${objetivo}
- **Índice S:** ${fmt(resultado.S)} de 100 (faixa de sensibilidade P10–P90: ${fmt(faixa.p10)}–${fmt(faixa.p90)})
- **Confiança dos dados:** ${fmt(resultado.confianca, 0)}%

## Variáveis analisadas

| Variável | Local | Referência | Peso | Similaridade (0–1) |
|---|---|---|---|---|
${linhas.join('\n')}

${resultado.faltantes.length ? `Sem dado para: ${resultado.faltantes.map((c) => nome[c].nome).join(', ')}.\n` : ''}${resultado.naoAplicaveis.length ? `Não aplicável à referência: ${resultado.naoAplicaveis.map((c) => nome[c].nome).join(', ')}.\n` : ''}
## Por que essa pontuação

- A favor: ${ex.favoraveis.join(', ') || 'nenhuma variável com similaridade alta'}.
- Contra: ${ex.desfavoraveis.join(', ') || 'nenhuma variável com similaridade baixa'}.

## Fatos, hipóteses e limitações

- **Fato documentado:** ${local.fato}
${local.hipotese ? `- **Hipótese (a validar):** ${local.hipotese}\n` : ''}- **Limitação da analogia:** ${local.limite}
- **Não reproduzível na Terra:** ${naoReproduzivel.join('; ')}.

## Dados utilizados

${variaveis.filter((v) => resultado.itens.some((i) => i.chave === v.chave)).map((v) => `- ${v.nome}: ${v.fonte}`).join('\n')}

## Próximos passos sugeridos

1. Verificar a litologia em mapas do Serviço Geológico do Brasil (SGB/CPRM).
2. Revisar a literatura (NASA ADS, Google Acadêmico) para saber se o local já foi estudado como análogo.
3. Refinar o relevo com imagens de alta resolução e visitas de campo.
`;
}
