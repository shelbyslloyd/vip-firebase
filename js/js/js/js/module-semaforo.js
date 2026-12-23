import { normalizarCompliance } from './utils-compliance.js';

export function initModuleSemaforo() {
  const esc = (s) => (typeof window.escaparHtml_ === 'function'
    ? window.escaparHtml_(s)
    : String(s ?? '').replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m])));

  const escJs = (s) => (typeof window.escaparJs_ === 'function'
    ? window.escaparJs_(s)
    : String(s ?? '').replace(/\\/g, '\\\\').replace(/'/g, "\\'"));

  function parseFecha(val) {
    if (!val) return null;
    if (typeof val === 'object' && typeof val.toDate === 'function') {
      const d = val.toDate();
      return Number.isNaN(d.getTime()) ? null : d;
    }
    const s = String(val).trim();
    const m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (m) return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
    const m2 = s.match(/^(\d{1,2})[\/-](\d{1,2})[\/-](\d{4})/);
    return m2 ? new Date(Number(m2[3]), Number(m2[2]) - 1, Number(m2[1])) : null;
  }

  function diasLaborables(a, b) {
    if (!a || !b) return null;
    const cur = new Date(a.getFullYear(), a.getMonth(), a.getDate());
    const end = new Date(b.getFullYear(), b.getMonth(), b.getDate());
    const sgn = end >= cur ? 1 : -1;
    let d = 0;
    while (sgn > 0 ? cur < end : cur > end) {
      cur.setDate(cur.getDate() + sgn);
      if (cur.getDay() !== 0 && cur.getDay() !== 6) d += sgn;
    }
    return d;
  }

  function diasCalendario(a, b) {
    return Math.round(
      (Date.UTC(b.getFullYear(), b.getMonth(), b.getDate()) - Date.UTC(a.getFullYear(), a.getMonth(), a.getDate())) / 86400000
    );
  }

  function obtenerPct(c) {
    const pctStr = normalizarCompliance(c?.compliance, c || {});
    const n = parseFloat(String(pctStr).replace('%', ''));
    return Number.isNaN(n) ? 0 : n;
  }

  function eval20(c) {
    if (String(c?.estatus || '').toLowerCase().trim() !== 'pre embark') return { aplica: false };
    const f = parseFecha(c?.fechaEmbIso || c?.fechaEmbDisplay || '');
    if (!f) return { aplica: true, enVentana: false };
    const dl = diasLaborables(new Date(), f);
    const pct = obtenerPct(c);
    return { aplica: true, enVentana: dl !== null && dl >= 0 && dl <= 20, diasLab: dl, completo: pct >= 100 };
  }

  const origSombreado = window.sombreadoFila_;
  window.sombreadoFila_ = (c) => {
    const ev = eval20(c);
    if (ev.aplica) {
      if (!ev.enVentana) return '#ffffff';
      return ev.completo ? '#dcfce7' : (ev.diasLab <= 5 ? '#fee2e2' : '#fef9c3');
    }
    return origSombreado ? origSombreado(c) : '#ffffff';
  };

  function render21() {
    const tbody = document.getElementById('tbodyReportePreEmbark');
    const kpis = document.getElementById('reporteKpisBox');
    const box = document.getElementById('reportePantallaBox');
    if (!tbody || !box) return;

    const hoy = new Date();
    const candidatos = window.STATE?.candidatos || [];
    const items = candidatos
      .map((c, idx) => {
        const f = parseFecha(c?.fechaEmbIso || c?.fechaEmbDisplay || '');
        if (!f) return null;
        const dc = diasCalendario(hoy, f);
        if (dc < 0 || dc > 21) return null;
        return { cand: c, idx, dc, dl: diasLaborables(hoy, f) };
      })
      .filter(Boolean)
      .sort((a, b) => a.dc - b.dc);

    box.style.display = 'block';
    if (kpis) kpis.innerHTML = `<div class="kpi-box">Próximos 21 días: <strong>${items.length}</strong></div>`;

    tbody.innerHTML = items.length
      ? items.map((x) => {
          const c = x.cand;
          const ref = escJs(c.idDoc || c.fila || String(x.idx));
          return `<tr class="cand-row" onclick="seleccionarCompania('Costa Crociere',document.getElementById('nav-comp-Costa Crociere'));setTimeout(function(){abrirModal('${ref}');},120)">` +
            `<td><strong>${esc(c.id || '—')}</strong></td>` +
            `<td><strong>${esc(c.nombre || '')}</strong></td>` +
            `<td>${esc(c.posicion || '—')}</td>` +
            `<td>${esc(c.estatus || '—')}</td>` +
            `<td>${esc(c.barco || '—')}</td>` +
            `<td>${esc(c.fechaEmbDisplay || c.fechaEmbIso || '—')}</td>` +
            `<td>${x.dc}d (${x.dl} lab.)</td></tr>`;
        }).join('')
      : '<tr><td colspan="7" style="color:#475569;padding:12px;">No hay candidatos en los próximos 21 días.</td></tr>';
  }

  const origReporte = window.renderReportePantalla;
  window.renderReportePantalla = (rep) => {
    if (origReporte) origReporte(rep);
    render21();
  };

  window.renderReportePreEmbark21 = render21;
}
