/**
 * ============================================================================
 * REGLAS Y CÁLCULOS PUROS DEL CENTRO — AGROACOPIO WEB
 * Archivo: web\src\utils\calculos.js
 * ============================================================================
 *
 * EXPLICACIÓN PARA PROGRAMADORES JAVA:
 * - Equivalente a una clase "public final class CalculosCentro" con métodos
 *   estáticos ("public static double ...").
 * - Cumple el requisito estricto: peso neto, valor, vencimiento, existencia y
 *   saldo NO se guardan en la base de datos; se calculan siempre aquí y en el
 *   servidor con exactamente las mismas fórmulas.
 */

export const ETIQUETAS_ESTADO = {
  anunciado: "Anunciado",
  recibido: "Recibido",
  en_control: "En control",
  aceptado: "Aceptado",
  rechazado: "Rechazado",
  cancelado: "Cancelado",
};

export const FACTORES_CALIDAD = {
  A: 1.0, // 100 %
  B: 0.7, //  70 %
  C: 0.4, //  40 %
};

/**
 * Redondea a 2 decimales exactos.
 */
export function redondear2(num) {
  const n = Number(num || 0);
  if (!Number.isFinite(n)) return 0;
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

/**
 * Formatea un monto monetario con 2 decimales (ej. "$ 1,047.50").
 */
export function formatearMoneda(monto) {
  return `$ ${redondear2(monto).toLocaleString("es-BO", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

/**
 * Formatea kilos con hasta 2 decimales limpios.
 */
export function formatearKilos(kg) {
  return `${redondear2(kg).toLocaleString("es-BO", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })} kg`;
}

/**
 * Devuelve la fecha local de hoy en formato "YYYY-MM-DD".
 */
export function obtenerHoyISO() {
  const ahora = new Date();
  const y = ahora.getFullYear();
  const m = String(ahora.getMonth() + 1).padStart(2, "0");
  const d = String(ahora.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/**
 * Extrae "YYYY-MM-DD" de una cadena de fecha de PocketBase.
 */
export function extraerFechaISO(valor) {
  if (!valor) return "";
  const m = String(valor).trim().match(/^(\d{4}-\d{2}-\d{2})/);
  return m ? m[1] : "";
}

/**
 * Formatea una cadena de fecha PocketBase como "DD/MM/YYYY" o "DD/MM/YYYY HH:mm".
 */
export function formatearFecha(valor, incluirHora = false) {
  const iso = extraerFechaISO(valor);
  if (!iso) return "—";
  const [y, m, d] = iso.split("-");
  if (!incluirHora) {
    return `${d}/${m}/${y}`;
  }
  const dt = new Date(String(valor).replace(" ", "T"));
  if (Number.isNaN(dt.getTime())) {
    return `${d}/${m}/${y}`;
  }
  const hh = String(dt.getHours()).padStart(2, "0");
  const mm = String(dt.getMinutes()).padStart(2, "0");
  return `${d}/${m}/${y} ${hh}:${mm}`;
}

/**
 * Suma días calendario a una fecha "YYYY-MM-DD" y devuelve "YYYY-MM-DD".
 */
export function sumarDiasISO(fechaISO, dias) {
  const base = extraerFechaISO(fechaISO);
  if (!base) return "";
  const [y, m, d] = base.split("-").map((x) => parseInt(x, 10));
  const dt = new Date(Date.UTC(y, m - 1, d + Number(dias || 0)));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(dt.getUTCDate()).padStart(2, "0");
  return `${yy}-${mm}-${dd}`;
}

/**
 * Diferencia en días enteros entre dos fechas "YYYY-MM-DD" (destino - origen).
 */
export function diferenciaDiasISO(origenISO, destinoISO) {
  const a = extraerFechaISO(origenISO);
  const b = extraerFechaISO(destinoISO);
  if (!a || !b) return null;
  const [ya, ma, da] = a.split("-").map(Number);
  const [yb, mb, db] = b.split("-").map(Number);
  const utcA = Date.UTC(ya, ma - 1, da);
  const utcB = Date.UTC(yb, mb - 1, db);
  return Math.round((utcB - utcA) / 86400000);
}

/**
 * Regla: Peso neto = peso bruto − peso del recipiente.
 */
export function calcularPesoNeto(lote) {
  if (!lote || Number(lote.pesoBruto || 0) <= 0) return 0;
  return redondear2(Number(lote.pesoBruto) - Number(lote.pesoRecipiente || 0));
}

/**
 * Regla: Valor de lote aceptado = peso neto × precio por kilo × factor calidad.
 */
export function calcularValorLote(lote) {
  if (!lote || lote.estado !== "aceptado") return 0;
  const neto = calcularPesoNeto(lote);
  const factor = FACTORES_CALIDAD[lote.calidad] || 0;
  const precio = Number(lote.precioKilo || 0);
  return redondear2(neto * precio * factor);
}

/**
 * Regla: Vencimiento = fecha de recepción + vida útil del producto en días.
 */
export function calcularVencimientoISO(lote, mapaProductos) {
  if (!lote || !lote.fechaRecepcion) return "";
  const prod = mapaProductos.get(lote.producto);
  if (!prod) return "";
  return sumarDiasISO(lote.fechaRecepcion, prod.vidaUtilDias);
}

/**
 * Regla: Existencia de un lote = peso neto − suma de sus despachos (solo si aceptado).
 */
export function calcularExistenciaLote(lote, despachosPorLote) {
  if (!lote || lote.estado !== "aceptado") return 0;
  const neto = calcularPesoNeto(lote);
  const lista = despachosPorLote.get(lote.id) || [];
  const despachado = lista.reduce((acc, d) => acc + Number(d.cantidad || 0), 0);
  return redondear2(Math.max(0, neto - despachado));
}

/**
 * Construye estructuras derivadas completas para todas las pantallas sin guardar
 * ningún campo calculado en la base de datos.
 */
export function construirModeloDerivado({
  productores,
  productos,
  puntosVenta,
  lotes,
  despachos,
  pagos,
  eventos,
}) {
  const hoyISO = obtenerHoyISO();

  const mapaProductores = new Map(productores.map((p) => [p.id, p]));
  const mapaProductos = new Map(productos.map((p) => [p.id, p]));
  const mapaPuntosVenta = new Map(puntosVenta.map((pv) => [pv.id, pv]));

  // Agrupar despachos por lote
  const despachosPorLote = new Map();
  for (const d of despachos) {
    if (!despachosPorLote.has(d.lote)) {
      despachosPorLote.set(d.lote, []);
    }
    despachosPorLote.get(d.lote).push(d);
  }

  // Agrupar eventos por lote ordenados cronológicamente
  const eventosPorLote = new Map();
  for (const ev of eventos) {
    if (!eventosPorLote.has(ev.lote)) {
      eventosPorLote.set(ev.lote, []);
    }
    eventosPorLote.get(ev.lote).push(ev);
  }
  for (const lista of eventosPorLote.values()) {
    lista.sort((a, b) => String(a.fecha || a.created).localeCompare(String(b.fecha || b.created)));
  }

  // Enriquecer cada lote en memoria con sus valores calculados
  const lotesCalculados = lotes.map((lote) => {
    const productorObj = mapaProductores.get(lote.productor);
    const productoObj = mapaProductos.get(lote.producto);
    const pesoNeto = calcularPesoNeto(lote);
    const valor = calcularValorLote(lote);
    const vencimientoISO = calcularVencimientoISO(lote, mapaProductos);
    const diasParaVencer = vencimientoISO
      ? diferenciaDiasISO(hoyISO, vencimientoISO)
      : null;
    const vencido = vencimientoISO ? vencimientoISO < hoyISO : false;
    const porVencer =
      !vencido && diasParaVencer !== null && diasParaVencer >= 0 && diasParaVencer <= 3;

    const listaDespachos = despachosPorLote.get(lote.id) || [];
    const totalDespachado = redondear2(
      listaDespachos.reduce((acc, d) => acc + Number(d.cantidad || 0), 0)
    );
    const existencia =
      lote.estado === "aceptado"
        ? redondear2(Math.max(0, pesoNeto - totalDespachado))
        : 0;

    return {
      ...lote,
      productorObj,
      productoObj,
      pesoNeto,
      valor,
      vencimientoISO,
      diasParaVencer,
      vencido,
      porVencer,
      totalDespachado,
      existencia,
      despachosLote: listaDespachos,
      eventosLote: eventosPorLote.get(lote.id) || [],
    };
  });

  // Determinar para cada producto cuál es el lote aceptado vigente con existencia > 0
  // que vence primero (el único habilitado para despachar según FIFO).
  const primerVencimientoPorProducto = new Map();
  for (const l of lotesCalculados) {
    if (l.estado === "aceptado" && !l.vencido && l.existencia > 0 && l.vencimientoISO) {
      const actual = primerVencimientoPorProducto.get(l.producto);
      if (!actual || l.vencimientoISO < actual) {
        primerVencimientoPorProducto.set(l.producto, l.vencimientoISO);
      }
    }
  }

  for (const l of lotesCalculados) {
    const minVenc = primerVencimientoPorProducto.get(l.producto);
    l.esSiguienteFIFO =
      l.estado === "aceptado" &&
      !l.vencido &&
      l.existencia > 0 &&
      Boolean(minVenc) &&
      l.vencimientoISO === minVenc;
  }

  // Inventario por producto:
  // "Existencia de un producto = suma de existencias de sus lotes aceptados."
  // Separamos también kilos vigentes (despachables) y kilos vencidos en almacén.
  const inventarioPorProducto = productos.map((prod) => {
    const lotesProd = lotesCalculados
      .filter((l) => l.producto === prod.id && l.estado === "aceptado" && l.existencia > 0)
      .sort((a, b) => String(a.vencimientoISO).localeCompare(String(b.vencimientoISO)));

    const existenciaTotal = redondear2(
      lotesProd.reduce((acc, l) => acc + l.existencia, 0)
    );
    const existenciaVigente = redondear2(
      lotesProd.filter((l) => !l.vencido).reduce((acc, l) => acc + l.existencia, 0)
    );
    const existenciaVencida = redondear2(
      lotesProd.filter((l) => l.vencido).reduce((acc, l) => acc + l.existencia, 0)
    );

    return {
      producto: prod,
      lotesConStock: lotesProd,
      existenciaTotal,
      existenciaVigente,
      existenciaVencida,
    };
  });

  // Cuenta de cada productor: acreditado, pagado y saldo
  const cuentasProductores = productores.map((prod) => {
    const lotesProd = lotesCalculados.filter((l) => l.productor === prod.id);
    const pagosProd = pagos
      .filter((pg) => pg.productor === prod.id)
      .sort((a, b) => String(b.fecha || b.created).localeCompare(String(a.fecha || a.created)));

    const acreditado = redondear2(
      lotesProd
        .filter((l) => l.estado === "aceptado")
        .reduce((acc, l) => acc + l.valor, 0)
    );
    const pagado = redondear2(
      pagosProd.reduce((acc, pg) => acc + Number(pg.monto || 0), 0)
    );
    const saldo = redondear2(acreditado - pagado);

    return {
      productor: prod,
      lotes: lotesProd,
      pagos: pagosProd,
      acreditado,
      pagado,
      saldo,
    };
  });

  const deudaTotalCentro = redondear2(
    cuentasProductores.reduce((acc, c) => acc + Math.max(0, c.saldo), 0)
  );

  return {
    hoyISO,
    mapaProductores,
    mapaProductos,
    mapaPuntosVenta,
    lotesCalculados,
    inventarioPorProducto,
    cuentasProductores,
    deudaTotalCentro,
  };
}
