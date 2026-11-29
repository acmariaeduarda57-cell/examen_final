/// <reference path="../pb_data/types.d.ts" />

/**
 * ============================================================================
 * MIGRACIÓN 2: CARGA AUTOMÁTICA DE DATOS DE PRUEBA — AGROACOPIO
 * ============================================================================
 *
 * EXPLICACIÓN PARA PROGRAMADORES JAVA:
 * - Equivalente a una clase "DataInitializer implements CommandLineRunner" en
 *   Spring Boot. Pobla la base de datos SQLite con el juego completo de datos
 *   de prueba exigido en la Sección 10, calculando todas las fechas de manera
 *   relativa al día actual ("new Date()").
 * - Además, "backend\pb_data\" ya se entrega con esta migración ejecutada.
 */
migrate((app) => {
  // Evitar duplicar datos si ya fueron cargados previamente
  if (app.countRecords("productores") > 0) {
    return;
  }

  // Función auxiliar: suma o resta días desde hoy y devuelve cadena PocketBase UTC
  // "YYYY-MM-DD HH:MM:SS.000Z" (equivalente a LocalDate.now().plusDays(dias)).
  const ahora = new Date();
  const hoyAnio = ahora.getFullYear();
  const hoyMes = ahora.getMonth();
  const hoyDia = ahora.getDate();

  function fechaRelativa(diasOffset, horaUTC, minutoUTC) {
    const h = horaUTC !== undefined ? horaUTC : 12;
    const min = minutoUTC !== undefined ? minutoUTC : 0;
    const dt = new Date(Date.UTC(hoyAnio, hoyMes, hoyDia + diasOffset, h, min, 0));
    const yyyy = dt.getUTCFullYear();
    const mm = String(dt.getUTCMonth() + 1).padStart(2, "0");
    const dd = String(dt.getUTCDate()).padStart(2, "0");
    const hh = String(dt.getUTCHours()).padStart(2, "0");
    const mi = String(dt.getUTCMinutes()).padStart(2, "0");
    return `${yyyy}-${mm}-${dd} ${hh}:${mi}:00.000Z`;
  }

  // Tres imágenes PNG ligeras en tonos nude/pastel mate para fotos de muestra
  const PNG_SALVIA = [137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13, 73, 72, 68, 82, 0, 0, 0, 160, 0, 0, 0, 120, 8, 2, 0, 0, 0, 250, 192, 110, 56, 0, 0, 1, 17, 73, 68, 65, 84, 120, 218, 237, 217, 177, 9, 192, 32, 20, 69, 81, 119, 183, 116, 134, 204, 98, 159, 90, 123, 235, 76, 97, 235, 2, 17, 252, 30, 184, 19, 228, 64, 120, 124, 83, 123, 171, 2, 151, 124, 2, 192, 2, 44, 192, 2, 172, 45, 192, 223, 232, 58, 52, 192, 128, 1, 3, 22, 96, 1, 22, 96, 1, 22, 96, 192, 128, 1, 11, 176, 0, 11, 176, 0, 11, 48, 96, 192, 128, 5, 88, 128, 5, 88, 128, 117, 0, 112, 121, 178, 214, 0, 3, 6, 12, 24, 48, 96, 192, 128, 1, 3, 6, 12, 24, 42, 96, 192, 128, 1, 3, 6, 236, 22, 237, 22, 45, 192, 2, 44, 192, 178, 162, 173, 104, 192, 128, 1, 3, 6, 12, 24, 48, 96, 192, 128, 5, 24, 48, 96, 192, 128, 1, 3, 6, 44, 183, 104, 1, 22, 96, 1, 150, 21, 109, 69, 3, 6, 12, 24, 48, 96, 192, 128, 1, 3, 6, 12, 24, 48, 96, 192, 128, 1, 3, 6, 12, 88, 30, 27, 4, 88, 128, 5, 24, 176, 21, 109, 69, 3, 6, 12, 24, 48, 96, 192, 128, 1, 3, 6, 12, 24, 48, 96, 192, 128, 1, 3, 6, 236, 61, 88, 128, 5, 88, 128, 1, 3, 6, 108, 69, 91, 209, 242, 139, 22, 96, 1, 22, 96, 192, 128, 1, 11, 176, 0, 11, 176, 0, 11, 176, 0, 3, 6, 12, 88, 128, 5, 88, 128, 5, 88, 128, 1, 3, 190, 15, 88, 145, 2, 12, 88, 128, 5, 88, 128, 245, 67, 19, 9, 89, 35, 67, 209, 154, 178, 26, 0, 0, 0, 0, 73, 69, 78, 68, 174, 66, 96, 130];
  const PNG_AMBAR = [137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13, 73, 72, 68, 82, 0, 0, 0, 160, 0, 0, 0, 120, 8, 2, 0, 0, 0, 250, 192, 110, 56, 0, 0, 1, 18, 73, 68, 65, 84, 120, 218, 237, 217, 177, 9, 192, 32, 20, 69, 81, 135, 117, 26, 7, 201, 70, 54, 105, 28, 192, 198, 38, 189, 173, 11, 68, 240, 123, 224, 78, 144, 3, 225, 241, 77, 237, 173, 10, 92, 242, 9, 0, 11, 176, 0, 11, 176, 182, 0, 127, 163, 235, 208, 0, 3, 6, 12, 88, 128, 5, 88, 128, 5, 88, 128, 1, 3, 6, 44, 192, 2, 44, 192, 2, 44, 192, 128, 1, 3, 22, 96, 1, 22, 96, 1, 214, 1, 192, 79, 201, 90, 3, 12, 24, 48, 96, 192, 128, 1, 3, 6, 12, 24, 48, 96, 168, 128, 1, 3, 6, 12, 24, 176, 91, 180, 91, 180, 0, 11, 176, 0, 203, 138, 182, 162, 1, 3, 6, 12, 24, 48, 96, 192, 128, 1, 3, 22, 96, 192, 128, 1, 3, 6, 12, 24, 176, 220, 162, 5, 88, 128, 5, 88, 86, 180, 21, 13, 24, 48, 96, 192, 128, 1, 3, 6, 12, 24, 48, 96, 192, 128, 1, 3, 6, 12, 24, 48, 96, 121, 108, 16, 96, 1, 22, 96, 192, 86, 180, 21, 13, 24, 48, 96, 192, 128, 1, 3, 6, 12, 24, 48, 96, 192, 128, 1, 3, 6, 12, 24, 176, 247, 96, 1, 22, 96, 1, 6, 12, 24, 176, 21, 109, 69, 203, 47, 90, 128, 5, 88, 128, 1, 3, 6, 44, 192, 2, 44, 192, 2, 44, 192, 2, 12, 24, 48, 96, 1, 22, 96, 1, 22, 96, 1, 6, 12, 248, 62, 96, 69, 10, 48, 96, 1, 22, 96, 1, 214, 15, 77, 214, 239, 255, 18, 219, 59, 0, 189, 0, 0, 0, 0, 73, 69, 78, 68, 174, 66, 96, 130];
  const PNG_ROSA_MATE = [137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13, 73, 72, 68, 82, 0, 0, 0, 160, 0, 0, 0, 120, 8, 2, 0, 0, 0, 250, 192, 110, 56, 0, 0, 1, 17, 73, 68, 65, 84, 120, 218, 237, 217, 177, 9, 192, 32, 20, 69, 81, 119, 183, 118, 156, 212, 246, 169, 181, 183, 206, 20, 182, 46, 16, 193, 239, 129, 59, 65, 14, 132, 199, 55, 181, 183, 42, 112, 201, 39, 0, 44, 192, 2, 44, 192, 218, 2, 252, 141, 174, 67, 3, 12, 24, 48, 96, 1, 22, 96, 1, 22, 96, 1, 6, 12, 24, 176, 0, 11, 176, 0, 11, 176, 0, 3, 6, 12, 88, 128, 5, 88, 128, 5, 88, 7, 0, 63, 185, 104, 13, 48, 96, 192, 128, 1, 3, 6, 12, 24, 48, 96, 192, 128, 161, 2, 6, 12, 24, 48, 96, 192, 110, 209, 110, 209, 2, 44, 192, 2, 44, 43, 218, 138, 6, 12, 24, 48, 96, 192, 128, 1, 3, 6, 12, 88, 128, 1, 3, 6, 12, 24, 48, 96, 192, 114, 139, 22, 96, 1, 22, 96, 89, 209, 86, 52, 96, 192, 128, 1, 3, 6, 12, 24, 48, 96, 192, 128, 1, 3, 6, 12, 24, 48, 96, 192, 128, 229, 177, 65, 128, 5, 88, 128, 1, 91, 209, 86, 52, 96, 192, 128, 1, 3, 6, 12, 24, 48, 96, 192, 128, 1, 3, 6, 12, 24, 48, 96, 192, 222, 131, 5, 88, 128, 5, 24, 48, 96, 192, 86, 180, 21, 45, 191, 104, 1, 22, 96, 1, 6, 12, 24, 176, 0, 11, 176, 0, 11, 176, 0, 11, 48, 96, 192, 128, 5, 88, 128, 5, 88, 128, 5, 24, 48, 224, 251, 128, 21, 41, 192, 128, 5, 88, 128, 5, 88, 63, 52, 1, 126, 155, 195, 56, 118, 165, 144, 97, 0, 0, 0, 0, 73, 69, 78, 68, 174, 66, 96, 130];

  const colProductores = app.findCollectionByNameOrId("productores");
  const colProductos = app.findCollectionByNameOrId("productos");
  const colPuntos = app.findCollectionByNameOrId("puntos_venta");
  const colLotes = app.findCollectionByNameOrId("lotes");
  const colDespachos = app.findCollectionByNameOrId("despachos");
  const colPagos = app.findCollectionByNameOrId("pagos");
  const colEventos = app.findCollectionByNameOrId("eventos");

  // --------------------------------------------------------------------------
  // 1. PRODUCTOS (4 con vidas útiles distintas: 3, 5, 10 y 30 días)
  // --------------------------------------------------------------------------
  const crearProducto = (nombre, precioKilo, vidaUtilDias) => {
    const r = new Record(colProductos);
    r.set("nombre", nombre);
    r.set("precioKilo", precioKilo);
    r.set("vidaUtilDias", vidaUtilDias);
    app.save(r);
    return r;
  };

  const prodTomate = crearProducto("Tomate Saladette", 8.5, 3);
  const prodPlatano = crearProducto("Plátano Verde", 4.2, 5);
  const prodMango = crearProducto("Mango Tommy", 6.8, 10);
  const prodCalabaza = crearProducto("Calabaza Criolla", 3.5, 30);

  // --------------------------------------------------------------------------
  // 2. PRODUCTORES (6 productores; PROD-0006 no tiene ningún lote)
  // --------------------------------------------------------------------------
  const crearProductor = (codigo, nombre, telefono) => {
    const r = new Record(colProductores);
    r.set("codigo", codigo);
    r.set("nombre", nombre);
    r.set("telefono", telefono);
    app.save(r);
    return r;
  };

  const p1 = crearProductor("PROD-0001", "Mateo Quispe Condori", "71234501"); // Saldo cero
  const p2 = crearProductor("PROD-0002", "Lucía Mamani Vargas", "71234502"); // Saldo pendiente
  const p3 = crearProductor("PROD-0003", "Carlos Rojas Flores", "71234503"); // Saldo pendiente
  const p4 = crearProductor("PROD-0004", "Elena Guzmán Pérez", "71234504"); // Saldo pendiente + rechazado + en_control
  const p5 = crearProductor("PROD-0005", "Roberto Torrez Aguilar", "71234505"); // Recibido + anunciado + cancelado
  crearProductor("PROD-0006", "Sofía Mendoza Chávez", "71234506"); // Sin ningún lote

  // --------------------------------------------------------------------------
  // 3. PUNTOS DE VENTA (3 puntos de venta)
  // --------------------------------------------------------------------------
  const crearPuntoVenta = (nombre, direccion) => {
    const r = new Record(colPuntos);
    r.set("nombre", nombre);
    r.set("direccion", direccion);
    app.save(r);
    return r;
  };

  const pvCentral = crearPuntoVenta(
    "Mercado Central Abasto",
    "Av. Los Productores #240, Zona Norte"
  );
  const pvSur = crearPuntoVenta(
    "Feria Agropecuaria del Sur",
    "Calle Comercio #118, Plaza Sur"
  );
  const pvValle = crearPuntoVenta(
    "Supermercado Cooperativo El Valle",
    "Av. Principal Km 4, Parque Industrial"
  );

  // Función auxiliar para crear un evento histórico coherente
  const crearEvento = (loteId, de, a, fechaStr) => {
    const ev = new Record(colEventos);
    ev.set("lote", loteId);
    ev.set("de", de);
    ev.set("a", a);
    ev.set("fecha", fechaStr);
    app.save(ev);
  };

  // Función auxiliar para crear un lote con su historial completo de eventos
  const crearLoteConEventos = (datos, listaEventos) => {
    const lote = new Record(colLotes);
    lote.set("codigo", datos.codigo);
    lote.set("productor", datos.productor.id);
    lote.set("producto", datos.producto.id);
    lote.set("estado", datos.estado);
    lote.set("cantidadEstimada", datos.cantidadEstimada);
    lote.set("fechaPrevista", datos.fechaPrevista);
    lote.set("pesoBruto", datos.pesoBruto || 0);
    lote.set("pesoRecipiente", datos.pesoRecipiente || 0);
    lote.set("calidad", datos.calidad || "");
    lote.set("precioKilo", datos.precioKilo || 0);
    lote.set("motivoRechazo", datos.motivoRechazo || "");
    lote.set("fechaRecepcion", datos.fechaRecepcion || "");
    if (datos.fotos && datos.fotos.length > 0) {
      lote.set("fotos", datos.fotos);
    }
    app.save(lote);

    for (const ev of listaEventos) {
      crearEvento(lote.id, ev.de, ev.a, ev.fecha);
    }
    return lote;
  };

  // --------------------------------------------------------------------------
  // 4. LOS 12 LOTES (cubren las 6 etapas/salidas y las 3 calidades A, B, C)
  // --------------------------------------------------------------------------

  // LOTE-0001: ACEPTADO (Calidad A) — Calabaza (vida útil 30d), recibido hoy-5d -> vence hoy+25d (FIFO #1)
  // Peso neto: 210 - 10 = 200 kg. Valor: 200 * 3.50 * 1.0 = 700.00
  const lote1 = crearLoteConEventos(
    {
      codigo: "LOTE-0001",
      productor: p1,
      producto: prodCalabaza,
      estado: "aceptado",
      cantidadEstimada: 200,
      fechaPrevista: fechaRelativa(-5, 8, 0),
      pesoBruto: 210,
      pesoRecipiente: 10,
      calidad: "A",
      precioKilo: 3.5,
      fechaRecepcion: fechaRelativa(-5, 9, 30),
      fotos: [
        $filesystem.fileFromBytes(PNG_SALVIA, "calabaza_lote1_a.png"),
        $filesystem.fileFromBytes(PNG_AMBAR, "calabaza_lote1_b.png"),
      ],
    },
    [
      { de: "", a: "anunciado", fecha: fechaRelativa(-6, 15, 0) },
      { de: "anunciado", a: "recibido", fecha: fechaRelativa(-5, 9, 30) },
      { de: "recibido", a: "en_control", fecha: fechaRelativa(-5, 10, 15) },
      { de: "en_control", a: "aceptado", fecha: fechaRelativa(-5, 11, 0) },
    ]
  );

  // LOTE-0002: ACEPTADO (Calidad B) — Calabaza (vida útil 30d), recibido hoy-1d -> vence hoy+29d (FIFO #2)
  // Peso neto: 158 - 8 = 150 kg. Valor: 150 * 3.50 * 0.7 = 367.50
  crearLoteConEventos(
    {
      codigo: "LOTE-0002",
      productor: p2,
      producto: prodCalabaza,
      estado: "aceptado",
      cantidadEstimada: 150,
      fechaPrevista: fechaRelativa(-1, 8, 30),
      pesoBruto: 158,
      pesoRecipiente: 8,
      calidad: "B",
      precioKilo: 3.5,
      fechaRecepcion: fechaRelativa(-1, 10, 0),
    },
    [
      { de: "", a: "anunciado", fecha: fechaRelativa(-2, 16, 20) },
      { de: "anunciado", a: "recibido", fecha: fechaRelativa(-1, 10, 0) },
      { de: "recibido", a: "en_control", fecha: fechaRelativa(-1, 11, 0) },
      { de: "en_control", a: "aceptado", fecha: fechaRelativa(-1, 11, 45) },
    ]
  );

  // LOTE-0003: ACEPTADO (Calidad A) — Mango (vida útil 10d), recibido hoy-2d -> vence hoy+8d (FIFO #1 Mango)
  // Peso neto: 106 - 6 = 100 kg. Valor: 100 * 6.80 * 1.0 = 680.00
  const lote3 = crearLoteConEventos(
    {
      codigo: "LOTE-0003",
      productor: p2,
      producto: prodMango,
      estado: "aceptado",
      cantidadEstimada: 95,
      fechaPrevista: fechaRelativa(-2, 9, 0),
      pesoBruto: 106,
      pesoRecipiente: 6,
      calidad: "A",
      precioKilo: 6.8,
      fechaRecepcion: fechaRelativa(-2, 9, 45),
      fotos: [$filesystem.fileFromBytes(PNG_AMBAR, "mango_tommy_lote3.png")],
    },
    [
      { de: "", a: "anunciado", fecha: fechaRelativa(-3, 14, 10) },
      { de: "anunciado", a: "recibido", fecha: fechaRelativa(-2, 9, 45) },
      { de: "recibido", a: "en_control", fecha: fechaRelativa(-2, 10, 30) },
      { de: "en_control", a: "aceptado", fecha: fechaRelativa(-2, 11, 20) },
    ]
  );

  // LOTE-0004: ACEPTADO (Calidad C) — Mango (vida útil 10d), recibido hoy -> vence hoy+10d (FIFO #2 Mango)
  // Peso neto: 85 - 5 = 80 kg. Valor: 80 * 6.80 * 0.4 = 217.60
  crearLoteConEventos(
    {
      codigo: "LOTE-0004",
      productor: p3,
      producto: prodMango,
      estado: "aceptado",
      cantidadEstimada: 80,
      fechaPrevista: fechaRelativa(0, 7, 30),
      pesoBruto: 85,
      pesoRecipiente: 5,
      calidad: "C",
      precioKilo: 6.8,
      fechaRecepcion: fechaRelativa(0, 8, 15),
    },
    [
      { de: "", a: "anunciado", fecha: fechaRelativa(-1, 17, 0) },
      { de: "anunciado", a: "recibido", fecha: fechaRelativa(0, 8, 15) },
      { de: "recibido", a: "en_control", fecha: fechaRelativa(0, 8, 50) },
      { de: "en_control", a: "aceptado", fecha: fechaRelativa(0, 9, 30) },
    ]
  );

  // LOTE-0005: ACEPTADO (Calidad B) — Tomate (vida útil 3d), recibido hoy-5d -> VENCIÓ hoy-2d (LOTE YA VENCIDO)
  // Peso neto: 54 - 4 = 50 kg. Valor: 50 * 8.50 * 0.7 = 297.50
  const lote5 = crearLoteConEventos(
    {
      codigo: "LOTE-0005",
      productor: p1,
      producto: prodTomate,
      estado: "aceptado",
      cantidadEstimada: 50,
      fechaPrevista: fechaRelativa(-5, 8, 0),
      pesoBruto: 54,
      pesoRecipiente: 4,
      calidad: "B",
      precioKilo: 8.5,
      fechaRecepcion: fechaRelativa(-5, 8, 40),
    },
    [
      { de: "", a: "anunciado", fecha: fechaRelativa(-6, 12, 0) },
      { de: "anunciado", a: "recibido", fecha: fechaRelativa(-5, 8, 40) },
      { de: "recibido", a: "en_control", fecha: fechaRelativa(-5, 9, 10) },
      { de: "en_control", a: "aceptado", fecha: fechaRelativa(-5, 9, 50) },
    ]
  );

  // LOTE-0006: ACEPTADO (Calidad A) — Plátano Verde (vida útil 5d), recibido hoy-3d -> vence hoy+2d (POR VENCER)
  // Peso neto: 128 - 8 = 120 kg. Valor: 120 * 4.20 * 1.0 = 504.00
  const lote6 = crearLoteConEventos(
    {
      codigo: "LOTE-0006",
      productor: p4,
      producto: prodPlatano,
      estado: "aceptado",
      cantidadEstimada: 120,
      fechaPrevista: fechaRelativa(-3, 8, 0),
      pesoBruto: 128,
      pesoRecipiente: 8,
      calidad: "A",
      precioKilo: 4.2,
      fechaRecepcion: fechaRelativa(-3, 9, 0),
    },
    [
      { de: "", a: "anunciado", fecha: fechaRelativa(-4, 15, 30) },
      { de: "anunciado", a: "recibido", fecha: fechaRelativa(-3, 9, 0) },
      { de: "recibido", a: "en_control", fecha: fechaRelativa(-3, 9, 45) },
      { de: "en_control", a: "aceptado", fecha: fechaRelativa(-3, 10, 30) },
    ]
  );

  // LOTE-0007: EN_CONTROL — Tomate Saladette (listo para aceptar o rechazar desde el panel web)
  crearLoteConEventos(
    {
      codigo: "LOTE-0007",
      productor: p4,
      producto: prodTomate,
      estado: "en_control",
      cantidadEstimada: 60,
      fechaPrevista: fechaRelativa(0, 8, 0),
      pesoBruto: 65,
      pesoRecipiente: 5,
      fechaRecepcion: fechaRelativa(0, 9, 10),
    },
    [
      { de: "", a: "anunciado", fecha: fechaRelativa(-1, 18, 0) },
      { de: "anunciado", a: "recibido", fecha: fechaRelativa(0, 9, 10) },
      { de: "recibido", a: "en_control", fecha: fechaRelativa(0, 9, 40) },
    ]
  );

  // LOTE-0008: RECIBIDO — Plátano Verde (ya pesado, pendiente de pasar a control)
  crearLoteConEventos(
    {
      codigo: "LOTE-0008",
      productor: p5,
      producto: prodPlatano,
      estado: "recibido",
      cantidadEstimada: 85,
      fechaPrevista: fechaRelativa(0, 9, 0),
      pesoBruto: 96,
      pesoRecipiente: 6,
      fechaRecepcion: fechaRelativa(0, 10, 5),
    },
    [
      { de: "", a: "anunciado", fecha: fechaRelativa(-1, 16, 0) },
      { de: "anunciado", a: "recibido", fecha: fechaRelativa(0, 10, 5) },
    ]
  );

  // LOTE-0009: ANUNCIADO — Calabaza Criolla (entrega prevista en +4 días)
  crearLoteConEventos(
    {
      codigo: "LOTE-0009",
      productor: p5,
      producto: prodCalabaza,
      estado: "anunciado",
      cantidadEstimada: 140,
      fechaPrevista: fechaRelativa(4, 12, 0),
      fotos: [$filesystem.fileFromBytes(PNG_SALVIA, "anuncio_calabaza_p5.png")],
    },
    [{ de: "", a: "anunciado", fecha: fechaRelativa(0, 7, 45) }]
  );

  // LOTE-0010: ANUNCIADO — Tomate Saladette (entrega prevista en +6 días)
  crearLoteConEventos(
    {
      codigo: "LOTE-0010",
      productor: p2,
      producto: prodTomate,
      estado: "anunciado",
      cantidadEstimada: 75,
      fechaPrevista: fechaRelativa(6, 12, 0),
      fotos: [$filesystem.fileFromBytes(PNG_ROSA_MATE, "anuncio_tomate_p2.png")],
    },
    [{ de: "", a: "anunciado", fecha: fechaRelativa(0, 8, 20) }]
  );

  // LOTE-0011: RECHAZADO — Tomate Saladette (con motivoRechazo; no genera acreditación)
  crearLoteConEventos(
    {
      codigo: "LOTE-0011",
      productor: p4,
      producto: prodTomate,
      estado: "rechazado",
      cantidadEstimada: 40,
      fechaPrevista: fechaRelativa(-2, 8, 0),
      pesoBruto: 44,
      pesoRecipiente: 4,
      motivoRechazo:
        "Exceso de maduración, daños mecánicos por aplastamiento y presencia de hongo en más del 35% de la muestra revisada.",
      fechaRecepcion: fechaRelativa(-2, 8, 30),
    },
    [
      { de: "", a: "anunciado", fecha: fechaRelativa(-3, 13, 0) },
      { de: "anunciado", a: "recibido", fecha: fechaRelativa(-2, 8, 30) },
      { de: "recibido", a: "en_control", fecha: fechaRelativa(-2, 9, 0) },
      { de: "en_control", a: "rechazado", fecha: fechaRelativa(-2, 9, 35) },
    ]
  );

  // LOTE-0012: CANCELADO — Mango Tommy (cancelado por el productor estando en anunciado)
  crearLoteConEventos(
    {
      codigo: "LOTE-0012",
      productor: p5,
      producto: prodMango,
      estado: "cancelado",
      cantidadEstimada: 90,
      fechaPrevista: fechaRelativa(2, 12, 0),
    },
    [
      { de: "", a: "anunciado", fecha: fechaRelativa(-1, 10, 0) },
      { de: "anunciado", a: "cancelado", fecha: fechaRelativa(-1, 17, 30) },
    ]
  );

  // --------------------------------------------------------------------------
  // 5. DESPACHOS (parciales y distribuidos entre los 3 puntos de venta)
  // --------------------------------------------------------------------------
  const crearDespacho = (lote, puntoVenta, cantidad, fechaStr) => {
    const d = new Record(colDespachos);
    d.set("lote", lote.id);
    d.set("puntoVenta", puntoVenta.id);
    d.set("cantidad", cantidad);
    d.set("fecha", fechaStr);
    app.save(d);
  };

  // LOTE-0001 (200 kg netos): se despachan 80 + 40 = 120 kg -> quedan 80 kg disponibles
  crearDespacho(lote1, pvCentral, 80, fechaRelativa(-4, 14, 0));
  crearDespacho(lote1, pvSur, 40, fechaRelativa(-3, 11, 30));

  // LOTE-0003 (100 kg netos): se despachan 35 kg -> quedan 65 kg disponibles
  crearDespacho(lote3, pvValle, 35, fechaRelativa(-1, 15, 0));

  // LOTE-0005 (50 kg netos, hoy ya vencido): se despacharon 20 kg cuando aún estaba vigente -> quedan 30 kg vencidos
  crearDespacho(lote5, pvCentral, 20, fechaRelativa(-4, 16, 0));

  // LOTE-0006 (120 kg netos): se despachan 50 kg -> quedan 70 kg por vencer en 2 días
  crearDespacho(lote6, pvSur, 50, fechaRelativa(-2, 13, 15));

  // --------------------------------------------------------------------------
  // 6. PAGOS (PROD-0001 queda en saldo 0.00; PROD-0002 y otros con saldo pendiente)
  // --------------------------------------------------------------------------
  const crearPago = (productor, monto, fechaStr) => {
    const pago = new Record(colPagos);
    pago.set("productor", productor.id);
    pago.set("monto", monto);
    pago.set("fecha", fechaStr);
    app.save(pago);
  };

  // PROD-0001 (Mateo): LOTE-0001 (700.00) + LOTE-0005 (297.50) = 997.50 acreditado.
  // Pagos: 500.00 + 497.50 = 997.50 -> SALDO = 0.00 (Saldo cero exacto)
  crearPago(p1, 500.0, fechaRelativa(-4, 17, 0));
  crearPago(p1, 497.5, fechaRelativa(-1, 16, 0));

  // PROD-0002 (Lucía): LOTE-0002 (367.50) + LOTE-0003 (680.00) = 1047.50 acreditado.
  // Pago parcial: 400.00 -> SALDO PENDIENTE = 647.50
  crearPago(p2, 400.0, fechaRelativa(-1, 17, 15));

  // PROD-0004 (Elena): LOTE-0006 (504.00) acreditado (LOTE-0011 rechazado = 0).
  // Pago parcial: 200.00 -> SALDO PENDIENTE = 304.00
  crearPago(p4, 200.0, fechaRelativa(-1, 17, 45));
}, (app) => {
  // Limpieza ordenada en caso de revertir la semilla
  for (const nombre of [
    "eventos",
    "pagos",
    "despachos",
    "lotes",
    "puntos_venta",
    "productos",
    "productores",
  ]) {
    try {
      const regs = app.findAllRecords(nombre);
      for (const r of regs) {
        app.delete(r);
      }
    } catch (_) {
      // Ignorar si la colección ya no existe
    }
  }
});
