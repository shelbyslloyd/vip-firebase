import { db, collection, getDocs, addDoc, updateDoc, deleteDoc, doc, serverTimestamp } from '../firebase-client.js';
import { COLECCIONES } from './config-schema.js';
import { generarCodigoPre } from './utils-compliance.js';

const POSICIONES_PRE_BASE_DEPT = {
  'F&B / Bar / Restaurante': [
    'Bar Attendant Lounge', 'Bar Server', 'Bar Server (Female)', 'Bar Steward',
    'Bar Waiter', 'Bar Waitress', 'Bar Waitress / Barista', 'Barista', 'Bartender',
    'Beverage Server', 'Beverage Steward', 'Dining Room Service',
    'Dining Room Service / Jr Waiter', 'Dining Room / Quick Service', 'F&B Attendant',
    'Quick Service Attendant', 'Quick Service / Dining Room',
    'Quick Service / Galley Steward', 'Quick Services Attendant (Buffet)',
    'Restaurant Attendant', 'Restaurant Attendant / Galley Steward',
    'Restaurant Attendant / Utility', 'Restaurant Waiter', 'Room Services',
    'Server', "Server's / Waiter / Waitress", 'Snack Steward', 'Sommelier',
    'Utility Bar', 'Utility Restaurant', 'Waiter', 'Waiter / Asst Waiter',
    'Waiter / Dining Room Service'
  ],
  'Cocina / Pastelería': [
    'Assistant Bartender', 'Assistant Cook', 'Assistant Dining Room',
    'Assistant Storekeeper', 'Asst Bar Waiter', 'Asst Bartender',
    'Asst Bartender / Bar Waiter', 'Asst Cook', 'Asst Cook / Commis',
    'Asst Storekeeper', 'Asst Waiter', 'Chef', 'Chef de Partie', 'Commis',
    'Commis Chef', 'Commis Chef / Customer Service', 'Galley Sanitation',
    'Galley Steward', 'Galley Steward / Custodial Host',
    'Galley Steward / Utility Cleaner', 'Jr Asst Bar Waiter', 'Jr Asst Bar Waitress',
    'Pastry', 'Utility Cleaner', 'Utility Cleaner / Galley Steward', "Utility Store's"
  ],
  'Hotel / Housekeeping / Cabinas': [
    'Asst HK Manager', 'Custodial Host', 'Custodial Hostess',
    'Custodial Hostess / Pool Service', 'Custodial / Stateroom Hostess',
    'Housekeeping', 'Housekeeping / Custodial Host', 'Housekeeping Stewardess',
    'Laundry Attendant', 'Pool Deck Service Host', 'Pool Service Attendant',
    'Pool Service / Custodial Host', 'Stateroom Host',
    'Stateroom Service Attendant', 'Utility Hotel',
    'Utility Hotel / Galley Sanitation', 'Utility Hotel / Galley Steward',
    'Utility Hotel / Shop Attendant', 'Wardrobe Host'
  ],
  'Recepción / Guest Services / Oficina': [
    'Casino Host', 'Casino Hostess', 'Concierge / Shore Excursions Staff',
    'Customer Service', 'Guest Service', 'Guest Services', 'Help Desk Associate',
    'Help Desk Associate / Hospitality Operator', 'Hospitality Operator',
    'HR Services Coordinator', 'Reception', 'Shore Excursion Staff',
    'Telephone Operator'
  ],
  'Tiendas / Especialistas': [
    'Costa Shop Specialist', 'Photographer', 'Sales Person',
    'Salesperson / Sales Assistant', 'Shop Assistant', 'Shop Attendant',
    'Shop Attendant (Beauty)', 'Shop Attendant (Jewelry)',
    'Shop Attendant / Cashier', 'Shop Attendant / Storekeeper', 'Watch Specialist'
  ],
  'Animación / Entretenimiento / Salud': [
    '4 Seasons', 'Adult Animator', 'Adult Entertainer', 'Animator',
    'Cruise Activity', 'Cruise Staff / Adult Animator', 'Dancing Maestro',
    'Deck Land', 'Hairbraider', 'Kid Animator', 'Kids Animator',
    'QSA / Dining Room Service', 'QSA / Pool Service', 'Sport Activities',
    'Youth Staff', 'Assistant Nurse'
  ]
};

const MESES_ES = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'
];

export function initModulePre() {
  const nivel = { anio: '', mes: '', dia: '' };
  let borradorPendiente = null;

  const lang = () => (window.IdiomasMod?.getLang?.() === 'en' ? 'en' : 'es');
  const esc = (s) => (typeof window.escaparHtml_ === 'function'
    ? window.escaparHtml_(s)
    : String(s || '').replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m])));
  const escJs = (s) => (typeof window.escaparJs_ === 'function'
    ? window.escaparJs_(s)
    : String(s || '').replace(/\\/g, '\\\\').replace(/'/g, "\\'"));
  const toast = (msg) => window.mostrarToast?.(msg);

  function fechaPre(r) {
    const iso = String(r?.fechaIso || '').trim();
    const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (m) return { y: m[1], mo: m[2], d: m[3] };
    const disp = String(r?.fechaDisplay || '').trim();
    const m2 = disp.match(/^(\d{1,2})[\/-](\d{1,2})[\/-](\d{4})/);
    if (m2) return { y: m2[3], mo: m2[2].padStart(2, '0'), d: m2[1].padStart(2, '0') };
    return { y: 'Sin fecha', mo: '00', d: '00' };
  }

  function mesNombre(mo) {
    const meses = lang() === 'en'
      ? ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
      : MESES_ES;
    return meses[parseInt(mo, 10) - 1] || 'General';
  }

  function posicionOfrecida(r) {
    const fallback = lang() === 'en' ? 'TBD' : 'Por definir';
    return String(r?.posicionAsignada || r?.posicionAplicada || fallback).trim();
  }

  function normalizarSexo(v) {
    const u = String(v || '').trim().toUpperCase();
    const isEn = lang() === 'en';
    if (['F', 'FEMENINO', 'FEMALE'].includes(u)) return isEn ? 'Female' : 'Femenino';
    if (['M', 'MASCULINO', 'MALE'].includes(u)) return isEn ? 'Male' : 'Masculino';
    return String(v || '').trim();
  }

  function normalizarPosiciones(listaBackend) {
    const mapa = {};
    for (const [dept, posiciones] of Object.entries(POSICIONES_PRE_BASE_DEPT)) {
      for (const pos of posiciones) {
        const k = pos.trim().toLowerCase();
        if (!mapa[k]) mapa[k] = { posicion: pos, departamento: dept, estado: 'Activa', solicitadoPor: '', aprobadoPor: '' };
      }
    }

    const raw = Array.isArray(listaBackend)
      ? listaBackend
      : ['aprobadas', 'pendientes', 'items', 'lista', 'posiciones'].flatMap((k) => Array.isArray(listaBackend?.[k]) ? listaBackend[k] : []);

    for (const item of raw) {
      const pos = typeof item === 'string' ? item.trim() : String(item?.posicion || item?.nombre || item?.titulo || item?.cargo || '').trim();
      if (!pos) continue;
      const k = pos.toLowerCase();
      const prev = mapa[k] || { posicion: pos, departamento: '', estado: 'Activa', solicitadoPor: '', aprobadoPor: '' };
      mapa[k] = {
        posicion: pos,
        departamento: item?.departamento || item?.area || prev.departamento,
        estado: item?.estado || item?.estatus || prev.estado,
        solicitadoPor: item?.solicitadoPor || prev.solicitadoPor,
        aprobadoPor: item?.aprobadoPor || prev.aprobadoPor
      };
    }
    return Object.values(mapa);
  }

  function asegurarControlDept() {
    const inp = document.getElementById('prePosicionAsignada');
    if (!inp || document.getElementById('preFiltroDepartamento')) return;
    const grid = inp.closest('.form-grid');
    if (!grid?.parentNode) return;
    const isEn = lang() === 'en';
    const wrap = document.createElement('div');
    wrap.className = 'field';
    wrap.style.gridColumn = '1 / -1';
    wrap.innerHTML =
      `<label id="preFiltroDeptLbl" for="preFiltroDepartamento">${isEn ? 'Filter catalog by department (optional)' : 'Filtrar catálogo por departamento (opcional)'}</label>` +
      '<div style="display:flex;gap:8px;flex-wrap:wrap;">' +
        '<select id="preFiltroDepartamento" onchange="filtrarDatalistPosicionesPorDept()" style="flex:1;min-width:220px;padding:8px;border:1px solid var(--border-subtle);border-radius:8px;"></select>' +
        `<button type="button" id="preGuardarPosBtn" class="btn btn-outline" onclick="guardarNuevaPosicionPreDesdeModal('prePosicionAsignada')">${isEn ? '+ Save position to catalog' : '+ Guardar posición en catálogo'}</button>` +
      '</div>';
    grid.parentNode.insertBefore(wrap, grid.nextSibling);
  }

  function asegurarLabelDetalle(inputId, labelId) {
    const inp = document.getElementById(inputId);
    if (!inp?.parentNode) return null;
    let lbl = document.getElementById(labelId);
    if (!lbl) {
      lbl = document.createElement('small');
      lbl.id = labelId;
      lbl.style.cssText = 'display:block;margin-top:4px;font-size:11px;color:var(--muted);';
      inp.parentNode.appendChild(lbl);
    }
    return lbl;
  }

  window.poblarPosicionesPreEntrevista = (listaBackend) => {
    asegurarControlDept();
    const isEn = lang() === 'en';
    const items = normalizarPosiciones(listaBackend);
    window.POSICIONES_PRE_ITEMS = items;
    window.POSICIONES_PRE_MAP = Object.fromEntries(items.map((i) => [i.posicion.toLowerCase(), i]));

    const dl = document.getElementById('listaPosicionesPreDatalist');
    if (dl) {
      dl.innerHTML = items.map((i) => `<option value="${esc(i.posicion)}" label="${esc(i.departamento ? `${i.posicion} — ${i.departamento}` : i.posicion)}"></option>`).join('');
    }

    const selDept = document.getElementById('preFiltroDepartamento');
    if (selDept) {
      const prev = selDept.value;
      selDept.innerHTML = `<option value="">${isEn ? 'All departments' : 'Todos los departamentos'}</option>` +
        Object.keys(POSICIONES_PRE_BASE_DEPT).map((d) => `<option value="${esc(d)}">${esc(d)}</option>`).join('');
      if (prev) selDept.value = prev;
    }

    window.syncDetallePosicionPre_('prePosicionAsignada', 'preDetallePosicionAsignada');
    window.syncDetallePosicionPre_('prePosicionAplicada', 'preDetallePosicionAplicada');
  };

  window.filtrarDatalistPosicionesPorDept = () => {
    const dept = document.getElementById('preFiltroDepartamento')?.value || '';
    const items = (window.POSICIONES_PRE_ITEMS || normalizarPosiciones([])).filter((i) => !dept || i.departamento === dept);
    const dl = document.getElementById('listaPosicionesPreDatalist');
    if (dl) {
      dl.innerHTML = items.map((i) => `<option value="${esc(i.posicion)}" label="${esc(i.departamento ? `${i.posicion} — ${i.departamento}` : i.posicion)}"></option>`).join('');
    }
  };

  window.syncDetallePosicionPre_ = (inputId, labelId) => {
    const inp = document.getElementById(inputId);
    const lbl = asegurarLabelDetalle(inputId, labelId);
    if (!inp || !lbl) return;
    const isEn = lang() === 'en';
    const info = window.POSICIONES_PRE_MAP?.[inp.value.trim().toLowerCase()];
    if (!info) {
      lbl.textContent = inp.value.trim() ? (isEn ? 'New position (can be saved to catalog)' : 'Posición nueva (se puede guardar en el catálogo)') : '';
      return;
    }
    const partes = [info.departamento, info.estado && `${isEn ? 'Status: ' : 'Estado: '}${info.estado}`, info.solicitadoPor && `${isEn ? 'Requested: ' : 'Solicitado: '}${info.solicitadoPor}`, info.aprobadoPor && `${isEn ? 'Approved: ' : 'Aprobado: '}${info.aprobadoPor}`].filter(Boolean);
    lbl.textContent = partes.join(' · ');
  };

  window.guardarNuevaPosicionPreDesdeModal = async (inputId = 'prePosicionAsignada') => {
    const isEn = lang() === 'en';
    const posicion = document.getElementById(inputId)?.value.trim() || '';
    if (!posicion) return toast(isEn ? 'Enter the position name.' : 'Escribe el nombre de la posición.');
    const departamento = document.getElementById('preFiltroDepartamento')?.value || '';
    await addDoc(collection(db, COLECCIONES.posicionesPre), { posicion, departamento, estado: 'Activa', notas: 'Agregada desde Pre-entrevista' });
    const snap = await getDocs(collection(db, COLECCIONES.posicionesPre));
    const lista = snap.docs.map((d) => ({ idDoc: d.id, ...d.data() }));
    if (window.STATE) window.STATE.posicionesPre = lista;
    window.poblarPosicionesPreEntrevista(lista);
    toast(isEn ? 'Position added to catalog.' : 'Posición agregada al catálogo.');
  };

  window.normalizarCampoSexoEnVivo = (el) => { if (el) el.value = normalizarSexo(el.value); };
  window.sanitizarTelefonoPre = (el) => { if (el) el.value = String(el.value || '').replace(/\D+/g, '').slice(0, 10); };

  window.actualizarVistaPreviaCodigoPre = () => {
    const el = document.getElementById('preNumeroArchivo');
    if (!el) return;
    const f = document.getElementById('preFechaEntrevista')?.value || '';
    const n = document.getElementById('preNombre')?.value || '';
    const a = document.getElementById('preApellidos')?.value || '';
    el.value = f ? generarCodigoPre(n, a, f) : 'PRE+DDMMAA+Iniciales';
  };

  window.onCambioFechaPreEntrevista = () => {
    const isEn = lang() === 'en';
    const f = document.getElementById('preFechaEntrevista')?.value || '';
    window.actualizarVistaPreviaCodigoPre();
    const aviso = document.getElementById('preFechaDiaAviso');
    if (!aviso) return;
    const [y, m, d] = f.split('-').map(Number);
    const ok = !f || new Date(y, (m || 1) - 1, d || 1).getDay() === 3;
    aviso.textContent = ok ? (isEn ? 'Business day (Wednesday).' : 'Día hábil (Miércoles).') : (isEn ? 'Notice: not a Wednesday.' : 'Aviso: no es miércoles.');
  };

  window.abrirModalPreNuevo = () => {
    ['preFila', 'preNombre', 'preApellidos', 'preSexo', 'preFechaNac', 'preFechaEntrevista', 'preTelefono', 'preEmail', 'prePasaporte', 'prePosicionAplicada', 'prePosicionAsignada', 'preComentarios'].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.value = '';
    });
    const chk = document.getElementById('preCorreoPosicionEnviado');
    if (chk) chk.checked = false;
    const num = document.getElementById('preNumeroArchivo');
    if (num) num.value = 'PRE+DDMMAA+Iniciales';
    window.poblarPosicionesPreEntrevista(window.STATE?.posicionesPre || []);
    document.getElementById('modalPreBackdrop').style.display = 'flex';
  };

  window.abrirModalPreEditar = (ref) => {
    const r = (window.STATE?.preEntrevistas || []).find((x, i) => x.idDoc === ref || String(x.fila) === String(ref) || String(i) === String(ref));
    if (!r) return;
    const tbd = lang() === 'en' ? 'TBD' : 'Por definir';
    document.getElementById('preFila').value = r.idDoc || r.fila || '';
    document.getElementById('preNumeroArchivo').value = r.numeroArchivo || '';
    document.getElementById('preNombre').value = r.nombre || '';
    document.getElementById('preApellidos').value = r.apellidos || '';
    document.getElementById('preSexo').value = r.sexo || '';
    document.getElementById('preFechaNac').value = r.fechaNacIso || '';
    document.getElementById('preFechaEntrevista').value = r.fechaIso || '';
    document.getElementById('preTelefono').value = r.telefono || '';
    document.getElementById('preEmail').value = r.email || '';
    document.getElementById('prePasaporte').value = r.pasaporte || '';
    document.getElementById('prePosicionAplicada').value = r.posicionAplicada || '';
    document.getElementById('prePosicionAsignada').value = posicionOfrecida(r) === tbd ? '' : posicionOfrecida(r);
    document.getElementById('preComentarios').value = r.comentarios || '';
    document.getElementById('preCorreoPosicionEnviado').checked = Boolean(r.correoPosicionEnviado);
    window.poblarPosicionesPreEntrevista(window.STATE?.posicionesPre || []);
    document.getElementById('modalPreBackdrop').style.display = 'flex';
  };

  window.cerrarModalPre = () => { const m = document.getElementById('modalPreBackdrop'); if (m) m.style.display = 'none'; };

  window.prepararConfirmacionPre = () => {
    const isEn = lang() === 'en';
    borradorPendiente = {
      idDoc: document.getElementById('preFila').value.trim(),
      numeroArchivo: document.getElementById('preNumeroArchivo').value.trim(),
      nombre: document.getElementById('preNombre').value.trim(),
      apellidos: document.getElementById('preApellidos').value.trim(),
      sexo: normalizarSexo(document.getElementById('preSexo').value),
      fechaNacIso: document.getElementById('preFechaNac').value,
      fechaIso: document.getElementById('preFechaEntrevista').value,
      telefono: document.getElementById('preTelefono').value.trim(),
      email: document.getElementById('preEmail').value.trim(),
      pasaporte: document.getElementById('prePasaporte').value.trim(),
      posicionAplicada: document.getElementById('prePosicionAplicada').value.trim(),
      posicionAsignada: document.getElementById('prePosicionAsignada').value.trim(),
      comentarios: document.getElementById('preComentarios').value.trim(),
      correoPosicionEnviado: document.getElementById('preCorreoPosicionEnviado').checked
    };
    const res = document.getElementById('preResumenConfirmacion');
    if (res) {
      res.innerHTML =
        `<div><strong>${isEn ? 'Code:' : 'Código:'}</strong> ${esc(borradorPendiente.numeroArchivo)}</div>` +
        `<div><strong>${isEn ? 'Candidate:' : 'Candidato:'}</strong> ${esc(`${borradorPendiente.nombre} ${borradorPendiente.apellidos}`.trim())}</div>` +
        `<div><strong>${isEn ? 'Position:' : 'Posición:'}</strong> ${esc(posicionOfrecida(borradorPendiente))}</div>`;
    }
    document.getElementById('modalPreConfirmBackdrop').style.display = 'flex';
  };

  window.cerrarConfirmacionPre = () => { const m = document.getElementById('modalPreConfirmBackdrop'); if (m) m.style.display = 'none'; };

  window.confirmarYGuardarPreDefinitivo = async () => {
    if (!borradorPendiente) return;
    const payload = { ...borradorPendiente, ultimaSincronizacion: serverTimestamp() };
    if (payload.idDoc) {
      await updateDoc(doc(db, COLECCIONES.preEntrevista, payload.idDoc), payload);
    } else {
      await addDoc(collection(db, COLECCIONES.preEntrevista), payload);
    }
    borradorPendiente = null;
    window.cerrarConfirmacionPre();
    window.cerrarModalPre();
    toast(lang() === 'en' ? 'Saved.' : 'Guardado.');
    await window.cargarDatos?.(false);
  };

  window.eliminarCandidatoPre = async () => {
    const idDoc = document.getElementById('preFila').value.trim();
    if (!idDoc || !confirm(lang() === 'en' ? 'Archive?' : '¿Archivar?')) return;
    const snap = await getDocs(collection(db, COLECCIONES.preEntrevista));
    const target = snap.docs.find((d) => d.id === idDoc);
    if (target) {
      await addDoc(collection(db, COLECCIONES.preArchivados), { ...target.data(), fechaArchivado: serverTimestamp() });
      await deleteDoc(doc(db, COLECCIONES.preEntrevista, idDoc));
    }
    window.cerrarModalPre();
    await window.cargarDatos?.(true);
  };

  window.enviarAlertaOficinaPre = () => toast(lang() === 'en' ? 'Alert queued for office.' : 'Alerta registrada para oficina.');

  window.generarCodigosPreFaltantes = async () => {
    const snap = await getDocs(collection(db, COLECCIONES.preEntrevista));
    let creados = 0;
    for (const d of snap.docs) {
      const r = d.data();
      if (!r.numeroArchivo && (r.nombre || r.apellidos)) {
        await updateDoc(doc(db, COLECCIONES.preEntrevista, d.id), { numeroArchivo: generarCodigoPre(r.nombre, r.apellidos, r.fechaIso) });
        creados++;
      }
    }
    toast((lang() === 'en' ? 'Codes generated: ' : 'Códigos generados: ') + creados);
    await window.cargarDatos?.(false);
  };

  window.preIrNivel = (y, m, d) => { Object.assign(nivel, { anio: y || '', mes: m || '', dia: d || '' }); window.renderVistaPreEntrevista(); };
  window.limpiarFiltrosPreEntrevista = () => {
    const inp = document.getElementById('preFiltroTexto');
    if (inp) inp.value = '';
    Object.assign(nivel, { anio: '', mes: '', dia: '' });
    window.renderVistaPreEntrevista();
  };

  window.renderVistaPreEntrevista = () => {
    const cont = document.getElementById('preGruposContenedor');
    if (!cont) return;
    const isEn = lang() === 'en';
    const q = (document.getElementById('preFiltroTexto')?.value || '').toLowerCase().trim();
    const filtrados = (window.STATE?.preEntrevistas || []).filter((r) => !q || [r.numeroArchivo, r.nombre, r.apellidos, r.pasaporte, r.email, r.posicionAplicada, r.posicionAsignada, r.fechaDisplay, r.fechaIso].join(' ').toLowerCase().includes(q));
    if (!filtrados.length) {
      cont.innerHTML = `<p style="color:var(--muted);padding:10px;">${isEn ? 'No pre-interview records.' : 'Sin registros de pre entrevista.'}</p>`;
      return;
    }

    const arbol = {};
    for (const r of filtrados) {
      const f = fechaPre(r);
      ((arbol[f.y] ??= {})[f.mo] ??= {})[f.d] ??= [];
      arbol[f.y][f.mo][f.d].push(r);
    }

    const bar = [
      `<div class="pre-drill-bar"><button type="button" class="btn ${!nivel.anio ? 'btn-primary' : 'btn-outline'}" onclick="preIrNivel('','','')">${isEn ? 'Years' : 'Años'}</button>`,
      nivel.anio ? `<button type="button" class="btn ${nivel.anio && !nivel.mes ? 'btn-primary' : 'btn-outline'}" onclick="preIrNivel('${escJs(nivel.anio)}','','')">${esc(nivel.anio)}</button>` : '',
      nivel.anio && nivel.mes ? `<button type="button" class="btn ${nivel.mes && !nivel.dia ? 'btn-primary' : 'btn-outline'}" onclick="preIrNivel('${escJs(nivel.anio)}','${escJs(nivel.mes)}','')">${esc(mesNombre(nivel.mes))}</button>` : '',
      nivel.anio && nivel.mes && nivel.dia ? `<button type="button" class="btn btn-primary">${isEn ? 'Day ' : 'Día '}${esc(nivel.dia)}</button>` : '',
      '</div>'
    ].join('');

    if (!nivel.anio) {
      cont.innerHTML = bar + '<div class="pre-drill-grid">' + Object.keys(arbol).sort().map((y) => {
        const tot = Object.values(arbol[y]).reduce((a, m) => a + Object.values(m).reduce((b, d) => b + d.length, 0), 0);
        return `<div class="pre-drill-card" onclick="preIrNivel('${escJs(y)}','','')"><span class="pre-drill-kicker">${isEn ? 'Year' : 'Año'}</span><span class="pre-drill-main">${esc(y)}</span><span class="pre-drill-sub">${tot} ${isEn ? 'candidates' : 'candidatos'}</span></div>`;
      }).join('') + '</div>';
      return;
    }

    if (!nivel.mes) {
      cont.innerHTML = bar + '<div class="pre-drill-grid">' + Object.keys(arbol[nivel.anio]).sort().map((m) => {
        const tot = Object.values(arbol[nivel.anio][m]).reduce((b, d) => b + d.length, 0);
        return `<div class="pre-drill-card" onclick="preIrNivel('${escJs(nivel.anio)}','${escJs(m)}','')"><span class="pre-drill-kicker">${esc(nivel.anio)}</span><span class="pre-drill-main">${esc(mesNombre(m))}</span><span class="pre-drill-sub">${tot} ${isEn ? 'candidates' : 'candidatos'}</span></div>`;
      }).join('') + '</div>';
      return;
    }

    if (!nivel.dia) {
      cont.innerHTML = bar + '<div class="pre-drill-grid">' + Object.keys(arbol[nivel.anio][nivel.mes]).sort().map((d) => (
        `<div class="pre-drill-card" onclick="preIrNivel('${escJs(nivel.anio)}','${escJs(nivel.mes)}','${escJs(d)}')"><span class="pre-drill-kicker">${esc(`${mesNombre(nivel.mes)} ${nivel.anio}`)}</span><span class="pre-drill-main">${isEn ? 'Day ' : 'Día '}${esc(d)}</span><span class="pre-drill-sub">${arbol[nivel.anio][nivel.mes][d].length} ${isEn ? 'candidates' : 'candidatos'}</span></div>`
      )).join('') + '</div>';
      return;
    }

    cont.innerHTML = bar + '<div class="pre-cand-grid">' + (arbol[nivel.anio][nivel.mes][nivel.dia] || []).map((r, i) => {
      const ref = r.idDoc || r.fila || String(i);
      return `<div class="pre-cand-card" onclick="abrirModalPreEditar('${escJs(ref)}')"><div style="display:flex;justify-content:space-between;margin-bottom:6px;"><span class="pre-code-badge">${esc(r.numeroArchivo || (isEn ? 'No code' : 'Sin código'))}</span><span class="pre-date-badge">${esc(r.fechaDisplay || r.fechaIso || '')}</span></div><div style="font-size:14px;font-weight:800;">${esc([r.nombre, r.apellidos].join(' ').trim())}</div><div class="pre-pos-prioritaria">${isEn ? 'Offered: ' : 'Ofrecida: '}${esc(posicionOfrecida(r))}</div><div style="font-size:12px;color:#475569;">${isEn ? 'Phone: ' : 'Tel: '}${esc(r.telefono || '—')} • ${isEn ? 'Passport: ' : 'Pasaporte: '}${esc(r.pasaporte || '—')}</div></div>`;
    }).join('') + '</div>';
  };
}
