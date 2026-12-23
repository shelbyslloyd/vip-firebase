import { guardarRegistroStcw } from './firestore-models.js';

const STCW_REPORTE_EMAIL = 'stcwpuertoplata@gmail.com';

export function initModuleStcw() {
  const filtro = { q: '', compania: '', pago: '' };
  let abonoCtx = null;

  const lang = () => (window.IdiomasMod?.getLang?.() === 'en' ? 'en' : 'es');
  const t = (key, fallback) => {
    const v = window.IdiomasMod?.t?.(key);
    return v && v !== key ? v : fallback;
  };
  const esc = (s) => (typeof window.escaparHtml_ === 'function'
    ? window.escaparHtml_(s)
    : String(s ?? '').replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m])));
  const escJs = (s) => (typeof window.escaparJs_ === 'function'
    ? window.escaparJs_(s)
    : String(s ?? '').replace(/\\/g, '\\\\').replace(/'/g, "\\'"));
  const toast = (msg) => window.mostrarToast?.(msg);

  const num = (v) => {
    const n = parseFloat(String(v ?? 0).replace(/[^0-9.-]/g, ''));
    return Number.isNaN(n) ? 0 : n;
  };
  const fmt = (n) => `$${num(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const totalTarifa = (comp, conc) => (String(comp || '').trim() === 'Costa' ? 1100 : (String(conc || '').trim() === 'Renovación' ? 500 : 850));
  const cursoCompleto = (r) => {
    const v = String(r?.estadoVirtual || '').toLowerCase();
    const p = String(r?.estadoPractica || '').toLowerCase();
    const vOk = v.includes('complet') || v === 'listo';
    const pOk = p.includes('complet') || p === 'listo';
    return vOk && pOk;
  };

  function registroPorRef(ref) {
    const lista = window.STATE?.stcwRegistros || [];
    return lista.find((x, i) => x.idDoc === ref || String(x.fila) === String(ref) || String(i) === String(ref)) || null;
  }

  function asegurarModales() {
    const isEn = lang() === 'en';
    if (!document.getElementById('stcwV19ModalBackdrop')) {
      const m = document.createElement('div');
      m.id = 'stcwV19ModalBackdrop';
      m.className = 'stcw19-backdrop';
      m.innerHTML =
        '<div class="stcw19-modal"><div class="modal-header"><div><h3 style="font-size:16px;font-weight:800;">' + esc(t('stcw_titulo', 'Registro STCW • Ibercoll S.A.S & STCW Puerto Plata')) + '</h3></div><button type="button" class="btn btn-outline" onclick="cerrarModalStcw()">' + esc(t('cerrar', 'Cerrar')) + '</button></div>' +
        '<input type="hidden" id="stcw19Fila"><div class="form-grid">' +
        '<div class="field"><label for="stcw19Matricula">' + esc(t('stcw_matricula', 'Matrícula')) + '</label><input id="stcw19Matricula"></div>' +
        '<div class="field"><label for="stcw19Nombre">' + esc(t('stcw_nombre', 'Nombre Completo')) + '</label><input id="stcw19Nombre"></div>' +
        '<div class="field"><label for="stcw19Pasaporte">' + esc(t('stcw_pasaporte', 'Pasaporte')) + '</label><input id="stcw19Pasaporte"></div>' +
        '<div class="field"><label for="stcw19Email">' + esc(t('stcw_correo', 'Correo')) + '</label><input type="email" id="stcw19Email"></div>' +
        '<div class="field"><label for="stcw19Compania">' + esc(t('stcw_compania', 'Compañía')) + '</label><select id="stcw19Compania" onchange="recalcularStcwForm()"><option value="Costa">Costa</option><option value="Otra Compañía">' + (isEn ? 'Other Company' : 'Otra Compañía') + '</option></select></div>' +
        '<div class="field"><label for="stcw19Concepto">' + esc(t('stcw_concepto', 'Concepto')) + '</label><select id="stcw19Concepto" onchange="recalcularStcwForm()"><option value="Cursos STCW">' + (isEn ? 'STCW Courses' : 'Cursos STCW') + '</option><option value="Renovación">' + (isEn ? 'Renewal' : 'Renovación') + '</option></select></div>' +
        '<div class="field"><label for="stcw19TotalDisplay">' + esc(t('stcw_total', 'Total USD')) + '</label><input id="stcw19TotalDisplay" disabled></div>' +
        '<div class="field"><label for="stcw19Pagado">' + esc(t('stcw_pagado', 'Pagado USD')) + '</label><input type="number" id="stcw19Pagado" min="0" step="0.01" oninput="recalcularStcwForm()"></div>' +
        '<div class="field"><label for="stcw19PendienteDisplay">' + esc(t('stcw_pendiente', 'Pendiente USD')) + '</label><input id="stcw19PendienteDisplay" disabled></div>' +
        '<div class="field"><label for="stcw19MetodoPago">' + esc(t('stcw_metodo', 'Método')) + '</label><select id="stcw19MetodoPago"><option value="Transferencia">' + (isEn ? 'Transfer' : 'Transferencia') + '</option><option value="Efectivo">' + (isEn ? 'Cash' : 'Efectivo') + '</option></select></div>' +
        '<div class="field"><label for="stcw19Referencia">' + esc(t('stcw_referencia', 'Referencia')) + '</label><input id="stcw19Referencia"></div>' +
        '<div class="field"><label for="stcw19EstadoPagoDisplay">' + esc(t('stcw_estado_pago', 'Estado Pago')) + '</label><input id="stcw19EstadoPagoDisplay" disabled></div>' +
        '<div class="field"><label for="stcw19Virtual">' + esc(t('stcw_virtual', 'Virtual')) + '</label><select id="stcw19Virtual"><option value="Pendiente">' + (isEn ? 'Pending' : 'Pendiente') + '</option><option value="Completa">' + (isEn ? 'Complete' : 'Completa') + '</option></select></div>' +
        '<div class="field"><label for="stcw19Practica">' + esc(t('stcw_practica', 'Práctica')) + '</label><select id="stcw19Practica"><option value="Pendiente">' + (isEn ? 'Pending' : 'Pendiente') + '</option><option value="Completa">' + (isEn ? 'Complete' : 'Completa') + '</option></select></div>' +
        '</div><div style="margin-top:16px;display:flex;justify-content:space-between;flex-wrap:wrap;gap:10px;"><label style="display:flex;align-items:center;gap:6px;font-size:12px;"><input type="checkbox" id="stcw19EnviarRecibo" checked> ' + esc(t('stcw_enviar_recibo', 'Enviar recibo')) + '</label><button type="button" class="btn btn-primary" onclick="guardarRegistroStcw()">' + esc(t('stcw_guardar', 'Guardar Registro STCW')) + '</button></div></div>';
      document.body.appendChild(m);
    }

    if (!document.getElementById('stcwV19AbonoBackdrop')) {
      const a = document.createElement('div');
      a.id = 'stcwV19AbonoBackdrop';
      a.className = 'stcw19-backdrop';
      a.innerHTML =
        '<div class="stcw19-modal stcw19-modal--sm"><div class="modal-header"><strong>' + esc(t('stcw_abono_titulo', 'Cobro rápido / Abono STCW')) + '</strong><button type="button" class="btn btn-outline" onclick="stcw19CerrarAbono()">' + esc(t('cerrar', 'Cerrar')) + '</button></div>' +
        '<div id="stcw19AbonoResumen" style="font-size:12px;margin-bottom:10px;"></div>' +
        '<div class="field" style="margin-bottom:10px;"><label for="stcw19AbonoMonto">' + esc(t('stcw_abono_monto', 'Monto (USD)')) + '</label><input type="number" id="stcw19AbonoMonto" min="0.01" step="0.01" oninput="stcw19PreviewAbono()"></div>' +
        '<div class="field" style="margin-bottom:10px;"><label for="stcw19AbonoMetodo">' + esc(t('stcw_metodo', 'Método')) + '</label><select id="stcw19AbonoMetodo"><option value="Transferencia">' + (isEn ? 'Transfer' : 'Transferencia') + '</option><option value="Efectivo">' + (isEn ? 'Cash' : 'Efectivo') + '</option></select></div>' +
        '<div class="field" style="margin-bottom:10px;"><label for="stcw19AbonoRef">' + esc(t('stcw_referencia', 'Referencia')) + '</label><input id="stcw19AbonoRef"></div>' +
        '<div id="stcw19AbonoPreview" style="font-size:12px;font-weight:700;margin-bottom:12px;"></div>' +
        '<button type="button" class="btn btn-success" onclick="stcw19GuardarAbono()">' + esc(t('stcw_abono_registrar', 'Registrar abono')) + '</button></div>';
      document.body.appendChild(a);
    }
  }

  function filasFiltradas() {
    return (window.STATE?.stcwRegistros || []).filter((r) => {
      if (filtro.compania && String(r.compania || '').toLowerCase() !== filtro.compania.toLowerCase()) return false;
      const d = Math.max(0, num(r.totalUsd) - num(r.montoPagado));
      if (filtro.pago && (d <= 0 ? 'completo' : 'pendiente') !== filtro.pago) return false;
      return !filtro.q || [r.matricula, r.nombre, r.pasaporte, r.compania, r.referencia].join(' ').toLowerCase().includes(filtro.q);
    });
  }

  function asegurarControles() {
    const view = document.getElementById('view-stcw');
    const wrap = view?.querySelector('.table-wrap');
    if (!view || !wrap) return;
    const isEn = lang() === 'en';

    if (!document.getElementById('stcw19Kpis')) {
      const k = document.createElement('div');
      k.id = 'stcw19Kpis';
      k.className = 'stcw19-kpis';
      view.insertBefore(k, wrap);
    }

    if (!document.getElementById('stcw19Bar')) {
      const b = document.createElement('div');
      b.id = 'stcw19Bar';
      b.className = 'stcw19-bar';
      b.innerHTML =
        `<input id="stcw19Buscar" placeholder="${isEn ? 'Search ID, name, passport...' : 'Buscar matrícula, nombre, pasaporte...'}">` +
        `<select id="stcw19FiltroComp"><option value="">${isEn ? 'All' : 'Todas'}</option><option value="Costa">Costa</option><option value="Otra Compañía">${isEn ? 'Other Company' : 'Otra Compañía'}</option></select>` +
        `<select id="stcw19FiltroPago"><option value="">${isEn ? 'All payments' : 'Todo pago'}</option><option value="completo">${esc(t('stcw_completo', 'Completo'))}</option><option value="pendiente">${esc(t('stcw_pendiente_estado', 'Pendiente'))}</option></select>` +
        `<button type="button" class="btn btn-dark" id="stcw19Csv">${esc(t('stcw_csv', 'CSV'))}</button>` +
        `<button type="button" class="btn btn-primary" id="stcw19Reporte">${esc(t('stcw_reporte', 'Enviar reporte'))}</button>`;
      view.insertBefore(b, wrap);

      document.getElementById('stcw19Buscar').oninput = (e) => { filtro.q = (e.target.value || '').toLowerCase().trim(); window.renderTablaStcw(); };
      document.getElementById('stcw19FiltroComp').onchange = (e) => { filtro.compania = e.target.value; window.renderTablaStcw(); };
      document.getElementById('stcw19FiltroPago').onchange = (e) => { filtro.pago = e.target.value; window.renderTablaStcw(); };

      document.getElementById('stcw19Csv').onclick = () => {
        const filas = filasFiltradas();
        const lines = ['Matricula,Nombre,Compania,Concepto,Total,Pagado,Pendiente,Estado'].concat(
          filas.map((r) => {
            const tot = num(r.totalUsd);
            const pag = num(r.montoPagado);
            const pen = Math.max(0, tot - pag);
            return [r.matricula, r.nombre, r.compania, r.concepto, tot.toFixed(2), pag.toFixed(2), pen.toFixed(2), pen <= 0 ? 'Completo' : 'Pendiente']
              .map((x) => `"${String(x ?? '').replace(/"/g, '""')}"`).join(',');
          })
        );
        const blob = new Blob([`\uFEFF${lines.join('\n')}`], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'stcw_reporte.csv';
        a.click();
        URL.revokeObjectURL(url);
      };

      document.getElementById('stcw19Reporte').onclick = () => {
        const filas = filasFiltradas();
        let rec = 0;
        let pen = 0;
        for (const r of filas) {
          const tot = num(r.totalUsd);
          const pag = num(r.montoPagado);
          rec += pag;
          pen += Math.max(0, tot - pag);
        }
        const sub = `${isEn ? 'STCW Report (' : 'Reporte STCW ('}${filas.length})`;
        const body = `${isEn ? 'Collected: ' : 'Recaudado: '}${fmt(rec)}${isEn ? ' | Balance: ' : ' | Pendiente: '}${fmt(pen)}`;
        window.open(`mailto:${STCW_REPORTE_EMAIL}?subject=${encodeURIComponent(sub)}&body=${encodeURIComponent(body)}`, '_blank');
      };
    }
  }

  window.recalcularStcwForm = () => {
    const tot = totalTarifa(document.getElementById('stcw19Compania')?.value, document.getElementById('stcw19Concepto')?.value);
    const pag = Math.max(0, num(document.getElementById('stcw19Pagado')?.value));
    const pen = Math.max(0, tot - pag);
    document.getElementById('stcw19TotalDisplay').value = fmt(tot);
    document.getElementById('stcw19PendienteDisplay').value = fmt(pen);
    document.getElementById('stcw19EstadoPagoDisplay').value = pen <= 0 ? t('stcw_completo', 'Completo') : t('stcw_pendiente_estado', 'Pendiente');
  };

  window.abrirModalStcwNuevo = () => {
    asegurarModales();
    for (const id of ['stcw19Fila', 'stcw19Matricula', 'stcw19Nombre', 'stcw19Pasaporte', 'stcw19Email', 'stcw19Referencia']) {
      document.getElementById(id).value = '';
    }
    document.getElementById('stcw19Compania').value = 'Costa';
    document.getElementById('stcw19Concepto').value = 'Cursos STCW';
    document.getElementById('stcw19Pagado').value = '0';
    document.getElementById('stcw19MetodoPago').value = 'Transferencia';
    document.getElementById('stcw19Virtual').value = 'Pendiente';
    document.getElementById('stcw19Practica').value = 'Pendiente';
    document.getElementById('stcw19EnviarRecibo').checked = true;
    window.recalcularStcwForm();
    document.getElementById('stcwV19ModalBackdrop').style.display = 'flex';
  };

  window.abrirModalStcwEditar = (ref) => {
    asegurarModales();
    const r = registroPorRef(ref);
    if (!r) return;
    document.getElementById('stcw19Fila').value = r.idDoc || r.fila || '';
    document.getElementById('stcw19Matricula').value = r.matricula || '';
    document.getElementById('stcw19Nombre').value = r.nombre || '';
    document.getElementById('stcw19Pasaporte').value = r.pasaporte || '';
    document.getElementById('stcw19Email').value = r.email || '';
    document.getElementById('stcw19Compania').value = r.compania || 'Costa';
    document.getElementById('stcw19Concepto').value = r.concepto || 'Cursos STCW';
    document.getElementById('stcw19Pagado').value = num(r.montoPagado);
    document.getElementById('stcw19MetodoPago').value = r.metodoPago || 'Transferencia';
    document.getElementById('stcw19Referencia').value = r.referencia || '';
    document.getElementById('stcw19Virtual').value = r.estadoVirtual || 'Pendiente';
    document.getElementById('stcw19Practica').value = r.estadoPractica || 'Pendiente';
    window.recalcularStcwForm();
    document.getElementById('stcwV19ModalBackdrop').style.display = 'flex';
  };

  window.cerrarModalStcw = () => {
    const m = document.getElementById('stcwV19ModalBackdrop');
    if (m) m.style.display = 'none';
  };

  window.guardarRegistroStcw = async () => {
    const comp = document.getElementById('stcw19Compania').value;
    const conc = document.getElementById('stcw19Concepto').value;
    const tot = totalTarifa(comp, conc);
    const pag = Math.max(0, num(document.getElementById('stcw19Pagado').value));
    const payload = {
      idDoc: document.getElementById('stcw19Fila').value.trim() || undefined,
      matricula: document.getElementById('stcw19Matricula').value.trim(),
      nombre: document.getElementById('stcw19Nombre').value.trim(),
      pasaporte: document.getElementById('stcw19Pasaporte').value.trim(),
      email: document.getElementById('stcw19Email').value.trim(),
      compania: comp,
      concepto: conc,
      totalUsd: tot,
      montoPagado: pag,
      montoPendiente: Math.max(0, tot - pag),
      metodoPago: document.getElementById('stcw19MetodoPago').value,
      referencia: document.getElementById('stcw19Referencia').value.trim(),
      estadoVirtual: document.getElementById('stcw19Virtual').value,
      estadoPractica: document.getElementById('stcw19Practica').value
    };
    await guardarRegistroStcw(payload, window.CREDENCIAL_ACTUAL || 'abierto');
    window.cerrarModalStcw();
    toast(lang() === 'en' ? 'Saved.' : 'Guardado.');
    await window.cargarDatos?.(true);
  };

  window.stcw19AbrirAbono = (ref) => {
    asegurarModales();
    const r = registroPorRef(ref);
    if (!r) return;
    abonoCtx = r;
    const pen = Math.max(0, num(r.totalUsd) - num(r.montoPagado));
    const lblPen = lang() === 'en' ? 'Balance' : 'Pendiente';
    document.getElementById('stcw19AbonoResumen').innerHTML = `<strong>${esc(r.nombre)}</strong> • ${lblPen}: <strong>${fmt(pen)}</strong>`;
    document.getElementById('stcw19AbonoMonto').value = pen > 0 ? pen.toFixed(2) : '';
    document.getElementById('stcw19AbonoRef').value = '';
    window.stcw19PreviewAbono();
    document.getElementById('stcwV19AbonoBackdrop').style.display = 'flex';
  };

  window.stcw19CerrarAbono = () => {
    const m = document.getElementById('stcwV19AbonoBackdrop');
    if (m) m.style.display = 'none';
    abonoCtx = null;
  };

  window.stcw19PreviewAbono = () => {
    if (!abonoCtx) return;
    const np = num(abonoCtx.montoPagado) + Math.max(0, num(document.getElementById('stcw19AbonoMonto').value));
    const nd = Math.max(0, num(abonoCtx.totalUsd) - np);
    const isEn = lang() === 'en';
    document.getElementById('stcw19AbonoPreview').textContent = `${isEn ? 'New paid: ' : 'Nuevo pagado: '}${fmt(np)}${isEn ? ' • Balance: ' : ' • Pendiente: '}${fmt(nd)}`;
  };

  window.stcw19GuardarAbono = async () => {
    const isEn = lang() === 'en';
    if (!abonoCtx) return;
    const ab = num(document.getElementById('stcw19AbonoMonto').value);
    if (ab <= 0) return toast(isEn ? 'Invalid amount.' : 'Monto inválido.');
    const np = num(abonoCtx.montoPagado) + ab;
    await guardarRegistroStcw({
      ...abonoCtx,
      montoPagado: np,
      montoPendiente: Math.max(0, num(abonoCtx.totalUsd) - np),
      metodoPago: document.getElementById('stcw19AbonoMetodo').value,
      referencia: document.getElementById('stcw19AbonoRef').value.trim()
    }, window.CREDENCIAL_ACTUAL || 'abierto');
    window.stcw19CerrarAbono();
    toast(isEn ? 'Payment recorded.' : 'Abono registrado.');
    await window.cargarDatos?.(true);
  };

  window.renderTablaStcw = () => {
    asegurarModales();
    asegurarControles();
    const kpis = document.getElementById('stcw19Kpis');
    const tbody = document.getElementById('tbodyStcw');
    if (!kpis || !tbody) return;

    const todos = window.STATE?.stcwRegistros || [];
    const fil = filasFiltradas();
    let rec = 0;
    let pen = 0;
    let comp = 0;
    let pc = 0;

    for (const r of todos) {
      const tot = num(r.totalUsd);
      const pag = num(r.montoPagado);
      const d = Math.max(0, tot - pag);
      rec += pag;
      pen += d;
      if (d <= 0) comp++;
      if (!cursoCompleto(r)) pc++;
    }

    kpis.innerHTML =
      `<div class="stcw19-kpi"><div class="stcw19-kpi-lbl">${esc(t('stcw_recaudado', 'Recaudado'))}</div><div class="stcw19-kpi-val">${fmt(rec)}</div></div>` +
      `<div class="stcw19-kpi"><div class="stcw19-kpi-lbl">${esc(t('stcw_pendiente_estado', 'Pendiente'))}</div><div class="stcw19-kpi-val">${fmt(pen)}</div></div>` +
      `<div class="stcw19-kpi"><div class="stcw19-kpi-lbl">${esc(t('stcw_completos', 'Completos'))}</div><div class="stcw19-kpi-val">${comp} / ${todos.length}</div></div>` +
      `<div class="stcw19-kpi"><div class="stcw19-kpi-lbl">${esc(t('stcw_pend_cursos', 'Pend. Cursos'))}</div><div class="stcw19-kpi-val">${pc}</div></div>`;

    tbody.innerHTML = fil.map((r, i) => {
      const tot = num(r.totalUsd);
      const pag = num(r.montoPagado);
      const d = Math.max(0, tot - pag);
      const ref = escJs(r.idDoc || r.fila || String(i));
      return `<tr><td><strong>${esc(r.matricula)}</strong></td><td>${esc(r.nombre)}</td><td>${esc(r.pasaporte)}</td><td>${esc(r.compania)}</td><td>${esc(r.concepto)}</td><td>${fmt(tot)}</td><td>${fmt(pag)}</td><td><strong>${fmt(d)}</strong></td><td>${esc(r.metodoPago)}</td><td>${esc(d <= 0 ? t('stcw_completo', 'Completo') : t('stcw_pendiente_estado', 'Pendiente'))}</td><td>V:${esc(r.estadoVirtual)} / P:${esc(r.estadoPractica)}</td><td><div class="stcw19-actions"><button type="button" class="btn btn-outline" onclick="abrirModalStcwEditar('${ref}')">${esc(t('editar', 'Editar'))}</button>${d > 0 ? `<button type="button" class="btn btn-success" onclick="stcw19AbrirAbono('${ref}')">${esc(t('stcw_abonar', 'Abonar'))}</button>` : ''}</div></td></tr>`;
    }).join('');
  };
}
