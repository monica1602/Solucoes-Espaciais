"""Modelo de similaridade + descoberta de candidatos (AI Planetary Analog Finder).

Lê dados/brutos/*.csv, dados/referencias.json e o catálogo; calcula:
  - Índice de Similaridade Planetária (mesma fórmula de js/motor.js) com pesos padrão;
  - PCA (2 componentes) para visualizar o espaço de variáveis;
  - K-Means para agrupar a grade do Nordeste em tipos de ambiente;
  - Isolation Forest para indicar células raras no contexto regional;
  - vizinho mais próximo entre células e análogos estabelecidos (semelhança a análogos conhecidos);
  - testes de consistência (controle negativo, análogos conhecidos).
Exporta tudo para js/dados.js (módulo ES usado pelo site) e dados/resultados/*.csv.

Uso:  python analise/modelo.py
"""
import json
import math
from pathlib import Path

import numpy as np
import pandas as pd
from sklearn.cluster import KMeans
from sklearn.decomposition import PCA
from sklearn.ensemble import IsolationForest
from sklearn.preprocessing import StandardScaler

from catalogo import GRADE, LOCAIS

RAIZ = Path(__file__).resolve().parent.parent
NUMERICAS = ["precip", "umidade", "amplitude", "temp_media", "ndvi", "declividade", "rugosidade"]
LOG = {"precip", "declividade", "rugosidade"}
K_CLUSTERS = 5


def carregar_referencias():
    return json.loads((RAIZ / "dados" / "referencias.json").read_text())


def _nulo(x):
    return x is None or (isinstance(x, float) and math.isnan(x))


def similaridade(v, x, r, compat):
    if _nulo(x) or r is None:
        return None
    t = v["tipo"]
    if t == "menor_melhor":
        return math.exp(-max(0.0, x - r) / v["tolerancia"])
    if t == "gaussiana":
        return math.exp(-0.5 * ((x - r) / v["tolerancia"]) ** 2)
    if t == "gaussiana_log":
        return math.exp(-0.5 * ((math.log1p(max(0.0, x)) - math.log1p(r)) / v["tolerancia"]) ** 2)
    if t == "razao":
        a, b = abs(x), abs(r)
        return 1.0 if a == 0 and b == 0 else min(a, b) / max(a, b)
    if t == "categorica":
        alvos = r if isinstance(r, list) else [r]
        return max(1.0 if a == x else compat.get(tuple(sorted((a, x))), 0.0) for a in alvos)
    if t == "conjunto":
        return sum(f in set(x) for f in r) / len(r) if r else None
    raise ValueError(t)


def pontuar(local, ref, pesos, variaveis, compat):
    soma_w = soma_ws = soma_wq = soma_total = 0.0
    for v in variaveis:
        w = pesos.get(v["chave"], 0)
        r = ref["valores"].get(v["chave"])
        if w <= 0 or r is None:
            continue
        soma_total += w
        s = similaridade(v, local.get(v["chave"]), r, compat)
        if s is None:
            continue
        soma_w += w
        soma_ws += w * s
        soma_wq += w * v["qualidade"]
    if not soma_w:
        return None, 0.0
    return 100 * soma_ws / soma_w, 100 * soma_wq / soma_total


def limpar(x):
    if isinstance(x, (np.floating, float)):
        return None if math.isnan(x) else round(float(x), 4)
    if isinstance(x, np.integer):
        return int(x)
    return x


def main():
    cfg = carregar_referencias()
    variaveis = cfg["variaveis"]
    compat = {tuple(sorted((a, b))): s for a, b, s in cfg["compatibilidade"]}
    pesos = cfg["objetivos"]["geral"]["pesos"]

    medidas = pd.read_csv(RAIZ / "dados" / "brutos" / "locais.csv").set_index("id")
    locais = []
    for loc in LOCAIS:
        m = medidas.loc[loc["id"]]
        locais.append({**loc, **{c: limpar(m[c]) for c in NUMERICAS + ["altitude"]}})

    grade = pd.read_csv(RAIZ / "dados" / "brutos" / "grade.csv")

    # ---------- espaço de variáveis padronizado ----------
    def matriz(df):
        X = df[NUMERICAS].astype(float).copy()
        for c in LOG:
            X[c] = np.log1p(X[c].clip(lower=0))
        return X

    df_loc = pd.DataFrame(locais)
    X_grade, X_loc = matriz(grade), matriz(df_loc)
    medianas = X_grade.median()
    X_grade_i, X_loc_i = X_grade.fillna(medianas), X_loc.fillna(medianas)
    escala = StandardScaler().fit(X_grade_i)
    Zg, Zl = escala.transform(X_grade_i), escala.transform(X_loc_i)

    pca = PCA(n_components=2, random_state=0).fit(Zg)
    Pg, Pl = pca.transform(Zg), pca.transform(Zl)

    km = KMeans(n_clusters=K_CLUSTERS, n_init=20, random_state=0).fit(Zg)
    iso = IsolationForest(n_estimators=300, contamination=0.05, random_state=0).fit(Zg)
    raridade = -iso.score_samples(Zg)  # maior = mais raro no Nordeste
    rar_norm = (raridade - raridade.min()) / (raridade.max() - raridade.min())
    anomalo = iso.predict(Zg) == -1

    estab = df_loc.index[df_loc.status == "estabelecido"].to_list()
    Ze = Zl[estab]
    dist = np.linalg.norm(Zg[:, None, :] - Ze[None, :, :], axis=2)
    viz = dist.argmin(axis=1)

    clusters = []
    for k in range(K_CLUSTERS):
        sel = grade[km.labels_ == k]
        clusters.append(dict(id=k, n=int(len(sel)), **{c: limpar(sel[c].median()) for c in NUMERICAS}))

    celulas = []
    for i, row in grade.iterrows():
        c = {"id": row["id"], "lat": row["lat"], "lon": row["lon"], **{k: limpar(row[k]) for k in NUMERICAS + ["altitude"]}}
        c.update(cluster=int(km.labels_[i]), raridade=round(float(rar_norm[i]), 3), anomalo=bool(anomalo[i]),
                 pca=[round(float(Pg[i, 0]), 3), round(float(Pg[i, 1]), 3)],
                 vizinho=locais[estab[viz[i]]]["id"], dist_vizinho=round(float(dist[i, viz[i]]), 3))
        celulas.append(c)
    for i, l in enumerate(locais):
        l["pca"] = [round(float(Pl[i, 0]), 3), round(float(Pl[i, 1]), 3)]

    # ---------- índice padrão e testes de consistência ----------
    indice = {}
    validacao = []
    for ref in cfg["referencias"]:
        notas = {l["id"]: pontuar(l, ref, pesos, variaveis, compat)[0] for l in locais}
        indice[ref["id"]] = {k: round(v, 6) for k, v in notas.items()}
        ordem = sorted(notas, key=notas.get, reverse=True)
        estab_corpo = [l["id"] for l in locais if l["status"] == "estabelecido" and ref["corpo"] in l["alvo"]]
        media = lambda ids: float(np.mean([notas[i] for i in ids]))
        brasil = [l["id"] for l in locais if l["pais"] == "Brasil" and l["status"] != "controle"]
        validacao.append(dict(referencia=ref["id"], posicao_controle=ordem.index("manaus") + 1, total=len(ordem),
                              media_estabelecidos=round(media(estab_corpo), 1), media_brasil=round(media(brasil), 1),
                              melhor_brasil=max(brasil, key=notas.get)))

    pd.DataFrame(validacao).to_csv(RAIZ / "dados" / "resultados" / "validacao.csv", index=False)
    pd.DataFrame(indice).round(2).to_csv(RAIZ / "dados" / "resultados" / "indice_pesos_padrao.csv", index_label="local")
    pd.DataFrame(celulas).drop(columns=["pca"]).to_csv(RAIZ / "dados" / "resultados" / "grade_ia.csv", index=False)

    ia = dict(pca_variancia=[round(float(x), 3) for x in pca.explained_variance_ratio_],
              pca_cargas={c: [round(float(pca.components_[0, j]), 3), round(float(pca.components_[1, j]), 3)] for j, c in enumerate(NUMERICAS)},
              clusters=clusters, n_anomalos=int(anomalo.sum()), variaveis=NUMERICAS)
    saida = {
        "META": dict(grade=GRADE, n_celulas=len(celulas), gerado_por="analise/modelo.py"),
        "CONFIG": cfg, "LOCAIS": locais, "CELULAS": celulas, "IA": ia,
        "INDICE_PADRAO": indice, "VALIDACAO": validacao,
    }
    js = "// Arquivo gerado por analise/modelo.py – não editar à mão.\n" + "".join(
        f"export const {k} = {json.dumps(v, ensure_ascii=False, separators=(',', ':'))};\n" for k, v in saida.items())
    (RAIZ / "js" / "dados.js").write_text(js)
    print(pd.DataFrame(validacao).to_string())
    print("variância PCA:", ia["pca_variancia"], "anômalos:", ia["n_anomalos"])


if __name__ == "__main__":
    (RAIZ / "dados" / "resultados").mkdir(parents=True, exist_ok=True)
    main()
