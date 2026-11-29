import React from "react";
import {
  ETIQUETAS_ESTADO,
  formatearFecha,
  formatearKilos,
  formatearMoneda,
} from "../utils/calculos";

/**
 * ============================================================================
 * VISTA 1: VISIÓN DE CONJUNTO (DASHBOARD)
 * Archivo: web\src\components\DashboardView.jsx
 * ============================================================================
 *
 * EXPLICACIÓN PARA PROGRAMADORES JAVA:
 * - En React, una función que recibe "props" (parámetros) y devuelve JSX
 *   (etiquetas similares a HTML) equivale a un JPanel de solo lectura que se
 *   redibuja automáticamente cada vez que cambian sus datos de entrada.
 *
 * Muestra lo requerido en la Sección 8:
 *   1. Lotes agrupados por etapa.
 *   2. Kilos en almacén por producto.
 *   3. Lotes por vencer (y lotes vencidos retenidos).
 *   4. Deuda total pendiente del centro con los productores.
 */
export default function DashboardView({
  lotesCalculados,
  inventarioPorProducto,
  cuentasProductores,
  deudaTotalCentro,
  onIrALotesConFiltro,
  onIrAInventario,
}) {
  const etapasOrden = [
    "anunciado",
    "recibido",
    "en_control",
    "aceptado",
    "rechazado",
    "cancelado",
  ];

  const conteoEtapas = {};
  for (const et of etapasOrden) {
    conteoEtapas[et] = 0;
  }
  for (const lote of lotesCalculados) {
    conteoEtapas[lote.estado] = (conteoEtapas[lote.estado] || 0) + 1;
  }

  const kilosTotalesAlmacen = inventarioPorProducto.reduce(
    (acc, item) => acc + item.existenciaTotal,
    0
  );
  const kilosVigentesAlmacen = inventarioPorProducto.reduce(
    (acc, item) => acc + item.existenciaVigente,
    0
  );

  // Lotes aceptados con existencia > 0 que vencen pronto (<= 5 días) o ya vencieron
  const lotesAlertaVencimiento = lotesCalculados
    .filter(
      (l) =>
        l.estado === "aceptado" &&
        l.existencia > 0 &&
        (l.vencido || (l.diasParaVencer !== null && l.diasParaVencer <= 5))
    )
    .sort((a, b) =>
      String(a.vencimientoISO).localeCompare(String(b.vencimientoISO))
    );

  const productoresConDeuda = cuentasProductores.filter((c) => c.saldo > 0).length;
  const maxKilosProd = Math.max(
    1,
    ...inventarioPorProducto.map((i) => i.existenciaTotal)
  );

  return (
    <div>
      {/* Indicadores principales */}
      <div className="kpi-grid">
        <div className="kpi-box">
          <div className="kpi-label">Total de Lotes Registrados</div>
          <div className="kpi-value">{lotesCalculados.length}</div>
          <div className="kpi-note">
            {conteoEtapas.anunciado + conteoEtapas.recibido + conteoEtapas.en_control}{" "}
            en flujo operativo activo
          </div>
        </div>

        <div className="kpi-box">
          <div className="kpi-label">Existencia Total en Almacén</div>
          <div className="kpi-value">{formatearKilos(kilosTotalesAlmacen)}</div>
          <div className="kpi-note">
            {formatearKilos(kilosVigentesAlmacen)} vigentes listos para despacho
          </div>
        </div>

        <div className="kpi-box">
          <div className="kpi-label">Alertas de Vencimiento</div>
          <div className="kpi-value">{lotesAlertaVencimiento.length}</div>
          <div className="kpi-note">
            Lotes por vencer en ≤ 5 días o ya vencidos con stock
          </div>
        </div>

        <div className="kpi-box">
          <div className="kpi-label">Deuda Total a Productores</div>
          <div className="kpi-value">{formatearMoneda(deudaTotalCentro)}</div>
          <div className="kpi-note">
            {productoresConDeuda} productor(es) con saldo pendiente
          </div>
        </div>
      </div>

      {/* Lotes por etapa */}
      <div className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">Lotes por Etapa</h2>
            <p className="card-subtitle">
              Haz clic en cualquier etapa para filtrar directamente la bandeja de lotes.
            </p>
          </div>
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(155px, 1fr))",
            gap: "10px",
          }}
        >
          {etapasOrden.map((etapa) => (
            <button
              key={etapa}
              type="button"
              className="btn"
              style={{
                justifyContent: "space-between",
                padding: "11px 13px",
                backgroundColor: "var(--bg-subtle)",
              }}
              onClick={() => onIrALotesConFiltro(etapa)}
            >
              <span className={`badge badge-${etapa}`}>
                {ETIQUETAS_ESTADO[etapa]}
              </span>
              <strong style={{ fontSize: "17px" }}>{conteoEtapas[etapa]}</strong>
            </button>
          ))}
        </div>
      </div>

      <div className="grid-2">
        {/* Kilos por producto */}
        <div className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Kilos en Almacén por Producto</h2>
              <p className="card-subtitle">
                Suma calculada de existencias de lotes aceptados (peso neto − despachos).
              </p>
            </div>
            <button
              type="button"
              className="btn btn-sm"
              onClick={onIrAInventario}
            >
              Ir a Inventario FIFO
            </button>
          </div>

          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Producto</th>
                  <th>Vigentes</th>
                  <th>Vencidos</th>
                  <th>Total</th>
                  <th style={{ width: "110px" }}>Proporción</th>
                </tr>
              </thead>
              <tbody>
                {inventarioPorProducto.map((item) => {
                  const pct = Math.round(
                    (item.existenciaTotal / maxKilosProd) * 100
                  );
                  return (
                    <tr key={item.producto.id}>
                      <td>
                        <strong>{item.producto.nombre}</strong>
                        <div className="muted" style={{ fontSize: "11.5px" }}>
                          Vida útil: {item.producto.vidaUtilDias} días ·{" "}
                          {formatearMoneda(item.producto.precioKilo)}/kg
                        </div>
                      </td>
                      <td>{formatearKilos(item.existenciaVigente)}</td>
                      <td>
                        {item.existenciaVencida > 0 ? (
                          <span className="badge badge-rechazado">
                            {formatearKilos(item.existenciaVencida)}
                          </span>
                        ) : (
                          <span className="muted">0 kg</span>
                        )}
                      </td>
                      <td>
                        <strong>{formatearKilos(item.existenciaTotal)}</strong>
                      </td>
                      <td>
                        <div className="bar-track">
                          <div
                            className="bar-fill"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Lotes por vencer y vencidos */}
        <div className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Lotes por Vencer y Vencidos en Almacén</h2>
              <p className="card-subtitle">
                Ordenados por vencimiento más próximo (Primero vence, primero sale).
              </p>
            </div>
          </div>

          {lotesAlertaVencimiento.length === 0 ? (
            <p className="muted">
              No hay lotes aceptados con stock próximos a vencer en los siguientes 5 días.
            </p>
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Lote</th>
                    <th>Producto</th>
                    <th>Existencia</th>
                    <th>Vencimiento</th>
                    <th>Estado</th>
                  </tr>
                </thead>
                <tbody>
                  {lotesAlertaVencimiento.map((l) => (
                    <tr key={l.id}>
                      <td className="mono">
                        <strong>{l.codigo}</strong>
                      </td>
                      <td>{l.productoObj?.nombre || "—"}</td>
                      <td>{formatearKilos(l.existencia)}</td>
                      <td>{formatearFecha(l.vencimientoISO)}</td>
                      <td>
                        {l.vencido ? (
                          <span className="badge badge-rechazado">
                            Vencido (hace {Math.abs(l.diasParaVencer)} d)
                          </span>
                        ) : l.diasParaVencer === 0 ? (
                          <span className="badge badge-en_control">
                            Vence hoy
                          </span>
                        ) : (
                          <span className="badge badge-en_control">
                            Vence en {l.diasParaVencer} d
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
