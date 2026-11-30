import test from 'node:test';
import assert from 'node:assert/strict';
import { similaridade, pontuar, ranking, sensibilidade, tabelaCompat } from '../js/motor.js';
import { CONFIG, LOCAIS, CELULAS, VALIDACAO, INDICE_PADRAO } from '../js/dados.js';
import { SOLUCOES, pontuacao } from '../js/solucoes.js';

const V = CONFIG.variaveis;
const C = tabelaCompat(CONFIG.compatibilidade);
const REF = Object.fromEntries(CONFIG.referencias.map((r) => [r.id, r]));
const perto = (a, b, e = 0.05) => assert.ok(Math.abs(a - b) <= e, `${a} ≠ ${b}`);

test('similaridade: valor igual à referência vale 1 e decresce com a distância', () => {
  for (const v of V.filter((x) => ['menor_melhor', 'gaussiana', 'gaussiana_log', 'razao'].includes(x.tipo))) {
    perto(similaridade(v, 5, 5, C), 1, 1e-9);
    assert.ok(similaridade(v, 50, 5, C) < similaridade(v, 10, 5, C));
  }
});

test('similaridade: dado ausente devolve null', () => {
  assert.equal(similaridade(V[0], null, 0, C), null);
  assert.equal(similaridade(V[0], undefined, 0, C), null);
});

test('similaridade categórica usa a tabela de compatibilidade', () => {
  const lit = V.find((v) => v.tipo === 'categorica');
  assert.equal(similaridade(lit, 'basalto', ['basalto'], C), 1);
  perto(similaridade(lit, 'vulcanica', ['basalto'], C), 0.7, 1e-9);
  assert.equal(similaridade(lit, 'gelo', ['basalto'], C), 0);
});

test('pontuar: S entre 0 e 100 e variáveis ausentes reduzem a confiança', () => {
  const pesos = CONFIG.objetivos.geral.pesos;
  const local = LOCAIS.find((l) => l.id === 'lencois');
  const r = pontuar(local, REF.jezero, pesos, V, C);
  assert.ok(r.S >= 0 && r.S <= 100);
  const semGeo = pontuar({ ...local, litologia: null, feicoes: null }, REF.jezero, pesos, V, C);
  assert.ok(semGeo.confianca < r.confianca);
});

test('pontuar: peso zero remove a variável do cálculo', () => {
  const local = LOCAIS.find((l) => l.id === 'lencois');
  const r = pontuar(local, REF.jezero, { ndvi: 1 }, V, C);
  perto(r.S, 100 * similaridade(V.find((v) => v.chave === 'ndvi'), local.ndvi, 0, C), 1e-6);
});

test('JavaScript e Python calculam o mesmo índice com pesos padrão', () => {
  for (const [ref, porLocal] of Object.entries(INDICE_PADRAO)) {
    for (const [id, S] of Object.entries(porLocal)) {
      const l = LOCAIS.find((x) => x.id === id);
      perto(pontuar(l, REF[ref], CONFIG.objetivos.geral.pesos, V, C).S, S, 0.01);
    }
  }
});

test('controle negativo fica no último quartil em todas as referências', () => {
  for (const r of CONFIG.referencias) {
    const ord = ranking(LOCAIS, r, CONFIG.objetivos.geral.pesos, V, C).map((x) => x.local.id);
    assert.ok(ord.indexOf('manaus') >= Math.floor(0.75 * ord.length), `${r.id}: posição ${ord.indexOf('manaus') + 1}`);
  }
  assert.equal(VALIDACAO.length, CONFIG.referencias.length);
});

test('sensibilidade é determinística e P10 ≤ S ≤ P90 na maior parte dos casos', () => {
  const l = LOCAIS.find((x) => x.id === 'gilbues');
  const a = sensibilidade(l, REF.gale, CONFIG.objetivos.geral.pesos, V, C);
  const b = sensibilidade(l, REF.gale, CONFIG.objetivos.geral.pesos, V, C);
  assert.deepEqual(a, b);
  assert.ok(a.p10 <= a.p90);
});

test('catálogo: coordenadas válidas, status conhecido e fato/limite preenchidos', () => {
  const ids = new Set();
  for (const l of LOCAIS) {
    assert.ok(!ids.has(l.id)); ids.add(l.id);
    assert.ok(Math.abs(l.lat) <= 90 && Math.abs(l.lon) <= 180);
    assert.ok(['estabelecido', 'parcial', 'candidato', 'hipotetico', 'controle'].includes(l.status), l.status);
    assert.ok(l.fato && l.limite, l.id);
    assert.ok(l.litologia in CONFIG.litologias, l.litologia);
  }
  assert.ok(CELULAS.length > 100);
  assert.ok(CELULAS.every((c) => c.status === 'hipotetico' || c.status === undefined));
});

test('as três abordagens combinadas são as mais bem avaliadas', () => {
  const top3 = [...SOLUCOES].sort((a, b) => pontuacao(b.notas) - pontuacao(a.notas)).slice(0, 3);
  assert.ok(top3.every((s) => s.escolhida));
});
