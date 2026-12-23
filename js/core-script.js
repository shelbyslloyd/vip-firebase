import {
  suscribirCandidatos,
  crearCandidato,
  guardarCandidato,
  eliminarCandidato,
  listarLogs,
  registrarLog,
  leerParametros
} from './firestore-models.js';
import { PARAMETROS_DEFAULT } from './config-schema.js';

export const GRUPOS_COSTA_ORDEN = [
  { id: 'planning_preembark', titulo: 'Available Planning y Pre embark', prioridad: true, statuses: ['Available Planning', 'Pre embark'] },
  { id: 'potential_analysis', titulo: 'Potential Candidate y Under Analysis', prioridad: false, statuses: ['Potential Candidate', 'Under Analysis'] },
  { id: 'ready_trainee', titulo: 'Ready for Approval y Trainee at School', prioridad: false, statuses: ['Ready for Approval', 'Trainee at School'] },
  { id: 'embarked_holidays', titulo: 'Embarked y Holidays', prioridad: false, statuses: ['Embarked', 'Holidays'] },
  { id: 'medical_resigned_disembark', titulo: 'Medical Unfit y Resigned y Disembark', prioridad: false, statuses: ['Medical Unfit', 'Resigned', 'Disembark'] },
  { id: 'out_dismissed', titulo: 'Out y Dismissed', prioridad: false, statuses: ['Out', 'Dismissed'] }
];

const STORAGE_EMAIL_KEY = 'vipcaribbean_recordar_correo';
const STORAGE_SESSION_KEY = 'vipcaribbean_sesion_activa';
const TIEMPO_AUSENCIA_MS = 30 * 60 * 1000;

export function initCoreScript() {
  window.CREDENCIAL_ACTUAL = window.CREDENCIAL_ACTUAL || 'abierto';
  window.USUARIO_ACTUAL = window.USUARIO_ACTUAL || { email: 'abierto', nombre: 'Modo abierto', rol: 'admin' };
  window.MODO_CREAR = false;
  window.COMPANIA_ACTIVA = 'General';
  window.VISTA_ACTIVA = 'neutro';
  window.MODO_VISTA_COSTA = 'tabla';
  window.CHIP_COSTA_ACTIVO = 'todos';
  window.STATE = Object.assign({
    candidatos: [],
    targets: [],
    logs: [],
    stcwRegistros: [],
    preEntrevistas: [],
    posicionesPre: [],
    plantillas: [],
    usuarios: [],
    reportePantalla: null,
    catalogos: { ...PARAMETROS_DEFAULT },
    emailsActivos: true
  }, window.STATE || {});

  let temporizadorInactividad = null;
  let unsubCandidatos = null;

  const escaparHtml = (s) => String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

  const escaparJs = (s) => String(s || '').replace(/\\/g, '\\\\').replace(/'/g, "\\'");

  window.escaparHtml_ = escaparHtml;
  window.escaparJs_ = escaparJs;
  window.esUsuarioAdmin = () => String(window.USUARIO_ACTUAL?.rol || 'admin').toLowerCase() === 'admin';
  window.alternarVisibilidadClave = () => {
    const i = document.getElementById('passInput');
    if (i) i.type = i.type === 'password' ? 'text' : 'password';
  };
  window.mostrarToast = (msg) => {
    const t = document.getElementById('toast');
    if (!t) return;
    t.textContent = msg;
    t.style.display = 'block';
    clearTimeout(window.mostrarToast._t);
    window.mostrarToast._t = setTimeout(() => { t.style.display = 'none'; }, 3200);
  };

  const guardarEstadoSesionLocal = () => {
    try {
      if (!window.CREDENCIAL_ACTUAL) return localStorage.removeItem(STORAGE_SESSION_KEY);
      localStorage.setItem(STORAGE_SESSION_KEY, JSON.stringify({ email: window.CREDENCIAL_ACTUAL, ultimaActividad: Date.now() }));
    } catch (_) {}
  };

  const limpiarEstadoSesionLocal = () => {
    try { localStorage.removeItem(STORAGE_SESSION_KEY); } catch (_) {}
    if (temporizadorInactividad) clearTimeout(temporizadorInactividad);
  };

  const registrarActividadUsuario = () => {
    if (!window.CREDENCIAL_ACTUAL) return;
    guardarEstadoSesionLocal();
    clearTimeout(temporizadorInactividad);
    temporizadorInactividad = setTimeout(() => {
      window.cerrarSesion();
      window.mostrarToast('Sesión cerrada por inactividad.');
    }, TIEMPO_AUSENCIA_MS);
  };

  window.cerrarModalAlerta = () => {
    const m = document.getElementById('modalAlertaBackdrop');
    if (m) m.style.display = 'none';
  };

  window.cerrarModal = () => {
    const m = document.getElementById('modalBackdrop');
    if (m) m.style.display = 'none';
  };

  const normalizarEstatusCosta = (st) => String(st || '').toLowerCase().replace(/[-_]+/g, ' ').replace(/\s+/g, ' ').trim();
  const obtenerPct = (c) => {
    const n = parseFloat(String(c?.compliance ?? 0).replace('%', '').replace(',', '.'));
    if (Number.isNaN(n)) return 0;
    return Math.round(Math.max(0, Math.min(100, n > 0 && n <= 1 && !String(c.compliance).includes('%') ? n * 100 : n)));
  };
  const sombreadoFila = (c) => {
    const pct = obtenerPct(c);
    const s = normalizarEstatusCosta(c?.estatus);
    if (['medical unfit', 'dismissed', 'out'].includes(s)) return '#fee2e2';
    if (['resigned', 'disembark'].includes(s)) return '#ffedd5';
    if (pct >= 100) return '#dcfce7';
    if (pct >= 50) return '#fef9c3';
    return '#fee2e2';
  };
  const badgeEstatus = (st) => {
    const s = normalizarEstatusCosta(st);
    if (s === 'pre embark') return 'background:#0f766e;color:#fff;';
    if (s === 'embarked') return 'background:#15803d;color:#fff;';
    if (s === 'available planning') return 'background:#0369a1;color:#fff;';
    return 'background:#e2e8f0;color:#0f172a;';
  };

  window.aislarVistaCosta_ = () => {
    const esCosta = window.VISTA_ACTIVA === 'candidatos' && window.COMPANIA_ACTIVA === 'Costa Crociere';
    const viewCand = document.getElementById('view-candidatos');
    const slot = document.getElementById('costaHostSlot');
    const root = document.getElementById('costaModuleRoot');
    if (root && slot && root.parentNode !== slot) slot.appendChild(root);
    [viewCand, slot, root].forEach((node) => {
      if (!node) return;
      node.style.display = esCosta ? 'block' : 'none';
      node.style.minHeight = '0';
      node.style.height = esCosta ? 'auto' : '0';
    });
  };

  window.renderTablaCandidatos = () => {
    const kpis = document.getElementById('costaKpisBar');
    const cont = document.getElementById('costaTarjetasContenedor');
    if (!kpis || !cont) return;
    const cand = window.STATE.candidatos || [];
    kpis.innerHTML =
      `<div class="costa-kpi"><div class="costa-kpi-label">Total Expedientes</div><div class="costa-kpi-val">${cand.length}</div></div>` +
      `<div class="costa-kpi"><div class="costa-kpi-label">Pre embark</div><div class="costa-kpi-val">${cand.filter((c) => normalizarEstatusCosta(c.estatus) === 'pre embark').length}</div></div>` +
      `<div class="costa-kpi"><div class="costa-kpi-label">Embarked</div><div class="costa-kpi-val">${cand.filter((c) => normalizarEstatusCosta(c.estatus) === 'embarked').length}</div></div>` +
      `<div class="costa-kpi"><div class="costa-kpi-label">Docs Pendientes</div><div class="costa-kpi-val">${cand.filter((c) => obtenerPct(c) < 100).length}</div></div>`;

    const q = (document.getElementById('filtroTexto')?.value || '').toLowerCase().trim();
    const est = normalizarEstatusCosta(document.getElementById('filtroEstatus')?.value);
    const barco = (document.getElementById('filtroBarco')?.value || '').toLowerCase().trim();
    const filtrados = cand.filter((c) => {
      if (est && normalizarEstatusCosta(c.estatus) !== est) return false;
      if (barco && String(c.barco || '').toLowerCase().trim() !== barco) return false;
      if (window.CHIP_COSTA_ACTIVO === 'pendientes_doc' && obtenerPct(c) >= 100) return false;
      return !q || [c.id, c.nombre, c.posicion, c.estatus, c.barco, c.puerto, c.email, c.pasaporte].join(' ').toLowerCase().includes(q);
    });

    if (window.MODO_VISTA_COSTA === 'grupos') {
      const porStatus = {};
      filtrados.forEach((c) => {
        const k = normalizarEstatusCosta(c.estatus) || 'sin estatus';
        (porStatus[k] = porStatus[k] || []).push(c);
      });
      const html = GRUPOS_COSTA_ORDEN.map((g) => {
        const subs = g.statuses.map((st) => ({ status: st, items: porStatus[normalizarEstatusCosta(st)] || [] }));
        const tot = subs.reduce((a, s) => a + s.items.length, 0);
        return `<div class="costa-card-compact${g.prioridad ? ' is-priority' : ''}" onclick="window.MODO_VISTA_COSTA='tabla';var fe=document.getElementById('filtroEstatus');if(fe)fe.value='${escaparJs(g.statuses[0])}';renderTablaCandidatos();"><div class="costa-card-top"><div class="costa-card-title">${escaparHtml(g.titulo)}</div><span class="costa-total-pill">${tot}</span></div><div class="costa-mini-subcards">${subs.map((s) => `<div class="costa-mini-subcard"><span>${escaparHtml(s.status)}</span><strong>${s.items.length}</strong></div>`).join('')}</div></div>`;
      }).join('');
      cont.innerHTML = `<div class="costa-overview-grid">${html}</div>`;
      return;
    }

    cont.innerHTML = `<div class="table-wrap"><table><thead><tr><th>ID</th><th>Candidato</th><th>Posición</th><th>Estatus</th><th>Barco</th><th>Puerto</th><th>Embarque</th><th>Docs %</th></tr></thead><tbody>${filtrados.map((c, idx) => {
      const pct = obtenerPct(c);
      const bg = sombreadoFila(c);
      const ref = c.idDoc || String(idx);
      return `<tr class="cand-row" style="background:${bg};" onclick="abrirModal('${escaparJs(ref)}')"><td><strong>${escaparHtml(c.id || '—')}</strong></td><td><strong>${escaparHtml(c.nombre || '')}</strong></td><td>${escaparHtml(c.posicion || '—')}</td><td><span class="pill-status" style="${badgeEstatus(c.estatus)}">${escaparHtml(c.estatus || '—')}</span></td><td>${escaparHtml(c.barco || '—')}</td><td>${escaparHtml(c.puerto || '—')}</td><td><strong>${escaparHtml(c.fechaEmbDisplay || c.fechaEmbIso || '—')}</strong></td><td><strong>${pct}%</strong></td></tr>`;
    }).join('')}</tbody></table></div>`;
  };

  window.abrirModal = (ref) => {
    const c = (window.STATE.candidatos || []).find((x, i) => x.idDoc === ref || String(x.fila) === String(ref) || String(i) === String(ref));
    if (!c) return;
    window.MODO_CREAR = false;
    document.getElementById('editFila').value = c.idDoc || '';
    document.getElementById('editId').value = c.id || '';
    document.getElementById('editNombre').value = c.nombre || '';
    document.getElementById('editPosicion').value = c.posicion || '';
    document.getElementById('editEmail').value = c.email || '';
    document.getElementById('editEstatus').value = c.estatus || '';
    document.getElementById('editBarco').value = c.barco || '';
    document.getElementById('editPuerto').value = c.puerto || '';
    document.getElementById('editFechaEmb').value = c.fechaEmbIso || '';
    document.getElementById('editFechaDesemb').value = c.fechaDesembIso || '';
    document.getElementById('editFechaEnt').value = c.fechaEntrevistaIso || '';
    if (document.getElementById('editPasaporte')) document.getElementById('editPasaporte').value = c.pasaporte || '';
    if (document.getElementById('editCompliance')) document.getElementById('editCompliance').value = c.compliance || '';
    document.getElementById('modalBackdrop').style.display = 'flex';
  };

  window.guardarFicha = async () => {
    const idDoc = document.getElementById('editFila').value;
    const payload = {
      id: document.getElementById('editId').value,
      nombre: document.getElementById('editNombre').value,
      posicion: document.getElementById('editPosicion').value,
      email: document.getElementById('editEmail').value,
      estatus: document.getElementById('editEstatus').value,
      barco: document.getElementById('editBarco').value,
      puerto: document.getElementById('editPuerto').value,
      fechaEmbIso: document.getElementById('editFechaEmb').value,
      fechaDesembIso: document.getElementById('editFechaDesemb').value,
      fechaEntrevistaIso: document.getElementById('editFechaEnt').value,
      pasaporte: document.getElementById('editPasaporte')?.value || '',
      compliance: document.getElementById('editCompliance')?.value || ''
    };
    if (idDoc || !window.MODO_CREAR) {
      await guardarCandidato(idDoc, payload, '', window.CREDENCIAL_ACTUAL);
    } else {
      await crearCandidato(payload, window.CREDENCIAL_ACTUAL);
    }
    window.cerrarModal();
    window.mostrarToast('Guardado.');
  };

  window.eliminarCandidatoActual = async () => {
    const idDoc = document.getElementById('editFila').value;
    if (!idDoc || !confirm('¿Eliminar?')) return;
    await eliminarCandidato(idDoc, document.getElementById('editNombre').value, window.CREDENCIAL_ACTUAL);
    window.cerrarModal();
  };

  window.cargarDatos = async () => {
    window.STATE.catalogos = await leerParametros().catch(() => ({ ...PARAMETROS_DEFAULT }));
    window.STATE.logs = await listarLogs(200).catch(() => []);
    if (typeof window.renderTablaLogs === 'function') window.renderTablaLogs();
    if (typeof window.renderTablaCandidatos === 'function') window.renderTablaCandidatos();
  };

  window.registrarCambioDesdeApp = async () => {
    await registrarLog(
      window.CREDENCIAL_ACTUAL,
      document.getElementById('logInputId').value,
      document.getElementById('logInputCandidato').value,
      document.getElementById('logInputCampo').value,
      document.getElementById('logInputAnterior').value,
      document.getElementById('logInputNuevo').value
    );
    window.mostrarToast('Registrado.');
    await window.cargarDatos();
  };

  window.cerrarSesion = () => {
    limpiarEstadoSesionLocal();
    window.CREDENCIAL_ACTUAL = '';
    const appEl = document.getElementById('appScreen');
    const loginEl = document.getElementById('loginScreen');
    if (appEl) appEl.style.display = 'none';
    if (loginEl) loginEl.style.display = 'flex';
  };

  unsubCandidatos = suscribirCandidatos((items) => {
    window.STATE.candidatos = items;
    window.renderTablaCandidatos();
  });

  document.addEventListener('DOMContentLoaded', () => {
    try {
      const g = localStorage.getItem(STORAGE_EMAIL_KEY);
      const emailEl = document.getElementById('emailInput');
      if (g && emailEl) emailEl.value = g;
    } catch (_) {}
    ['click', 'keydown', 'scroll', 'mousemove'].forEach((ev) => {
      document.addEventListener(ev, registrarActividadUsuario, { passive: true });
    });
    window.cargarDatos();
  });

  return () => unsubCandidatos?.();
}
