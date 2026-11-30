// Notas de 1 a 5 são estimativas argumentadas da equipe, não avaliações oficiais da NASA.
export const CRITERIOS = [
  ['relevancia', 'Relevância científica', 10], ['aderencia', 'Aderência ao desafio', 12], ['originalidade', 'Originalidade', 10],
  ['viabilidade', 'Viabilidade técnica', 10], ['dados', 'Disponibilidade de dados', 10], ['implementacao', 'Facilidade de implementação', 8],
  ['demonstracao', 'Potencial de demonstração', 8], ['clareza', 'Clareza para avaliadores', 6], ['aplicabilidade', 'Aplicabilidade prática', 8],
  ['expansao', 'Possibilidade de expansão', 6], ['ux', 'Experiência do usuário', 4], ['descoberta', 'Potencial de descoberta', 8],
];

const n = (...v) => Object.fromEntries(CRITERIOS.map(([k], i) => [k, v[i]]));

export const SOLUCOES = [
  { id: 1, nome: 'Planetary Analog Explorer', icone: '🗺️', resumo: 'Plataforma web com mapa global, seleção Lua/Marte, filtros, comparação e relatórios.', diferencial: 'Porta de entrada visual para todo o tema.', risco: 'Pode virar só um catálogo de locais já conhecidos.', notas: n(4, 5, 3, 4, 4, 4, 5, 5, 4, 4, 5, 2) },
  { id: 2, nome: 'AI Planetary Analog Finder', icone: '🤖', resumo: 'Aprendizado de máquina não supervisionado (PCA, K-Means, Isolation Forest, vizinho mais próximo) para sugerir novos locais a partir de dados de satélite.', diferencial: 'Encontra candidatos pouco estudados e justifica cada sugestão.', risco: 'Excesso de confiança em modelos com poucos dados rotulados.', notas: n(5, 5, 5, 4, 4, 3, 4, 4, 4, 5, 4, 5), escolhida: true },
  { id: 3, nome: 'Moon and Mars Similarity Index', icone: '📊', resumo: 'Índice multidimensional com pesos configuráveis, dados ausentes tratados e incerteza explícita.', diferencial: 'Transparente: mostra o que aproxima e o que afasta cada local.', risco: 'Uma nota única pode esconder diferenças importantes.', notas: n(5, 5, 4, 5, 4, 5, 4, 5, 4, 4, 4, 3), escolhida: true },
  { id: 4, nome: 'Analog Discovery Brazil', icone: '🇧🇷', resumo: 'Investigação de possíveis análogos no Brasil: dunas, semiárido, crateras de impacto, basaltos, cavernas e lagoas salinas.', diferencial: 'Foco em regiões pouco exploradas, com dados abertos.', risco: 'Clima úmido e vegetação reduzem a semelhança em muitas áreas.', notas: n(4, 5, 5, 4, 4, 4, 4, 5, 4, 4, 4, 5), escolhida: true },
  { id: 5, nome: 'Lunar Base Terrain Simulator', icone: '🌕', resumo: 'Comparação de terrenos para operações de base lunar e trajetórias de rovers.', diferencial: 'Conecta o análogo ao planejamento de operações.', risco: 'Exige modelos de terreno de alta resolução e simulação 3D.', notas: n(4, 4, 4, 3, 3, 2, 5, 4, 4, 4, 4, 2) },
  { id: 6, nome: 'Mars Habitability Analog Explorer', icone: '🦠', resumo: 'Ambientes extremos (hiperáridos, salinos, frios) para estudar habitabilidade.', diferencial: 'Ponte com astrobiologia.', risco: 'Poucos dados abertos sobre extremófilos e bioassinaturas.', notas: n(5, 4, 4, 3, 2, 3, 3, 4, 3, 4, 3, 4) },
  { id: 7, nome: 'Planetary Lava Tube Explorer', icone: '🕳️', resumo: 'Cavernas e tubos de lava terrestres para ambientes subterrâneos.', diferencial: 'Tema de alto interesse para abrigos.', risco: 'Dados de superfície não confirmam cavidades; poucos tubos no Brasil.', notas: n(4, 4, 4, 2, 2, 2, 4, 4, 3, 3, 4, 3) },
  { id: 8, nome: 'Extreme Environment Mission Lab', icone: '🧪', resumo: 'Recomenda locais por tipo de teste (sensores, perfuração, poeira, mobilidade).', diferencial: 'Orientado à engenharia de missões.', risco: 'Critérios de cada teste dependem de especialistas.', notas: n(4, 4, 3, 4, 3, 4, 4, 4, 5, 4, 4, 2) },
  { id: 9, nome: 'Earth-to-Mars Geological Twin', icone: '🪨', resumo: 'Compara formações e processos geológicos com regiões específicas de Marte.', diferencial: 'Diferencia semelhança visual de processo geológico.', risco: 'Exige imagens HiRISE/CTX e interpretação especializada.', notas: n(5, 4, 4, 3, 3, 2, 4, 3, 3, 4, 3, 4) },
  { id: 10, nome: 'Planetary Analog Digital Atlas', icone: '📚', resumo: 'Atlas educativo com fichas, trilhas e comparações.', diferencial: 'Alto valor educacional e acessível.', risco: 'Baixo potencial de descoberta científica.', notas: n(3, 4, 2, 5, 4, 5, 4, 5, 3, 4, 5, 1) },
];

export function pontuacao(notas) {
  const soma = CRITERIOS.reduce((s, [, , p]) => s + p, 0);
  return CRITERIOS.reduce((s, [k, , p]) => s + p * (notas[k] ?? 0), 0) / soma;
}
