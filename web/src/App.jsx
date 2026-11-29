import React, { useCallback, useEffect, useMemo, useState } from "react";
import { extraerMensajeError, pb } from "./services/pb";
import { construirModeloDerivado } from "./utils/calculos";
import DashboardView from "./components/DashboardView";
import LotesView from "./components/LotesView";
import InventarioDespachosView from "./components/InventarioDespachosView";
import ProductoresPagosView from "./components/ProductoresPagosView";
import CatalogoView from "./components/CatalogoView";

/**
 * ============================================================================
 * COMPONENTE RAÍZ DEL PANEL DE ADMINISTRACIÓN — AGROACOPIO WEB
 * Archivo: web\src\App.jsx
 * ============================================================================
 *
 * EXPLICACIÓN PARA PROGRAMADORES JAVA:
 * - "App" actúa como el Controlador Principal + Ventana Raíz (MainController).
 * - "useEffect(..., [])" equivale a un método "@PostConstruct" o "windowOpened":
 *   1) Carga los datos iniciales desde PocketBase.
 *   2) Abre una conexión reactiva SSE ("subscribe") con el SDK oficial de
 *      PocketBase (similar a un Observer / EventListener sobre sockets) para
 *      que cualquier cambio hecho desde otro navegador o desde el teléfono
 *      Android del productor se refleje en pantalla sin recargar la página.
 * - "useMemo" memoriza el cálculo de pesos netos, existencias, vencimientos y
 *   saldos solo cuando cambian las colecciones base.
 * - No existe pantalla de login: quien abre el panel web opera como personal
 *   del centro de acopio según la especificación.
 */

const CLAVE_TEMA_STORAGE = "agroacopio_theme";

const COLECCIONES_SUSCRITAS = [
  "productores",
  "productos",
  "puntos_venta",
  "lotes",
  "despachos",
  "pagos",
  "eventos",
];

export default function App() {
  // Preferencia de Modo Claro / Oscuro persistida en localStorage
  const [tema, setTema] = useState(() => {
    const guardado = window.localStorage.getItem(CLAVE_TEMA_STORAGE);
    return guardado === "dark" ? "dark" : "light";
  });

  // Pestaña activa
  const [pestanaActiva, setPestanaActiva] = useState("dashboard");
  const [filtroEtapaSalto, setFiltroEtapaSalto] = useState(null);

  // Datos crudos traídos de PocketBase
  const [productores, setProductores] = useState([]);
  const [productos, setProductos] = useState([]);
  const [puntosVenta, setPuntosVenta] = useState([]);
  const [lotes, setLotes] = useState([]);
  const [despachos, setDespachos] = useState([]);
  const [pagos, setPagos] = useState([]);
  const [eventos, setEventos] = useState([]);

  // Estado de carga, conectividad y avisos
  const [cargandoInicial, setCargandoInicial] = useState(true);
  const [conectadoServidor, setConectadoServidor] = useState(true);
  const [aviso, setAviso] = useState(null); // { tipo: 'success'|'error'|'info', texto }

  // Aplicar [data-theme="dark"] o [data-theme="light"] sobre <html>
  useEffect(() => {
    document.documentElement.setAttribute("data-theme", tema);
    window.localStorage.setItem(CLAVE_TEMA_STORAGE, tema);
  }, [tema]);

  const notificar = useCallback((tipo, texto) => {
    setAviso({ tipo, texto });
  }, []);

  // Auto-ocultar avisos de éxito tras 5.5 segundos
  useEffect(() => {
    if (!aviso || aviso.tipo === "error") return undefined;
    const timer = window.setTimeout(() => setAviso(null), 5500);
    return () => window.clearTimeout(timer);
  }, [aviso]);

  // Función que consulta las 7 colecciones en paralelo desde el servidor
  const recargarDatos = useCallback(async () => {
    try {
      const [
        listaProductores,
        listaProductos,
        listaPuntos,
        listaLotes,
        listaDespachos,
        listaPagos,
        listaEventos,
      ] = await Promise.all([
        pb.collection("productores").getFullList({ sort: "codigo" }),
        pb.collection("productos").getFullList({ sort: "nombre" }),
        pb.collection("puntos_venta").getFullList({ sort: "nombre" }),
        pb.collection("lotes").getFullList({ sort: "-codigo" }),
        pb.collection("despachos").getFullList({ sort: "-fecha" }),
        pb.collection("pagos").getFullList({ sort: "-fecha" }),
        pb.collection("eventos").getFullList({ sort: "fecha" }),
      ]);

      setProductores(listaProductores);
      setProductos(listaProductos);
      setPuntosVenta(listaPuntos);
      setLotes(listaLotes);
      setDespachos(listaDespachos);
      setPagos(listaPagos);
      setEventos(listaEventos);
      setConectadoServidor(true);
    } catch (err) {
      setConectadoServidor(false);
      notificar(
        "error",
        `No se pudo conectar con PocketBase (verifica que pocketbase.exe serve esté corriendo): ${extraerMensajeError(
          err
        )}`
      );
    } finally {
      setCargandoInicial(false);
    }
  }, [notificar]);

  // Carga inicial + suscripción reactiva en tiempo real (SSE)
  useEffect(() => {
    recargarDatos();

    let activo = true;
    // Suscribirse a cada colección para reflejar cambios al instante sin recargar
    COLECCIONES_SUSCRITAS.forEach((nombreCol) => {
      pb.collection(nombreCol)
        .subscribe("*", () => {
          if (activo) {
            recargarDatos();
          }
        })
        .catch(() => {
          // Si el servidor aún está levantando, el botón Actualizar o el próximo evento reconectará
        });
    });

    // Cleanup al cerrar la pestaña (equivalente a cerrar recursos en try-with-resources de Java)
    return () => {
      activo = false;
      COLECCIONES_SUSCRITAS.forEach((nombreCol) => {
        pb.collection(nombreCol).unsubscribe("*").catch(() => {});
      });
    };
  }, [recargarDatos]);

  // Calcular todos los valores derivados (peso neto, valor, vencimiento, existencia, saldo)
  const modelo = useMemo(
    () =>
      construirModeloDerivado({
        productores,
        productos,
        puntosVenta,
        lotes,
        despachos,
        pagos,
        eventos,
      }),
    [productores, productos, puntosVenta, lotes, despachos, pagos, eventos]
  );

  function alternarTema() {
    setTema((prev) => (prev === "light" ? "dark" : "light"));
  }

  function saltarALotesPorEtapa(etapa) {
    setFiltroEtapaSalto(etapa);
    setPestanaActiva("lotes");
  }

  return (
    <div>
      {/* Cabecera institucional sobria */}
      <header className="app-header">
        <div className="app-header-inner">
          <div className="brand-group">
            <div className="brand-mark">AA</div>
            <div>
              <h1 className="brand-title">AgroAcopio — Panel del Centro</h1>
              <p className="brand-subtitle">
                Recepción, control de calidad, inventario FIFO perecedero y liquidación a productores
              </p>
            </div>
          </div>

          <div className="header-controls">
            <span className="live-pill" title="Suscripción reactiva del SDK de PocketBase">
              <span
                className={`live-dot ${conectadoServidor ? "" : "offline"}`}
              />
              {conectadoServidor ? "Tiempo real activo" : "Sin conexión a PocketBase"}
            </span>

            <button
              type="button"
              className="btn btn-sm"
              onClick={recargarDatos}
            >
              Sincronizar
            </button>

            <button
              type="button"
              className="btn btn-sm"
              onClick={alternarTema}
              title="Alternar modo claro / oscuro (guardado en localStorage)"
            >
              {tema === "light" ? "Modo Oscuro" : "Modo Claro"}
            </button>
          </div>
        </div>
      </header>

      {/* Navegación principal */}
      <nav className="nav-bar">
        <div className="nav-bar-inner">
          <button
            type="button"
            className={`nav-tab ${pestanaActiva === "dashboard" ? "active" : ""}`}
            onClick={() => setPestanaActiva("dashboard")}
          >
            Visión de Conjunto
          </button>
          <button
            type="button"
            className={`nav-tab ${pestanaActiva === "lotes" ? "active" : ""}`}
            onClick={() => setPestanaActiva("lotes")}
          >
            Lotes y Control ({lotes.length})
          </button>
          <button
            type="button"
            className={`nav-tab ${pestanaActiva === "inventario" ? "active" : ""}`}
            onClick={() => setPestanaActiva("inventario")}
          >
            Inventario FIFO y Despachos
          </button>
          <button
            type="button"
            className={`nav-tab ${pestanaActiva === "productores" ? "active" : ""}`}
            onClick={() => setPestanaActiva("productores")}
          >
            Productores y Pagos ({productores.length})
          </button>
          <button
            type="button"
            className={`nav-tab ${pestanaActiva === "catalogo" ? "active" : ""}`}
            onClick={() => setPestanaActiva("catalogo")}
          >
            Catálogo y Puntos de Venta
          </button>
        </div>
      </nav>

      {/* Área de trabajo */}
      <main className="main-container">
        {aviso && (
          <div className={`alert alert-${aviso.tipo}`}>
            <span>{aviso.texto}</span>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => setAviso(null)}
            >
              Cerrar
            </button>
          </div>
        )}

        {cargandoInicial ? (
          <div className="card">
            <p className="muted" style={{ margin: 0 }}>
              Conectando con el servidor central PocketBase...
            </p>
          </div>
        ) : (
          <>
            {pestanaActiva === "dashboard" && (
              <DashboardView
                lotesCalculados={modelo.lotesCalculados}
                inventarioPorProducto={modelo.inventarioPorProducto}
                cuentasProductores={modelo.cuentasProductores}
                deudaTotalCentro={modelo.deudaTotalCentro}
                onIrALotesConFiltro={saltarALotesPorEtapa}
                onIrAInventario={() => setPestanaActiva("inventario")}
              />
            )}

            {pestanaActiva === "lotes" && (
              <LotesView
                productores={productores}
                productos={productos}
                lotesCalculados={modelo.lotesCalculados}
                mapaPuntosVenta={modelo.mapaPuntosVenta}
                filtroEtapaInicial={filtroEtapaSalto}
                onLimpiarFiltroInicial={() => setFiltroEtapaSalto(null)}
                notificar={notificar}
                recargarDatos={recargarDatos}
              />
            )}

            {pestanaActiva === "inventario" && (
              <InventarioDespachosView
                productos={productos}
                puntosVenta={puntosVenta}
                lotesCalculados={modelo.lotesCalculados}
                inventarioPorProducto={modelo.inventarioPorProducto}
                despachos={despachos}
                mapaPuntosVenta={modelo.mapaPuntosVenta}
                notificar={notificar}
                recargarDatos={recargarDatos}
              />
            )}

            {pestanaActiva === "productores" && (
              <ProductoresPagosView
                cuentasProductores={modelo.cuentasProductores}
                deudaTotalCentro={modelo.deudaTotalCentro}
                notificar={notificar}
                recargarDatos={recargarDatos}
              />
            )}

            {pestanaActiva === "catalogo" && (
              <CatalogoView
                productos={productos}
                puntosVenta={puntosVenta}
                lotesCalculados={modelo.lotesCalculados}
                despachos={despachos}
                notificar={notificar}
                recargarDatos={recargarDatos}
              />
            )}
          </>
        )}
      </main>
    </div>
  );
}
