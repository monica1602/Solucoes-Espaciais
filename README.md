# AnalogBR – Análogos da Lua e de Marte no Brasil

Protótipo para o desafio **“Identifique locais na Terra análogos a bases lunares permanentes e a Marte”** (NASA Space Apps Challenge). Combina três abordagens em um site estático:

| Abordagem | Página | O que faz |
|---|---|---|
| AI Planetary Analog Finder | `descoberta.html` | PCA, K-Means, Isolation Forest e vizinho mais próximo sobre 325 células do Nordeste |
| Moon and Mars Similarity Index | `indice.html` | Índice 0–100 explicável, pesos por objetivo, confiança, sensibilidade P10–P90 e relatório |
| Analog Discovery Brazil | `mapa.html` | Mapa com 18 locais brasileiros, 11 análogos internacionais e controle negativo |

Também há `solucoes.html` (10 soluções e matriz de avaliação), `metodo.html` (dados, fórmulas, limitações) e `apresentacao.html` (roteiro do pitch).

> As pontuações são uma proposta metodológica da equipe, não um índice validado nem resultado oficial da NASA. Células da grade são hipóteses, não análogos confirmados.

## Dados (abertos)

- **NASA POWER** – climatologia 2001–2020: temperatura, amplitude térmica, precipitação, umidade.
- **MODIS MOD13Q1** (ORNL DAAC) – NDVI (cobertura vegetal).
- **SRTM 30 m** (OpenTopoData) – altitude, declividade e rugosidade.
- Litologia e feições: classificação qualitativa da equipe, a verificar no SGB/CPRM, USGS e literatura.

## Como rodar

```bash
# site (qualquer servidor estático)
python3 -m http.server 8000   # abrir http://localhost:8000

# regenerar os dados (opcional)
pip install pandas numpy scikit-learn requests
python3 analise/coletar.py    # consulta as APIs (com cache em dados/cache/)
python3 analise/modelo.py     # gera js/dados.js e dados/resultados/*.csv

# testes
npm test                      # Node 18+
```

## Publicar no GitHub Pages

Settings → Pages → Source: “Deploy from a branch” → Branch `main`, pasta `/ (root)` → Save.
