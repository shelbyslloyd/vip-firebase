import { initModuleIdiomas } from './module-idiomas.js';
import { initModuleRolesMetas } from './module-roles-metas.js';
import { initModuleSemaforo } from './module-semaforo.js';
import { initModulePre } from './module-pre.js';
import { initModuleStcw } from './module-stcw.js';
import { initModulePlantillas } from './module-plantillas.js';
import { initModuleCosta } from './module-costa.js';
import { initModuleUsuarios } from './module-usuarios.js';

window.STATE ??= {
  candidatos: [],
  stcwRegistros: [],
  preEntrevistas: [],
  posicionesPre: [],
  targets: [],
  usuarios: [],
  catalogos: {}
};

function arrancarApp() {
  initModuleIdiomas();
  initModuleRolesMetas();
  initModuleSemaforo();
  initModulePre();
  initModuleStcw();
  initModulePlantillas();
  initModuleCosta();
  initModuleUsuarios();

  window.IdiomasMod?.aplicar?.();
  window.aplicarPermisosPorRol?.();
  window.cargarMetasFirestore?.();
  window.CostaMod?.recargar?.(false);
  window.UsuariosMod?.recargar?.(false);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', arrancarApp);
} else {
  arrancarApp();
}
