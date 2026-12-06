# AnalogBR – Análogos da Lua e de Marte no Brasil

**Site publicado:** https://monica1602.github.io/Solucoes-Espaciais/

**Apresentação em slides:** [PDF](slides/AnalogBR-apresentacao.pdf) · [PowerPoint](slides/AnalogBR-apresentacao.pptx) – 16 slides com telas reais do site.

**Vídeo narrado:** [AnalogBR-video.mp4](slides/AnalogBR-video.mp4) – 2 min 8 s mostrando o site em uso.

Protótipo para o desafio **“Identifique locais na Terra análogos a bases lunares permanentes e a Marte”** (NASA Space Apps Challenge). O AnalogBR combina três abordagens em um único site estático:

| Abordagem | Página | Pergunta que responde |
|---|---|---|
| **Analog Discovery Brazil** | [`mapa.html`](mapa.html) | Onde estão os possíveis análogos brasileiros e como se comparam aos internacionais? |
| **Moon and Mars Similarity Index** | [`indice.html`](indice.html) | Quão parecido é um local com uma referência da Lua ou de Marte, e por quê? |
| **AI Planetary Analog Finder** | [`descoberta.html`](descoberta.html) | Quais regiões pouco estudadas do Nordeste merecem ser investigadas? |

> **Aviso.** As pontuações são uma proposta metodológica da equipe, não um índice validado nem um resultado oficial da NASA. Células da grade são **hipóteses para investigação**, não análogos confirmados. Nenhum lugar da Terra reproduz a Lua ou Marte por inteiro, e semelhança visual não prova que os processos geológicos sejam os mesmos.

## Sumário

- [Páginas do site](#páginas-do-site)
- [Locais e referências](#locais-e-referências)
- [Dados](#dados)
- [Método](#método)
- [Como rodar](#como-rodar)
- [Regenerar os dados](#regenerar-os-dados)
- [Testes](#testes)
- [Estrutura do repositório](#estrutura-do-repositório)
- [Links e parâmetros de URL](#links-e-parâmetros-de-url)
- [Publicação](#publicação)
- [Limitações e próximos passos](#limitações-e-próximos-passos)

## Páginas do site

| Página | Conteúdo |
|---|---|
| `index.html` | Visão geral, indicadores (325 células, 18 locais brasileiros, 11 análogos internacionais, 8 referências) e atalhos para exemplos prontos |
| `mapa.html` | Mapa Leaflet com locais por status (candidato, parcial, estabelecido, controle), grade do Nordeste colorida pelo índice, destaque de células raras, mapa base escuro ou satélite e popups com links para o índice e a descoberta |
| `indice.html` | Escolha de corpo (Lua ou Marte), referência e objetivo; pesos ajustáveis de 0 a 5; ranking; ficha com nota geral, nota por dimensão, contribuição de cada variável, dados ausentes, confiança e faixa P10–P90; comparação de até 3 locais em radar; exportação do relatório em Markdown e impressão em PDF |
| `descoberta.html` | Ranking de células candidatas com filtros de NDVI, raridade e quantidade; análogo conhecido mais parecido, grupo K-Means e locais dentro da célula; gráfico PCA, cargas, grupos, testes de consistência e exportação em CSV |
| `solucoes.html` | As 10 soluções avaliadas e a matriz com 12 critérios ponderados que levou à combinação escolhida |
| `metodo.html` | Fontes de dados, fórmulas, tipos de similaridade, técnicas de IA, limitações, validação e arquitetura |
| `apresentacao.html` | Roteiro de um pitch de 5 minutos e respostas para perguntas difíceis |

Toda a interface está em português do Brasil e funciona em telas de celular.

## Locais e referências

**Brasil (18 locais).** Lençóis Maranhenses (MA), Gilbués (PI), Seridó (RN), Cabaceiras e Lajedo de Pai Mateus (PB), Raso da Catarina (BA), Serra da Capivara (PI), Sete Cidades (PI), Monólitos de Quixadá (CE), Dunas do Jalapão (TO), Domo de Vargeão (SC), Cerro do Jarau (RS), Domo de Araguainha (MT/GO), Serra da Cangalha (TO), Cânions de Aparados da Serra (RS/SC), Fernando de Noronha (PE), lagoas salinas da Nhecolândia (MS), Cavernas do Peruaçu (MG) e Vale da Lua (GO).

- **Parcial:** as quatro estruturas de impacto (Vargeão, Jarau, Araguainha e Cangalha), que já aparecem na literatura como análogas em algum aspecto.
- **Candidato:** os demais locais brasileiros, que ainda não foram validados como análogos.

**Análogos internacionais estabelecidos (11).** Atacama, Mars Desert Research Station (Utah), Cratera Haughton, Vales Secos de McMurdo, Rio Tinto, Meteor Crater, Black Point, Mauna Kea, Lanzarote, Lava Beds e Askja. Servem de comparação: um bom índice deve dar notas altas a eles.

**Controle negativo.** Floresta Amazônica (Reserva ZF-2, Manaus): úmida, vegetada e sem rocha exposta. Deve ficar no fim do ranking.

**Referências planetárias (8).**

| Marte | Lua |
|---|---|
| Cratera Jezero (Perseverance) | Mare Tranquillitatis (Apollo 11) |
| Cratera Gale e Monte Sharp (Curiosity) | Planaltos lunares (Apollo 16) |
| Meridiani Planum (Opportunity) | Polo Sul lunar (região Artemis) |
| Planícies vulcânicas de Tharsis | Marius Hills (possíveis tubos de lava) |

**Objetivos (5)**, cada um com pesos padrão próprios: visão geral, mobilidade robótica, geologia e mineralogia, teste de instrumentos em ambiente extremo, e habitabilidade e astrobiologia.

## Dados

Todos os dados numéricos vêm de fontes abertas e sem autenticação:

| Variável | Fonte | Dimensão |
|---|---|---|
| Precipitação anual, umidade relativa, temperatura média e amplitude térmica diária | [NASA POWER](https://power.larc.nasa.gov/) (`PRECTOTCORR`, `RH2M`, `T2M`, `T2M_RANGE`), climatologia 2001–2020 | Ambiente e clima |
| Cobertura vegetal (NDVI) | MODIS MOD13Q1, 250 m, via [ORNL DAAC](https://modis.ornl.gov/data/modis_webservice.html); abril e outubro de 2023 nos locais e outubro de 2023 (estação seca) na grade | Superfície exposta |
| Declividade mediana e rugosidade (desvio-padrão da altitude em 1 km²) | SRTM 30 m via [OpenTopoData](https://www.opentopodata.org/); ASTER GDEM acima de 60° de latitude | Relevo e mobilidade |
| Litologia principal e feições geológicas | Classificação qualitativa da equipe, a verificar no SGB/CPRM, USGS e literatura | Geologia |

- **Grade de descoberta:** Nordeste, latitudes −11° a −2°, longitudes −46° a −35°, passo de 0,5°. Das 396 células, 325 ficam em terra e entram na análise. As células não têm litologia nem feições, então a geologia delas não é avaliada.
- **Perfis de Marte e da Lua:** valores de referência simplificados, em [`dados/referencias.json`](dados/referencias.json), a conferir com MOLA, HiRISE e CRISM (Marte) e LOLA e LROC (Lua).

## Método

### Índice de Similaridade Planetária

```math
S = 100 \times \frac{\sum_i w_i \, s_i}{\sum_i w_i}
```

- $`s_i \in [0, 1]`$ é a similaridade da variável $`i`$ com a referência, e $`w_i \in \{0, \dots, 5\}`$ é o peso definido pelo objetivo ou pelo usuário.
- Variáveis sem dado no local saem da soma e **reduzem a confiança**; variáveis sem valor na referência não se aplicam.
- A nota de cada dimensão usa a mesma fórmula, só com as variáveis daquela dimensão.
- **Sensibilidade:** cada peso é multiplicado por um fator entre 0,5 e 1,5 (sorteio determinístico, semente fixa) e o site mostra o intervalo P10–P90 das notas resultantes.

| Tipo | Usado em | Fórmula de $`s`$ |
|---|---|---|
| `menor_melhor` | precipitação, umidade, NDVI | $`e^{-\max(0,\,x - r)/t}`$: só penaliza valores acima da referência |
| `gaussiana` | temperatura, declividade | $`e^{-\frac{1}{2}((x - r)/t)^2}`$ |
| `gaussiana_log` | rugosidade | gaussiana sobre $`\ln(1 + x)`$ |
| `razao` | amplitude térmica | $`\min(x, r) / \max(x, r)`$ |
| `categorica` | litologia | 1 se igual; senão, o valor da tabela de compatibilidade |
| `conjunto` | feições | fração das feições da referência presentes no local |

$`x`$ é o valor do local, $`r`$ o da referência e $`t`$ a tolerância da variável.

### Descoberta com IA ([`analise/modelo.py`](analise/modelo.py))

1. **Padronização:** as variáveis numéricas passam por `StandardScaler`; precipitação, declividade e rugosidade usam escala logarítmica, e valores ausentes recebem a mediana da grade.
2. **PCA** com 2 componentes, para visualizar as células e os locais no mesmo plano.
3. **K-Means** com 5 grupos, para separar tipos de ambiente no Nordeste.
4. **Isolation Forest** (300 árvores, contaminação de 5%), para indicar células raras no contexto regional.
5. **Vizinho mais próximo:** para cada célula, o análogo internacional estabelecido mais parecido no espaço padronizado.

### Validação

- O índice calculado em JavaScript (site) e em Python (pipeline) é igual dentro da tolerância dos testes.
- O controle negativo fica entre a 25ª e a 30ª posição de 30 locais nas 8 referências.
- Os resultados ficam em [`dados/resultados/validacao.csv`](dados/resultados/validacao.csv) e na página de descoberta.

## Como rodar

O site não tem etapa de build. Basta um servidor estático na raiz do repositório:

```bash
python3 -m http.server 8000
# abra http://localhost:8000
```

Abrir os arquivos direto pelo `file://` não funciona, porque o navegador bloqueia módulos ES fora de um servidor. Leaflet 1.9.4 e Plotly 2.35.2 são carregados por CDN, então é preciso internet.

## Regenerar os dados

Só é necessário se o catálogo, as referências ou o modelo mudarem.

```bash
pip install pandas numpy scikit-learn requests
python3 analise/coletar.py   # consulta as APIs e gera dados/brutos/locais.csv e grade.csv
python3 analise/modelo.py    # gera js/dados.js e dados/resultados/*.csv
```

- As respostas das APIs ficam em `dados/cache/` (ignorado pelo git), então uma segunda execução não repete as consultas. A primeira coleta da grade leva vários minutos.
- **Não edite `js/dados.js` à mão:** ele é sobrescrito por `analise/modelo.py`.
- A API regional do NASA POWER aceita só um parâmetro por requisição; `coletar.py` já faz uma consulta por variável.

## Testes

```bash
npm test   # Node 18 ou mais recente; sem dependências
```

São 10 testes em [`tests/motor.test.mjs`](tests/motor.test.mjs): similaridade e dados ausentes, compatibilidade categórica, faixa e confiança do índice, peso zero, igualdade entre JavaScript e Python, posição do controle negativo, sensibilidade determinística, consistência do catálogo e resultado da matriz de soluções.

## Estrutura do repositório

```text
├── index.html, mapa.html, indice.html, descoberta.html
├── solucoes.html, metodo.html, apresentacao.html
├── css/estilo.css             estilos (tema escuro, responsivo)
├── js/
│   ├── dados.js               GERADO por analise/modelo.py
│   ├── motor.js               índice, sensibilidade, ranking e relatório
│   ├── comum.js               estado da URL, formatação e utilitários
│   ├── layout.js              cabeçalho e rodapé
│   ├── solucoes.js            10 soluções e 12 critérios
│   └── pagina-*.js            lógica de cada página
├── analise/
│   ├── catalogo.py            locais, status, litologia, feições e grade
│   ├── coletar.py             coleta NASA POWER, MODIS e SRTM (com cache)
│   └── modelo.py              índice, PCA, K-Means, Isolation Forest e exportação
├── dados/
│   ├── referencias.json       perfis de Marte e da Lua, variáveis, pesos e compatibilidades
│   ├── brutos/                locais.csv e grade.csv coletados
│   └── resultados/            grade_ia.csv, indice_pesos_padrao.csv e validacao.csv
├── slides/                    apresentação do site em PDF e PowerPoint e vídeo narrado
├── tests/motor.test.mjs
└── package.json               script npm test
```

## Links e parâmetros de URL

As páginas guardam o estado na URL, então qualquer configuração pode ser compartilhada:

| Parâmetro | Exemplo | Efeito |
|---|---|---|
| `ref` | `ref=jezero` | Referência planetária |
| `obj` | `obj=mobilidade` | Objetivo e seus pesos padrão |
| `local` | `local=lencois` | Local aberto na ficha do índice |
| `celula` | `celula=g155` | Célula destacada na descoberta ou aberta no mapa |
| `w` | `w=3,2,1,1,0,2,2,4,4` | Pesos personalizados, na ordem: precipitação, umidade, amplitude, temperatura, NDVI, declividade, rugosidade, litologia, feições |

Exemplo: [Lençóis Maranhenses vs. Jezero, mobilidade robótica](https://monica1602.github.io/Solucoes-Espaciais/indice.html?ref=jezero&obj=mobilidade&local=lencois).

## Publicação

O site é publicado pelo GitHub Pages a partir da branch `main`, pasta `/ (root)` (Settings → Pages → Deploy from a branch). Cada merge na `main` atualiza o site automaticamente.

## Limitações e próximos passos

- Litologia, feições e perfis planetários são classificações qualitativas e precisam de revisão por especialistas.
- O clima é uma média de 2001–2020 em resolução de cerca de 0,5°; não capta microclimas.
- O NDVI da grade usa uma única data (outubro de 2023).
- Estar fora de uma base de dados não prova que um local seja inédito ou pouco estudado.
- **Próximos passos:** incluir mapas geológicos do SGB/CPRM, mineralogia por sensoriamento remoto (por exemplo, ASTER ou EMIT), expandir a grade para outras regiões do Brasil e validar os candidatos com pesquisadores e trabalho de campo.
