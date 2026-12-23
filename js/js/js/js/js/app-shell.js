import { db, collection, getDocs, query, orderBy } from '../firebase-client.js';
import { COLECCIONES, PARAMETROS_DEFAULT } from './config-schema.js';
import { fechaDisplay } from './utils-compliance.js';
import {
  suscribirCandidatos,
  listarStcw,
  guardarPreEntrevista,
  generarNumerosArchivoFaltantesPre,
  listarLogs,
  registrarLog,
  leerParametros
} from './firestore-models.js';

const STORAGE_LANG_KEY = 'vip_app_lang';

const TEXTOS = {
  es: {
    brandSub: 'Gestión de Tripulación y Operaciones • TRACKING SYSTEM v1.9',
    idiomaBtn: 'English',
    correosOn: 'Correos: Activos',
    correosOff: 'Correos: Pausados',
    tituloGeneral: 'Panel de Operaciones • VIP Caribbean Musumeci Alfio S.R.L.',
    tituloCosta: 'Costa Crociere • Expedientes',
    tituloStcw: 'Módulo STCW • Ibercoll S.A.S & STCW Puerto Plata',
    tituloPre: 'Registro Pre entrevista',
    tituloTargets: 'Metas de Reclutamiento',
    tituloLogs: 'Bitácora de Cambios (Change_LOG)',
    tituloUsuarios: 'Gestión de Usuarios'
  },
  en: {
    brandSub: 'Crew & Operations Management • TRACKING SYSTEM v1.9',
    idiomaBtn: 'Español',
    correosOn: 'Emails: Active',
    correosOff: 'Emails: Paused',
    tituloGeneral: 'Operations Panel • VIP Caribbean Musumeci Alfio S.R.L.',
    tituloCosta: 'Costa Crociere • Candidates',
    tituloStcw: 'STCW Module • Ibercoll S.A.S & STCW Puerto Plata',
    tituloPre: 'Pre-Interview Registry',
    tituloTargets: 'Recruitment Targets',
    tituloLogs: 'Audit Log (Change_LOG)',
    tituloUsuarios: 'User Management'
  }
};

export function initAppShell() {
  const state = {
    lang: localStorage.getItem(STORAGE_LANG_KEY) === 'en' ? 'en' : 'es',
    vistaActual: 'neutro',
    companiaActual: 'General',
    emailsActivos: true,
    candidatos: [],
    stcw: [],
    pre: [],
    targets: [],
    logs: [],
    parametros: { ...PARAMETROS_DEFAULT },
    unsubCandidatos: null
  };

  function el(id) {
    return document.getElementById(id);
  }

  function cel(texto) {
    const td = document.createElement('td');
    td.textContent = texto ?? '';
    return td;
  }

  function actualizarToolbar(cat) {
    document.querySelectorAll('#categoryToolbar [data-cat]').forEach((btn) => {
      btn.style.display = btn.dataset.cat === cat ? '' : 'none';
    });
  }

  function activarNav(idNav) {
    document.querySelectorAll('.top-nav .nav-item').forEach((btn) => {
      btn.classList.toggle('active', btn.id === idNav);
    });
  }

  function mostrarSeccion(idSeccion) {
    document.querySelectorAll('#mainContainer .view-section').forEach((sec) => {
      sec.classList.toggle('active', sec.id === idSeccion);
    });
  }

  function actualizarTitulo() {
    const t = TEXTOS[state.lang] || TEXTOS.es;
    const h2 = el('viewTitle');
    if (!h2) return;
    const mapa = {
      neutro: t.tituloGeneral,
      candidatos: t.tituloCosta,
      stcw: t.tituloStcw,
      preentrevista: t.tituloPre,
      targets: t.tituloTargets,
      logs: t.tituloLogs,
      usuarios: t.tituloUsuarios
    };
    h2.textContent = mapa[state.vistaActual] || t.tituloGeneral;
  }

  function aplicarIdiomaApp() {
    const t = TEXTOS[state.lang] || TEXTOS.es;
    if (el('brandSub')) el('brandSub').textContent = t.brandSub;
    if (el('btnIdiomaApp')) el('btnIdiomaApp').textContent = t.idiomaBtn;
    if (el('btnEmailState')) {
      el('btnEmailState').textContent = state.emailsActivos ? t.correosOn : t.correosOff;
    }
    actualizarTitulo();
  }

  function renderContadores() {
    if (el('badgeStcw')) el('badgeStcw').textContent = String(state.stcw.length);
    if (el('badgePre')) el('badgePre').textContent = String(state.pre.length);
    if (el('resumenPreCount')) el('resumenPreCount').textContent = String(state.pre.length);
    if (el('resumenStcwCount')) el('resumenStcwCount').textContent = String(state.stcw.length);

    const hoy = Date.now();
    const limite = hoy + 21 * 86400000;
    const preEmbark = state.candidatos.filter((c) => {
      if (!c.fechaEmbIso) return false;
      const t = new Date(`${c.fechaEmbIso}T00:00:00`).getTime();
      return !Number.isNaN(t) && t >= hoy && t <= limite;
    });

    const chip = el('resumenPreEmbarkChip');
    if (chip) {
      chip.style.display = preEmbark.length ? '' : 'none';
      if (el('resumenPreEmbarkCount')) el('resumenPreEmbarkCount').textContent = String(preEmbark.length);
    }
  }

  function renderReportePreEmbark() {
    const tbody = el('tbodyReportePreEmbark');
    const fechaBox = el('reporteFechaBox');
    if (!tbody) return;
    const hoy = new Date();
    const inicio = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate()).getTime();
    const fin = inicio + 21 * 86400000;
    if (fechaBox) fechaBox.textContent = fechaDisplay(hoy);

    const filas = state.candidatos
      .map((c) => {
        if (!c.fechaEmbIso) return null;
        const t = new Date(`${c.fechaEmbIso}T00:00:00`).getTime();
        if (Number.isNaN(t) || t < inicio || t > fin) return null;
        return { c, dias: Math.round((t - inicio) / 86400000) };
      })
      .filter(Boolean)
      .sort((a, b) => a.dias - b.dias);

    tbody.innerHTML = '';
    for (const { c, dias } of filas) {
      const tr = document.createElement('tr');
      tr.append(
        cel(c.id || ''),
        cel(c.nombre || ''),
        cel(c.posicion || ''),
        cel(c.estatus || ''),
        cel(c.barco || ''),
        cel(c.fechaEmbDisplay || ''),
        cel(String(dias))
      );
      tbody.appendChild(tr);
    }
  }

  function renderStcw() {
    const tbody = el('tbodyStcw');
    if (!tbody) return;
    tbody.innerHTML = '';
    for (const r of state.stcw) {
      const tr = document.createElement('tr');
      const tdAcc = document.createElement('td');
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn btn-outline';
      btn.textContent = 'Editar';
      btn.onclick = () => window.abrirModalStcwEditar?.(r);
      tdAcc.appendChild(btn);

      tr.append(
        cel(r.matricula),
        cel(r.nombre),
        cel(r.pasaporte),
        cel(r.compania),
        cel(r.concepto),
        cel(r.totalUsd),
        cel(r.montoPagado),
        cel(r.montoPendiente),
        cel(r.metodoPago),
        cel(r.estadoPago),
        cel(`${r.estadoVirtual} / ${r.estadoPractica}`),
        tdAcc
      );
      tbody.appendChild(tr);
    }
  }

  function renderVistaPreEntrevista() {
    const cont = el('preGruposContenedor');
    if (!cont) return;
    const filtro = (el('preFiltroTexto')?.value || '').trim().toLowerCase();

    const lista = state.pre.filter((r) => {
      if (!filtro) return true;
      const blob = `${r.numeroArchivo} ${r.nombre} ${r.apellidos} ${r.pasaporte} ${r.email}`.toLowerCase();
      return blob.includes(filtro);
    });

    const grupos = new Map();
    for (const r of lista) {
      const clave = r.fechaIso ? r.fechaIso.slice(0, 7) : 'Sin fecha';
      if (!grupos.has(clave)) grupos.set(clave, []);
      grupos.get(clave).push(r);
    }

    cont.innerHTML = '';
    for (const [periodo, items] of [...grupos.entries()].sort((a, b) => b[0].localeCompare(a[0]))) {
      const box = document.createElement('div');
      box.className = 'report-card';
      const h4 = document.createElement('h4');
      h4.textContent = `${periodo} (${items.length})`;
      box.appendChild(h4);

      const wrap = document.createElement('div');
      wrap.className = 'table-wrap';
      const table = document.createElement('table');
      table.innerHTML = '<thead><tr><th>Archivo</th><th>Nombre</th><th>Fecha</th><th>Posición</th><th>Correo</th></tr></thead>';
      const tb = document.createElement('tbody');
      for (const r of items) {
        const tr = document.createElement('tr');
        tr.append(
          cel(r.numeroArchivo),
          cel(`${r.nombre || ''} ${r.apellidos || ''}`.trim()),
          cel(fechaDisplay(r.fechaIso)),
          cel(r.posicionAsignada || r.posicionAplicada || ''),
          cel(r.email || '')
        );
        tb.appendChild(tr);
      }
      table.appendChild(tb);
      wrap.appendChild(table);
      box.appendChild(wrap);
      cont.appendChild(box);
    }
  }

  function renderTargets() {
    const tbody = el('tbodyTargets');
    if (!tbody) return;
    tbody.innerHTML = '';
    for (const m of state.targets) {
      const tr = document.createElement('tr');
      tr.append(
        cel(m.compania),
        cel(m.departamento),
        cel(m.posicion),
        cel(m.idiomas),
        cel(m.meta),
        cel(m.avance),
        cel(m.faltantes),
        cel(m.estatus)
      );
      tbody.appendChild(tr);
    }
  }

  function renderTablaLogs() {
    const tbody = el('tbodyLogs');
    if (!tbody) return;
    const texto = (el('filtroLogsTexto')?.value || '').trim().toLowerCase();
    tbody.innerHTML = '';
    for (const r of state.logs) {
      if (texto) {
        const blob = `${r.id} ${r.candidato} ${r.campo} ${r.anterior} ${r.nuevo} ${r.usuario}`.toLowerCase();
        if (!blob.includes(texto)) continue;
      }
      const tr = document.createElement('tr');
      tr.append(
        cel(r.fecha),
        cel(r.id),
        cel(r.candidato),
        cel(r.campo),
        cel(r.anterior),
        cel(r.nuevo),
        cel(r.usuario)
      );
      tbody.appendChild(tr);
    }
  }

  async function cargarSecundarios() {
    const [stcwRows, preSnap, metasSnap, logsRows] = await Promise.all([
      listarStcw().catch(() => []),
      getDocs(collection(db, COLECCIONES.preEntrevista)).catch(() => ({ docs: [] })),
      getDocs(collection(db, COLECCIONES.metas)).catch(() => ({ docs: [] })),
      listarLogs(200).catch(() => [])
    ]);

    state.stcw = stcwRows;
    state.pre = preSnap.docs.map((d) => ({ idDoc: d.id, ...d.data() }));
    state.targets = metasSnap.docs.map((d) => ({ idDoc: d.id, ...d.data() }));
    state.logs = logsRows;

    renderContadores();
    renderStcw();
    renderVistaPreEntrevista();
    renderTargets();
    renderTablaLogs();
  }

  window.alternarIdioma = () => {
    state.lang = state.lang === 'es' ? 'en' : 'es';
    localStorage.setItem(STORAGE_LANG_KEY, state.lang);
    aplicarIdiomaApp();
  };

  window.seleccionarCompania = (compania, btn) => {
    state.companiaActual = compania;
    if (compania === 'General') {
      state.vistaActual = 'neutro';
      mostrarSeccion('view-neutro');
      actualizarToolbar('neutro');
    } else {
      state.vistaActual = 'candidatos';
      mostrarSeccion('view-candidatos');
      actualizarToolbar('candidatos');
      window.CostaMod?.setCompania?.(compania);
    }
    activarNav(btn?.id || `nav-comp-${compania}`);
    actualizarTitulo();
  };

  window.cambiarVista = (vista, btn) => {
    state.vistaActual = vista;
    const mapa = {
      stcw: ['view-stcw', 'stcw', 'nav-stcw'],
      preentrevista: ['view-preentrevista', 'preentrevista', 'nav-preentrevista'],
      targets: ['view-targets', 'targets', 'nav-targets'],
      logs: ['view-logs', 'logs', 'nav-logs'],
      usuarios: ['view-usuarios', 'usuarios', 'nav-usuarios']
    };
    const cfg = mapa[vista] || ['view-neutro', 'neutro', 'nav-comp-General'];
    mostrarSeccion(cfg[0]);
    actualizarToolbar(cfg[1]);
    activarNav(btn?.id || cfg[2]);
    actualizarTitulo();
  };

  window.toggleCorreos = () => {
    state.emailsActivos = !state.emailsActivos;
    aplicarIdiomaApp();
  };

  window.cargarDatos = async () => {
    const badge = el('liveSyncBadge');
    if (badge) badge.textContent = 'Sincronizando...';
    state.parametros = await leerParametros().catch(() => ({ ...PARAMETROS_DEFAULT }));
    await cargarSecundarios();
    renderReportePreEmbark();
    if (badge) badge.textContent = 'En vivo';
  };

  window.irABusquedaCandidatos = () => {
    const q = (el('busquedaRapidaPanel')?.value || '').trim().toLowerCase();
    const box = el('busquedaGlobalResultadosPanel');
    if (!box) return;
    if (!q) {
      box.style.display = 'none';
      box.innerHTML = '';
      return;
    }
    const matches = state.candidatos.filter((c) =>
      `${c.id} ${c.nombre} ${c.pasaporte} ${c.email} ${c.posicion} ${c.barco}`.toLowerCase().includes(q)
    );
    box.style.display = 'block';
    box.textContent = matches.length
      ? matches.slice(0, 20).map((c) => `${c.id || '-'} • ${c.nombre} (${c.posicion || '-'} / ${c.estatus || '-'})`).join(' | ')
      : 'Sin coincidencias.';
  };

  window.ejecutarAccion = async (accion) => {
    if (accion === 'reporte') {
      window.cambiarVista('neutro', el('nav-comp-General'));
      renderReportePreEmbark();
      el('reportePantallaBox')?.scrollIntoView({ behavior: 'smooth' });
    } else if (accion === 'motor') {
      await window.cargarDatos(true);
      renderReportePreEmbark();
    } else if (accion === 'agrupar') {
      window.CostaMod?.reordenar?.();
    }
  };

  window.generarCodigosPreFaltantes = async () => {
    await generarNumerosArchivoFaltantesPre();
    await cargarSecundarios();
  };

  window.registrarCambioDesdeApp = async () => {
    const id = el('logInputId')?.value?.trim() || '';
    const cand = el('logInputCandidato')?.value?.trim() || '';
    const campo = el('logInputCampo')?.value?.trim() || '';
    const ant = el('logInputAnterior')?.value?.trim() || '';
    const nuevo = el('logInputNuevo')?.value?.trim() || '';
    if (!cand && !campo) return;
    await registrarLog('abierto', id, cand, campo, ant, nuevo);
    ['logInputId', 'logInputCandidato', 'logInputCampo', 'logInputAnterior', 'logInputNuevo'].forEach((k) => {
      if (el(k)) el(k).value = '';
    });
    await cargarSecundarios();
  };

  window.renderVistaPreEntrevista = renderVistaPreEntrevista;
  window.limpiarFiltrosPreEntrevista = () => {
    if (el('preFiltroTexto')) el('preFiltroTexto').value = '';
    renderVistaPreEntrevista();
  };
  window.renderTablaLogs = renderTablaLogs;

  window.guardarPreDesdeModal = async (payload) => {
    await guardarPreEntrevista(payload);
    await cargarSecundarios();
  };

  state.unsubCandidatos = suscribirCandidatos((items) => {
    state.candidatos = items;
    renderContadores();
    renderReportePreEmbark();
    window.CostaMod?.setCandidatos?.(items);
  });

  aplicarIdiomaApp();
  actualizarToolbar('neutro');
  window.cargarDatos(false);
}
