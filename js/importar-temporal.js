const PESTAÑAS_EXPORTAR = [
  "Master Costa Candidates Listing",
  "Registro Pre Entrevista",
  "STCW_Registros",
  "Usuarios_App",
  "Plantillas_Correo",
  "Metas",
  "Change_LOG",
  "Posiciones_PreEntrevista",
  "Parametros",
  "Catalogos_Dept",
  "Estatus_No_Posicion"
];

function exportarJsonParaFirestore() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const salida = {};

  PESTAÑAS_EXPORTAR.forEach((nombre) => {
    const hoja = ss.getSheetByName(nombre);
    if (!hoja) return;
    const datos = hoja.getDataRange().getValues();
    if (datos.length < 2) {
      salida[nombre] = [];
      return;
    }
    const headers = datos[0].map((h) => String(h || "").trim());
    salida[nombre] = datos
      .slice(1)
      .filter((fila) => fila.some((v) => v !== "" && v !== null))
      .map((fila, idx) => {
        const obj = { _filaOrigen: idx + 2 };
        headers.forEach((col, c) => {
          if (col) obj[col] = fila[c];
        });
        return obj;
      });
  });

  const jsonSafe = JSON.stringify(salida).replace(/</g, "&lt;");
  const html = HtmlService.createHtmlOutput(
    `<textarea id="out" style="width:100%;height:320px;">${jsonSafe}</textarea>` +
    `<button onclick="navigator.clipboard.writeText(document.getElementById('out').value)">Copiar JSON</button>`
  ).setWidth(640).setHeight(400);

  SpreadsheetApp.getUi().showModalDialog(html, "JSON listo para Firestore");
}
