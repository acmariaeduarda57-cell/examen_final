import React, { useState } from "react";
import { extraerMensajeError, pb } from "../services/pb";
import {
  formatearFecha,
  formatearKilos,
  formatearMoneda,
} from "../utils/calculos";

/**
 * ============================================================================
 * VISTA 5: CATÁLOGO DE PRODUCTOS, PUNTOS DE VENTA E HISTORIAL POR DESTINO
 * Archivo: web\src\components\CatalogoView.jsx
 * ============================================================================
 *
 * Cumple todo lo requerido en las Secciones 7 y 8:
 *   1. Mantener catálogo de productos (precio vigente por kilo y vida útil en
 *      días). Si el centro cambia el precio del producto, los lotes ya
 *      aceptados no cambian porque guardaron su copia congelada.
 *   2. Mantener catálogo de puntos de venta (nombre y dirección).
 *   3. Ver historial completo de un punto de venta (todos los despachos que ha
 *      recibido, de qué lotes/productos y total de kilos).
 *   4. No se puede borrar un producto ni un punto de venta con registros asociados.
 */
export default function CatalogoView({
  productos,
  puntosVenta,
  lotesCalculados,
  despachos,
  notificar,
  recargarDatos,
}) {
  // Estado para crear o editar producto
  const [prodEditandoId, setProdEditandoId] = useState(null);
  const [prodNombre, setProdNombre] = useState("");
  const [prodPrecio, setProdPrecio] = useState("");
  const [prodVidaUtil, setProdVidaUtil] = useState("");
  const [guardandoProd, setGuardandoProd] = useState(false);

  // Estado para crear o editar punto de venta
  const [pvEditandoId, setPvEditandoId] = useState(null);
  const [pvNombre, setPvNombre] = useState("");
  const [pvDireccion, setPvDireccion] = useState("");
  const [guardandoPv, setGuardandoPv] = useState(false);

  // Modal de historial completo de un punto de venta
  const [pvHistorialId, setPvHistorialId] = useState(null);

  const mapaLotes = new Map(lotesCalculados.map((l) => [l.id, l]));

  // Contar asociaciones para saber si un catálogo ya tiene historial
  const lotesPorProducto = new Map();
  for (const l of lotesCalculados) {
    lotesPorProducto.set(l.producto, (lotesPorProducto.get(l.producto) || 0) + 1);
  }

  const despachosPorPunto = new Map();
  for (const d of despachos) {
    if (!despachosPorPunto.has(d.puntoVenta)) {
      despachosPorPunto.set(d.puntoVenta, []);
    }
    despachosPorPunto.get(d.puntoVenta).push(d);
  }

  const puntoHistorialActivo = pvHistorialId
    ? puntosVenta.find((pv) => pv.id === pvHistorialId) || null
    : null;
  const despachosPuntoActivo = pvHistorialId
    ? [...(despachosPorPunto.get(pvHistorialId) || [])].sort((a, b) =>
        String(b.fecha || b.created).localeCompare(String(a.fecha || a.created))
      )
    : [];
  const totalKilosPuntoActivo = despachosPuntoActivo.reduce(
    (acc, d) => acc + Number(d.cantidad || 0),
    0
  );

  // --- Operaciones de Productos ---
  function iniciarEdicionProducto(pr) {
    setProdEditandoId(pr.id);
    setProdNombre(pr.nombre);
    setProdPrecio(String(pr.precioKilo));
    setProdVidaUtil(String(pr.vidaUtilDias));
  }

  function limpiarFormProducto() {
    setProdEditandoId(null);
    setProdNombre("");
    setProdPrecio("");
    setProdVidaUtil("");
  }

  async function guardarProducto(e) {
    e.preventDefault();
    setGuardandoProd(true);
    try {
      const datos = {
        nombre: prodNombre.trim(),
        precioKilo: Number(prodPrecio),
        vidaUtilDias: parseInt(prodVidaUtil, 10),
      };
      if (prodEditandoId) {
        await pb.collection("productos").update(prodEditandoId, datos);
        notificar(
          "success",
          "Producto actualizado. Los lotes ya aceptados mantienen su precio congelado anterior."
        );
      } else {
        await pb.collection("productos").create(datos);
        notificar("success", "Nuevo producto agregado al catálogo.");
      }
      limpiarFormProducto();
      await recargarDatos();
    } catch (err) {
      notificar("error", extraerMensajeError(err));
    } finally {
      setGuardandoProd(false);
    }
  }

  async function eliminarProducto(pr) {
    const ok = window.confirm(
      `¿Eliminar el producto "${pr.nombre}"? Solo está permitido si no tiene lotes asociados.`
    );
    if (!ok) return;
    try {
      await pb.collection("productos").delete(pr.id);
      notificar("success", "Producto eliminado.");
      await recargarDatos();
    } catch (err) {
      notificar("error", extraerMensajeError(err));
    }
  }

  // --- Operaciones de Puntos de Venta ---
  function iniciarEdicionPuntoVenta(pv) {
    setPvEditandoId(pv.id);
    setPvNombre(pv.nombre);
    setPvDireccion(pv.direccion);
  }

  function limpiarFormPuntoVenta() {
    setPvEditandoId(null);
    setPvNombre("");
    setPvDireccion("");
  }

  async function guardarPuntoVenta(e) {
    e.preventDefault();
    setGuardandoPv(true);
    try {
      const datos = {
        nombre: pvNombre.trim(),
        direccion: pvDireccion.trim(),
      };
      if (pvEditandoId) {
        await pb.collection("puntos_venta").update(pvEditandoId, datos);
        notificar("success", "Punto de venta actualizado.");
      } else {
        await pb.collection("puntos_venta").create(datos);
        notificar("success", "Punto de venta registrado.");
      }
      limpiarFormPuntoVenta();
      await recargarDatos();
    } catch (err) {
      notificar("error", extraerMensajeError(err));
    } finally {
      setGuardandoPv(false);
    }
  }

  async function eliminarPuntoVenta(pv) {
    const ok = window.confirm(
      `¿Eliminar el punto de venta "${pv.nombre}"? Solo está permitido si no tiene despachos asociados.`
    );
    if (!ok) return;
    try {
      await pb.collection("puntos_venta").delete(pv.id);
      notificar("success", "Punto de venta eliminado.");
      await recargarDatos();
    } catch (err) {
      notificar("error", extraerMensajeError(err));
    }
  }

  return (
    <div className="grid-2">
      {/* COLUMNA 1: Catálogo de Productos */}
      <div className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">Catálogo de Productos</h2>
            <p className="card-subtitle">
              Factores de calidad: A = 100 %, B = 70 %, C = 40 %. Cambiar el precio vigente no altera lotes ya aceptados.
            </p>
          </div>
        </div>

        <form onSubmit={guardarProducto} style={{ marginBottom: "16px" }}>
          <div className="form-grid">
            <div className="field-group">
              <label className="field-label">Nombre *</label>
              <input
                type="text"
                className="input"
                placeholder="Ej. Yuca Fresca"
                value={prodNombre}
                onChange={(e) => setProdNombre(e.target.value)}
                required
              />
            </div>

            <div className="field-group">
              <label className="field-label">Precio vigente / kg ($) *</label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                className="input"
                placeholder="Ej. 5.40"
                value={prodPrecio}
                onChange={(e) => setProdPrecio(e.target.value)}
                required
              />
            </div>

            <div className="field-group">
              <label className="field-label">Vida útil (días) *</label>
              <input
                type="number"
                step="1"
                min="1"
                className="input"
                placeholder="Ej. 7"
                value={prodVidaUtil}
                onChange={(e) => setProdVidaUtil(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="btn-row" style={{ marginTop: "10px" }}>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={guardandoProd}
            >
              {prodEditandoId ? "Guardar Cambios" : "+ Agregar Producto"}
            </button>
            {prodEditandoId && (
              <button
                type="button"
                className="btn"
                onClick={limpiarFormProducto}
              >
                Cancelar edición
              </button>
            )}
          </div>
        </form>

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Producto</th>
                <th>Precio Vigente</th>
                <th>Vida Útil</th>
                <th>Lotes</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {productos.map((pr) => {
                const cantLotes = lotesPorProducto.get(pr.id) || 0;
                return (
                  <tr key={pr.id}>
                    <td>
                      <strong>{pr.nombre}</strong>
                    </td>
                    <td>{formatearMoneda(pr.precioKilo)} / kg</td>
                    <td>{pr.vidaUtilDias} días</td>
                    <td>{cantLotes}</td>
                    <td>
                      <div className="btn-row">
                        <button
                          type="button"
                          className="btn btn-sm"
                          onClick={() => iniciarEdicionProducto(pr)}
                        >
                          Editar
                        </button>
                        {cantLotes === 0 && (
                          <button
                            type="button"
                            className="btn btn-sm btn-rose"
                            onClick={() => eliminarProducto(pr)}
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

      {/* COLUMNA 2: Catálogo de Puntos de Venta */}
      <div className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">Puntos de Venta e Historial de Salidas</h2>
            <p className="card-subtitle">
              Administra destinos comerciales y consulta el historial completo de despachos de cada uno.
            </p>
          </div>
        </div>

        <form onSubmit={guardarPuntoVenta} style={{ marginBottom: "16px" }}>
          <div className="form-grid">
            <div className="field-group">
              <label className="field-label">Nombre del punto de venta *</label>
              <input
                type="text"
                className="input"
                placeholder="Ej. Mercado Campesino Norte"
                value={pvNombre}
                onChange={(e) => setPvNombre(e.target.value)}
                required
              />
            </div>

            <div className="field-group">
              <label className="field-label">Dirección *</label>
              <input
                type="text"
                className="input"
                placeholder="Ej. Av. Circunvalación #510"
                value={pvDireccion}
                onChange={(e) => setPvDireccion(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="btn-row" style={{ marginTop: "10px" }}>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={guardandoPv}
            >
              {pvEditandoId ? "Guardar Cambios" : "+ Agregar Punto de Venta"}
            </button>
            {pvEditandoId && (
              <button
                type="button"
                className="btn"
                onClick={limpiarFormPuntoVenta}
              >
                Cancelar edición
              </button>
            )}
          </div>
        </form>

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Punto de Venta</th>
                <th>Dirección</th>
                <th>Despachos</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {puntosVenta.map((pv) => {
                const listaDesp = despachosPorPunto.get(pv.id) || [];
                const kilosEnviados = listaDesp.reduce(
                  (acc, d) => acc + Number(d.cantidad || 0),
                  0
                );
                return (
                  <tr key={pv.id}>
                    <td>
                      <strong>{pv.nombre}</strong>
                    </td>
                    <td className="muted">{pv.direccion}</td>
                    <td>
                      {listaDesp.length} ({formatearKilos(kilosEnviados)})
                    </td>
                    <td>
                      <div className="btn-row">
                        <button
                          type="button"
                          className="btn btn-sm btn-slate"
                          onClick={() => setPvHistorialId(pv.id)}
                        >
                          Historial
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm"
                          onClick={() => iniciarEdicionPuntoVenta(pv)}
                        >
                          Editar
                        </button>
                        {listaDesp.length === 0 && (
                          <button
                            type="button"
                            className="btn btn-sm btn-rose"
                            onClick={() => eliminarPuntoVenta(pv)}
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

      {/* MODAL: Historial completo de un Punto de Venta */}
      {puntoHistorialActivo && (
        <div className="modal-backdrop" onClick={() => setPvHistorialId(null)}>
          <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h3 className="card-title">
                  Historial de Punto de Venta — {puntoHistorialActivo.nombre}
                </h3>
                <span className="muted" style={{ fontSize: "12px" }}>
                  Dirección: {puntoHistorialActivo.direccion}
                </span>
              </div>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => setPvHistorialId(null)}
              >
                Cerrar
              </button>
            </div>

            <div className="alert alert-info">
              <span>
                Total despachos recibidos:{" "}
                <strong>{despachosPuntoActivo.length}</strong> · Volumen
                acumulado:{" "}
                <strong>{formatearKilos(totalKilosPuntoActivo)}</strong>
              </span>
            </div>

            {despachosPuntoActivo.length === 0 ? (
              <p className="muted">
                Aún no se han registrado despachos hacia este punto de venta.
              </p>
            ) : (
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Fecha</th>
                      <th>Lote de Origen</th>
                      <th>Producto</th>
                      <th>Productor Origen</th>
                      <th>Cantidad</th>
                    </tr>
                  </thead>
                  <tbody>
                    {despachosPuntoActivo.map((d) => {
                      const loteOrig = mapaLotes.get(d.lote);
                      return (
                        <tr key={d.id}>
                          <td>{formatearFecha(d.fecha || d.created, true)}</td>
                          <td className="mono">
                            <strong>{loteOrig?.codigo || d.lote}</strong>
                          </td>
                          <td>{loteOrig?.productoObj?.nombre || "—"}</td>
                          <td>{loteOrig?.productorObj?.nombre || "—"}</td>
                          <td>
                            <strong>{formatearKilos(d.cantidad)}</strong>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
