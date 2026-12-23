import { db, collection, getDocs, doc, getDoc, serverTimestamp } from '../firebase-client.js';
import { COLECCIONES } from './config-schema.js';

const GRUPOS_COSTA = [
  { id: 'planning_preembark', key: 'costa_grp_plan_pre', titulo: 'Available Planning y Pre embark', prioridad: true, statuses: ['Available Planning', 'Pre embark'] },
  { id: 'potential_analysis', key: 'costa_grp_pot_ana', titulo: 'Potential Candidate y Under Analysis', prioridad: false, statuses: ['Potential Candidate', 'Under Analysis'] },
  { id: 'ready_trainee', key: 'costa_grp_ready_tr', titulo: 'Ready for Approval y Trainee at School', prioridad: false, statuses: ['Ready for Approval', 'Trainee at School'] },
  { id: 'embarked_holidays', key: 'costa_grp_emb_hol', titulo: 'Embarked y Holidays', prioridad: false, statuses: ['Embarked', 'Holidays'] },
  { id: 'medical_resigned_disembark', key: 'costa_grp_med_res', titulo: 'Medical Unfit y Resigned y Disembark', prioridad: false, statuses: ['Medical Unfit', 'Resigned', 'Disembark'] },
  { id: 'out_dismissed', key: 'costa_grp_out_dis', titulo: 'Out y Dismissed', prioridad: false, statuses: ['Out', 'Dismissed'] }
];

const COLECCION_CANDIDATOS = COLECCIONES.candidatosCosta || 'candidatos_costa';
const COLECCION_CATALOGOS = COLECCIONES.catalogos || 'catalogos';

export function initModuleCosta() {
  const state = {
    candidatos: [],
    parametros: { estados: [], barcos: [], puertos: [], checks: [], vacunas: [], xpert: [] },
    modoVista: 'tabla',
    chipActivo: 'todos',
    cargando: false
  };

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

  const normStatus = (st) => String(st || '').toLowerCase().replace(/[-_]+/g, ' ').replace(/\s+/g, ' ').trim();

  const pctEntero = (c) => {
    const raw = c?.compliance;
    if (raw == null) return 0;
    let n;
    if (typeof raw === 'number') {
      n = raw > 0 && raw <= 1 ? raw * 100 : raw;
    } else {
      const txt = String(raw).trim();
      const tienePct = txt.includes('%');
      n = parseFloat(txt.replace('%', '').replace(',', '.'));
      if (Number.isNaN(n)) return 0;
      if (!tienePct && n > 0 && n <= 1) n *= 100;
    }
    return Math.round(Math.max(0, Math.min(100, n)));
  };

  const colorSemaforo = (c) => {
    if (typeof window.sombreadoFila_ === 'function') {
      const ext = window.sombreadoFila_(c);
      if (ext) return ext;
    }
    const pct = pctEntero(c);
    const st = normStatus(c?.estatus);
    if (['medical unfit', 'dismissed', 'out'].includes(st)) return '#fee2e2';
    if (['resigned', 'disembark'].includes(st)) return '#ffedd5';
    if (pct >= 100) return '#dcfce7';
    if (pct >= 50) return '#fef9c3';
    return '#fee2e2';
  };

  const estiloBadge = (st) => {
    const s = normStatus(st);
    if (s === 'pre embark') return 'background:#0f766e;color:#fff;';
    if (s === 'embarked') return 'background:#15803d;color:#fff;';
    if (s === 'available planning') return 'background:#0369a1;color:#fff;';
    return 'background:#e2e8f0;color:#0f172a;';
  };

  const normalizarParametros = (raw) => {
    const p = raw || {};
    return {
      estados: Array.isArray(p.estados) ? p.estados : [],
      barcos: Array.isArray(p.barcos) ? p.barcos : [],
      puertos: Array.isArray(p.puertos) ? p.puertos : [],
      checks: Array.isArray(p.checks || p.estadosDoc) ? (p.checks || p.estadosDoc) : [],
      vacunas: Array.isArray(p.vacunas) ? p.vacunas : [],
      xpert: Array.isArray(p.xpert) ? p.xpert : []
    };
  };

  function aplicarTextosEstaticos() {
    const isEn = lang() === 'en';
    const q = document.getElementById('filtroTexto');
    if (q) q.placeholder = isEn ? 'Search ID, name, position, passport, email...' : 'Buscar ID, nombre, posición, pasaporte, correo...';

    const selEst = document.getElementById('filtroEstatus');
    if (selEst) selEst.setAttribute('aria-label', isEn ? 'Filter by status' : 'Filtrar por estatus');

    const selBarco = document.getElementById('filtroBarco');
    if (selBarco) selBarco.setAttribute('aria-label', isEn ? 'Filter by ship' : 'Filtrar por barco');

    const btnModo = document.getElementById('btnModoCosta');
    if (btnModo) {
      btnModo.textContent = state.modoVista === 'tabla'
        ? t('costa_vista_grupos', 'Vista Grupos')
        : t('costa_vista_tabla', 'Vista Tabla');
    }

    const btns = document.querySelectorAll('#costaModuleRoot .costa-toolbar-actions button');
    if (btns[1]) btns[1].textContent = t('costa_limpiar', 'Limpiar');
    if (btns[2]) btns[2].textContent = t('costa_actualizar', 'Actualizar Master');

    const chips = document.querySelectorAll('#costaQuickChips .chip-btn');
    if (chips[0]) chips[0].textContent = t('costa_chip_todos', 'Todos');
    if (chips[4]) chips[4].textContent = t('costa_chip_docs', 'Docs < 100%');
  }

  function esVistaCostaActiva() {
    const vistaOk = typeof window.VISTA_ACTIVA === 'undefined' || window.VISTA_ACTIVA === 'candidatos';
    const compOk = typeof window.COMPANIA_ACTIVA === 'undefined' || window.COMPANIA_ACTIVA === 'Costa Crociere';
    return vistaOk && compOk;
  }

  function montarEnHost() {
    const root = document.getElementById('costaModuleRoot');
    const slot = document.getElementById('costaHostSlot');
    if (root && slot && root.parentNode !== slot) slot.appendChild(root);
    return root;
  }

  function syncVisibilidad() {
    const root = montarEnHost();
    const slot = document.getElementById('costaHostSlot');
    const activa = esVistaCostaActiva();
    if (slot) {
      slot.style.display = activa ? 'block' : 'none';
      slot.style.minHeight = '0';
      slot.style.height = activa ? 'auto' : '0';
    }
    if (root) {
      root.style.display = activa ? 'block' : 'none';
      root.style.minHeight = '0';
      root.style.height = activa ? 'auto' : '0';
    }
    aplicarTextosEstaticos();
    return activa;
  }

  function poblarFiltrosParametros() {
    const isEn = lang() === 'en';
    const selEst = document.getElementById('filtroEstatus');
    const selBarco = document.getElementById('filtroBarco');
    const editEst = document.getElementById('editEstatus');
    const editBarco = document.getElementById('editBarco');

    if (selEst) {
      const prev = selEst.value;
      selEst.innerHTML = `<option value="">${esc(t('costa_todos_estatus', 'Todos los estatus'))}</option>` +
        state.parametros.estados.map((st) => `<option value="${esc(st)}">${esc(st)}</option>`).join('');
      selEst.value = prev;
    }

    if (editEst) {
      const prev = editEst.value;
      editEst.innerHTML = state.parametros.estados.map((st) => `<option value="${esc(st)}">${esc(st)}</option>`).join('');
      if (prev) editEst.value = prev;
    }

    if (selBarco) {
      const prev = selBarco.value;
      selBarco.innerHTML = `<option value="">${esc(t('costa_todos_barcos', 'Todos los barcos'))}</option>` +
        state.parametros.barcos.map((b) => `<option value="${esc(b)}">${esc(b)}</option>`).join('');
      selBarco.value = prev;
    }

    if (editBarco) {
      const prev = editBarco.value;
      const sinAsig = isEn ? '-- Unassigned --' : '-- Sin asignar --';
      editBarco.innerHTML = `<option value="">${sinAsig}</option>` +
        state.parametros.barcos.map((b) => `<option value="${esc(b)}">${esc(b)}</option>`).join('');
      if (prev) editBarco.value = prev;
    }
  }

  function renderKpis(cand) {
    const bar = document.getElementById('costaKpisBar');
    if (!bar) return;
    const total = cand.length;
    const pre = cand.filter((c) => normStatus(c.estatus) === 'pre embark').length;
    const emb = cand.filter((c) => normStatus(c.estatus) === 'embarked').length;
    const pend = cand.filter((c) => pctEntero(c) < 100).length;

    bar.innerHTML =
      `<div class="costa-kpi"><div class="costa-kpi-label">${esc(t('costa_total_exp', 'Total Expedientes'))}</div><div class="costa-kpi-val">${total}</div></div>` +
      `<div class="costa-kpi"><div class="costa-kpi-label">Pre embark</div><div class="costa-kpi-val">${pre}</div></div>` +
      `<div class="costa-kpi"><div class="costa-kpi-label">Embarked</div><div class="costa-kpi-val">${emb}</div></div>` +
      `<div class="costa-kpi"><div class="costa-kpi-label">${esc(t('costa_docs_pend', 'Docs Pendientes'))}</div><div class="costa-kpi-val">${pend}</div></div>`;
  }

  function renderMeta(filtrados, total) {
    const meta = document.getElementById('costaResultadosMeta');
    if (!meta) return;
    const isEn = lang() === 'en';
    const vistaTxt = state.modoVista === 'grupos'
      ? (isEn ? 'Groups view' : 'Vista grupos')
      : (isEn ? 'Table view' : 'Vista tabla');
    meta.textContent = `${isEn ? 'Showing ' : 'Mostrando '}${filtrados.length}${isEn ? ' of ' : ' de '}${total} • ${vistaTxt}`;
  }

  function renderGrupos(filtrados) {
    const porStatus = {};
    for (const c of filtrados) {
      const k = normStatus(c.estatus) || 'sin estatus';
      (porStatus[k] ??= []).push(c);
    }

    const usados = {};
    const cards = GRUPOS_COSTA.map((g) => {
      const titulo = t(g.key, g.titulo);
      const subs = g.statuses.map((st) => {
        usados[normStatus(st)] = true;
        return { status: st, items: porStatus[normStatus(st)] || [] };
      });
      const total = subs.reduce((acc, s) => acc + s.items.length, 0);
      return (
        `<div class="costa-card-compact${g.prioridad ? ' is-priority' : ''}" onclick="window.CostaMod.abrirGrupo('${escJs(g.statuses[0])}')">` +
          `<div class="costa-card-top"><div class="costa-card-title">${esc(titulo)}</div><span class="costa-total-pill">${total}</span></div>` +
          `<div class="costa-mini-subcards">${subs.map((s) => `<div class="costa-mini-subcard"><span>${esc(s.status)}</span><strong>${s.items.length}</strong></div>`).join('')}</div>` +
        '</div>'
      );
    });

    const otros = Object.entries(porStatus).filter(([k]) => !usados[k]).flatMap(([, items]) => items);
    if (otros.length) {
      cards.push(
        `<div class="costa-card-compact" onclick="window.CostaMod.abrirGrupo('')">` +
          `<div class="costa-card-top"><div class="costa-card-title">${esc(t('costa_grp_otros', 'Otros estatus / Sin clasificar'))}</div><span class="costa-total-pill">${otros.length}</span></div>` +
          `<div class="costa-mini-subcards"><div class="costa-mini-subcard"><span>${esc(t('costa_grp_sin_map', 'Pendientes de mapear'))}</span><strong>${otros.length}</strong></div></div>` +
        '</div>'
      );
    }

    return `<div class="costa-overview-grid">${cards.join('')}</div>`;
  }

  function renderTabla(filtrados) {
    if (!filtrados.length) {
      return `<div class="costa-empty">${esc(t('costa_vacio', 'No hay expedientes que coincidan con los filtros actuales.'))}</div>`;
    }
    const rows = filtrados.map((c, idx) => {
      const pct = pctEntero(c);
      const bg = colorSemaforo(c);
      const tdBg = ` style="background:${bg};"`;
      const ref = escJs(c.idDoc || c.fila || String(idx));
      return (
        `<tr class="cand-row" style="background:${bg};" onclick="window.CostaMod.abrirExpediente('${ref}')">` +
          `<td${tdBg}><strong>${esc(c.id || '—')}</strong></td>` +
          `<td${tdBg}><strong>${esc(c.nombre || '')}</strong></td>` +
          `<td${tdBg}>${esc(c.posicion || '—')}</td>` +
          `<td${tdBg}><span class="pill-status" style="${estiloBadge(c.estatus)}">${esc(c.estatus || '—')}</span></td>` +
          `<td${tdBg}>${esc(c.barco || '—')}</td>` +
          `<td${tdBg}>${esc(c.puerto || '—')}</td>` +
          `<td${tdBg}><strong>${esc(c.fechaEmbDisplay || c.fechaEmbIso || '—')}</strong></td>` +
          `<td${tdBg}>${esc(c.fechaDesembDisplay || c.fechaDesembIso || '—')}</td>` +
          `<td${tdBg}>${esc(c.fechaEntrevistaDisplay || c.fechaEntrevistaIso || '—')}</td>` +
          `<td${tdBg}><span class="prog-mini"><span style="width:${pct}%"></span></span><strong>${pct}%</strong></td>` +
        '</tr>'
      );
    }).join('');

    return (
      '<div class="table-wrap"><table><thead><tr>' +
        `<th>${esc(t('costa_th_id', 'ID'))}</th>` +
        `<th>${esc(t('costa_th_cand', 'Candidato'))}</th>` +
        `<th>${esc(t('costa_th_pos', 'Posición'))}</th>` +
        `<th>${esc(t('costa_th_est', 'Estatus'))}</th>` +
        `<th>${esc(t('costa_th_barco', 'Barco'))}</th>` +
        `<th>${esc(t('costa_th_puerto', 'Puerto'))}</th>` +
        `<th>${esc(t('costa_th_emb', 'Embarque'))}</th>` +
        `<th>${esc(t('costa_th_desemb', 'Desembarque'))}</th>` +
        `<th>${esc(t('costa_th_ent', 'Entrevista'))}</th>` +
        `<th>${esc(t('costa_th_docs', 'Docs %'))}</th>` +
      `</tr></thead><tbody>${rows}</tbody></table></div>`
    );
  }

  window.CostaMod = {
    syncVisibilidad,

    sincronizarDesdeHost(payload) {
      if (!payload) return;
      if (Array.isArray(payload.candidatos)) state.candidatos = payload.candidatos;
      if (payload.parametros || payload.catalogos) {
        state.parametros = normalizarParametros(payload.parametros || payload.catalogos);
      }
      poblarFiltrosParametros();
      if (!syncVisibilidad()) return;
      this.render();
    },

    async recargar(verbose = false) {
      const isEn = lang() === 'en';
      if (state.cargando) return;
      state.cargando = true;
      try {
        const [snapCand, snapCat] = await Promise.all([
          getDocs(collection(db, COLECCION_CANDIDATOS)),
          getDoc(doc(db, COLECCION_CATALOGOS, 'costa_parametros'))
        ]);
        state.candidatos = snapCand.docs.map((d) => ({ idDoc: d.id, ...d.data() }));
        state.parametros = normalizarParametros(snapCat.exists() ? snapCat.data() : {});

        if (window.STATE) {
          window.STATE.candidatos = state.candidatos;
          window.STATE.catalogos = state.parametros;
          window.STATE.ultimaSincronizacion = serverTimestamp();
        }
        poblarFiltrosParametros();
        if (syncVisibilidad()) this.render();
        if (verbose) toast(isEn ? 'Costa Master updated.' : 'Master Costa actualizado.');
      } catch (err) {
        toast(err?.message || (isEn ? 'Error reading Costa candidates.' : 'Error al leer candidatos de Costa.'));
      } finally {
        state.cargando = false;
      }
    },

    alternarModoVista() {
      state.modoVista = state.modoVista === 'tabla' ? 'grupos' : 'tabla';
      aplicarTextosEstaticos();
      this.render();
    },

    aplicarChip(chip, btn) {
      state.chipActivo = chip || 'todos';
      document.querySelectorAll('#costaQuickChips .chip-btn').forEach((b) => b.classList.remove('active'));
      btn?.classList.add('active');

      const sel = document.getElementById('filtroEstatus');
      if (sel) {
        if (chip === 'pre embark') sel.value = 'Pre embark';
        else if (chip === 'available planning') sel.value = 'Available Planning';
        else if (chip === 'embarked') sel.value = 'Embarked';
        else if (chip === 'todos' || chip === 'pendientes_doc') sel.value = '';
      }
      this.render();
    },

    abrirGrupo(estatus) {
      state.modoVista = 'tabla';
      aplicarTextosEstaticos();
      const sel = document.getElementById('filtroEstatus');
      if (sel) sel.value = estatus || '';
      this.render();
    },

    limpiarFiltros() {
      state.chipActivo = 'todos';
      document.querySelectorAll('#costaQuickChips .chip-btn').forEach((b, i) => b.classList.toggle('active', i === 0));
      for (const id of ['filtroTexto', 'filtroEstatus', 'filtroBarco']) {
        const el = document.getElementById(id);
        if (el) el.value = '';
      }
      this.render();
    },

    abrirExpediente(ref) {
      if (!ref) return;
      window.abrirModal?.(ref);
    },

    render() {
      if (!syncVisibilidad()) return;
      poblarFiltrosParametros();
      const cand = state.candidatos || [];
      renderKpis(cand);

      const q = (document.getElementById('filtroTexto')?.value || '').toLowerCase().trim();
      const est = normStatus(document.getElementById('filtroEstatus')?.value);
      const barco = (document.getElementById('filtroBarco')?.value || '').toLowerCase().trim();

      const filtrados = cand.filter((c) => {
        if (est && normStatus(c.estatus) !== est) return false;
        if (barco && String(c.barco || '').toLowerCase().trim() !== barco) return false;
        if (state.chipActivo === 'pendientes_doc' && pctEntero(c) >= 100) return false;
        if (!q) return true;
        return [c.id, c.nombre, c.posicion, c.estatus, c.barco, c.puerto, c.email, c.pasaporte].join(' ').toLowerCase().includes(q);
      });

      renderMeta(filtrados, cand.length);
      const cont = document.getElementById('costaTarjetasContenedor');
      if (!cont) return;
      cont.innerHTML = state.modoVista === 'grupos' ? renderGrupos(filtrados) : renderTabla(filtrados);
    }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', syncVisibilidad);
  } else {
    syncVisibilidad();
  }
}
