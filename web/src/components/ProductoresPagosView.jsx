import React, { useState } from "react";
import { extraerMensajeError, pb } from "../services/pb";
import {
  ETIQUETAS_ESTADO,
  formatearFecha,
  formatearKilos,
  formatearMoneda,
} from "../utils/calculos";

/**
 * ============================================================================
 * VISTA 4: PRODUCTORES, ESTADO DE CUENTA Y PAGOS
 * Archivo: web\src\components\ProductoresPagosView.jsx
 * ============================================================================
 *
 * Cumple todo lo requerido en las Secciones 6, 7 y 8:
 *   1. Registrar productores (el servidor genera el código único PROD-XXXX;
 *      teléfono único de 8 dígitos).
 *   2. Ver cuenta de cada productor: acreditado, pagado y saldo pendiente
 *      calculados en tiempo real.
 *   3. Registrar pagos (nunca superan el saldo pendiente; los pagos no se
 *      editan ni se borran).
 *   4. Ver historial completo de cada productor (todos sus lotes y pagos).
 *   5. No se puede borrar un productor que tenga registros asociados.
 */
export default function ProductoresPagosView({
  cuentasProductores,
  deudaTotalCentro,
  notificar,
  recargarDatos,
}) {
  // Registro de nuevo productor
  const [nombreNuevo, setNombreNuevo] = useState("");
  const [telefonoNuevo, setTelefonoNuevo] = useState("");
  const [guardandoProductor, setGuardandoProductor] = useState(false);

  // Modal de registro de pago
  const [cuentaPagando, setCuentaPagando] = useState(null);
  const [montoPago, setMontoPago] = useState("");
  const [guardandoPago, setGuardandoPago] = useState(false);

  // Modal de historial completo del productor
  const [productorHistorialId, setProductorHistorialId] = useState(null);

  const cuentaHistorialActiva = productorHistorialId
    ? cuentasProductores.find((c) => c.productor.id === productorHistorialId) ||
      null
    : null;

  async function manejarCrearProductor(e) {
    e.preventDefault();
    const tel = telefonoNuevo.trim();
    if (!/^\d{8}$/.test(tel)) {
      notificar(
        "error",
        "El teléfono del productor debe contener exactamente 8 dígitos numéricos."
      );
      return;
    }

    setGuardandoProductor(true);
    try {
      // No enviamos 'codigo': lo genera y asigna exclusivamente el servidor
      const creado = await pb.collection("productores").create({
        nombre: nombreNuevo.trim(),
        telefono: tel,
      });
      notificar(
        "success",
        `Productor registrado. Código asignado por el servidor: ${creado.codigo} (entrégalo al productor para su app móvil).`
      );
      setNombreNuevo("");
      setTelefonoNuevo("");
      await recargarDatos();
    } catch (err) {
      notificar("error", extraerMensajeError(err));
    } finally {
      setGuardandoProductor(false);
    }
  }

  function abrirModalPago(cuenta) {
    setCuentaPagando(cuenta);
    setMontoPago(String(cuenta.saldo));
  }

  async function confirmarPago(e) {
    e.preventDefault();
    if (!cuentaPagando) return;

    const monto = Number(montoPago);
    if (!Number.isFinite(monto) || monto <= 0) {
      notificar("error", "El monto del pago debe ser mayor que cero.");
      return;
    }

    setGuardandoPago(true);
    try {
      await pb.collection("pagos").create({
        productor: cuentaPagando.productor.id,
        monto,
      });
      notificar(
        "success",
        `Pago de ${formatearMoneda(monto)} registrado para ${cuentaPagando.productor.nombre}.`
      );
      setCuentaPagando(null);
      setMontoPago("");
      await recargarDatos();
    } catch (err) {
      notificar("error", extraerMensajeError(err));
    } finally {
      setGuardandoPago(false);
    }
  }

  async function eliminarProductorSinRegistros(cuenta) {
    const ok = window.confirm(
      `¿Eliminar al productor ${cuenta.productor.nombre} (${cuenta.productor.codigo})? Solo se permite si no tiene lotes ni pagos.`
    );
    if (!ok) return;

    try {
      await pb.collection("productores").delete(cuenta.productor.id);
      notificar("success", "Productor sin historial eliminado.");
      await recargarDatos();
    } catch (err) {
      notificar("error", extraerMensajeError(err));
    }
  }

  const totalAcreditadoGlobal = cuentasProductores.reduce(
    (acc, c) => acc + c.acreditado,
    0
  );
  const totalPagadoGlobal = cuentasProductores.reduce(
    (acc, c) => acc + c.pagado,
    0
  );

  return (
    <div>
      {/* Indicadores financieros globales */}
      <div className="kpi-grid">
        <div className="kpi-box">
          <div className="kpi-label">Productores Registrados</div>
          <div className="kpi-value">{cuentasProductores.length}</div>
          <div className="kpi-note">El centro administra el padrón</div>
        </div>

        <div className="kpi-box">
          <div className="kpi-label">Total Acreditado (Lotes Aceptados)</div>
          <div className="kpi-value">
            {formatearMoneda(totalAcreditadoGlobal)}
          </div>
          <div className="kpi-note">Calculado según calidad A/B/C</div>
        </div>

        <div className="kpi-box">
          <div className="kpi-label">Total Pagado</div>
          <div className="kpi-value">{formatearMoneda(totalPagadoGlobal)}</div>
          <div className="kpi-note">Pagos confirmados e inmutables</div>
        </div>

        <div className="kpi-box">
          <div className="kpi-label">Deuda Pendiente Total</div>
          <div className="kpi-value">{formatearMoneda(deudaTotalCentro)}</div>
          <div className="kpi-note">Suma de saldos por liquidar</div>
        </div>
      </div>

      {/* Formulario de alta de productor */}
      <div className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">Registrar Nuevo Productor</h2>
            <p className="card-subtitle">
               Los productores no se registran solos en la app móvil; el centro los registra aquí y el servidor asigna su código único.
            </p>
          </div>
        </div>

        <form onSubmit={manejarCrearProductor}>
          <div className="form-grid">
            <div className="field-group" style={{ gridColumn: "span 2" }}>
              <label className="field-label">Nombre completo del productor *</label>
              <input
                type="text"
                className="input"
                placeholder="Ej. Juana Condori Quispe"
                value={nombreNuevo}
                onChange={(e) => setNombreNuevo(e.target.value)}
                required
              />
            </div>

            <div className="field-group">
              <label className="field-label">Teléfono (exactamente 8 dígitos) *</label>
              <input
                type="text"
                inputMode="numeric"
                maxLength={8}
                pattern="\d{8}"
                className="input"
                placeholder="Ej. 76543210"
                value={telefonoNuevo}
                onChange={(e) =>
                  setTelefonoNuevo(e.target.value.replace(/\D/g, "").slice(0, 8))
                }
                required
              />
            </div>

            <div className="field-group">
              <button
                type="submit"
                className="btn btn-primary"
                disabled={guardandoProductor}
              >
                {guardandoProductor
                  ? "Registrando..."
                  : "Registrar y Asignar Código"}
              </button>
            </div>
          </div>
        </form>
      </div>

      {/* Tabla de cuentas de productores */}
      <div className="card">
        <div className="card-header">
          <h3 className="card-title">Estado de Cuenta por Productor</h3>
        </div>

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Código</th>
                <th>Nombre</th>
                <th>Teléfono</th>
                <th>Lotes</th>
                <th>Acreditado</th>
                <th>Pagado</th>
                <th>Saldo Pendiente</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {cuentasProductores.map((c) => {
                const tieneHistorial =
                  c.lotes.length > 0 || c.pagos.length > 0;
                return (
                  <tr key={c.productor.id}>
                    <td className="mono">
                      <strong>{c.productor.codigo}</strong>
                    </td>
                    <td>
                      <strong>{c.productor.nombre}</strong>
                    </td>
                    <td className="mono">{c.productor.telefono}</td>
                    <td>{c.lotes.length} lote(s)</td>
                    <td>{formatearMoneda(c.acreditado)}</td>
                    <td>{formatearMoneda(c.pagado)}</td>
                    <td>
                      {c.saldo > 0 ? (
                        <span className="badge badge-en_control">
                          {formatearMoneda(c.saldo)}
                        </span>
                      ) : (
                        <span className="badge badge-aceptado">
                          {formatearMoneda(0)} (Al día)
                        </span>
                      )}
                    </td>
                    <td>
                      <div className="btn-row">
                        <button
                          type="button"
                          className="btn btn-sm btn-sage"
                          disabled={c.saldo <= 0}
                          onClick={() => abrirModalPago(c)}
                        >
                          Registrar Pago
                        </button>

                        <button
                          type="button"
                          className="btn btn-sm"
                          onClick={() =>
                            setProductorHistorialId(c.productor.id)
                          }
                        >
                          Historial
                        </button>

                        {!tieneHistorial && (
                          <button
                            type="button"
                            className="btn btn-sm btn-rose"
                            onClick={() => eliminarProductorSinRegistros(c)}
                            title="Eliminar productor sin lotes ni pagos"
                          >
                            Eliminar
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* MODAL 1: Registrar Pago */}
      {cuentaPagando && (
        <div className="modal-backdrop" onClick={() => setCuentaPagando(null)}>
          <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="card-title">
                Registrar Pago — {cuentaPagando.productor.nombre} (
                {cuentaPagando.productor.codigo})
              </h3>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => setCuentaPagando(null)}
              >
                Cerrar
              </button>
            </div>

            <div className="alert alert-info">
              <div>
                Acreditado:{" "}
                <strong>{formatearMoneda(cuentaPagando.acreditado)}</strong> ·
                Pagado: <strong>{formatearMoneda(cuentaPagando.pagado)}</strong>{" "}
                · Saldo máximo pagable:{" "}
                <strong>{formatearMoneda(cuentaPagando.saldo)}</strong>
              </div>
            </div>

            <p className="muted" style={{ fontSize: "12.5px" }}>
              Los pagos registrados son definitivos: no se editan ni se borran.
            </p>

            <form onSubmit={confirmarPago}>
              <div className="form-grid" style={{ marginBottom: "14px" }}>
                <div className="field-group">
                  <label className="field-label">Monto a pagar ($) *</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    max={cuentaPagando.saldo}
                    className="input"
                    value={montoPago}
                    onChange={(e) => setMontoPago(e.target.value)}
                    required
                  />
                </div>

                <div className="field-group">
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => setMontoPago(String(cuentaPagando.saldo))}
                  >
                    Liquidar saldo total ({formatearMoneda(cuentaPagando.saldo)})
                  </button>
                </div>
              </div>

              <div className="btn-row" style={{ justifyContent: "flex-end" }}>
                <button
                  type="button"
                  className="btn"
                  onClick={() => setCuentaPagando(null)}
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={guardandoPago}
                >
                  {guardandoPago ? "Procesando pago..." : "Confirmar Pago"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: Historial completo de un productor */}
      {cuentaHistorialActiva && (
        <div
          className="modal-backdrop"
          onClick={() => setProductorHistorialId(null)}
        >
          <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h3 className="card-title">
                  Historial Completo de {cuentaHistorialActiva.productor.nombre}
                </h3>
                <span className="muted mono" style={{ fontSize: "12px" }}>
                  Código: {cuentaHistorialActiva.productor.codigo} · Teléfono:{" "}
                  {cuentaHistorialActiva.productor.telefono}
                </span>
              </div>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => setProductorHistorialId(null)}
              >
                Cerrar
              </button>
            </div>

            <div className="kpi-grid" style={{ marginBottom: "14px" }}>
              <div className="kpi-box" style={{ padding: "10px 12px" }}>
                <div className="kpi-label">Acreditado</div>
                <div style={{ fontWeight: 700, fontSize: "17px", marginTop: 4 }}>
                  {formatearMoneda(cuentaHistorialActiva.acreditado)}
                </div>
              </div>
              <div className="kpi-box" style={{ padding: "10px 12px" }}>
                <div className="kpi-label">Pagado</div>
                <div style={{ fontWeight: 700, fontSize: "17px", marginTop: 4 }}>
                  {formatearMoneda(cuentaHistorialActiva.pagado)}
                </div>
              </div>
              <div className="kpi-box" style={{ padding: "10px 12px" }}>
                <div className="kpi-label">Saldo Pendiente</div>
                <div style={{ fontWeight: 700, fontSize: "17px", marginTop: 4 }}>
                  {formatearMoneda(cuentaHistorialActiva.saldo)}
                </div>
              </div>
            </div>

            <div style={{ marginBottom: "16px" }}>
              <div className="field-label" style={{ marginBottom: 6 }}>
                Lotes del Productor ({cuentaHistorialActiva.lotes.length})
              </div>
              {cuentaHistorialActiva.lotes.length === 0 ? (
                <p className="muted">Este productor aún no registra lotes.</p>
              ) : (
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Código</th>
                        <th>Producto</th>
                        <th>Etapa</th>
                        <th>Peso Neto / Est.</th>
                        <th>Calidad</th>
                        <th>Valor Acreditado</th>
                      </tr>
                    </thead>
                    <tbody>
                      {cuentaHistorialActiva.lotes.map((l) => (
                        <tr key={l.id}>
                          <td className="mono">
                            <strong>{l.codigo}</strong>
                          </td>
                          <td>{l.productoObj?.nombre}</td>
                          <td>
                            <span className={`badge badge-${l.estado}`}>
                              {ETIQUETAS_ESTADO[l.estado]}
                            </span>
                          </td>
                          <td>
                            {l.pesoNeto > 0
                              ? formatearKilos(l.pesoNeto)
                              : `Est. ${formatearKilos(l.cantidadEstimada)}`}
                          </td>
                          <td>{l.calidad || "—"}</td>
                          <td>
                            <strong>
                              {l.estado === "aceptado"
                                ? formatearMoneda(l.valor)
                                : "—"}
                            </strong>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div>
              <div className="field-label" style={{ marginBottom: 6 }}>
                Pagos Emitidos al Productor ({cuentaHistorialActiva.pagos.length})
              </div>
              {cuentaHistorialActiva.pagos.length === 0 ? (
                <p className="muted" style={{ margin: 0 }}>
                  Aún no se han registrado pagos a este productor.
                </p>
              ) : (
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Fecha de Pago</th>
                        <th>ID Registro</th>
                        <th>Monto Pagado</th>
                      </tr>
                    </thead>
                    <tbody>
                      {cuentaHistorialActiva.pagos.map((pg) => (
                        <tr key={pg.id}>
                          <td>{formatearFecha(pg.fecha || pg.created, true)}</td>
                          <td className="mono muted">{pg.id}</td>
                          <td>
                            <strong>{formatearMoneda(pg.monto)}</strong>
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
      )}
    </div>
  );
}
