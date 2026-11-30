import { pontuar } from './motor.js';
import {
  CONFIG, LOCAIS, CELULAS, META, VARIAVEIS, COMPAT, REF_POR_ID, LOCAL_POR_ID, STATUS, CORES_STATUS,
  fmt, esc, lerEstado, gravarEstado, opcoesReferencia, corEscala, pesosDaUrl, codificarPesos, consulta,
} from './comum.js';

const estado = lerEstado();
const $ = (s) => document.querySelector(s);
const ref = () => REF_POR_ID[estado.ref];
let { pesos: pesosAtuais, personalizado } = pesosDaUrl(estado.obj);
const pesos = () => pesosAtuais;
const q = (extra) => consulta(estado, pesosAtuais, personalizado, extra);
const celulaInicial = new URLSearchParams(location.search).get('celula');
const retangulos = {};
const statusAtivos = new Set(Object.keys(STATUS));

const mapa = L.map('mapa', { worldCopyJump: true }).setView([-12, -48], 4);
const escuro = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}', {
  attribution: 'Mapa base &copy; Esri, HERE, Garmin, OpenStreetMap', maxZoom: 16,
}).addTo(mapa);
const satelite = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
  attribution: 'Imagens &copy; Esri, Maxar, Earthstar Geographics', maxZoom: 18,
});
L.control.layers({ 'Mapa escuro': escuro, 'Imagem de satélite': satelite }, {}, { position: 'topright' }).addTo(mapa);

const camadaGrade = L.layerGroup().addTo(mapa);
const camadaLocais = L.layerGroup().addTo(mapa);

const legenda = L.control({ position: 'bottomleft' });
legenda.onAdd = () => {
  const d = L.DomUtil.create('div', 'legenda');
  d.innerHTML = `${Object.entries(STATUS).map(([k, n]) => `<div><i style="background:${CORES_STATUS[k]}"></i>${n}</div>`).join('')}
    <div style="margin-top:.4rem">Índice S da grade</div><div class="escala"></div><div style="display:flex;justify-content:space-between"><span>0</span><span>50</span><span>100</span></div>`;
  return d;
};
legenda.addTo(mapa);
mapa.on('popupopen', () => { legenda.getContainer().style.visibility = 'hidden'; });
mapa.on('popupclose', () => { legenda.getContainer().style.visibility = ''; });

function popupLocal(l, r) {
  return `<h4>${esc(l.nome)}</h4><div>${esc(l.uf ? `${l.uf}, ` : '')}${esc(l.pais)} · <b style="color:${CORES_STATUS[l.status]}">${STATUS[l.status]}</b></div>
    <div style="margin:.3rem 0"><b>S = ${fmt(r.S)}</b> com ${esc(ref().nome)} · confiança ${fmt(r.confianca, 0)}%</div>
    <div><small>${esc(l.fato)}</small></div>
    ${l.hipotese ? `<div style="margin-top:.3rem"><small><b>Hipótese:</b> ${esc(l.hipotese)}</small></div>` : ''}
    <div style="margin-top:.3rem"><small><b>Limitação:</b> ${esc(l.limite)}</small></div>
    <div style="margin-top:.4rem"><a href="indice.html${q({ local: l.id })}">Abrir ficha no índice →</a></div>`;
}

function popupCelula(c, r) {
  const viz = LOCAL_POR_ID[c.vizinho];
  return `<h4>Célula ${esc(c.id)} <small>(${fmt(c.lat, 2)}°, ${fmt(c.lon, 2)}°)</small></h4>
    <div><b style="color:${CORES_STATUS.hipotetico}">Hipotético – não validado</b></div>
    <div style="margin:.3rem 0"><b>S = ${fmt(r.S)}</b> com ${esc(ref().nome)} · confiança ${fmt(r.confianca, 0)}%</div>
    <div><small>Chuva ${fmt(c.precip, 0)} mm/ano · NDVI ${fmt(c.ndvi, 2)} · declividade ${fmt(c.declividade)}° · rugosidade ${fmt(c.rugosidade)} m</small></div>
    <div><small>Análogo conhecido mais parecido (IA): <b>${esc(viz.nome)}</b> · raridade regional ${fmt(c.raridade * 100, 0)}%${c.anomalo ? ' (célula rara)' : ''}</small></div>
    <div><small>Geologia não avaliada: verificar no mapa do SGB/CPRM.</small></div>
    <div style="margin-top:.4rem"><a href="descoberta.html${q({ celula: c.id })}">Ver na descoberta →</a></div>`;
}

function desenhar() {
  gravarEstado({ ref: estado.ref, obj: estado.obj, local: null, w: personalizado ? codificarPesos(pesosAtuais) : null });
  camadaGrade.clearLayers();
  camadaLocais.clearLayers();
  const meio = META.grade.passo / 2;
  const notas = [];
  if ($('#ver-grade').checked) {
    for (const c of CELULAS) {
      const r = pontuar(c, ref(), pesos(), VARIAVEIS, COMPAT);
      if (r.S !== null) notas.push({ c, S: r.S });
      const cor = r.S === null ? '#4b5060' : corEscala(r.S / 100);
      const raro = $('#ver-raros').checked && c.anomalo;
      L.rectangle([[c.lat - meio, c.lon - meio], [c.lat + meio, c.lon + meio]], {
        color: raro ? '#c084fc' : cor, weight: raro ? 2 : 0.3, fillColor: cor, fillOpacity: 0.62,
      }).bindPopup(popupCelula(c, r)).addTo(camadaGrade);
      retangulos[c.id] = { c, camada: camadaGrade.getLayers().at(-1) };
    }
  }
  const visiveis = LOCAIS.filter((l) => statusAtivos.has(l.status));
  for (const l of visiveis) {
    const r = pontuar(l, ref(), pesos(), VARIAVEIS, COMPAT);
    const m = L.circleMarker([l.lat, l.lon], { radius: 6 + (r.S ?? 0) / 12, color: '#0d0f17', weight: 1.5, fillColor: CORES_STATUS[l.status], fillOpacity: 0.95 })
      .bindTooltip(`${l.nome} – S ${fmt(r.S, 0)}`).bindPopup(popupLocal(l, r)).addTo(camadaLocais);
    const el = m.getElement();
    el.setAttribute('tabindex', '0');
    el.setAttribute('role', 'button');
    el.setAttribute('aria-label', `${l.nome}, ${STATUS[l.status]}, índice ${fmt(r.S, 0)}`);
    el.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); m.openPopup(); } });
  }
  const top = notas.sort((a, b) => b.S - a.S).slice(0, 3);
  $('#resumo').innerHTML = `<b>${visiveis.length}</b> locais visíveis${$('#ver-grade').checked ? ` e <b>${notas.length}</b> células pontuadas na grade.<br>${top.length ? `Células com maior S para ${esc(ref().nome)}: ` : 'Nenhuma célula pode ser pontuada com os pesos atuais (sem dado nas variáveis com peso).'}${top.map((t) => `${fmt(t.c.lat, 1)}°, ${fmt(t.c.lon, 1)}° (S ${fmt(t.S, 0)})`).join('; ')}${top.length ? '.' : ''}` : '.'}<br><small>Células são hipóteses para investigação, não análogos confirmados.</small>`;
}

function controles() {
  document.querySelectorAll('[data-corpo]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.corpo === ref().corpo)));
  opcoesReferencia($('#ref'), ref().corpo, estado.ref);
  $('#obj').innerHTML = Object.entries(CONFIG.objetivos).map(([k, o]) => `<option value="${k}"${k === estado.obj ? ' selected' : ''}>${esc(o.nome)}${k === estado.obj && personalizado ? ' (pesos personalizados)' : ''}</option>`).join('');
}

$('#status').innerHTML = Object.entries(STATUS).filter(([k]) => k !== 'hipotetico').map(([k, n]) => `<label><input type="checkbox" value="${k}" checked> <span style="color:${CORES_STATUS[k]}">●</span> ${n}</label>`).join('');
$('#status').addEventListener('change', (e) => { e.target.checked ? statusAtivos.add(e.target.value) : statusAtivos.delete(e.target.value); desenhar(); });
document.querySelectorAll('[data-corpo]').forEach((b) => b.addEventListener('click', () => {
  if (ref().corpo === b.dataset.corpo) return;
  estado.ref = CONFIG.referencias.find((r) => r.corpo === b.dataset.corpo).id;
  controles(); desenhar();
}));
$('#ref').addEventListener('change', (e) => { estado.ref = e.target.value; desenhar(); });
$('#obj').addEventListener('change', (e) => { estado.obj = e.target.value; pesosAtuais = { ...CONFIG.objetivos[estado.obj].pesos }; personalizado = false; controles(); desenhar(); });
$('#ver-grade').addEventListener('change', desenhar);
$('#ver-raros').addEventListener('change', desenhar);
$('#ver-brasil').addEventListener('click', () => mapa.setView([-14, -50], 4));
$('#ver-mundo').addEventListener('click', () => mapa.setView([15, -40], 2));
$('#ver-nordeste').addEventListener('click', () => mapa.fitBounds([[META.grade.lat_min, META.grade.lon_min], [META.grade.lat_max, META.grade.lon_max]]));

controles();
desenhar();
if (retangulos[celulaInicial]) {
  const { c, camada } = retangulos[celulaInicial];
  mapa.setView([c.lat, c.lon], 7);
  camada.openPopup();
}
