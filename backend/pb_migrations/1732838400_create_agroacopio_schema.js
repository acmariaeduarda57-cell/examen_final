/// <reference path="../pb_data/types.d.ts" />

/**
 * ============================================================================
 * MIGRACIÓN 1: ESQUEMA COMPLETO DE COLECCIONES Y REGLAS DE API — AGROACOPIO
 * ============================================================================
 *
 * EXPLICACIÓN PARA PROGRAMADORES JAVA:
 * - En Java (por ejemplo con Flyway, Liquibase o JPA/Hibernate), una migración
 *   ejecuta sentencias CREATE TABLE / ALTER TABLE sobre la base de datos.
 * - En PocketBase, las migraciones se escriben en JavaScript dentro de la
 *   carpeta "pb_migrations\". PocketBase las ejecuta automáticamente en orden
 *   numérico al iniciar "pocketbase.exe serve".
 * - La función "migrate(up, down)" recibe dos callbacks (equivalentes a dos
 *   expresiones lambda en Java: Consumer<App> up y Consumer<App> down):
 *     1) "up(app)"   -> crea las tablas/colecciones y sus reglas de seguridad.
 *     2) "down(app)" -> revierte los cambios si alguna vez se hace rollback.
 *
 * IMPORTANTE SOBRE CAMPOS CALCULADOS (Requisito estricto):
 *   NO existen columnas para: pesoNeto, valor, vencimiento, existencia ni saldo.
 *   Todos esos valores se calculan dinámicamente a partir de los datos base.
 */
migrate((app) => {
  // --------------------------------------------------------------------------
  // 1. COLECCIÓN: productores
  // Equivalente en Java: entidad Productor { id, nombre, telefono, codigo }
  // --------------------------------------------------------------------------
  const productores = new Collection({
    id: "pbc_productores",
    name: "productores",
    type: "base",
    // Reglas de API: "" significa público sin login; null significa bloqueado.
    // Como no hay autenticación en AgroAcopio, lectura/creación/edición quedan
    // abiertas a las apps y las garantías se blindan en pb_hooks\main.pb.js.
    listRule: "",
    viewRule: "",
    createRule: "",
    updateRule: "",
    deleteRule: "", // El hook bloquea borrar si tiene lotes o pagos asociados
    fields: [
      {
        name: "nombre",
        type: "text",
        required: true,
        min: 2,
        max: 120,
        presentable: true,
      },
      {
        name: "telefono",
        type: "text",
        required: true,
        min: 8,
        max: 8,
        pattern: "^[0-9]{8}$", // Exactamente 8 dígitos numéricos
      },
      {
        name: "codigo",
        type: "text",
        required: true, // Generado únicamente por el servidor (ej. PROD-0001)
        presentable: true,
      },
      {
        name: "created",
        type: "autodate",
        onCreate: true,
        onUpdate: false,
      },
      {
        name: "updated",
        type: "autodate",
        onCreate: true,
        onUpdate: true,
      },
    ],
    indexes: [
      "CREATE UNIQUE INDEX idx_productores_telefono ON productores (telefono)",
      "CREATE UNIQUE INDEX idx_productores_codigo ON productores (codigo)",
    ],
  });
  app.save(productores);

  // --------------------------------------------------------------------------
  // 2. COLECCIÓN: productos
  // Catálogo mantenido por el centro (precio vigente por kilo y vida útil).
  // --------------------------------------------------------------------------
  const productos = new Collection({
    id: "pbc_productos00",
    name: "productos",
    type: "base",
    listRule: "",
    viewRule: "",
    createRule: "",
    updateRule: "",
    deleteRule: "", // El hook bloquea borrar si existen lotes asociados
    fields: [
      {
        name: "nombre",
        type: "text",
        required: true,
        min: 2,
        max: 100,
        presentable: true,
      },
      {
        name: "precioKilo",
        type: "number",
        required: true,
        min: 0.01,
        onlyInt: false,
      },
      {
        name: "vidaUtilDias",
        type: "number",
        required: true,
        min: 1,
        onlyInt: true,
      },
      {
        name: "created",
        type: "autodate",
        onCreate: true,
        onUpdate: false,
      },
      {
        name: "updated",
        type: "autodate",
        onCreate: true,
        onUpdate: true,
      },
    ],
    indexes: [
      "CREATE UNIQUE INDEX idx_productos_nombre ON productos (nombre)",
    ],
  });
  app.save(productos);

  // --------------------------------------------------------------------------
  // 3. COLECCIÓN: puntos_venta
  // Destinos a los que el centro despacha producto aceptado.
  // --------------------------------------------------------------------------
  const puntosVenta = new Collection({
    id: "pbc_puntosventa",
    name: "puntos_venta",
    type: "base",
    listRule: "",
    viewRule: "",
    createRule: "",
    updateRule: "",
    deleteRule: "", // El hook bloquea borrar si existen despachos asociados
    fields: [
      {
        name: "nombre",
        type: "text",
        required: true,
        min: 2,
        max: 120,
        presentable: true,
      },
      {
        name: "direccion",
        type: "text",
        required: true,
        min: 3,
        max: 250,
      },
      {
        name: "created",
        type: "autodate",
        onCreate: true,
        onUpdate: false,
      },
      {
        name: "updated",
        type: "autodate",
        onCreate: true,
        onUpdate: true,
      },
    ],
    indexes: [
      "CREATE UNIQUE INDEX idx_puntos_venta_nombre ON puntos_venta (nombre)",
    ],
  });
  app.save(puntosVenta);

  // --------------------------------------------------------------------------
  // 4. COLECCIÓN: lotes
  // Núcleo operativo del centro de acopio.
  // NOTA: deleteRule = null -> Ningún lote puede borrarse jamás por API.
  // --------------------------------------------------------------------------
  const lotes = new Collection({
    id: "pbc_lotes000000",
    name: "lotes",
    type: "base",
    listRule: "",
    viewRule: "",
    createRule: "",
    updateRule: "",
    deleteRule: null, // PROHIBIDO borrar lotes: se conserva siempre el historial
    fields: [
      {
        name: "codigo",
        type: "text",
        required: true, // Generado por el servidor (ej. LOTE-0001)
        presentable: true,
      },
      {
        name: "productor",
        type: "relation",
        required: true,
        collectionId: productores.id,
        maxSelect: 1,
        cascadeDelete: false,
      },
      {
        name: "producto",
        type: "relation",
        required: true,
        collectionId: productos.id,
        maxSelect: 1,
        cascadeDelete: false,
      },
      {
        name: "estado",
        type: "select",
        required: true,
        maxSelect: 1,
        values: [
          "anunciado",
          "recibido",
          "en_control",
          "aceptado",
          "rechazado",
          "cancelado",
        ],
      },
      {
        name: "cantidadEstimada",
        type: "number",
        required: true,
        min: 0.01,
        onlyInt: false,
      },
      {
        name: "fechaPrevista",
        type: "date",
        required: true,
      },
      {
        name: "fotos",
        type: "file",
        required: false,
        maxSelect: 3, // Máximo 3 imágenes por lote
        maxSize: 10485760, // Hasta 10 MB por imagen
        mimeTypes: [
          "image/jpeg",
          "image/png",
          "image/webp",
          "image/gif",
        ],
      },
      {
        name: "pesoBruto",
        type: "number",
        required: false,
        min: 0,
        onlyInt: false,
      },
      {
        name: "pesoRecipiente",
        type: "number",
        required: false,
        min: 0,
        onlyInt: false,
      },
      {
        name: "calidad",
        type: "select",
        required: false,
        maxSelect: 1,
        values: ["A", "B", "C"],
      },
      {
        name: "precioKilo",
        type: "number",
        required: false,
        min: 0,
        onlyInt: false,
      },
      {
        name: "motivoRechazo",
        type: "text",
        required: false,
        max: 500,
      },
      {
        name: "fechaRecepcion",
        type: "date",
        required: false,
      },
      {
        name: "created",
        type: "autodate",
        onCreate: true,
        onUpdate: false,
      },
      {
        name: "updated",
        type: "autodate",
        onCreate: true,
        onUpdate: true,
      },
    ],
    indexes: [
      "CREATE UNIQUE INDEX idx_lotes_codigo ON lotes (codigo)",
      "CREATE INDEX idx_lotes_productor ON lotes (productor)",
      "CREATE INDEX idx_lotes_producto ON lotes (producto)",
      "CREATE INDEX idx_lotes_estado ON lotes (estado)",
    ],
  });
  app.save(lotes);

  // --------------------------------------------------------------------------
  // 5. COLECCIÓN: despachos
  // Salidas de almacén hacia puntos de venta. No se editan ni se borran.
  // --------------------------------------------------------------------------
  const despachos = new Collection({
    id: "pbc_despachos00",
    name: "despachos",
    type: "base",
    listRule: "",
    viewRule: "",
    createRule: "",
    updateRule: null, // PROHIBIDO editar despachos
    deleteRule: null, // PROHIBIDO borrar despachos
    fields: [
      {
        name: "lote",
        type: "relation",
        required: true,
        collectionId: lotes.id,
        maxSelect: 1,
        cascadeDelete: false,
      },
      {
        name: "puntoVenta",
        type: "relation",
        required: true,
        collectionId: puntosVenta.id,
        maxSelect: 1,
        cascadeDelete: false,
      },
      {
        name: "cantidad",
        type: "number",
        required: true,
        min: 0.01,
        onlyInt: false,
      },
      {
        name: "fecha",
        type: "date",
        required: true, // Asignada automáticamente por el servidor
      },
      {
        name: "created",
        type: "autodate",
        onCreate: true,
        onUpdate: false,
      },
      {
        name: "updated",
        type: "autodate",
        onCreate: true,
        onUpdate: true,
      },
    ],
    indexes: [
      "CREATE INDEX idx_despachos_lote ON despachos (lote)",
      "CREATE INDEX idx_despachos_punto_venta ON despachos (puntoVenta)",
    ],
  });
  app.save(despachos);

  // --------------------------------------------------------------------------
  // 6. COLECCIÓN: pagos
  // Pagos realizados a productores. No se editan ni se borran.
  // --------------------------------------------------------------------------
  const pagos = new Collection({
    id: "pbc_pagos000000",
    name: "pagos",
    type: "base",
    listRule: "",
    viewRule: "",
    createRule: "",
    updateRule: null, // PROHIBIDO editar pagos en reglas de API
    deleteRule: null, // PROHIBIDO borrar pagos en reglas de API
    fields: [
      {
        name: "productor",
        type: "relation",
        required: true,
        collectionId: productores.id,
        maxSelect: 1,
        cascadeDelete: false,
      },
      {
        name: "monto",
        type: "number",
        required: true,
        min: 0.01,
        onlyInt: false,
      },
      {
        name: "fecha",
        type: "date",
        required: true, // Asignada automáticamente por el servidor
      },
      {
        name: "created",
        type: "autodate",
        onCreate: true,
        onUpdate: false,
      },
      {
        name: "updated",
        type: "autodate",
        onCreate: true,
        onUpdate: true,
      },
    ],
    indexes: [
      "CREATE INDEX idx_pagos_productor ON pagos (productor)",
    ],
  });
  app.save(pagos);

  // --------------------------------------------------------------------------
  // 7. COLECCIÓN: eventos
  // Bitácora inmutable de cambios de etapa de cada lote.
  // createRule, updateRule y deleteRule = null -> NADIE puede crear, editar
  // ni borrar eventos por la API. Solo el servidor los escribe internamente.
  // --------------------------------------------------------------------------
  const eventos = new Collection({
    id: "pbc_eventos0000",
    name: "eventos",
    type: "base",
    listRule: "",
    viewRule: "",
    createRule: null, // PROHIBIDO crear eventos desde clientes
    updateRule: null, // PROHIBIDO editar eventos desde clientes
    deleteRule: null, // PROHIBIDO borrar eventos desde clientes
    fields: [
      {
        name: "lote",
        type: "relation",
        required: true,
        collectionId: lotes.id,
        maxSelect: 1,
        cascadeDelete: false,
      },
      {
        name: "de",
        type: "text",
        required: false,
        max: 40,
      },
      {
        name: "a",
        type: "text",
        required: true,
        max: 40,
      },
      {
        name: "fecha",
        type: "date",
        required: true, // Escrita exclusivamente por el servidor
      },
      {
        name: "created",
        type: "autodate",
        onCreate: true,
        onUpdate: false,
      },
      {
        name: "updated",
        type: "autodate",
        onCreate: true,
        onUpdate: true,
      },
    ],
    indexes: [
      "CREATE INDEX idx_eventos_lote ON eventos (lote)",
    ],
  });
  app.save(eventos);
}, (app) => {
  // Rollback en orden inverso respetando relaciones (claves foráneas)
  const nombres = [
    "eventos",
    "pagos",
    "despachos",
    "lotes",
    "puntos_venta",
    "productos",
    "productores",
  ];
  for (const nombre of nombres) {
    try {
      const col = app.findCollectionByNameOrId(nombre);
      app.delete(col);
    } catch (_) {
      // Si no existe, continuar
    }
  }
});
