import { db, collection, getDocs, addDoc, updateDoc, deleteDoc, doc, serverTimestamp } from '../firebase-client.js';
import { COLECCIONES } from './config-schema.js';

const PERMISOS_ROL = {
  admin: { areas: ['general', 'costa', 'stcw', 'pre', 'targets', 'logs'], editarCosta: true, borrarCosta: true, correosCosta: true, editarStcw: true, editarPre: true, editarTargets: true, borrarTargets: true, configSistema: true },
  coordinador: { areas: ['general', 'costa', 'stcw', 'pre', 'targets'], editarCosta: true, borrarCosta: false, correosCosta: true, editarStcw: false, editarPre: true, editarTargets: true, borrarTargets: false, configSistema: false },
  depuracion: { areas: ['general', 'costa', 'pre', 'targets'], editarCosta: false, borrarCosta: false, correosCosta: false, editarStcw: false, editarPre: true, editarTargets: false, borrarTargets: false, configSistema: false },
  stcw: { areas: ['general', 'costa', 'stcw', 'targets'], editarCosta: false, borrarCosta: false, correosCosta: false, editarStcw: true, editarPre: false, editarTargets: false, borrarTargets: false, configSistema: false },
  lectura: { areas: ['general', 'costa', 'stcw', 'pre', 'targets'], editarCosta: false, borrarCosta: false, correosCosta: false, editarStcw: false, editarPre: false, editarTargets: false, borrarTargets: false, configSistema: false }
};

const NAVIERAS = [
  'Todas', 'Costa Crociere', 'Disney Cruise Line', 'Apollo Group',
  'Virgin Voyages', 'Marella Cruises', 'Oceania Cruises',
  'Royal Caribbean', 'MSC Cruises', 'Otras'
];

const PRINCIPALES = [
  'Costa Crociere', 'Disney Cruise Line', 'Apollo Group',
  'Virgin Voyages', 'Marella Cruises', 'Oceania Cruises',
  'Royal Caribbean', 'MSC Cruises'
];

export function initModuleRolesMetas() {
  let notifTab = 'todas';
  const notifLeidas = {};
  const metasFiltro = { naviera: 'Todas', q: '', periodo: '' };

  const esc = (s) => (typeof window.escaparHtml_ === 'function'
    ? window.escaparHtml_(s)
    : String(s ?? '').replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m])));
  const escJs = (s) => (typeof window.escaparJs_ === 'function'
    ? window.escaparJs_(s)
    : String(s ?? '').replace(/\\/g, '\\\\').replace(/'/g, "\\'"));
  const toast = (msg) => window.mostrarToast?.(msg);

  function perms() {
    const rol = String(window.USUARIO_ACTUAL?.rol || 'admin').toLowerCase().trim();
    const clave = rol === 'administrador' ? 'admin' : rol;
    return PERMISOS_ROL[clave] || PERMISOS_ROL.lectura;
  }

  function puede(area) {
    return perms().areas.includes(area);
  }

  function aplicar() {
    const p = perms();
    const mapa = {
      'nav-comp-General': 'general',
      'nav-comp-Costa Crociere': 'costa',
      'nav-stcw': 'stcw',
      'nav-preentrevista': 'pre',
      'nav-targets': 'targets',
      'nav-logs': 'logs'
    };
    for (const [id, area] of Object.entries(mapa)) {
      const el = document.getElementById(id);
      if (el) el.style.display = puede(area) ? 'inline-flex' : 'none';
    }
    const setDisp = (id, show) => {
      const el = document.getElementById(id);
      if (el) el.style.display = show;
    };
    if (document.getElementById('btnNuevoCand') && !p.editarCosta) setDisp('btnNuevoCand', 'none');
    setDisp('btnEliminarCandidato', p.borrarCosta ? 'inline-flex' : 'none');
    setDisp('bloqueCorreoModal', p.correosCosta ? 'block' : 'none');
    if (document.getElementById('btnNuevoStcw') && !p.editarStcw) setDisp('btnNuevoStcw', 'none');
    if (document.getElementById('btnPreAgregarCandidato') && !p.editarPre) setDisp('btnPreAgregarCandidato', 'none');
    setDisp('btnEmailState', p.configSistema ? 'inline-flex' : 'none');
  }

  const origPermisos = window.aplicarPermisosPorRol;
  window.aplicarPermisosPorRol = () => {
    origPermisos?.();
    aplicar();
  };

  function asegurarNotifBtn() {
    const acc = document.querySelector('.header-account');
    if (!acc || document.getElementById('btnNotificaciones')) return;
    const w = document.createElement('div');
    w.className = 'notif-wrap';
    w.innerHTML = '<button type="button" class="header-btn" id="btnNotificaciones" onclick="notifTogglePanel()">Avisos <span class="notif-badge" id="notifBadgeCount">0</span></button>';
    acc.insertBefore(w, document.getElementById('btnSync') || null);
  }

  function notifList() {
    const out = [];
    if (puede('costa')) {
      for (const [idx, c] of (window.STATE?.candidatos || []).entries()) {
        if (String(c.estatus || '').toLowerCase().trim() === 'pre embark') {
          const ref = c.idDoc || c.fila || String(idx);
          out.push({
            id: `c_${ref}`,
            area: 'costa',
            tag: 'Costa',
            msg: `${c.nombre || ''} en Pre embark`,
            fn: () => {
              window.seleccionarCompania?.('Costa Crociere', document.getElementById('nav-comp-Costa Crociere'));
              setTimeout(() => window.abrirModal?.(ref), 120);
            }
          });
        }
      }
    }
    if (puede('stcw')) {
      for (const [idx, r] of (window.STATE?.stcwRegistros || []).entries()) {
        const d = Math.max(0, (parseFloat(r.totalUsd) || 0) - (parseFloat(r.montoPagado) || 0));
        if (d > 0) {
          const ref = r.idDoc || r.fila || String(idx);
          out.push({
            id: `s_${ref}`,
            area: 'stcw',
            tag: 'STCW',
            msg: `${r.nombre || ''} pendiente $${d.toFixed(2)}`,
            fn: () => {
              window.cambiarVista?.('stcw', document.getElementById('nav-stcw'));
              setTimeout(() => window.abrirModalStcwEditar?.(ref), 120);
            }
          });
        }
      }
    }
    return out;
  }

  window.notifTogglePanel = () => {
    const d = document.getElementById('notifDrawer');
    if (d) d.style.display = d.style.display === 'block' ? 'none' : 'block';
    renderNotif();
  };
  window.notifSetTab = (t, btn) => {
    notifTab = t;
    document.querySelectorAll('#notifTabs .notif-tab').forEach((x) => x.classList.remove('is-active'));
    btn?.classList.add('is-active');
    renderNotif();
  };
  window.notifMarcarTodasLeidas = () => {
    for (const n of notifList()) notifLeidas[n.id] = true;
    renderNotif();
  };
  window.notifClickItem = (i) => {
    const it = window._NOTIF_V?.[i];
    if (!it) return;
    notifLeidas[it.id] = true;
    const d = document.getElementById('notifDrawer');
    if (d) d.style.display = 'none';
    renderNotif();
    it.fn?.();
  };

  function renderNotif() {
    asegurarNotifBtn();
    const listaEl = document.getElementById('notifLista');
    if (!listaEl) return;
    const all = notifList();
    const unread = all.filter((n) => !notifLeidas[n.id]);
    const badge = document.getElementById('notifBadgeCount');
    if (badge) badge.textContent = String(unread.length);
    const fil = all.filter((n) => (notifTab === 'no_leidas' ? !notifLeidas[n.id] : (notifTab === 'todas' || n.area === notifTab)));
    window._NOTIF_V = fil;
    listaEl.innerHTML = fil.length
      ? fil.map((n, i) => `<div class="notif-item${!notifLeidas[n.id] ? ' is-unread' : ''}" onclick="notifClickItem(${i})"><div class="notif-item-top"><span>${esc(n.tag)}</span><span>${!notifLeidas[n.id] ? 'Nueva' : 'Leída'}</span></div><div class="notif-item-msg">${esc(n.msg)}</div></div>`).join('')
      : '<p style="color:#475569;font-size:12px;">Sin avisos.</p>';
  }

  function asegurarMetas() {
    const v = document.getElementById('view-targets');
    const w = v?.querySelector('.table-wrap');
    if (!v || !w) return;
    const p = perms();
    if (!document.getElementById('metasNavieraBar')) {
      const bar = document.createElement('div');
      bar.id = 'metasNavieraBar';
      bar.className = 'metas-naviera-bar';
      bar.innerHTML = NAVIERAS.map((nv) => `<button type="button" class="metas-naviera-btn${nv === 'Todas' ? ' is-active' : ''}" onclick="metasSetNaviera('${escJs(nv)}',this)">${esc(nv)}</button>`).join('');
      v.insertBefore(bar, w);
    }
    if (!document.getElementById('metasKpis')) {
      const k = document.createElement('div');
      k.id = 'metasKpis';
      k.className = 'metas-kpis';
      v.insertBefore(k, w);
    }
    if (!document.getElementById('metasToolbar')) {
      const tb = document.createElement('div');
      tb.id = 'metasToolbar';
      tb.className = 'metas-toolbar';
      tb.innerHTML = '<input id="metasBuscar" placeholder="Buscar posición, departamento..."><input id="metasPeriodo" placeholder="Periodo" style="max-width:160px;">' + (p.editarTargets ? '<button type="button" class="btn btn-success" onclick="abrirModalMetaNuevo()">Nueva Meta</button>' : '');
      v.insertBefore(tb, w);
      document.getElementById('metasBuscar').oninput = (e) => { metasFiltro.q = (e.target.value || '').toLowerCase().trim(); window.renderTablaTargets(); };
      document.getElementById('metasPeriodo').oninput = (e) => { metasFiltro.periodo = (e.target.value || '').toLowerCase().trim(); window.renderTablaTargets(); };
    }
  }

  window.metasSetNaviera = (nv, btn) => {
    metasFiltro.naviera = nv;
    document.querySelectorAll('#metasNavieraBar .metas-naviera-btn').forEach((b) => b.classList.remove('is-active'));
    btn?.classList.add('is-active');
    window.renderTablaTargets();
  };

  window.abrirModalMetaNuevo = () => {
    if (!perms().editarTargets) return;
    document.getElementById('metaIndexEdit').value = '';
    document.getElementById('metaCompania').value = (metasFiltro.naviera !== 'Todas' && metasFiltro.naviera !== 'Otras') ? metasFiltro.naviera : 'Disney Cruise Line';
    for (const id of ['metaDepartamento', 'metaPosicion', 'metaIdiomas', 'metaPeriodo']) document.getElementById(id).value = '';
    document.getElementById('metaCantidad').value = '0';
    document.getElementById('metaAvance').value = '0';
    document.getElementById('metaEstatus').value = 'Activa';
    document.getElementById('btnEliminarMeta').style.display = 'none';
    document.getElementById('modalMetaBackdrop').style.display = 'flex';
  };

  window.abrirModalMetaEditar = (i) => {
    const t = (window.STATE?.targets || [])[i];
    if (!t) return;
    document.getElementById('metaIndexEdit').value = String(i);
    document.getElementById('metaCompania').value = t.compania || 'Otra Naviera';
    document.getElementById('metaDepartamento').value = t.departamento || '';
    document.getElementById('metaPosicion').value = t.posicion || '';
    document.getElementById('metaIdiomas').value = t.idiomas || '';
    document.getElementById('metaCantidad').value = t.meta || 0;
    document.getElementById('metaAvance').value = t.avance || 0;
    document.getElementById('metaPeriodo').value = t.periodo || '';
    document.getElementById('metaEstatus').value = t.estatus || '';
    document.getElementById('btnEliminarMeta').style.display = perms().borrarTargets ? 'inline-flex' : 'none';
    document.getElementById('modalMetaBackdrop').style.display = 'flex';
  };

  window.cerrarModalMeta = () => {
    const m = document.getElementById('modalMetaBackdrop');
    if (m) m.style.display = 'none';
  };

  window.guardarMetaNaviera = async () => {
    if (!perms().editarTargets) return;
    const i = document.getElementById('metaIndexEdit').value;
    const m = parseInt(document.getElementById('metaCantidad').value, 10) || 0;
    const a = parseInt(document.getElementById('metaAvance').value, 10) || 0;
    const payload = {
      compania: document.getElementById('metaCompania').value,
      departamento: document.getElementById('metaDepartamento').value.trim(),
      posicion: document.getElementById('metaPosicion').value.trim(),
      idiomas: document.getElementById('metaIdiomas').value.trim(),
      meta: m,
      avance: a,
      faltantes: Math.max(0, m - a),
      periodo: document.getElementById('metaPeriodo').value.trim(),
      estatus: document.getElementById('metaEstatus').value.trim(),
      actualizadoEn: serverTimestamp()
    };
    window.STATE.targets ??= [];
    if (i !== '') {
      const prev = window.STATE.targets[Number(i)] || {};
      window.STATE.targets[Number(i)] = { ...prev, ...payload };
      if (prev.idDoc) await updateDoc(doc(db, COLECCIONES.metas, prev.idDoc), payload);
    } else {
      const ref = await addDoc(collection(db, COLECCIONES.metas), payload);
      window.STATE.targets.push({ idDoc: ref.id, ...payload });
    }
    window.cerrarModalMeta();
    window.renderTablaTargets();
    toast('Meta guardada.');
  };

  window.eliminarMetaActual = async () => {
    if (!perms().borrarTargets) return;
    const i = document.getElementById('metaIndexEdit').value;
    if (i === '') return;
    const idx = Number(i);
    const it = window.STATE.targets?.[idx];
    if (it?.idDoc) await deleteDoc(doc(db, COLECCIONES.metas, it.idDoc));
    window.STATE.targets.splice(idx, 1);
    window.cerrarModalMeta();
    window.renderTablaTargets();
    toast('Meta eliminada.');
  };

  window.cargarMetasFirestore = async () => {
    const snap = await getDocs(collection(db, COLECCIONES.metas));
    window.STATE.targets = snap.docs.map((d) => ({ idDoc: d.id, ...d.data() }));
    window.renderTablaTargets();
  };

  window.renderTablaTargets = () => {
    asegurarMetas();
    const kpis = document.getElementById('metasKpis');
    const tbody = document.getElementById('tbodyTargets');
    if (!kpis || !tbody) return;
    const targets = window.STATE?.targets || [];
    const fil = targets.filter((t) => {
      const c = String(t.compania || '');
      if (metasFiltro.naviera === 'Otras' && PRINCIPALES.includes(c)) return false;
      if (metasFiltro.naviera !== 'Todas' && metasFiltro.naviera !== 'Otras' && c.toLowerCase() !== metasFiltro.naviera.toLowerCase()) return false;
      if (metasFiltro.periodo && !String(t.periodo || '').toLowerCase().includes(metasFiltro.periodo)) return false;
      return !metasFiltro.q || [c, t.departamento, t.posicion, t.idiomas, t.estatus].join(' ').toLowerCase().includes(metasFiltro.q);
    });
    let tm = 0;
    let ta = 0;
    let tf = 0;
    for (const t of fil) {
      const m = parseInt(t.meta, 10) || 0;
      const a = parseInt(t.avance, 10) || 0;
      tm += m;
      ta += a;
      tf += (t.faltantes != null ? (parseInt(t.faltantes, 10) || 0) : Math.max(0, m - a));
    }
    kpis.innerHTML =
      `<div class="metas-kpi"><div class="metas-kpi-label">Meta</div><div class="metas-kpi-val">${tm}</div></div>` +
      `<div class="metas-kpi"><div class="metas-kpi-label">En proceso</div><div class="metas-kpi-val">${ta}</div></div>` +
      `<div class="metas-kpi"><div class="metas-kpi-label">Faltantes</div><div class="metas-kpi-val">${tf}</div></div>` +
      `<div class="metas-kpi"><div class="metas-kpi-label">Avance</div><div class="metas-kpi-val">${tm ? Math.round((ta / tm) * 100) : 0}%</div></div>`;

    const p = perms();
    tbody.innerHTML = fil.map((t) => {
      const idx = targets.indexOf(t);
      const m = parseInt(t.meta, 10) || 0;
      const a = parseInt(t.avance, 10) || 0;
      const f = t.faltantes != null ? (parseInt(t.faltantes, 10) || 0) : Math.max(0, m - a);
      return `<tr${p.editarTargets ? ` style="cursor:pointer;" onclick="abrirModalMetaEditar(${idx})"` : ''}><td><strong>${esc(t.compania)}</strong></td><td>${esc(t.departamento)}</td><td>${esc(t.posicion)}</td><td>${esc(t.idiomas)}</td><td>${m}</td><td>${a}</td><td><strong>${f}</strong></td><td>${esc(t.estatus)}</td></tr>`;
    }).join('');
  };

  const origActualizar = window.actualizarInterfaz;
  window.actualizarInterfaz = () => {
    origActualizar?.();
    aplicar();
    renderNotif();
  };
}
