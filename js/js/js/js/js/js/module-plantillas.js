import { db, collection, getDocs, addDoc, updateDoc, deleteDoc, doc, serverTimestamp } from '../firebase-client.js';
import { COLECCIONES } from './config-schema.js';

const COLECCION_PLANTILLAS = COLECCIONES.plantillasCorreo || 'plantillas_correo';

export function initModulePlantillas() {
  let cache = [];

  const esc = (v) => (typeof window.escaparHtml_ === 'function'
    ? window.escaparHtml_(v)
    : String(v ?? '').replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m])));

  const toast = (msg) => window.mostrarToast?.(msg);

  const esAdmin = () => {
    if (typeof window.esUsuarioAdmin === 'function') return window.esUsuarioAdmin();
    return String(window.USUARIO_ACTUAL?.rol || '').toLowerCase() === 'admin';
  };

  function datosDemoPreview() {
    const fila = document.getElementById('editFila')?.value || '';
    const cand = (window.STATE?.candidatos || []).find((c) => String(c.idDoc || c.fila) === String(fila));

    if (cand) {
      return {
        nombre: cand.nombre || 'Candidato Ejemplo',
        NOMBRE: cand.nombre || 'Candidato Ejemplo',
        posicion: cand.posicion || 'Waiter',
        POSICION: cand.posicion || 'Waiter',
        compania: window.COMPANIA_ACTIVA || 'Costa Crociere',
        barco: cand.barco || 'Costa Toscana',
        puerto: cand.puerto || 'Amber Cove',
        fechaEmb: cand.fechaEmbDisplay || cand.fechaEmbIso || '15/01/2027',
        compliance: cand.compliance || '100%',
        extra: ''
      };
    }

    return {
      nombre: 'Juan Pérez',
      NOMBRE: 'Juan Pérez',
      posicion: 'Assistant Waiter',
      POSICION: 'Assistant Waiter',
      compania: 'Costa Crociere',
      barco: 'Costa Smeralda',
      puerto: 'La Romana',
      fechaEmb: '15/01/2027',
      compliance: '85%',
      extra: ''
    };
  }

  function renderLocal(texto, datos) {
    return String(texto || '').replace(/\{\{(\w+)\}\}/g, (_, k) => (datos[k] !== undefined ? String(datos[k]) : ''));
  }

  async function cargarPlantillasFirestore() {
    const snap = await getDocs(collection(db, COLECCION_PLANTILLAS));
    const lista = snap.docs.map((d) => ({ idDoc: d.id, ...d.data() }));
    window.poblarSelectorPlantillasModal_(lista);
    return lista;
  }

  window.cambiarTabPlantilla = (tab) => {
    const esPreview = tab === 'preview';
    document.getElementById('tplPanelEditor').style.display = esPreview ? 'none' : 'block';
    document.getElementById('tplPanelPreview').style.display = esPreview ? 'block' : 'none';
    document.getElementById('tabTplEditor').className = esPreview ? 'btn btn-outline' : 'btn btn-primary';
    document.getElementById('tabTplPreview').className = esPreview ? 'btn btn-primary' : 'btn btn-outline';

    if (esPreview) {
      const d = datosDemoPreview();
      document.getElementById('tplPreviewAsunto').textContent = renderLocal(document.getElementById('tplAsunto').value, d);
      const cuerpo = renderLocal(document.getElementById('tplCuerpo').value, d);
      const esHtml = /<[a-z][\s\S]*>/i.test(cuerpo);
      document.getElementById('tplPreviewCuerpo').innerHTML = esHtml
        ? cuerpo
        : `<pre style="white-space:pre-wrap;margin:0;font-family:inherit;">${esc(cuerpo)}</pre>`;
    }
  };

  window.insertarVariableTpl = (token) => {
    const ta = document.getElementById('tplCuerpo');
    if (!ta) return;
    const start = ta.selectionStart || 0;
    const end = ta.selectionEnd || 0;
    const val = ta.value;
    ta.value = val.slice(0, start) + token + val.slice(end);
    ta.focus();
    ta.selectionStart = ta.selectionEnd = start + token.length;
  };

  window.asegurarBotonPlantillasModal_ = () => {
    const bloque = document.getElementById('bloqueCorreoModal');
    if (!bloque || !esAdmin() || document.getElementById('btnAbrirConfigPlantillas')) return;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.id = 'btnAbrirConfigPlantillas';
    btn.className = 'btn btn-outline';
    btn.textContent = 'Plantillas';
    btn.onclick = window.abrirModalPlantillas;
    const cont = bloque.querySelector('div:last-child');
    if (cont) cont.appendChild(btn);
  };

  window.poblarSelectorPlantillasModal_ = (list) => {
    cache = Array.isArray(list) ? list : [];
    const selModal = document.getElementById('selectPlantillaCorreo');
    if (selModal && cache.length) {
      const prev = selModal.value;
      selModal.innerHTML = cache
        .filter((p) => p.activa !== false)
        .map((p) => `<option value="${esc(p.id)}">${esc(`${p.id}. ${p.nombre}`)}</option>`)
        .join('');
      if (prev) selModal.value = prev;
    }
    const selCfg = document.getElementById('selPlantillaConfig');
    if (selCfg) {
      const prevCfg = selCfg.value;
      selCfg.innerHTML = '<option value="">-- Nueva plantilla --</option>' + cache
        .map((p, i) => `<option value="${i}">${esc(`${p.id} - ${p.nombre}${p.activa === false ? ' (Inactiva)' : ''}`)}</option>`)
        .join('');
      if (prevCfg !== '') selCfg.value = prevCfg;
    }
  };

  window.abrirModalPlantillas = async () => {
    if (!esAdmin()) return toast('Solo admin.');
    document.getElementById('modalPlantillasBackdrop').style.display = 'flex';
    window.cambiarTabPlantilla('editor');
    try {
      await cargarPlantillasFirestore();
      window.nuevaPlantillaForm();
    } catch (err) {
      toast(err?.message || 'No se pudieron cargar las plantillas.');
    }
  };

  window.cerrarModalPlantillas = () => {
    const m = document.getElementById('modalPlantillasBackdrop');
    if (m) m.style.display = 'none';
  };

  window.nuevaPlantillaForm = () => {
    document.getElementById('selPlantillaConfig').value = '';
    document.getElementById('tplFila').value = '';
    document.getElementById('tplId').value = '';
    document.getElementById('tplNombre').value = '';
    document.getElementById('tplAsunto').value = '';
    document.getElementById('tplCuerpo').value = '';
    document.getElementById('tplActiva').checked = true;
    document.getElementById('btnEliminarPlantilla').style.display = 'none';
    document.getElementById('btnDuplicarPlantilla').style.display = 'none';
  };

  window.cargarPlantillaEnForm = () => {
    const idx = document.getElementById('selPlantillaConfig').value;
    if (idx === '') return window.nuevaPlantillaForm();
    const p = cache[Number(idx)];
    if (!p) return;
    document.getElementById('tplFila').value = p.idDoc || p.fila || '';
    document.getElementById('tplId').value = p.id || '';
    document.getElementById('tplNombre').value = p.nombre || '';
    document.getElementById('tplAsunto').value = p.asunto || '';
    document.getElementById('tplCuerpo').value = p.cuerpo || '';
    document.getElementById('tplActiva').checked = p.activa !== false;
    document.getElementById('btnEliminarPlantilla').style.display = 'inline-flex';
    document.getElementById('btnDuplicarPlantilla').style.display = 'inline-flex';
  };

  window.duplicarPlantillaActual = () => {
    document.getElementById('tplFila').value = '';
    document.getElementById('selPlantillaConfig').value = '';
    document.getElementById('tplId').value = '';
    document.getElementById('tplNombre').value = `${document.getElementById('tplNombre').value || ''} (Copia)`;
    document.getElementById('btnEliminarPlantilla').style.display = 'none';
    document.getElementById('btnDuplicarPlantilla').style.display = 'none';
    toast('Copia lista. Asigna un nuevo ID y guarda.');
  };

  window.guardarPlantillaConfig = async () => {
    if (!esAdmin()) return toast('Solo admin.');
    const idDoc = document.getElementById('tplFila').value.trim();
    const payload = {
      id: document.getElementById('tplId').value.trim(),
      nombre: document.getElementById('tplNombre').value.trim(),
      asunto: document.getElementById('tplAsunto').value.trim(),
      cuerpo: document.getElementById('tplCuerpo').value,
      activa: document.getElementById('tplActiva').checked,
      actualizadoEn: serverTimestamp()
    };
    if (!payload.id || !payload.nombre || !payload.asunto) {
      return toast('Completa ID, nombre y asunto.');
    }
    try {
      if (idDoc) {
        await updateDoc(doc(db, COLECCION_PLANTILLAS, idDoc), payload);
      } else {
        await addDoc(collection(db, COLECCION_PLANTILLAS), payload);
      }
      toast('Plantilla guardada.');
      await cargarPlantillasFirestore();
      window.nuevaPlantillaForm();
    } catch (err) {
      toast(err?.message || 'Error al guardar.');
    }
  };

  window.eliminarPlantillaActual = async () => {
    if (!esAdmin()) return toast('Solo admin.');
    const idDoc = document.getElementById('tplFila').value.trim();
    if (!idDoc || !confirm('¿Eliminar esta plantilla?')) return;
    try {
      await deleteDoc(doc(db, COLECCION_PLANTILLAS, idDoc));
      toast('Plantilla eliminada.');
      await cargarPlantillasFirestore();
      window.nuevaPlantillaForm();
    } catch (err) {
      toast(err?.message || 'Error al eliminar.');
    }
  };

  window.probarPlantillaConfig = () => {
    if (!esAdmin()) return toast('Solo admin.');
    const destino = document.getElementById('tplCorreoPrueba').value.trim();
    if (!destino) return toast('Indica un correo de destino.');
    const d = datosDemoPreview();
    const asunto = renderLocal(document.getElementById('tplAsunto').value, d);
    const cuerpoTexto = renderLocal(document.getElementById('tplCuerpo').value, d).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    window.open(`mailto:${encodeURIComponent(destino)}?subject=${encodeURIComponent(asunto)}&body=${encodeURIComponent(cuerpoTexto)}`, '_blank');
  };
}
