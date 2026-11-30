"""Coleta de dados reais para os locais do catálogo e para a grade de descoberta.

Fontes (acesso aberto, sem autenticação):
  - NASA POWER (climatologia 2001-2020, MERRA-2/CERES): T2M, T2M_RANGE, PRECTOTCORR, RH2M
  - SRTM 30 m (NASA/NGA) via OpenTopoData (ASTER GDEM acima de 60° de latitude)
  - MODIS MOD13Q1 NDVI 250 m (NASA) via ORNL DAAC MODIS Web Service

Uso:  python analise/coletar.py            (gera dados/brutos/locais.csv e dados/brutos/grade.csv)
As respostas ficam em dados/cache/ para que a coleta possa ser repetida sem nova consulta.
"""
import hashlib
import json
import math
import time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np
import pandas as pd
import requests

from catalogo import GRADE, LOCAIS

RAIZ = Path(__file__).resolve().parent.parent
CACHE = RAIZ / "dados" / "cache"
BRUTOS = RAIZ / "dados" / "brutos"
POWER_PARAMS = ["T2M", "T2M_RANGE", "PRECTOTCORR", "RH2M"]
NDVI_DATAS = ["A2023097", "A2023273"]  # composições de 16 dias: abril e outubro de 2023 (locais)
NDVI_GRADE = ["A2023273"]  # grade: só a estação seca do Nordeste (outubro de 2023)
PATCH_N, PATCH_PASSO_M = 5, 250.0


def _get_json(url, params=None, headers=None, tentativas=4, pausa=0.0):
    chave = hashlib.sha1((url + json.dumps(params, sort_keys=True)).encode()).hexdigest()
    arq = CACHE / f"{chave}.json"
    if arq.exists():
        return json.loads(arq.read_text())
    for i in range(tentativas):
        try:
            r = requests.get(url, params=params, headers=headers, timeout=120)
            if r.status_code == 200:
                dados = r.json()
                arq.write_text(json.dumps(dados))
                if pausa:
                    time.sleep(pausa)
                return dados
            if r.status_code in (400, 404):
                return None
        except requests.RequestException:
            pass
        time.sleep(3 * (i + 1))
    return None


# ---------------- NASA POWER ----------------
def power_ponto(lat, lon):
    d = _get_json("https://power.larc.nasa.gov/api/temporal/climatology/point",
                  dict(parameters=",".join(POWER_PARAMS), community="AG", latitude=lat, longitude=lon, format="JSON"))
    p = d["properties"]["parameter"]
    return dict(temp_media=p["T2M"]["ANN"], amplitude=p["T2M_RANGE"]["ANN"],
                precip=round(p["PRECTOTCORR"]["ANN"] * 365.25, 1), umidade=p["RH2M"]["ANN"])


def power_regional(lat_min, lat_max, lon_min, lon_max):
    """Retorna DataFrame (lat, lon, parâmetros) no grid nativo do POWER."""
    tabela = {}
    for par in POWER_PARAMS:
        d = _get_json("https://power.larc.nasa.gov/api/temporal/climatology/regional",
                      {"parameters": par, "community": "AG", "latitude-min": lat_min, "latitude-max": lat_max,
                       "longitude-min": lon_min, "longitude-max": lon_max, "format": "JSON"})
        for f in d["features"]:
            lon, lat = f["geometry"]["coordinates"][:2]
            tabela.setdefault((round(lat, 4), round(lon, 4)), {})[par] = f["properties"]["parameter"][par]["ANN"]
    linhas = [dict(lat=k[0], lon=k[1], temp_media=v["T2M"], amplitude=v["T2M_RANGE"],
                   precip=round(v["PRECTOTCORR"] * 365.25, 1), umidade=v["RH2M"]) for k, v in tabela.items()]
    return pd.DataFrame(linhas)


# ---------------- Relevo (SRTM) ----------------
def pontos_patch(lat, lon):
    dlat = PATCH_PASSO_M / 111_320.0
    dlon = PATCH_PASSO_M / (111_320.0 * math.cos(math.radians(lat)))
    meio = PATCH_N // 2
    return [(lat + (i - meio) * dlat, lon + (j - meio) * dlon) for i in range(PATCH_N) for j in range(PATCH_N)]


def elevacoes(pontos):
    """Consulta OpenTopoData em lotes de 100 pontos; usa ASTER acima de 60°."""
    saida = [None] * len(pontos)
    grupos = {"srtm30m": [], "aster30m": []}
    for i, (la, lo) in enumerate(pontos):
        grupos["srtm30m" if abs(la) < 59.9 else "aster30m"].append(i)
    for ds, idx in grupos.items():
        for k in range(0, len(idx), 100):
            lote = idx[k:k + 100]
            locs = "|".join(f"{pontos[i][0]:.6f},{pontos[i][1]:.6f}" for i in lote)
            d = _get_json(f"https://api.opentopodata.org/v1/{ds}", dict(locations=locs), pausa=1.1)
            if not d or d.get("status") != "OK":
                continue
            for i, res in zip(lote, d["results"]):
                saida[i] = res["elevation"]
    return saida


def relevo(elev):
    z = np.array([np.nan if e is None else e for e in elev], dtype=float).reshape(PATCH_N, PATCH_N)
    if np.isnan(z).sum() > 5:
        return dict(altitude=None, declividade=None, rugosidade=None)
    gy, gx = np.gradient(z, PATCH_PASSO_M)
    decl = np.degrees(np.arctan(np.hypot(gx, gy)))
    return dict(altitude=round(float(np.nanmedian(z)), 1),
                declividade=round(float(np.nanmedian(decl)), 2),
                rugosidade=round(float(np.nanstd(z)), 2))


# ---------------- NDVI (MODIS) ----------------
def ndvi(lat, lon, datas=NDVI_DATAS):
    valores = []
    for data in datas:
        d = _get_json("https://modis.ornl.gov/rst/api/v1/MOD13Q1/subset",
                      dict(latitude=round(lat, 4), longitude=round(lon, 4), band="250m_16_days_NDVI",
                           startDate=data, endDate=data, kmAboveBelow=1, kmLeftRight=1),
                      headers={"Accept": "application/json"})
        if not d:
            continue
        for s in d.get("subset", []):
            valores += [v * 0.0001 for v in s["data"] if v > -2000]
    return round(float(np.mean(valores)), 3) if valores else None


def coletar_locais():
    pontos = [p for loc in LOCAIS for p in pontos_patch(loc["lat"], loc["lon"])]
    elev = elevacoes(pontos)
    with ThreadPoolExecutor(6) as ex:
        ndvis = list(ex.map(lambda l: ndvi(l["lat"], l["lon"]), LOCAIS))
    linhas = []
    for k, loc in enumerate(LOCAIS):
        linha = dict(id=loc["id"], lat=loc["lat"], lon=loc["lon"], **power_ponto(loc["lat"], loc["lon"]))
        linha.update(relevo(elev[k * PATCH_N ** 2:(k + 1) * PATCH_N ** 2]))
        linha["ndvi"] = ndvis[k]
        linhas.append(linha)
    df = pd.DataFrame(linhas)
    df.to_csv(BRUTOS / "locais.csv", index=False)
    return df


def coletar_grade():
    g = GRADE
    lats = np.arange(g["lat_min"] + g["passo"] / 2, g["lat_max"], g["passo"])
    lons = np.arange(g["lon_min"] + g["passo"] / 2, g["lon_max"], g["passo"])
    celulas = [(round(float(a), 3), round(float(o), 3)) for a in lats for o in lons]
    clima = pd.concat([power_regional(g["lat_min"], g["lat_max"], g["lon_min"], -40.0),
                       power_regional(g["lat_min"], g["lat_max"], -40.0, g["lon_max"])]).drop_duplicates(["lat", "lon"])
    # altitude do centro para descartar o oceano
    centro = elevacoes(celulas)
    terra = [c for c, e in zip(celulas, centro) if e is not None and e > 0]
    print(f"células em terra: {len(terra)} de {len(celulas)}")
    elev = elevacoes([p for c in terra for p in pontos_patch(*c)])
    with ThreadPoolExecutor(10) as ex:
        ndvis = list(ex.map(lambda c: ndvi(*c, datas=NDVI_GRADE), terra))
    cl = clima[["lat", "lon"]].to_numpy()
    linhas = []
    for k, (la, lo) in enumerate(terra):
        j = int(np.argmin((cl[:, 0] - la) ** 2 + (cl[:, 1] - lo) ** 2))
        c = clima.iloc[j]
        linha = dict(id=f"g{k:03d}", lat=la, lon=lo, temp_media=c.temp_media, amplitude=c.amplitude,
                     precip=c.precip, umidade=c.umidade)
        linha.update(relevo(elev[k * PATCH_N ** 2:(k + 1) * PATCH_N ** 2]))
        linha["ndvi"] = ndvis[k]
        linhas.append(linha)
    df = pd.DataFrame(linhas)
    df.to_csv(BRUTOS / "grade.csv", index=False)
    return df


if __name__ == "__main__":
    CACHE.mkdir(parents=True, exist_ok=True)
    BRUTOS.mkdir(parents=True, exist_ok=True)
    coletar_locais()
    coletar_grade()
