/**
 * ============================================================================
 * MÓDULO AUXILIAR DE REGLAS Y CÁLCULOS DEL CENTRO — AGROACOPIO
 * Archivo: backend\pb_hooks\reglas_centro.js
 * ============================================================================
 *
 * EXPLICACIÓN PARA PROGRAMADORES JAVA:
 * - Piensa en este archivo como una clase de servicio utilitaria en Java
 *   (por ejemplo "public final class ReglasCentroService"), con métodos puros
 *   y consultas transaccionales reutilizadas por los controladores/interceptores.
 * - En PocketBase, los archivos ".pb.js" ejecutan cada petición HTTP en una
 *   máquina virtual aislada (pool de hilos/VMs). Por eso, las funciones
 *   compartidas se exportan con "module.exports = { ... }" en un archivo ".js"
 *   normal y se importan con "require(`${__hooks}/reglas_centro.js`)" (equivalente
 *   al "import" de un paquete en Java).
 */

/**
 * Redondea un número decimal a 2 cifras decimales exactas.
 * Equivalente en Java a BigDecimal.setScale(2, RoundingMode.HALF_UP).
 */
function redondear2(valor) {
  const n = Number(valor || 0);
  if (!Number.isFinite(n)) return 0;
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

/**
 * Devuelve el factor de pago según la calidad del lote:
 *   A = 100 % (1.00)
 *   B =  70 % (0.70)
 *   C =  40 % (0.40)
 */
function factorCalidad(calidad) {
  if (calidad === "A") return 1.0;
  if (calidad === "B") return 0.7;
  if (calidad === "C") return 0.4;
  return 0;
}

/**
 * Calcula el peso neto de un lote:
 *   pesoNeto = pesoBruto - pesoRecipiente
 * NO se guarda en la base de datos; siempre se calcula.
 */
function calcularPesoNeto(pesoBruto, pesoRecipiente) {
  return redondear2(Number(pesoBruto || 0) - Number(pesoRecipiente || 0));
}

/**
 * Calcula el valor económico acreditado de un lote aceptado:
 *   valor = pesoNeto * precioKilo * factorCalidad
 * NO se guarda en la base de datos; siempre se calcula.
 */
function calcularValorLote(pesoBruto, pesoRecipiente, precioKilo, calidad) {
  const pesoNeto = calcularPesoNeto(pesoBruto, pesoRecipiente);
  const factor = factorCalidad(calidad);
  if (pesoNeto <= 0 || factor <= 0 || Number(precioKilo || 0) <= 0) {
    return 0;
  }
  return redondear2(pesoNeto * Number(precioKilo) * factor);
}

/**
 * Obtiene la fecha calendario local del servidor en formato ISO "YYYY-MM-DD".
 * Equivalente en Java a LocalDate.now().toString().
 */
function obtenerHoyLocalISO() {
  const ahora = new Date();
  const anio = ahora.getFullYear();
  const mes = String(ahora.getMonth() + 1).padStart(2, "0");
  const dia = String(ahora.getDate()).padStart(2, "0");
  return `${anio}-${mes}-${dia}`;
}

/**
 * Extrae los primeros 10 caracteres "YYYY-MM-DD" de cualquier cadena de fecha
 * de PocketBase (por ejemplo "2026-11-29 12:00:00.000Z" -> "2026-11-29").
 */
function extraerFechaISO(cadenaFecha) {
  if (!cadenaFecha) return "";
  const limpia = String(cadenaFecha).trim();
  const coincidencia = limpia.match(/^(\d{4}-\d{2}-\d{2})/);
  return coincidencia ? coincidencia[1] : "";
}

/**
 * Suma un número entero de días calendario a una fecha "YYYY-MM-DD".
 * Equivalente en Java a LocalDate.parse(fechaISO).plusDays(dias).toString().
 */
function sumarDiasISO(fechaISO, dias) {
  const base = extraerFechaISO(fechaISO);
  if (!base) return "";
  const partes = base.split("-");
  const anio = parseInt(partes[0], 10);
  const mes = parseInt(partes[1], 10) - 1;
  const dia = parseInt(partes[2], 10);
  const utc = new Date(Date.UTC(anio, mes, dia + Number(dias || 0)));
  const y = utc.getUTCFullYear();
  const m = String(utc.getUTCMonth() + 1).padStart(2, "0");
  const d = String(utc.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/**
 * Calcula la fecha de vencimiento ("YYYY-MM-DD") de un lote recibido:
 *   vencimiento = fechaRecepcion + vidaUtilDias
 * NO se guarda en la base de datos; siempre se calcula.
 */
function calcularFechaVencimientoISO(fechaRecepcion, vidaUtilDias) {
  const base = extraerFechaISO(fechaRecepcion);
  if (!base) return "";
  return sumarDiasISO(base, Number(vidaUtilDias || 0));
}

/**
 * Adquiere un bloqueo de escritura inmediato en SQLite dentro de la transacción
 * actual (txApp) tocando una fila existente.
 *
 * ¿POR QUÉ ES CRÍTICO ESTO? (Explicación para programadores Java):
 * En SQLite (modo WAL), una transacción no bloquea a otras escrituras hasta
 * que ejecuta su primera sentencia UPDATE/INSERT. Si dos peticiones llegan
 * exactamente en el mismo milisegundo (como pide el punto 6 del examen para
 * despachos simultáneos y pagos simultáneos), este UPDATE serializa la segunda
 * petición igual que un bloque "synchronized" o "SELECT ... FOR UPDATE" en Java,
 * garantizando que la segunda lea los datos ya confirmados por la primera.
 */
function adquirirBloqueoColeccion(txApp, nombreColeccion) {
  txApp
    .db()
    .newQuery(
      "UPDATE _collections SET updated = updated WHERE name = {:nombre}"
    )
    .bind({ nombre: nombreColeccion })
    .execute();
}

function adquirirBloqueoRegistro(txApp, tabla, idRegistro) {
  txApp
    .db()
    .newQuery(`UPDATE ${tabla} SET updated = updated WHERE id = {:id}`)
    .bind({ id: idRegistro })
    .execute();
}

/**
 * Genera de forma secuencial, única y atómica el siguiente código de servidor:
 *   - Para productores: PROD-0001, PROD-0002, ...
 *   - Para lotes:       LOTE-0001, LOTE-0002, ...
 */
function generarSiguienteCodigo(txApp, nombreColeccion, prefijo) {
  adquirirBloqueoColeccion(txApp, nombreColeccion);

  const registros = txApp.findAllRecords(nombreColeccion);
  let maximo = 0;
  const patron = new RegExp(`^${prefijo}-(\\d+)$`);

  for (const reg of registros) {
    const cod = reg.getString("codigo");
    const m = cod.match(patron);
    if (m) {
      const num = parseInt(m[1], 10);
      if (num > maximo) {
        maximo = num;
      }
    }
  }

  const siguienteNumero = maximo + 1;
  return `${prefijo}-${String(siguienteNumero).padStart(4, "0")}`;
}

/**
 * Escribe un registro en la colección "eventos" desde el propio servidor.
 * Nadie puede invocar esto directamente por API porque createRule = null.
 */
function registrarEventoServidor(txApp, loteId, etapaDe, etapaA, fechaDt) {
  const colEventos = txApp.findCollectionByNameOrId("eventos");
  const evento = new Record(colEventos);
  evento.set("lote", loteId);
  evento.set("de", etapaDe || "");
  evento.set("a", etapaA);
  evento.set("fecha", fechaDt || new DateTime());
  txApp.save(evento);
}

/**
 * Calcula la existencia actual disponible (en kg) de un lote:
 *   existencia = pesoNeto - suma(despachos.cantidad)
 * NO se guarda en la base de datos; siempre se calcula.
 */
function calcularExistenciaLote(txApp, loteRecord) {
  if (loteRecord.getString("estado") !== "aceptado") {
    return 0;
  }
  const pesoNeto = calcularPesoNeto(
    loteRecord.getFloat("pesoBruto"),
    loteRecord.getFloat("pesoRecipiente")
  );
  const despachos = txApp.findRecordsByFilter(
    "despachos",
    "lote = {:loteId}",
    "",
    0,
    0,
    { loteId: loteRecord.id }
  );
  let totalDespachado = 0;
  for (const d of despachos) {
    totalDespachado += d.getFloat("cantidad");
  }
  return redondear2(pesoNeto - totalDespachado);
}

/**
 * Calcula el estado de cuenta completo de un productor:
 *   acreditado = suma del valor de sus lotes aceptados
 *   pagado     = suma de sus pagos registrados
 *   saldo      = acreditado - pagado
 * NO se guarda en la base de datos; siempre se calcula.
 */
function calcularCuentaProductor(txApp, productorId) {
  const lotesAceptados = txApp.findRecordsByFilter(
    "lotes",
    "productor = {:prodId} && estado = 'aceptado'",
    "",
    0,
    0,
    { prodId: productorId }
  );

  let acreditado = 0;
  for (const lote of lotesAceptados) {
    acreditado += calcularValorLote(
      lote.getFloat("pesoBruto"),
      lote.getFloat("pesoRecipiente"),
      lote.getFloat("precioKilo"),
      lote.getString("calidad")
    );
  }
  acreditado = redondear2(acreditado);

  const pagos = txApp.findRecordsByFilter(
    "pagos",
    "productor = {:prodId}",
    "",
    0,
    0,
    { prodId: productorId }
  );

  let pagado = 0;
  for (const p of pagos) {
    pagado += p.getFloat("monto");
  }
  pagado = redondear2(pagado);

  const saldo = redondear2(acreditado - pagado);
  return { acreditado, pagado, saldo };
}

module.exports = {
  redondear2,
  factorCalidad,
  calcularPesoNeto,
  calcularValorLote,
  obtenerHoyLocalISO,
  extraerFechaISO,
  sumarDiasISO,
  calcularFechaVencimientoISO,
  adquirirBloqueoColeccion,
  adquirirBloqueoRegistro,
  generarSiguienteCodigo,
  registrarEventoServidor,
  calcularExistenciaLote,
  calcularCuentaProductor,
};
