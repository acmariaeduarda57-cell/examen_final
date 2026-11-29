import React, { useEffect, useState } from "react";
import { extraerMensajeError, obtenerUrlFoto, pb } from "../services/pb";
import {
  ETIQUETAS_ESTADO,
  FACTORES_CALIDAD,
  formatearFecha,
  formatearKilos,
  formatearMoneda,
  obtenerHoyISO,
  redondear2,
} from "../utils/calculos";

/**
 * ============================================================================
 * VISTA 2: BANDEJA Y FLUJO COMPLETO DE LOTES
 * Archivo: web\src\components\LotesView.jsx
 * ============================================================================
 *
 * EXPLICACIÓN PARA PROGRAMADORES JAVA:
 * - "useState(valorInicial)" declara un atributo de estado del componente:
 *   devuelve un par [valorActual, setter]. Llamar al setter actualiza el valor
 *   y vuelve a pintar la interfaz automáticamente.
 *
 * Cumple todo lo requerido en las Secciones 5, 7 y 8:
 *   1. Registrar un lote que llega sin aviso (creándolo primero en 'anunciado'
 *      y pasándolo inmediatamente a 'recibido' con su pesaje, respetando sin
 *      excepción el orden de etapas del servidor) o registrar anuncio previo.
 *   2. Recibir un lote anunciado desde la app móvil registrando peso bruto y
 *      peso del recipiente.
 *   3. Pasar de 'recibido' a 'en_control'.
 *   4. En 'en_control', decidir: aceptar con calidad (A, B o C) o rechazar con
 *      motivo obligatorio.
 *   5. Cancelar un lote únicamente si sigue en 'anunciado'.
 *   6. Filtrar por etapa, producto y productor; buscar por código o nombre.
 *   7. Ver el historial completo de cualquier lote (línea de tiempo de eventos,
 *      fotos, pesaje, calidad, despachos y cálculos).
 */
export default function LotesView({
  productores,
  productos,
  lotesCalculados,
  mapaPuntosVenta,
  filtroEtapaInicial,
  onLimpiarFiltroInicial,
  notificar,
  recargarDatos,
}) {
  // Filtros de búsqueda
  const [filtroEtapa, setFiltroEtapa] = useState(filtroEtapaInicial || "todos");
  const [filtroProducto, setFiltroProducto] = useState("todos");
  const [filtroProductor, setFiltroProductor] = useState("todos");
  const [busqueda, setBusqueda] = useState("");

  // Sincronizar si se navegó desde una tarjeta del Dashboard
  useEffect(() => {
    if (filtroEtapaInicial) {
      setFiltroEtapa(filtroEtapaInicial);
      onLimpiarFiltroInicial();
    }
  }, [filtroEtapaInicial, onLimpiarFiltroInicial]);

  // Formulario: registrar lote que llega sin aviso / nuevo ingreso
  const [mostrarFormNuevo, setMostrarFormNuevo] = useState(false);
  const [modoIngresoDirecto, setModoIngresoDirecto] = useState(true); // true = llega en puerta y se pesa ya
  const [nuevoProductor, setNuevoProductor] = useState("");
  const [nuevoProducto, setNuevoProducto] = useState("");
  const [nuevaCantidadEst, setNuevaCantidadEst] = useState("");
  const [nuevaFechaPrevista, setNuevaFechaPrevista] = useState(obtenerHoyISO());
  const [nuevoPesoBruto, setNuevoPesoBruto] = useState("");
  const [nuevoPesoRecipiente, setNuevoPesoRecipiente] = useState("0");
  const [nuevasFotos, setNuevasFotos] = useState([]);
  const [guardandoNuevo, setGuardandoNuevo] = useState(false);

  // Modales de acción por etapa
  const [loteRecibiendo, setLoteRecibiendo] = useState(null);
  const [recPesoBruto, setRecPesoBruto] = useState("");
  const [recPesoRecipiente, setRecPesoRecipiente] = useState("0");

  const [loteDecidiendo, setLoteDecidiendo] = useState(null);
  const [tipoDecision, setTipoDecision] = useState("aceptar"); // "aceptar" | "rechazar"
  const [calidadElegida, setCalidadElegida] = useState("A");
  const [motivoRechazo, setMotivoRechazo] = useState("");

  const [loteHistorialId, setLoteHistorialId] = useState(null);
  const [procesandoId, setProcesandoId] = useState(null);

  // Filtrado en memoria
  const termino = busqueda.trim().toLowerCase();
  const lotesFiltrados = lotesCalculados
    .filter((l) => {
      if (filtroEtapa !== "todos" && l.estado !== filtroEtapa) return false;
      if (filtroProducto !== "todos" && l.producto !== filtroProducto) return false;
      if (filtroProductor !== "todos" && l.productor !== filtroProductor) return false;
      if (termino) {
        const codLote = String(l.codigo || "").toLowerCase();
        const nomProd = String(l.productorObj?.nombre || "").toLowerCase();
        const codProd = String(l.productorObj?.codigo || "").toLowerCase();
        const nomFruta = String(l.productoObj?.nombre || "").toLowerCase();
        if (
          !codLote.includes(termino) &&
          !nomProd.includes(termino) &&
          !codProd.includes(termino) &&
          !nomFruta.includes(termino)
        ) {
          return false;
        }
      }
      return true;
    })
    .sort((a, b) => String(b.codigo).localeCompare(String(a.codigo)));

  const loteDetalleActivo = loteHistorialId
    ? lotesCalculados.find((l) => l.id === loteHistorialId) || null
    : null;

  // --------------------------------------------------------------------------
  // Acción 1: Registrar lote en puerta (sin aviso previo o anuncio manual)
  // --------------------------------------------------------------------------
  async function manejarCrearLoteEnCentro(e) {
    e.preventDefault();
    if (!nuevoProductor || !nuevoProducto) {
      notificar("error", "Selecciona el productor y el producto.");
      return;
    }

    const cantEst = Number(nuevaCantidadEst);
    if (!Number.isFinite(cantEst) || cantEst <= 0) {
      notificar("error", "La cantidad estimada debe ser mayor que cero.");
      return;
    }

    if (modoIngresoDirecto) {
      const pbVal = Number(nuevoPesoBruto);
      const prVal = Number(nuevoPesoRecipiente);
      if (!Number.isFinite(pbVal) || pbVal <= 0 || prVal < 0 || prVal >= pbVal) {
        notificar(
          "error",
          "En llegada directa debes indicar un peso bruto mayor al peso del recipiente (peso neto > 0)."
        );
        return;
      }
    }

    if (nuevasFotos.length > 3) {
      notificar("error", "Puedes adjuntar como máximo 3 fotos por lote.");
      return;
    }

    setGuardandoNuevo(true);
    try {
      // Paso 1: Todo lote nace obligatoriamente en 'anunciado' (regla del servidor)
      const formData = new FormData();
      formData.append("productor", nuevoProductor);
      formData.append("producto", nuevoProducto);
      formData.append("estado", "anunciado");
      formData.append("cantidadEstimada", String(cantEst));
      formData.append(
        "fechaPrevista",
        `${modoIngresoDirecto ? obtenerHoyISO() : nuevaFechaPrevista} 12:00:00.000Z`
      );
      for (const archivo of nuevasFotos) {
        formData.append("fotos", archivo);
      }

      const loteCreado = await pb.collection("lotes").create(formData);

      // Paso 2: Si el productor ya está en puerta con la carga sin aviso previo,
      // pasamos inmediatamente de 'anunciado' -> 'recibido' con su pesaje real.
      if (modoIngresoDirecto) {
        await pb.collection("lotes").update(loteCreado.id, {
          estado: "recibido",
          pesoBruto: Number(nuevoPesoBruto),
          pesoRecipiente: Number(nuevoPesoRecipiente),
        });
        notificar(
          "success",
          `Lote sin aviso registrado y recibido con código ${loteCreado.codigo}.`
        );
      } else {
        notificar(
          "success",
          `Anuncio de lote registrado con código ${loteCreado.codigo}.`
        );
      }

      // Limpiar formulario
      setNuevaCantidadEst("");
      setNuevoPesoBruto("");
      setNuevoPesoRecipiente("0");
      setNuevasFotos([]);
      setMostrarFormNuevo(false);
      await recargarDatos();
    } catch (err) {
      notificar("error", extraerMensajeError(err));
    } finally {
      setGuardandoNuevo(false);
    }
  }

  // --------------------------------------------------------------------------
  // Acción 2: Recibir y pesar un lote anunciado (anunciado -> recibido)
  // --------------------------------------------------------------------------
  function abrirModalRecepcion(lote) {
    setLoteRecibiendo(lote);
    setRecPesoBruto(String(lote.cantidadEstimada || ""));
    setRecPesoRecipiente("0");
  }

  async function confirmarRecepcionYPesaje(e) {
    e.preventDefault();
    if (!loteRecibiendo) return;

    setProcesandoId(loteRecibiendo.id);
    try {
      await pb.collection("lotes").update(loteRecibiendo.id, {
        estado: "recibido",
        pesoBruto: Number(recPesoBruto),
        pesoRecipiente: Number(recPesoRecipiente),
      });
      notificar(
        "success",
        `Pesaje registrado: el lote ${loteRecibiendo.codigo} pasó a 'Recibido'.`
      );
      setLoteRecibiendo(null);
      await recargarDatos();
    } catch (err) {
      notificar("error", extraerMensajeError(err));
    } finally {
      setProcesandoId(null);
    }
  }

  // --------------------------------------------------------------------------
  // Acción 3: Iniciar control de calidad (recibido -> en_control)
  // --------------------------------------------------------------------------
  async function pasarAControl(lote) {
    setProcesandoId(lote.id);
    try {
      await pb.collection("lotes").update(lote.id, {
        estado: "en_control",
      });
      notificar(
        "success",
        `El lote ${lote.codigo} inició revisión de calidad ('En control').`
      );
      await recargarDatos();
    } catch (err) {
      notificar("error", extraerMensajeError(err));
    } finally {
      setProcesandoId(null);
    }
  }

  // --------------------------------------------------------------------------
  // Acción 4: Aceptar con calidad o Rechazar con motivo (en_control -> aceptado | rechazado)
  // --------------------------------------------------------------------------
  function abrirModalDecision(lote, modo) {
    setLoteDecidiendo(lote);
    setTipoDecision(modo);
    setCalidadElegida("A");
    setMotivoRechazo("");
  }

  async function confirmarDecisionControl(e) {
    e.preventDefault();
    if (!loteDecidiendo) return;

    setProcesandoId(loteDecidiendo.id);
    try {
      if (tipoDecision === "aceptar") {
        await pb.collection("lotes").update(loteDecidiendo.id, {
          estado: "aceptado",
          calidad: calidadElegida,
        });
        notificar(
          "success",
          `Lote ${loteDecidiendo.codigo} aceptado con Calidad ${calidadElegida}. Su precio por kilo quedó congelado.`
        );
      } else {
        await pb.collection("lotes").update(loteDecidiendo.id, {
          estado: "rechazado",
          motivoRechazo: motivoRechazo.trim(),
        });
        notificar(
          "success",
          `Lote ${loteDecidiendo.codigo} rechazado con motivo registrado.`
        );
      }
      setLoteDecidiendo(null);
      await recargarDatos();
    } catch (err) {
      notificar("error", extraerMensajeError(err));
    } finally {
      setProcesandoId(null);
    }
  }

  // --------------------------------------------------------------------------
  // Acción 5: Cancelar anuncio mientras siga en 'anunciado'
  // --------------------------------------------------------------------------
  async function cancelarLoteAnunciado(lote) {
    const ok = window.confirm(
      `¿Confirmas cancelar el anuncio del lote ${lote.codigo} antes de su llegada al centro?`
    );
    if (!ok) return;

    setProcesandoId(lote.id);
    try {
      await pb.collection("lotes").update(lote.id, {
        estado: "cancelado",
      });
      notificar("success", `Anuncio ${lote.codigo} cancelado.`);
      await recargarDatos();
    } catch (err) {
      notificar("error", extraerMensajeError(err));
    } finally {
      setProcesandoId(null);
    }
  }

  const pesoNetoPrevioNuevo =
    Number(nuevoPesoBruto) > 0
      ? redondear2(Number(nuevoPesoBruto) - Number(nuevoPesoRecipiente || 0))
      : 0;

  const pesoNetoPrevioModal =
    Number(recPesoBruto) > 0
      ? redondear2(Number(recPesoBruto) - Number(recPesoRecipiente || 0))
      : 0;

  return (
    <div>
      {/* Cabecera y botón para registrar lote que llega sin aviso */}
      <div className="card">
        <div className="card-header" style={{ marginBottom: mostrarFormNuevo ? 14 : 0 }}>
          <div>
            <h2 className="card-title">Recepción y Control de Lotes</h2>
            <p className="card-subtitle">
              Recibe lotes anunciados desde la app móvil o registra lotes que llegan al centro sin aviso previo.
            </p>
          </div>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setMostrarFormNuevo((v) => !v)}
          >
            {mostrarFormNuevo
              ? "Cerrar formulario"
              : "+ Registrar lote en puerta (sin aviso)"}
          </button>
        </div>

        {mostrarFormNuevo && (
          <form
            onSubmit={manejarCrearLoteEnCentro}
            style={{
              borderTop: "1px solid var(--border-soft)",
              paddingTop: "14px",
            }}
          >
            <div className="btn-row" style={{ marginBottom: "12px" }}>
              <button
                type="button"
                className={`btn btn-sm ${modoIngresoDirecto ? "btn-primary" : ""}`}
                onClick={() => setModoIngresoDirecto(true)}
              >
                Llegada directa sin aviso (crear y pesar ahora)
              </button>
              <button
                type="button"
                className={`btn btn-sm ${!modoIngresoDirecto ? "btn-primary" : ""}`}
                onClick={() => setModoIngresoDirecto(false)}
              >
                Solo dejar anunciado para más tarde
              </button>
            </div>

            <div className="form-grid">
              <div className="field-group">
                <label className="field-label">Productor *</label>
                <select
                  className="select"
                  value={nuevoProductor}
                  onChange={(e) => setNuevoProductor(e.target.value)}
                  required
                >
                  <option value="">Seleccionar productor...</option>
                  {productores.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.codigo} — {p.nombre}
                    </option>
                  ))}
                </select>
              </div>

              <div className="field-group">
                <label className="field-label">Producto *</label>
                <select
                  className="select"
                  value={nuevoProducto}
                  onChange={(e) => setNuevoProducto(e.target.value)}
                  required
                >
                  <option value="">Seleccionar producto...</option>
                  {productos.map((pr) => (
                    <option key={pr.id} value={pr.id}>
                      {pr.nombre} ({formatearMoneda(pr.precioKilo)}/kg · {pr.vidaUtilDias}d)
                    </option>
                  ))}
                </select>
              </div>

              <div className="field-group">
                <label className="field-label">Cantidad estimada (kg) *</label>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  className="input"
                  placeholder="Ej. 120"
                  value={nuevaCantidadEst}
                  onChange={(e) => {
                    setNuevaCantidadEst(e.target.value);
                    if (modoIngresoDirecto && !nuevoPesoBruto) {
                      setNuevoPesoBruto(e.target.value);
                    }
                  }}
                  required
                />
              </div>

              {!modoIngresoDirecto && (
                <div className="field-group">
                  <label className="field-label">Fecha prevista *</label>
                  <input
                    type="date"
                    min={obtenerHoyISO()}
                    className="input"
                    value={nuevaFechaPrevista}
                    onChange={(e) => setNuevaFechaPrevista(e.target.value)}
                    required
                  />
                </div>
              )}

              {modoIngresoDirecto && (
                <>
                  <div className="field-group">
                    <label className="field-label">Peso bruto en báscula (kg) *</label>
                    <input
                      type="number"
                      step="0.01"
                      min="0.01"
                      className="input"
                      placeholder="Ej. 126"
                      value={nuevoPesoBruto}
                      onChange={(e) => setNuevoPesoBruto(e.target.value)}
                      required
                    />
                  </div>

                  <div className="field-group">
                    <label className="field-label">Peso recipiente / tara (kg) *</label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      className="input"
                      placeholder="Ej. 6"
                      value={nuevoPesoRecipiente}
                      onChange={(e) => setNuevoPesoRecipiente(e.target.value)}
                      required
                    />
                  </div>
                </>
              )}

              <div className="field-group">
                <label className="field-label">Fotos (opcional, máx. 3)</label>
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  className="input"
                  onChange={(e) =>
                    setNuevasFotos(Array.from(e.target.files || []).slice(0, 3))
                  }
                />
              </div>
            </div>

            <div
              style={{
                marginTop: "12px",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                flexWrap: "wrap",
                gap: "10px",
              }}
            >
              <span className="muted" style={{ fontSize: "12.5px" }}>
                {modoIngresoDirecto ? (
                  <>
                    El sistema creará el lote en <strong>anunciado</strong> y lo
                    pasará de inmediato a <strong>recibido</strong>. Peso neto
                    calculado:{" "}
                    <strong>
                      {pesoNetoPrevioNuevo > 0
                        ? formatearKilos(pesoNetoPrevioNuevo)
                        : "—"}
                    </strong>
                  </>
                ) : (
                  "El lote quedará en etapa 'Anunciado' hasta que llegue físicamente al centro."
                )}
              </span>

              <button
                type="submit"
                className="btn btn-primary"
                disabled={guardandoNuevo}
              >
                {guardandoNuevo
                  ? "Guardando..."
                  : modoIngresoDirecto
                  ? "Registrar llegada y pesaje"
                  : "Guardar anuncio"}
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Barra de filtros y búsqueda */}
      <div className="card">
        <div className="form-grid">
          <div className="field-group">
            <label className="field-label">Buscar por código o nombre</label>
            <input
              type="text"
              className="input"
              placeholder="Ej. LOTE-0001, Mateo, Mango..."
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
            />
          </div>

          <div className="field-group">
            <label className="field-label">Filtrar por etapa</label>
            <select
              className="select"
              value={filtroEtapa}
              onChange={(e) => setFiltroEtapa(e.target.value)}
            >
              <option value="todos">Todas las etapas</option>
              {Object.entries(ETIQUETAS_ESTADO).map(([clave, etiqueta]) => (
                <option key={clave} value={clave}>
                  {etiqueta}
                </option>
              ))}
            </select>
          </div>

          <div className="field-group">
            <label className="field-label">Filtrar por producto</label>
            <select
              className="select"
              value={filtroProducto}
              onChange={(e) => setFiltroProducto(e.target.value)}
            >
              <option value="todos">Todos los productos</option>
              {productos.map((pr) => (
                <option key={pr.id} value={pr.id}>
                  {pr.nombre}
                </option>
              ))}
            </select>
          </div>

          <div className="field-group">
            <label className="field-label">Filtrar por productor</label>
            <select
              className="select"
              value={filtroProductor}
              onChange={(e) => setFiltroProductor(e.target.value)}
            >
              <option value="todos">Todos los productores</option>
              {productores.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.codigo} — {p.nombre}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Tabla principal de lotes */}
      <div className="card">
        <div className="card-header">
          <h3 className="card-title">
            Listado de Lotes ({lotesFiltrados.length} de {lotesCalculados.length})
          </h3>
        </div>

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Código</th>
                <th>Productor</th>
                <th>Producto</th>
                <th>Etapa</th>
                <th>Peso (Est. / Neto)</th>
                <th>Calidad / Valor</th>
                <th>Vencimiento / Stock</th>
                <th>Acciones del Flujo</th>
              </tr>
            </thead>
            <tbody>
              {lotesFiltrados.length === 0 ? (
                <tr>
                  <td colSpan={8} className="muted">
                    No hay lotes que coincidan con los filtros seleccionados.
                  </td>
                </tr>
              ) : (
                lotesFiltrados.map((lote) => {
                  const ocupado = procesandoId === lote.id;
                  return (
                    <tr key={lote.id}>
                      <td className="mono">
                        <strong>{lote.codigo}</strong>
                        {lote.fotos?.length > 0 && (
                          <div className="muted" style={{ fontSize: "11px" }}>
                            {lote.fotos.length} foto(s)
                          </div>
                        )}
                      </td>
                      <td>
                        <div>{lote.productorObj?.nombre || "—"}</div>
                        <div className="muted mono" style={{ fontSize: "11.5px" }}>
                          {lote.productorObj?.codigo}
                        </div>
                      </td>
                      <td>
                        <strong>{lote.productoObj?.nombre || "—"}</strong>
                        <div className="muted" style={{ fontSize: "11.5px" }}>
                          Previsto: {formatearFecha(lote.fechaPrevista)}
                        </div>
                      </td>
                      <td>
                        <span className={`badge badge-${lote.estado}`}>
                          {ETIQUETAS_ESTADO[lote.estado] || lote.estado}
                        </span>
                      </td>
                      <td>
                        {lote.pesoNeto > 0 ? (
                          <>
                            <strong>{formatearKilos(lote.pesoNeto)} netos</strong>
                            <div className="muted" style={{ fontSize: "11.5px" }}>
                              Bruto {lote.pesoBruto} − Tara {lote.pesoRecipiente} kg
                            </div>
                          </>
                        ) : (
                          <span className="muted">
                            Est.: {formatearKilos(lote.cantidadEstimada)}
                          </span>
                        )}
                      </td>
                      <td>
                        {lote.estado === "aceptado" ? (
                          <>
                            <div>
                              <strong>Calidad {lote.calidad}</strong> (
                              {Math.round((FACTORES_CALIDAD[lote.calidad] || 0) * 100)}
                              %) · {formatearMoneda(lote.precioKilo)}/kg
                            </div>
                            <div style={{ fontWeight: 700 }}>
                              {formatearMoneda(lote.valor)}
                            </div>
                          </>
                        ) : lote.estado === "rechazado" ? (
                          <span
                            className="muted"
                            title={lote.motivoRechazo}
                            style={{ fontSize: "12px" }}
                          >
                            No pagable (ver motivo)
                          </span>
                        ) : (
                          <span className="muted">—</span>
                        )}
                      </td>
                      <td>
                        {lote.vencimientoISO ? (
                          <>
                            <div>
                              Vence: {formatearFecha(lote.vencimientoISO)}
                              {lote.vencido && (
                                <span
                                  className="badge badge-rechazado"
                                  style={{ marginLeft: 6 }}
                                >
                                  Vencido
                                </span>
                              )}
                            </div>
                            {lote.estado === "aceptado" && (
                              <div className="muted" style={{ fontSize: "11.5px" }}>
                                Disponible: {formatearKilos(lote.existencia)}
                              </div>
                            )}
                          </>
                        ) : (
                          <span className="muted">Sin recepcionar</span>
                        )}
                      </td>
                      <td>
                        <div className="btn-row">
                          {lote.estado === "anunciado" && (
                            <>
                              <button
                                type="button"
                                className="btn btn-sm btn-slate"
                                disabled={ocupado}
                                onClick={() => abrirModalRecepcion(lote)}
                              >
                                Recibir y Pesar
                              </button>
                              <button
                                type="button"
                                className="btn btn-sm btn-rose"
                                disabled={ocupado}
                                onClick={() => cancelarLoteAnunciado(lote)}
                              >
                                Cancelar
                              </button>
                            </>
                          )}

                          {lote.estado === "recibido" && (
                            <button
                              type="button"
                              className="btn btn-sm btn-primary"
                              disabled={ocupado}
                              onClick={() => pasarAControl(lote)}
                            >
                              Pasar a Control
                            </button>
                          )}

                          {lote.estado === "en_control" && (
                            <>
                              <button
                                type="button"
                                className="btn btn-sm btn-sage"
                                disabled={ocupado}
                                onClick={() => abrirModalDecision(lote, "aceptar")}
                              >
                                Aceptar
                              </button>
                              <button
                                type="button"
                                className="btn btn-sm btn-rose"
                                disabled={ocupado}
                                onClick={() => abrirModalDecision(lote, "rechazar")}
                              >
                                Rechazar
                              </button>
                            </>
                          )}

                          <button
                            type="button"
                            className="btn btn-sm"
                            onClick={() => setLoteHistorialId(lote.id)}
                          >
                            Historial
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* MODAL 1: Recepción y pesaje (anunciado -> recibido) */}
      {loteRecibiendo && (
        <div className="modal-backdrop" onClick={() => setLoteRecibiendo(null)}>
          <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="card-title">
                Recibir y Pesar Lote {loteRecibiendo.codigo}
              </h3>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => setLoteRecibiendo(null)}
              >
                Cerrar
              </button>
            </div>

            <p className="muted" style={{ marginTop: 0 }}>
              Productor: <strong>{loteRecibiendo.productorObj?.nombre}</strong> ·
              Producto: <strong>{loteRecibiendo.productoObj?.nombre}</strong> ·
              Estimado anunciado:{" "}
              <strong>{formatearKilos(loteRecibiendo.cantidadEstimada)}</strong>.
              <br />
              Al confirmar, el peso bruto y el peso del recipiente quedarán{" "}
              <strong>congelados</strong> en el servidor.
            </p>

            <form onSubmit={confirmarRecepcionYPesaje}>
              <div className="form-grid">
                <div className="field-group">
                  <label className="field-label">Peso Bruto (kg) *</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    className="input"
                    value={recPesoBruto}
                    onChange={(e) => setRecPesoBruto(e.target.value)}
                    required
                  />
                </div>

                <div className="field-group">
                  <label className="field-label">Peso del Recipiente (kg) *</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    className="input"
                    value={recPesoRecipiente}
                    onChange={(e) => setRecPesoRecipiente(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="alert alert-info" style={{ marginTop: "14px" }}>
                <span>
                  Peso Neto Calculado (Bruto − Recipiente):{" "}
                  <strong>
                    {pesoNetoPrevioModal > 0
                      ? formatearKilos(pesoNetoPrevioModal)
                      : "Debe ser mayor que 0 kg"}
                  </strong>
                </span>
              </div>

              <div className="btn-row" style={{ justifyContent: "flex-end" }}>
                <button
                  type="button"
                  className="btn"
                  onClick={() => setLoteRecibiendo(null)}
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={procesandoId === loteRecibiendo.id}
                >
                  Confirmar Recepción
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: Decisión de Control de Calidad (en_control -> aceptado | rechazado) */}
      {loteDecidiendo && (
        <div className="modal-backdrop" onClick={() => setLoteDecidiendo(null)}>
          <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="card-title">
                Control de Calidad — {loteDecidiendo.codigo}
              </h3>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => setLoteDecidiendo(null)}
              >
                Cerrar
              </button>
            </div>

            <div className="btn-row" style={{ marginBottom: "14px" }}>
              <button
                type="button"
                className={`btn btn-sm ${tipoDecision === "aceptar" ? "btn-sage" : ""}`}
                onClick={() => setTipoDecision("aceptar")}
              >
                Aceptar Lote con Calidad
              </button>
              <button
                type="button"
                className={`btn btn-sm ${tipoDecision === "rechazar" ? "btn-rose" : ""}`}
                onClick={() => setTipoDecision("rechazar")}
              >
                Rechazar Lote con Motivo
              </button>
            </div>

            <form onSubmit={confirmarDecisionControl}>
              {tipoDecision === "aceptar" ? (
                <>
                  <div className="field-group" style={{ marginBottom: "12px" }}>
                    <label className="field-label">Clasificación de Calidad *</label>
                    <select
                      className="select"
                      value={calidadElegida}
                      onChange={(e) => setCalidadElegida(e.target.value)}
                    >
                      <option value="A">Calidad A — Pago al 100 % del precio vigente</option>
                      <option value="B">Calidad B — Pago al 70 % del precio vigente</option>
                      <option value="C">Calidad C — Pago al 40 % del precio vigente</option>
                    </select>
                  </div>

                  <div className="alert alert-success">
                    <div>
                      <div>
                        Peso neto congelado:{" "}
                        <strong>{formatearKilos(loteDecidiendo.pesoNeto)}</strong> ·
                        Precio vigente de {loteDecidiendo.productoObj?.nombre} a copiar:{" "}
                        <strong>
                          {formatearMoneda(loteDecidiendo.productoObj?.precioKilo || 0)}/kg
                        </strong>
                      </div>
                      <div style={{ marginTop: 4 }}>
                        Valor a acreditar en cuenta del productor:{" "}
                        <strong>
                          {formatearMoneda(
                            redondear2(
                              loteDecidiendo.pesoNeto *
                                Number(loteDecidiendo.productoObj?.precioKilo || 0) *
                                (FACTORES_CALIDAD[calidadElegida] || 0)
                            )
                          )}
                        </strong>
                      </div>
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <div className="field-group" style={{ marginBottom: "12px" }}>
                    <label className="field-label">
                      Motivo detallado del rechazo * (obligatorio; el lote no genera pago)
                    </label>
                    <textarea
                      className="textarea"
                      placeholder="Describa las causas técnicas del rechazo (humedad, plaga, sobremadurez, daños...)"
                      value={motivoRechazo}
                      onChange={(e) => setMotivoRechazo(e.target.value)}
                      required
                    />
                  </div>
                </>
              )}

              <div className="btn-row" style={{ justifyContent: "flex-end" }}>
                <button
                  type="button"
                  className="btn"
                  onClick={() => setLoteDecidiendo(null)}
                >
                  Volver
                </button>
                <button
                  type="submit"
                  className={`btn ${tipoDecision === "aceptar" ? "btn-sage" : "btn-rose"}`}
                  disabled={procesandoId === loteDecidiendo.id}
                >
                  {tipoDecision === "aceptar"
                    ? "Confirmar Aceptación"
                    : "Confirmar Rechazo"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 3: Historial completo y detalle de un lote */}
      {loteDetalleActivo && (
        <div className="modal-backdrop" onClick={() => setLoteHistorialId(null)}>
          <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h3 className="card-title">
                  Historial Completo — {loteDetalleActivo.codigo}
                </h3>
                <span className="muted" style={{ fontSize: "12px" }}>
                  {loteDetalleActivo.productoObj?.nombre} · Productor:{" "}
                  {loteDetalleActivo.productorObj?.nombre} (
                  {loteDetalleActivo.productorObj?.codigo})
                </span>
              </div>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => setLoteHistorialId(null)}
              >
                Cerrar
              </button>
            </div>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
                gap: "10px",
                marginBottom: "14px",
              }}
            >
              <div className="kpi-box" style={{ padding: "10px 12px" }}>
                <div className="kpi-label">Etapa Actual</div>
                <div style={{ marginTop: 6 }}>
                  <span className={`badge badge-${loteDetalleActivo.estado}`}>
                    {ETIQUETAS_ESTADO[loteDetalleActivo.estado]}
                  </span>
                </div>
              </div>

              <div className="kpi-box" style={{ padding: "10px 12px" }}>
                <div className="kpi-label">Pesaje Neto</div>
                <div style={{ fontWeight: 700, marginTop: 4 }}>
                  {loteDetalleActivo.pesoNeto > 0
                    ? formatearKilos(loteDetalleActivo.pesoNeto)
                    : `Est. ${formatearKilos(loteDetalleActivo.cantidadEstimada)}`}
                </div>
                {loteDetalleActivo.pesoNeto > 0 && (
                  <div className="kpi-note">
                    {loteDetalleActivo.pesoBruto} kg bruto −{" "}
                    {loteDetalleActivo.pesoRecipiente} kg recipiente
                  </div>
                )}
              </div>

              <div className="kpi-box" style={{ padding: "10px 12px" }}>
                <div className="kpi-label">Valor / Clasificación</div>
                <div style={{ fontWeight: 700, marginTop: 4 }}>
                  {loteDetalleActivo.estado === "aceptado"
                    ? `${formatearMoneda(loteDetalleActivo.valor)} (Cal. ${loteDetalleActivo.calidad})`
                    : "No aplica"}
                </div>
                {loteDetalleActivo.estado === "aceptado" && (
                  <div className="kpi-note">
                    Precio congelado: {formatearMoneda(loteDetalleActivo.precioKilo)}/kg
                  </div>
                )}
              </div>
            </div>

            {loteDetalleActivo.estado === "rechazado" && (
              <div className="alert alert-error">
                <div>
                  <strong>Motivo de rechazo registrado:</strong>{" "}
                  {loteDetalleActivo.motivoRechazo}
                </div>
              </div>
            )}

            {/* Fotos adjuntas */}
            {loteDetalleActivo.fotos?.length > 0 && (
              <div style={{ marginBottom: "14px" }}>
                <div className="field-label" style={{ marginBottom: 6 }}>
                  Fotografías del lote ({loteDetalleActivo.fotos.length})
                </div>
                <div className="photo-row">
                  {loteDetalleActivo.fotos.map((archivo) => {
                    const url = obtenerUrlFoto(loteDetalleActivo, archivo);
                    return (
                      <a
                        key={archivo}
                        href={url}
                        target="_blank"
                        rel="noreferrer"
                        title="Abrir imagen completa"
                      >
                        <img
                          src={url}
                          alt={archivo}
                          className="photo-thumb"
                        />
                      </a>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Línea de tiempo de eventos escritos por el servidor */}
            <div style={{ marginBottom: "14px" }}>
              <div className="field-label" style={{ marginBottom: 8 }}>
                Línea de Tiempo de Etapas (escrita por el servidor)
              </div>
              {loteDetalleActivo.eventosLote.length === 0 ? (
                <p className="muted">Sin eventos registrados.</p>
              ) : (
                <ul className="timeline">
                  {loteDetalleActivo.eventosLote.map((ev) => (
                    <li key={ev.id} className="timeline-item">
                      <div>
                        <strong>
                          {ev.de
                            ? `${ETIQUETAS_ESTADO[ev.de] || ev.de} → ${ETIQUETAS_ESTADO[ev.a] || ev.a}`
                            : `Creación en ${ETIQUETAS_ESTADO[ev.a] || ev.a}`}
                        </strong>
                      </div>
                      <div className="muted" style={{ fontSize: "12px" }}>
                        {formatearFecha(ev.fecha || ev.created, true)}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Despachos realizados desde este lote */}
            <div>
              <div className="field-label" style={{ marginBottom: 6 }}>
                Salidas / Despachos desde este Lote (
                {loteDetalleActivo.despachosLote.length})
              </div>
              {loteDetalleActivo.despachosLote.length === 0 ? (
                <p className="muted" style={{ margin: 0 }}>
                  Aún no se han realizado despachos desde este lote.
                </p>
              ) : (
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Fecha</th>
                        <th>Punto de Venta</th>
                        <th>Cantidad</th>
                      </tr>
                    </thead>
                    <tbody>
                      {loteDetalleActivo.despachosLote.map((d) => (
                        <tr key={d.id}>
                          <td>{formatearFecha(d.fecha || d.created, true)}</td>
                          <td>
                            {mapaPuntosVenta.get(d.puntoVenta)?.nombre || d.puntoVenta}
                          </td>
                          <td>
                            <strong>{formatearKilos(d.cantidad)}</strong>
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
