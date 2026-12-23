export function esActivo(val) {
  if (val === true) return true;
  const s = String(val ?? '').trim().toLowerCase();
  return ['true', 'activo', '1', 'yes', 'sí', 'si'].includes(s);
}

export function fechaIso(v) {
  if (!v) return '';
  if (v instanceof Date && !Number.isNaN(v.getTime())) {
    return v.toISOString().slice(0, 10);
  }
  if (typeof v === 'object' && typeof v.toDate === 'function') {
    const d = v.toDate();
    return Number.isNaN(d.getTime()) ? '' : d.toISOString().slice(0, 10);
  }
  const s = String(v).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const m = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
  if (m) {
    return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  }
  return s.slice(0, 10);
}

export function fechaDisplay(v) {
  const iso = fechaIso(v);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return String(v || '');
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
}

export function esValorCumplido(val) {
  const s = String(val || '').trim().toLowerCase();
  if (!s) return false;
  return !['pending', 'pendiente', 'missing', 'expired', 'failed', 'no', 'false', 'n/a', '-', '0'].includes(s);
}

export function calcularComplianceCandidato(c = {}) {
  const pesos = [
    { key: 'pasaporte', peso: 10 },
    { key: 'visaC1D', peso: 10 },
    { key: 'visaItaliana', peso: 10 },
    { key: 'medicalCert', peso: 10 },
    { key: 'cursosStcw', peso: 10 },
    { key: 'xpert', peso: 8 },
    { key: 'contrato', peso: 8 },
    { key: 'medFit', peso: 8 },
    { key: 'mmr', peso: 7 },
    { key: 'varicela', peso: 7 },
    { key: 'tb', peso: 6 },
    { key: 'cultivos', peso: 6 }
  ];

  const total = pesos.reduce((acc, item) => acc + (esValorCumplido(c[item.key]) ? item.peso : 0), 0);
  return `${Math.round(total)}%`;
}

export function normalizarCompliance(valor, candidato = {}) {
  if (valor !== '' && valor !== null && valor !== undefined) {
    if (typeof valor === 'number') {
      const n = valor > 0 && valor <= 1 ? valor * 100 : valor;
      return `${Math.round(Math.max(0, Math.min(100, n)))}%`;
    }
    const txt = String(valor).trim();
    const tienePct = txt.includes('%');
    let n = parseFloat(txt.replace('%', '').replace(',', '.'));
    if (!Number.isNaN(n)) {
      if (!tienePct && n > 0 && n <= 1) n *= 100;
      return `${Math.round(Math.max(0, Math.min(100, n)))}%`;
    }
  }
  return calcularComplianceCandidato(candidato);
}

export function renderPlantilla(texto, datos = {}) {
  return String(texto || '').replace(/\{\{(\w+)\}\}/g, (_, k) => String(datos[k] ?? ''));
}

export function generarCodigoPre(nombre = '', apellidos = '', fechaIsoStr = '') {
  const p = fechaIso(fechaIsoStr).split('-');
  const iniN = String(nombre || 'X')[0].toUpperCase();
  const iniA = String(apellidos || 'X')[0].toUpperCase();
  if (p.length === 3) return `PRE${p[2]}${p[1]}${p[0].slice(-2)}${iniN}${iniA}`;
  return `PRE-${Date.now().toString().slice(-5)}${iniN}${iniA}`;
}
