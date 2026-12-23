import { db, collection, getDocs, addDoc } from '../firebase-client.js';
import { COLECCIONES, DEPARTAMENTOS_PRE_BASE, PARAMETROS_DEFAULT } from './config-schema.js';
import { calcularComplianceCandidato, fechaIso, generarCodigoPre } from './utils-compliance.js';
import {
  crearCandidato,
  guardarCandidato,
  eliminarCandidato,
  guardarPreEntrevista,
  guardarRegistroStcw,
  listarPlantillas,
  guardarPlantilla,
  previsualizarPlantilla,
  guardarMetaNaviera,
  eliminarMetaNaviera,
  registrarLog
} from './firestore-models.js';

export function initModalsController() {
  const state = {
    candidatoActual: null,
    metas: [],
    plantillas: [],
    posicionesCatalogo: [],
    notificaciones: [],
    notifTab: 'todas',
    preConfirmPendiente: null
  };

  function el(id) {
    return document.getElementById(id);
  }

  function mostrarModal(id, visible = true) {
    const node = el(id);
    if (node) node.style.display = visible ? 'flex' : 'none';
  }

  function toast(mensaje) {
    const box = el('toast');
    if (!box) return;
    box.textContent = mensaje;
    box.style.display = 'block';
    clearTimeout(toast._t);
    toast._t = setTimeout(() => {
      box.style.display = 'none';
    }, 3200);
  }

  function rellenarSelect(id, opciones, valorActual = '') {
    const sel = el(id);
    if (!sel) return;
    const lista = Array.isArray(opciones) && opciones.length ? opciones : [''];
    sel.innerHTML = '';
    for (const op of lista) {
      const opt = document.createElement('option');
      opt.value = op;
      opt.textContent = op;
      if (op === valorActual) opt.selected = true;
      sel.appendChild(opt);
    }
  }

  function poblarCatalogosModal(cand = {}) {
    const p = PARAMETROS_DEFAULT;
    rellenarSelect('editEstatus', p.estados, cand.estatus || '');
    rellenarSelect('editBarco', p.barcos, cand.barco || '');
    rellenarSelect('editXpert', p.xpert, cand.xpert || '');
    rellenarSelect('editVisaC1D', p.checks, cand.visaC1D || '');
    rellenarSelect('editVisaItaliana', p.checks, cand.visaItaliana || '');
    rellenarSelect('editMedicalCert', p.checks, cand.medicalCert || '');
    rellenarSelect('editMmr', p.vacunas, cand.mmr || '');
    rellenarSelect('editVaricela', p.vacunas, cand.varicela || '');
    rellenarSelect('editCursosStcw', p.checks, cand.cursosStcw || '');
    rellenarSelect('editContrato', p.checks, cand.contrato || '');
    rellenarSelect('editMedFit', p.checks, cand.medFit || '');
    rellenarSelect('editTb', p.checks, cand.tb || '');
    rellenarSelect('editCultivos', p.checks, cand.cultivos || '');

    const dlPuertos = el('listaPuertosDatalist');
    if (dlPuertos) {
      dlPuertos.innerHTML = p.puertos.map((pt) => `<option value="${pt}"></option>`).join('');
    }
  }

  window.abrirModalAlerta = (html = 'Motor listo.') => {
    const body = el('alertaCuerpo');
    if (body) body.innerHTML = html;
    mostrarModal('modalAlertaBackdrop', true);
  };

  window.cerrarModalAlerta = () => mostrarModal('modalAlertaBackdrop', false);

  window.abrirModalNuevo = () => {
    state.candidatoActual = null;
    if (el('modalNombre')) el('modalNombre').textContent = 'Nuevo Candidato';
    if (el('modalSub')) el('modalSub').textContent = 'Costa Crociere';
    if (el('editFila')) el('editFila').value = '';
    ['editId', 'editNombre', 'editPosicion', 'editEmail', 'editPuerto', 'editFechaEmb', 'editFechaDesemb', 'editFechaEnt', 'editPasaporte', 'editCompliance'].forEach((id) => {
      if (el(id)) el(id).value = '';
    });
    poblarCatalogosModal({});
    if (el('btnEliminarCandidato')) el('btnEliminarCandidato').style.display = 'none';
    if (el('previewCorreoBox')) el('previewCorreoBox').style.display = 'none';
    mostrarModal('modalBackdrop', true);
  };

  window.abrirModalCandidato = (cand) => {
    state.candidatoActual = cand || null;
    if (el('modalNombre')) el('modalNombre').textContent = cand?.nombre || 'Candidato';
    if (el('modalSub')) el('modalSub').textContent = cand?.id ? `ID: ${cand.id}` : '';
    if (el('editFila')) el('editFila').value = cand?.idDoc || '';
    if (el('editId')) el('editId').value = cand?.id || '';
    if (el('editNombre')) el('editNombre').value = cand?.nombre || '';
    if (el('editPosicion')) el('editPosicion').value = cand?.posicion || '';
    if (el('editEmail')) el('editEmail').value = cand?.email || '';
    if (el('editPuerto')) el('editPuerto').value = cand?.puerto || '';
    if (el('editFechaEmb')) el('editFechaEmb').value = fechaIso(cand?.fechaEmbIso);
    if (el('editFechaDesemb')) el('editFechaDesemb').value = fechaIso(cand?.fechaDesembIso);
    if (el('editFechaEnt')) el('editFechaEnt').value = fechaIso(cand?.fechaEntrevistaIso);
    if (el('editPasaporte')) el('editPasaporte').value = cand?.pasaporte || '';
    if (el('editCompliance')) el('editCompliance').value = cand?.compliance || '';
    poblarCatalogosModal(cand || {});
    if (el('btnEliminarCandidato')) el('btnEliminarCandidato').style.display = cand?.idDoc ? '' : 'none';
    if (el('previewCorreoBox')) el('previewCorreoBox').style.display = 'none';
    mostrarModal('modalBackdrop', true);
  };

  window.cerrarModal = () => mostrarModal('modalBackdrop', false);

  window.guardarFicha = async () => {
    const payload = {
      id: el('editId')?.value?.trim() || '',
      nombre: el('editNombre')?.value?.trim() || '',
      posicion: el('editPosicion')?.value?.trim() || '',
      email: el('editEmail')?.value?.trim() || '',
      estatus: el('editEstatus')?.value || '',
      barco: el('editBarco')?.value || '',
      puerto: el('editPuerto')?.value?.trim() || '',
      fechaEmbIso: el('editFechaEmb')?.value || '',
      fechaDesembIso: el('editFechaDesemb')?.value || '',
      fechaEntrevistaIso: el('editFechaEnt')?.value || '',
      pasaporte: el('editPasaporte')?.value?.trim() || '',
      xpert: el('editXpert')?.value || '',
      visaC1D: el('editVisaC1D')?.value || '',
      visaItaliana: el('editVisaItaliana')?.value || '',
      medicalCert: el('editMedicalCert')?.value || '',
      mmr: el('editMmr')?.value || '',
      varicela: el('editVaricela')?.value || '',
      cursosStcw: el('editCursosStcw')?.value || '',
      contrato: el('editContrato')?.value || '',
      medFit: el('editMedFit')?.value || '',
      tb: el('editTb')?.value || '',
      cultivos: el('editCultivos')?.value || '',
      compliance: el('editCompliance')?.value?.trim() || calcularComplianceCandidato({
        pasaporte: el('editPasaporte')?.value,
        visaC1D: el('editVisaC1D')?.value,
        visaItaliana: el('editVisaItaliana')?.value,
        medicalCert: el('editMedicalCert')?.value,
        cursosStcw: el('editCursosStcw')?.value,
        xpert: el('editXpert')?.value,
        contrato: el('editContrato')?.value,
        medFit: el('editMedFit')?.value,
        mmr: el('editMmr')?.value,
        varicela: el('editVaricela')?.value,
        tb: el('editTb')?.value,
        cultivos: el('editCultivos')?.value
      })
    };

    if (!payload.nombre) {
      toast('El nombre es obligatorio.');
      return;
    }

    const idDoc = el('editFila')?.value?.trim();
    if (idDoc) {
      await guardarCandidato(idDoc, payload, state.candidatoActual?.estatus || '');
      toast('Candidato actualizado.');
    } else {
      await crearCandidato(payload);
      toast('Candidato creado.');
    }
    window.cerrarModal();
  };

  window.eliminarCandidatoActual = async () => {
    const idDoc = el('editFila')?.value?.trim();
    if (!idDoc) return;
    await eliminarCandidato(idDoc, el('editNombre')?.value || '');
    toast('Candidato eliminado.');
    window.cerrarModal();
  };

  async function cargarPlantillasCache() {
    state.plantillas = await listarPlantillas().catch(() => []);
    const sel = el('selectPlantillaCorreo');
    if (sel && state.plantillas.length) {
      sel.innerHTML = state.plantillas
        .map((p) => `<option value="${p.id}">${p.id}. ${p.nombre}</option>`)
        .join('');
    }
  }

  window.previsualizarCorreoModal = async () => {
    if (!state.plantillas.length) await cargarPlantillasCache();
    const idTpl = el('selectPlantillaCorreo')?.value || '1';
    const tpl = state.plantillas.find((p) => String(p.id) === String(idTpl)) || state.plantillas[0];
    const cand = {
      nombre: el('editNombre')?.value || '',
      posicion: el('editPosicion')?.value || '',
      email: el('editEmail')?.value || '',
      barco: el('editBarco')?.value || '',
      puerto: el('editPuerto')?.value || '',
      fechaEmbIso: el('editFechaEmb')?.value || '',
      compliance: el('editCompliance')?.value || ''
    };
    const prev = previsualizarPlantilla(tpl, cand);
    if (el('previewCorreoPara')) el('previewCorreoPara').textContent = prev.email || '-';
    if (el('previewCorreoAsunto')) el('previewCorreoAsunto').textContent = prev.asunto || '-';
    if (el('previewCorreoCuerpo')) el('previewCorreoCuerpo').textContent = prev.cuerpo || '';
    if (el('previewCorreoBox')) el('previewCorreoBox').style.display = 'block';
  };

  window.abrirModalPlantillas = async () => {
    await cargarPlantillasCache();
    const nombre = prompt('Nombre de plantilla:');
    if (!nombre) return;
    const asunto = prompt('Asunto:');
    if (!asunto) return;
    const cuerpo = prompt('Cuerpo (usa {{nombre}}, {{barco}}):') || '';
    await guardarPlantilla({ id: String(Date.now()).slice(-4), nombre, asunto, cuerpo, activa: true });
    await cargarPlantillasCache();
    toast('Plantilla guardada.');
  };

  window.enviarCorreoDesdeModal = async () => {
    await window.previsualizarCorreoModal();
    const para = el('previewCorreoPara')?.textContent || '';
    const asunto = el('previewCorreoAsunto')?.textContent || '';
    const cuerpo = el('previewCorreoCuerpo')?.textContent || '';
    if (para && para !== '-') {
      window.location.href = `mailto:${encodeURIComponent(para)}?subject=${encodeURIComponent(asunto)}&body=${encodeURIComponent(cuerpo)}`;
    }
    await registrarLog('abierto', el('editId')?.value || '', el('editNombre')?.value || '', 'correo_preparado', '', para);
    toast('Vista previa lista para enviar.');
  };

  async function cargarCatalogoPosicionesPre() {
    const snap = await getDocs(collection(db, COLECCIONES.posicionesPre)).catch(() => ({ docs: [] }));
    state.posicionesCatalogo = snap.docs.map((d) => ({ idDoc: d.id, ...d.data() }));
    const selDept = el('preFiltroDepartamento');
    if (selDept) {
      selDept.innerHTML = '<option value="">Todos los departamentos</option>' +
        DEPARTAMENTOS_PRE_BASE.map((d) => `<option value="${d}">${d}</option>`).join('');
    }
    window.filtrarDatalistPosicionesPorDept();
  }

  window.filtrarDatalistPosicionesPorDept = () => {
    const dept = el('preFiltroDepartamento')?.value || '';
    const dl = el('listaPosicionesPreDatalist');
    if (!dl) return;
    const items = state.posicionesCatalogo.filter((p) => !dept || p.departamento === dept);
    dl.innerHTML = items.map((p) => `<option value="${p.posicion || ''}"></option>`).join('');
  };

  window.syncDetallePosicionPre_ = (inputId, outId) => {
    const val = (el(inputId)?.value || '').trim().toLowerCase();
    const found = state.posicionesCatalogo.find((p) => String(p.posicion || '').toLowerCase() === val);
    if (el(outId)) el(outId).textContent = found ? `${found.departamento || ''} • ${found.estado || ''}` : '';
  };

  window.guardarNuevaPosicionPreDesdeModal = async (inputId) => {
    const posicion = (el(inputId)?.value || '').trim();
    if (!posicion) return toast('Escribe una posición primero.');
    const departamento = el('preFiltroDepartamento')?.value || DEPARTAMENTOS_PRE_BASE[0];
    await addDoc(collection(db, COLECCIONES.posicionesPre), { posicion, departamento, estado: 'Activa' });
    await cargarCatalogoPosicionesPre();
    toast('Posición guardada en catálogo.');
  };

  window.actualizarVistaPreviaCodigoPre = () => {
    const cod = generarCodigoPre(el('preNombre')?.value, el('preApellidos')?.value, el('preFechaEntrevista')?.value);
    if (el('preNumeroArchivo') && !el('preFila')?.value) el('preNumeroArchivo').value = cod;
  };

  window.onCambioFechaPreEntrevista = () => {
    window.actualizarVistaPreviaCodigoPre();
    const val = el('preFechaEntrevista')?.value;
    if (el('preFechaDiaAviso')) el('preFechaDiaAviso').textContent = val ? `Fecha seleccionada: ${val}` : '';
  };

  window.normalizarCampoSexoEnVivo = (inp) => {
    if (!inp) return;
    const v = inp.value.trim().toLowerCase();
    if (v === 'm' || v === 'masculino') inp.value = 'M';
    if (v === 'f' || v === 'femenino') inp.value = 'F';
  };

  window.sanitizarTelefonoPre = (inp) => {
    if (inp) inp.value = inp.value.replace(/\D+/g, '').slice(0, 10);
  };

  window.abrirModalPreNuevo = async () => {
    await cargarCatalogoPosicionesPre();
    if (el('preFila')) el('preFila').value = '';
    ['preNumeroArchivo', 'preNombre', 'preApellidos', 'preSexo', 'preFechaNac', 'preFechaEntrevista', 'preTelefono', 'preEmail', 'prePasaporte', 'prePosicionAsignada', 'prePosicionAplicada', 'preComentarios'].forEach((id) => {
      if (el(id)) el(id).value = '';
    });
    if (el('preCorreoPosicionEnviado')) el('preCorreoPosicionEnviado').checked = false;
    mostrarModal('modalPreBackdrop', true);
  };

  window.cerrarModalPre = () => mostrarModal('modalPreBackdrop', false);

  window.prepararConfirmacionPre = () => {
    window.actualizarVistaPreviaCodigoPre();
    const payload = {
      idDoc: el('preFila')?.value?.trim() || '',
      numeroArchivo: el('preNumeroArchivo')?.value?.trim() || '',
      nombre: el('preNombre')?.value?.trim() || '',
      apellidos: el('preApellidos')?.value?.trim() || '',
      sexo: el('preSexo')?.value?.trim() || '',
      fechaNacIso: el('preFechaNac')?.value || '',
      fechaIso: el('preFechaEntrevista')?.value || '',
      telefono: el('preTelefono')?.value?.trim() || '',
      email: el('preEmail')?.value?.trim() || '',
      pasaporte: el('prePasaporte')?.value?.trim() || '',
      posicionAsignada: el('prePosicionAsignada')?.value?.trim() || '',
      posicionAplicada: el('prePosicionAplicada')?.value?.trim() || '',
      comentarios: el('preComentarios')?.value?.trim() || '',
      correoPosicionEnviado: Boolean(el('preCorreoPosicionEnviado')?.checked)
    };
    state.preConfirmPendiente = payload;
    if (el('preResumenConfirmacion')) {
      el('preResumenConfirmacion').textContent =
        `Archivo: ${payload.numeroArchivo} | Candidato: ${payload.nombre} ${payload.apellidos} | Posición: ${payload.posicionAsignada || payload.posicionAplicada || '-'}`;
    }
    mostrarModal('modalPreConfirmBackdrop', true);
  };

  window.cerrarConfirmacionPre = () => mostrarModal('modalPreConfirmBackdrop', false);

  window.confirmarYGuardarPreDefinitivo = async () => {
    if (!state.preConfirmPendiente) return;
    await guardarPreEntrevista(state.preConfirmPendiente);
    state.preConfirmPendiente = null;
    window.cerrarConfirmacionPre();
    window.cerrarModalPre();
    await window.cargarDatos?.(true);
    toast('Pre entrevista guardada.');
  };

  window.enviarAlertaOficinaPre = async () => {
    await registrarLog('abierto', el('preNumeroArchivo')?.value || '', `${el('preNombre')?.value || ''} ${el('preApellidos')?.value || ''}`.trim(), 'alerta_oficina_pre', '', 'vipcaribbean@yahoo.com');
    toast('Alerta registrada para oficina.');
  };

  window.eliminarCandidatoPre = () => {
    window.cerrarModalPre();
    toast('Usa Archivar desde la tabla de Pre entrevista.');
  };

  window.abrirModalStcwNuevo = async () => {
    const matricula = prompt('Matrícula STCW:');
    if (!matricula) return;
    const nombre = prompt('Nombre completo:');
    if (!nombre) return;
    const totalUsd = Number(prompt('Total USD:', '1100') || 0);
    const montoPagado = Number(prompt('Monto pagado USD:', '0') || 0);
    await guardarRegistroStcw({ matricula, nombre, totalUsd, montoPagado });
    await window.cargarDatos?.(true);
    toast('Registro STCW guardado.');
  };

  window.abrirModalStcwEditar = async (r) => {
    const abonado = Number(prompt(`Monto pagado actual (${r.montoPagado}) para ${r.nombre}:`, r.montoPagado) ?? r.montoPagado);
    await guardarRegistroStcw({ ...r, montoPagado: abonado });
    await window.cargarDatos?.(true);
    toast('STCW actualizado.');
  };

  window.abrirModalMeta = (meta = null, idx = '') => {
    if (el('metaIndexEdit')) el('metaIndexEdit').value = String(idx);
    if (el('metaCompania')) el('metaCompania').value = meta?.compania || 'Costa Crociere';
    if (el('metaDepartamento')) el('metaDepartamento').value = meta?.departamento || '';
    if (el('metaPosicion')) el('metaPosicion').value = meta?.posicion || '';
    if (el('metaIdiomas')) el('metaIdiomas').value = meta?.idiomas || '';
    if (el('metaCantidad')) el('metaCantidad').value = meta?.meta ?? 0;
    if (el('metaAvance')) el('metaAvance').value = meta?.avance ?? 0;
    if (el('metaPeriodo')) el('metaPeriodo').value = meta?.periodo || '';
    if (el('metaEstatus')) el('metaEstatus').value = meta?.estatus || '';
    if (el('btnEliminarMeta')) el('btnEliminarMeta').style.display = meta?.idDoc ? '' : 'none';
    mostrarModal('modalMetaBackdrop', true);
  };

  window.cerrarModalMeta = () => mostrarModal('modalMetaBackdrop', false);

  window.guardarMetaNaviera = async () => {
    await guardarMetaNaviera({
      compania: el('metaCompania')?.value || '',
      departamento: el('metaDepartamento')?.value || '',
      posicion: el('metaPosicion')?.value || '',
      idiomas: el('metaIdiomas')?.value || '',
      meta: el('metaCantidad')?.value || 0,
      avance: el('metaAvance')?.value || 0,
      periodo: el('metaPeriodo')?.value || '',
      estatus: el('metaEstatus')?.value || ''
    });
    window.cerrarModalMeta();
    await window.cargarDatos?.(true);
    toast('Meta guardada.');
  };

  window.eliminarMetaActual = async () => {
    const idx = Number(el('metaIndexEdit')?.value);
    const meta = state.metas[idx];
    if (!meta?.idDoc) return;
    await eliminarMetaNaviera(meta.idDoc);
    window.cerrarModalMeta();
    await window.cargarDatos?.(true);
    toast('Meta eliminada.');
  };

  window.notifTogglePanel = () => {
    const drawer = el('notifDrawer');
    if (!drawer) return;
    drawer.style.display = drawer.style.display === 'none' || !drawer.style.display ? 'block' : 'none';
  };

  window.notifSetTab = (tab, btn) => {
    state.notifTab = tab;
    document.querySelectorAll('#notifTabs .notif-tab').forEach((b) => b.classList.toggle('is-active', b === btn));
  };

  window.notifMarcarTodasLeidas = () => {
    state.notificaciones = state.notificaciones.map((n) => ({ ...n, leida: true }));
    toast('Notificaciones marcadas como leídas.');
  };

  cargarPlantillasCache();
}
