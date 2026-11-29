/// <reference path="../pb_data/types.d.ts" />

/**
 * ============================================================================
 * GARANTÍAS DEL SERVIDOR Y REGLAS DE NEGOCIO — AGROACOPIO
 * Archivo: backend\pb_hooks\main.pb.js
 * ============================================================================
 *
 * EXPLICACIÓN PARA PROGRAMADORES JAVA:
 * - Este archivo es equivalente a una capa de Interceptores + Servicios
 *   Transaccionales (@Transactional) en Spring Boot / Jakarta EE.
 * - PocketBase carga automáticamente todos los archivos "*.pb.js" de la
 *   carpeta "pb_hooks\" cuando ejecutas "pocketbase.exe serve".
 * - Funciones como "onRecordCreateRequest((e) => { ... }, 'lotes')" interceptan
 *   CADA petición HTTP que llega a la API REST para esa colección ANTES de
 *   escribir en SQLite:
 *     - Si lanzamos "throw new BadRequestError('mensaje')", el servidor
 *       cancela la operación, revierte la transacción (rollback) y responde
 *       HTTP 400 con ese mensaje claro tanto a la web, al celular o a curl.
 *     - Si llamamos a "e.next()", la operación continúa hacia la base de datos.
 *
 * GARANTÍAS BLINDADAS EN ESTE ARCHIVO (Secciones 5, 6 y 7):
 *   1. Códigos únicos generados por el servidor (PROD-XXXX y LOTE-XXXX);
 *      prohibido fijarlos al crear o modificarlos después.
 *   2. Teléfono de productor único y de exactamente 8 dígitos numéricos.
 *   3. Máquina de estados estricta del lote (sin saltarse etapas ni alterar
 *      estados finales aceptado / rechazado / cancelado).
 *   4. Valores congelados: pesoBruto, pesoRecipiente y fechaRecepcion al
 *      recibir; calidad y precioKilo (copiado del producto) al aceptar.
 *   5. Historial automático en "eventos" escrito solo por el servidor en la
 *      misma transacción que el cambio de etapa; API bloqueada para clientes.
 *   6. Despachos atómicos: solo lotes aceptados, no vencidos, respetando
 *      existencias disponibles y FIFO estricto por fecha de vencimiento,
 *      protegidos contra peticiones simultáneas con bloqueo SQLite.
 *   7. Pagos atómicos: nunca superan el saldo pendiente calculado del
 *      productor, protegidos contra pagos simultáneos; prohibido editar/borrar.
 *   8. Conservación del historial: lotes, despachos, pagos y eventos jamás se
 *      borran; productores, productos y puntos de venta con registros
 *      asociados no pueden borrarse.
 */

// ============================================================================
// 1. PRODUCTORES: validación de teléfono, código de servidor y no borrado
// ============================================================================

onRecordCreateRequest((e) => {
  const reglas = require(`${__hooks}/reglas_centro.js`);

  const nombre = e.record.getString("nombre").trim();
  if (nombre.length < 2) {
    throw new BadRequestError(
      "El nombre del productor es obligatorio (mínimo 2 caracteres)."
    );
  }
  e.record.set("nombre", nombre);

  // Regla: teléfono único de exactamente 8 dígitos
  const telefono = e.record.getString("telefono").trim();
  if (!/^\d{8}$/.test(telefono)) {
    throw new BadRequestError(
      "El teléfono del productor debe tener exactamente 8 dígitos numéricos."
    );
  }
  e.record.set("telefono", telefono);

  // Garantía: ninguna petición puede fijar el código del productor
  const body = e.requestInfo().body || {};
  if (
    (body.codigo !== undefined && String(body.codigo).trim() !== "") ||
    e.record.getString("codigo").trim() !== ""
  ) {
    throw new BadRequestError(
      "El código del productor lo genera exclusivamente el servidor y no puede fijarse en la petición."
    );
  }

  e.app.runInTransaction((txApp) => {
    e.app = txApp;

    const nuevoCodigo = reglas.generarSiguienteCodigo(
      txApp,
      "productores",
      "PROD"
    );

    // Verificar teléfono único con mensaje claro antes del índice SQL
    const existentes = txApp.findRecordsByFilter(
      "productores",
      "telefono = {:tel}",
      "",
      1,
      0,
      { tel: telefono }
    );
    if (existentes.length > 0) {
      throw new BadRequestError(
        `Ya existe un productor registrado con el teléfono ${telefono}.`
      );
    }

    e.record.set("codigo", nuevoCodigo);
    e.next();
  });
}, "productores");

onRecordUpdateRequest((e) => {
  const original = e.record.original();
  const body = e.requestInfo().body || {};

  // Garantía: ninguna petición puede cambiar el código del productor
  if (
    body.codigo !== undefined &&
    String(body.codigo).trim() !== original.getString("codigo")
  ) {
    throw new BadRequestError(
      "El código del productor es inmutable y no puede modificarse."
    );
  }
  if (e.record.getString("codigo") !== original.getString("codigo")) {
    throw new BadRequestError(
      "El código del productor es inmutable y no puede modificarse."
    );
  }

  const nombre = e.record.getString("nombre").trim();
  if (nombre.length < 2) {
    throw new BadRequestError(
      "El nombre del productor es obligatorio (mínimo 2 caracteres)."
    );
  }
  e.record.set("nombre", nombre);

  const telefono = e.record.getString("telefono").trim();
  if (!/^\d{8}$/.test(telefono)) {
    throw new BadRequestError(
      "El teléfono del productor debe tener exactamente 8 dígitos numéricos."
    );
  }
  e.record.set("telefono", telefono);

  e.app.runInTransaction((txApp) => {
    e.app = txApp;

    const duplicados = txApp.findRecordsByFilter(
      "productores",
      "telefono = {:tel} && id != {:id}",
      "",
      1,
      0,
      { tel: telefono, id: e.record.id }
    );
    if (duplicados.length > 0) {
      throw new BadRequestError(
        `Ya existe otro productor registrado con el teléfono ${telefono}.`
      );
    }

    e.record.set("codigo", original.getString("codigo"));
    e.next();
  });
}, "productores");

onRecordDeleteRequest((e) => {
  e.app.runInTransaction((txApp) => {
    e.app = txApp;

    const lotesAsociados = txApp.findRecordsByFilter(
      "lotes",
      "productor = {:id}",
      "",
      1,
      0,
      { id: e.record.id }
    );
    if (lotesAsociados.length > 0) {
      throw new BadRequestError(
        "No se puede eliminar un productor que tiene lotes registrados. El historial se conserva siempre."
      );
    }

    const pagosAsociados = txApp.findRecordsByFilter(
      "pagos",
      "productor = {:id}",
      "",
      1,
      0,
      { id: e.record.id }
    );
    if (pagosAsociados.length > 0) {
      throw new BadRequestError(
        "No se puede eliminar un productor que tiene pagos registrados. El historial se conserva siempre."
      );
    }

    e.next();
  });
}, "productores");

// ============================================================================
// 2. PRODUCTOS Y PUNTOS DE VENTA: validación y protección de historial
// ============================================================================

onRecordCreateRequest((e) => {
  const reglas = require(`${__hooks}/reglas_centro.js`);

  const nombre = e.record.getString("nombre").trim();
  if (nombre.length < 2) {
    throw new BadRequestError("El nombre del producto es obligatorio.");
  }
  const precio = reglas.redondear2(e.record.getFloat("precioKilo"));
  if (precio <= 0) {
    throw new BadRequestError("El precio vigente por kilo debe ser mayor que 0.");
  }
  const vidaUtil = Math.trunc(e.record.getFloat("vidaUtilDias"));
  if (vidaUtil < 1) {
    throw new BadRequestError("La vida útil en días debe ser un entero mayor o igual a 1.");
  }

  e.record.set("nombre", nombre);
  e.record.set("precioKilo", precio);
  e.record.set("vidaUtilDias", vidaUtil);
  e.next();
}, "productos");

onRecordUpdateRequest((e) => {
  const reglas = require(`${__hooks}/reglas_centro.js`);

  const nombre = e.record.getString("nombre").trim();
  if (nombre.length < 2) {
    throw new BadRequestError("El nombre del producto es obligatorio.");
  }
  const precio = reglas.redondear2(e.record.getFloat("precioKilo"));
  if (precio <= 0) {
    throw new BadRequestError("El precio vigente por kilo debe ser mayor que 0.");
  }
  const vidaUtil = Math.trunc(e.record.getFloat("vidaUtilDias"));
  if (vidaUtil < 1) {
    throw new BadRequestError("La vida útil en días debe ser un entero mayor o igual a 1.");
  }

  // Nota de regla de negocio: cambiar precioKilo aquí solo afecta aceptaciones
  // futuras; los lotes ya aceptados conservan su precioKilo congelado propio.
  e.record.set("nombre", nombre);
  e.record.set("precioKilo", precio);
  e.record.set("vidaUtilDias", vidaUtil);
  e.next();
}, "productos");

onRecordDeleteRequest((e) => {
  e.app.runInTransaction((txApp) => {
    e.app = txApp;
    const lotesAsociados = txApp.findRecordsByFilter(
      "lotes",
      "producto = {:id}",
      "",
      1,
      0,
      { id: e.record.id }
    );
    if (lotesAsociados.length > 0) {
      throw new BadRequestError(
        "No se puede eliminar un producto que tiene lotes asociados. El historial se conserva siempre."
      );
    }
    e.next();
  });
}, "productos");

onRecordCreateRequest((e) => {
  const nombre = e.record.getString("nombre").trim();
  const direccion = e.record.getString("direccion").trim();
  if (nombre.length < 2 || direccion.length < 3) {
    throw new BadRequestError(
      "El nombre y la dirección del punto de venta son obligatorios."
    );
  }
  e.record.set("nombre", nombre);
  e.record.set("direccion", direccion);
  e.next();
}, "puntos_venta");

onRecordUpdateRequest((e) => {
  const nombre = e.record.getString("nombre").trim();
  const direccion = e.record.getString("direccion").trim();
  if (nombre.length < 2 || direccion.length < 3) {
    throw new BadRequestError(
      "El nombre y la dirección del punto de venta son obligatorios."
    );
  }
  e.record.set("nombre", nombre);
  e.record.set("direccion", direccion);
  e.next();
}, "puntos_venta");

onRecordDeleteRequest((e) => {
  e.app.runInTransaction((txApp) => {
    e.app = txApp;
    const despachosAsociados = txApp.findRecordsByFilter(
      "despachos",
      "puntoVenta = {:id}",
      "",
      1,
      0,
      { id: e.record.id }
    );
    if (despachosAsociados.length > 0) {
      throw new BadRequestError(
        "No se puede eliminar un punto de venta que tiene despachos asociados. El historial se conserva siempre."
      );
    }
    e.next();
  });
}, "puntos_venta");

// ============================================================================
// 3. LOTES: creación en "anunciado", máquina de estados, valores congelados
//    y escritura automática de eventos
// ============================================================================

onRecordCreateRequest((e) => {
  const reglas = require(`${__hooks}/reglas_centro.js`);
  const body = e.requestInfo().body || {};

  // Garantía 1: el código del lote lo genera únicamente el servidor
  if (
    (body.codigo !== undefined && String(body.codigo).trim() !== "") ||
    e.record.getString("codigo").trim() !== ""
  ) {
    throw new BadRequestError(
      "El código del lote lo genera exclusivamente el servidor y no puede fijarse en la petición."
    );
  }

  // Garantía 2: un lote SIEMPRE nace en "anunciado"
  const estadoEnviado = e.record.getString("estado").trim();
  if (estadoEnviado !== "" && estadoEnviado !== "anunciado") {
    throw new BadRequestError(
      `Un lote siempre nace en estado 'anunciado' (se recibió '${estadoEnviado}'). Ninguna petición puede saltarse etapas.`
    );
  }
  e.record.set("estado", "anunciado");

  // Garantía 3: cantidadEstimada > 0
  const cantidadEstimada = reglas.redondear2(
    e.record.getFloat("cantidadEstimada")
  );
  if (cantidadEstimada <= 0) {
    throw new BadRequestError(
      "La cantidad estimada del lote debe ser mayor que cero."
    );
  }
  e.record.set("cantidadEstimada", cantidadEstimada);

  // Garantía 4: fechaPrevista obligatoria y no anterior a hoy
  let rawFechaPrevista = e.record.getString("fechaPrevista").trim();
  if (!rawFechaPrevista && body.fechaPrevista) {
    rawFechaPrevista = String(body.fechaPrevista).trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(rawFechaPrevista)) {
      e.record.set("fechaPrevista", `${rawFechaPrevista} 12:00:00.000Z`);
      rawFechaPrevista = e.record.getString("fechaPrevista");
    }
  }
  const fechaPrevistaISO = reglas.extraerFechaISO(rawFechaPrevista);
  if (!fechaPrevistaISO) {
    throw new BadRequestError("La fecha prevista de entrega es obligatoria.");
  }
  const hoyISO = reglas.obtenerHoyLocalISO();
  if (fechaPrevistaISO < hoyISO) {
    throw new BadRequestError(
      `La fecha prevista (${fechaPrevistaISO}) no puede ser anterior a hoy (${hoyISO}).`
    );
  }

  // Garantía 5: en "anunciado" aún no pueden fijarse pesaje, calidad ni precio
  if (
    e.record.getFloat("pesoBruto") > 0 ||
    e.record.getFloat("pesoRecipiente") > 0 ||
    e.record.getString("calidad") !== "" ||
    e.record.getFloat("precioKilo") > 0 ||
    e.record.getString("motivoRechazo").trim() !== "" ||
    e.record.getString("fechaRecepcion").trim() !== ""
  ) {
    throw new BadRequestError(
      "Al anunciar un lote no se pueden fijar pesajes, calidad, precio por kilo, fecha de recepción ni motivo de rechazo."
    );
  }

  e.record.set("pesoBruto", 0);
  e.record.set("pesoRecipiente", 0);
  e.record.set("calidad", "");
  e.record.set("precioKilo", 0);
  e.record.set("motivoRechazo", "");
  e.record.set("fechaRecepcion", "");

  e.app.runInTransaction((txApp) => {
    e.app = txApp;

    const nuevoCodigo = reglas.generarSiguienteCodigo(txApp, "lotes", "LOTE");
    e.record.set("codigo", nuevoCodigo);

    // Guardar el lote
    e.next();

    // Registrar en la misma transacción el evento inicial ("" -> "anunciado")
    reglas.registrarEventoServidor(
      txApp,
      e.record.id,
      "",
      "anunciado",
      new DateTime()
    );
  });
}, "lotes");

onRecordUpdateRequest((e) => {
  const reglas = require(`${__hooks}/reglas_centro.js`);
  const original = e.record.original();
  const body = e.requestInfo().body || {};

  const etapaAnterior = original.getString("estado");
  const etapaNueva = e.record.getString("estado");

  // Tabla exacta de transiciones permitidas (Sección 5)
  const transicionesPermitidas = {
    anunciado: ["recibido", "cancelado"],
    recibido: ["en_control"],
    en_control: ["aceptado", "rechazado"],
    aceptado: [],
    rechazado: [],
    cancelado: [],
  };

  // 1. Impedir cambiar el código del lote
  if (
    (body.codigo !== undefined &&
      String(body.codigo).trim() !== original.getString("codigo")) ||
    e.record.getString("codigo") !== original.getString("codigo")
  ) {
    throw new BadRequestError(
      "El código del lote es generado por el servidor y no puede modificarse."
    );
  }

  // 2. Impedir alterar datos base inmutables del lote
  if (e.record.getString("productor") !== original.getString("productor")) {
    throw new BadRequestError("No se puede cambiar el productor de un lote.");
  }
  if (e.record.getString("producto") !== original.getString("producto")) {
    throw new BadRequestError("No se puede cambiar el producto de un lote.");
  }
  if (
    Math.abs(
      e.record.getFloat("cantidadEstimada") -
        original.getFloat("cantidadEstimada")
    ) > 1e-9
  ) {
    throw new BadRequestError(
      "La cantidad estimada original del lote no puede modificarse."
    );
  }
  if (
    reglas.extraerFechaISO(e.record.getString("fechaPrevista")) !==
    reglas.extraerFechaISO(original.getString("fechaPrevista"))
  ) {
    throw new BadRequestError(
      "La fecha prevista original del lote no puede modificarse."
    );
  }

  // 3. Un lote aceptado, rechazado o cancelado no cambia más de etapa ni se edita
  if (
    etapaAnterior === "aceptado" ||
    etapaAnterior === "rechazado" ||
    etapaAnterior === "cancelado"
  ) {
    throw new BadRequestError(
      `El lote ${original.getString("codigo")} se encuentra en estado final '${etapaAnterior}' y no admite más cambios.`
    );
  }

  // 4. Exigir transición real y permitida (sin saltarse etapas)
  if (etapaNueva === etapaAnterior) {
    throw new BadRequestError(
      "No se permiten ediciones arbitrarias de un lote sin una transición válida de etapa."
    );
  }
  const destinosValidos = transicionesPermitidas[etapaAnterior] || [];
  if (!destinosValidos.includes(etapaNueva)) {
    throw new BadRequestError(
      `Transición no permitida: no se puede pasar de '${etapaAnterior}' a '${etapaNueva}'.`
    );
  }

  e.app.runInTransaction((txApp) => {
    e.app = txApp;

    // Bloqueo del lote en SQLite para evitar dos transiciones simultáneas
    reglas.adquirirBloqueoRegistro(txApp, "lotes", e.record.id);

    // Releer estado fresco dentro de la transacción por si otra petición paralela ya lo movió
    const loteFresco = txApp.findRecordById("lotes", e.record.id);
    if (loteFresco.getString("estado") !== etapaAnterior) {
      throw new BadRequestError(
        `Conflicto concurrente: el lote ya cambió a estado '${loteFresco.getString("estado")}'.`
      );
    }

    const ahoraDt = new DateTime();

    // ------------------------------------------------------------------------
    // Transición A: anunciado -> recibido (se fijan pesoBruto, pesoRecipiente y fechaRecepcion)
    // ------------------------------------------------------------------------
    if (etapaAnterior === "anunciado" && etapaNueva === "recibido") {
      if (
        body.pesoBruto === undefined ||
        body.pesoBruto === null ||
        body.pesoBruto === "" ||
        body.pesoRecipiente === undefined ||
        body.pesoRecipiente === null ||
        body.pesoRecipiente === ""
      ) {
        throw new BadRequestError(
          "Para recibir un lote es obligatorio registrar pesoBruto y pesoRecipiente."
        );
      }

      const pesoBruto = reglas.redondear2(Number(body.pesoBruto));
      const pesoRecipiente = reglas.redondear2(Number(body.pesoRecipiente));

      if (!Number.isFinite(pesoBruto) || pesoBruto <= 0) {
        throw new BadRequestError("El peso bruto debe ser mayor que cero.");
      }
      if (!Number.isFinite(pesoRecipiente) || pesoRecipiente < 0) {
        throw new BadRequestError(
          "El peso del recipiente no puede ser negativo."
        );
      }
      const pesoNeto = reglas.calcularPesoNeto(pesoBruto, pesoRecipiente);
      if (pesoRecipiente > pesoBruto || pesoNeto <= 0) {
        throw new BadRequestError(
          "El peso del recipiente no puede superar ni igualar al peso bruto; el peso neto debe ser mayor que cero."
        );
      }

      if (
        (body.calidad !== undefined && String(body.calidad).trim() !== "") ||
        (body.precioKilo !== undefined && Number(body.precioKilo) > 0) ||
        (body.motivoRechazo !== undefined &&
          String(body.motivoRechazo).trim() !== "")
      ) {
        throw new BadRequestError(
          "En la etapa 'recibido' aún no se asignan calidad, precio por kilo ni motivo de rechazo."
        );
      }

      e.record.set("pesoBruto", pesoBruto);
      e.record.set("pesoRecipiente", pesoRecipiente);
      e.record.set("fechaRecepcion", ahoraDt);
      e.record.set("calidad", "");
      e.record.set("precioKilo", 0);
      e.record.set("motivoRechazo", "");
    }

    // ------------------------------------------------------------------------
    // Transición B: anunciado -> cancelado (solo mientras esté en anunciado)
    // ------------------------------------------------------------------------
    if (etapaAnterior === "anunciado" && etapaNueva === "cancelado") {
      if (
        (body.pesoBruto !== undefined && Number(body.pesoBruto) > 0) ||
        (body.pesoRecipiente !== undefined && Number(body.pesoRecipiente) > 0) ||
        (body.calidad !== undefined && String(body.calidad).trim() !== "") ||
        (body.precioKilo !== undefined && Number(body.precioKilo) > 0)
      ) {
        throw new BadRequestError(
          "Un lote cancelado no puede registrar pesaje, calidad ni precio."
        );
      }

      e.record.set("pesoBruto", 0);
      e.record.set("pesoRecipiente", 0);
      e.record.set("fechaRecepcion", "");
      e.record.set("calidad", "");
      e.record.set("precioKilo", 0);
      e.record.set("motivoRechazo", "");
    }

    // Función interna para verificar que los valores congelados de recepción no se toquen
    const verificarPesajeCongelado = () => {
      if (
        body.pesoBruto !== undefined &&
        Math.abs(Number(body.pesoBruto) - original.getFloat("pesoBruto")) > 1e-9
      ) {
        throw new BadRequestError(
          "El peso bruto quedó congelado al recibir el lote y no puede modificarse."
        );
      }
      if (
        body.pesoRecipiente !== undefined &&
        Math.abs(
          Number(body.pesoRecipiente) - original.getFloat("pesoRecipiente")
        ) > 1e-9
      ) {
        throw new BadRequestError(
          "El peso del recipiente quedó congelado al recibir el lote y no puede modificarse."
        );
      }
      if (
        body.fechaRecepcion !== undefined &&
        reglas.extraerFechaISO(String(body.fechaRecepcion)) !==
          reglas.extraerFechaISO(original.getString("fechaRecepcion"))
      ) {
        throw new BadRequestError(
          "La fecha de recepción quedó congelada al recibir el lote y no puede modificarse."
        );
      }

      // Restaurar siempre los valores exactos congelados
      e.record.set("pesoBruto", original.getFloat("pesoBruto"));
      e.record.set("pesoRecipiente", original.getFloat("pesoRecipiente"));
      e.record.set("fechaRecepcion", original.getString("fechaRecepcion"));
    };

    // ------------------------------------------------------------------------
    // Transición C: recibido -> en_control
    // ------------------------------------------------------------------------
    if (etapaAnterior === "recibido" && etapaNueva === "en_control") {
      verificarPesajeCongelado();

      if (
        (body.calidad !== undefined && String(body.calidad).trim() !== "") ||
        (body.precioKilo !== undefined && Number(body.precioKilo) > 0) ||
        (body.motivoRechazo !== undefined &&
          String(body.motivoRechazo).trim() !== "")
      ) {
        throw new BadRequestError(
          "Al iniciar 'en_control' aún no se asignan calidad, precio ni motivo de rechazo."
        );
      }

      e.record.set("calidad", "");
      e.record.set("precioKilo", 0);
      e.record.set("motivoRechazo", "");
    }

    // ------------------------------------------------------------------------
    // Transición D: en_control -> aceptado (se fija calidad y se copia precioKilo)
    // ------------------------------------------------------------------------
    if (etapaAnterior === "en_control" && etapaNueva === "aceptado") {
      verificarPesajeCongelado();

      const calidad = e.record.getString("calidad").trim();
      if (calidad !== "A" && calidad !== "B" && calidad !== "C") {
        throw new BadRequestError(
          "Para aceptar el lote es obligatorio indicar una calidad válida: 'A', 'B' o 'C'."
        );
      }

      if (
        body.motivoRechazo !== undefined &&
        String(body.motivoRechazo).trim() !== ""
      ) {
        throw new BadRequestError(
          "Un lote aceptado no puede tener motivo de rechazo."
        );
      }

      // Obtener el precio vigente del producto y copiarlo congelado al lote
      const producto = txApp.findRecordById(
        "productos",
        original.getString("producto")
      );
      const precioVigente = reglas.redondear2(producto.getFloat("precioKilo"));

      // Si alguien intentó forzar manualmente otro precioKilo en la petición, bloquearlo
      if (
        body.precioKilo !== undefined &&
        body.precioKilo !== null &&
        body.precioKilo !== "" &&
        Math.abs(Number(body.precioKilo) - precioVigente) > 1e-9
      ) {
        throw new BadRequestError(
          `El precio por kilo se copia automáticamente del catálogo vigente (${precioVigente}) y no puede fijarse manualmente.`
        );
      }

      e.record.set("calidad", calidad);
      e.record.set("precioKilo", precioVigente);
      e.record.set("motivoRechazo", "");
    }

    // ------------------------------------------------------------------------
    // Transición E: en_control -> rechazado (requiere motivoRechazo; no se paga)
    // ------------------------------------------------------------------------
    if (etapaAnterior === "en_control" && etapaNueva === "rechazado") {
      verificarPesajeCongelado();

      const motivo = e.record.getString("motivoRechazo").trim();
      if (motivo.length === 0) {
        throw new BadRequestError(
          "Para rechazar un lote es obligatorio registrar el motivo de rechazo."
        );
      }

      if (
        (body.calidad !== undefined && String(body.calidad).trim() !== "") ||
        (body.precioKilo !== undefined && Number(body.precioKilo) > 0)
      ) {
        throw new BadRequestError(
          "Un lote rechazado no se clasifica con calidad ni se paga."
        );
      }

      e.record.set("motivoRechazo", motivo);
      e.record.set("calidad", "");
      e.record.set("precioKilo", 0);
    }

    e.record.set("codigo", original.getString("codigo"));
    e.next();

    // Escribir automáticamente el evento de cambio de etapa en la misma transacción
    reglas.registrarEventoServidor(
      txApp,
      e.record.id,
      etapaAnterior,
      etapaNueva,
      ahoraDt
    );
  });
}, "lotes");

onRecordDeleteRequest((e) => {
  throw new ForbiddenError(
    "Los lotes no pueden eliminarse jamás; el historial del centro se conserva siempre."
  );
}, "lotes");

// ============================================================================
// 4. DESPACHOS: existencias, no vencidos, FIFO estricto por vencimiento y
//    control de concurrencia ante despachos simultáneos
// ============================================================================

onRecordCreateRequest((e) => {
  const reglas = require(`${__hooks}/reglas_centro.js`);

  const loteId = e.record.getString("lote").trim();
  const puntoVentaId = e.record.getString("puntoVenta").trim();
  const cantidad = reglas.redondear2(e.record.getFloat("cantidad"));

  if (!loteId) {
    throw new BadRequestError("Debe seleccionar el lote de origen del despacho.");
  }
  if (!puntoVentaId) {
    throw new BadRequestError("Debe seleccionar el punto de venta de destino.");
  }
  if (!Number.isFinite(cantidad) || cantidad <= 0) {
    throw new BadRequestError("La cantidad a despachar debe ser mayor que cero.");
  }

  e.app.runInTransaction((txApp) => {
    e.app = txApp;

    const lote = txApp.findRecordById("lotes", loteId);
    const productoId = lote.getString("producto");

    // Bloqueo SQLite a nivel del PRODUCTO: serializa simultáneamente todos los
    // despachos concurrentes sobre este lote y sobre cualquier otro lote del
    // mismo producto (garantizando tanto Existencias como FIFO).
    reglas.adquirirBloqueoRegistro(txApp, "productos", productoId);

    // Releer lote y producto dentro de la transacción ya bloqueada
    const loteActual = txApp.findRecordById("lotes", loteId);
    const producto = txApp.findRecordById("productos", productoId);

    // Verificar también que el punto de venta exista
    txApp.findRecordById("puntos_venta", puntoVentaId);

    // Regla 1: solo lotes en estado "aceptado" pueden despacharse
    if (loteActual.getString("estado") !== "aceptado") {
      throw new BadRequestError(
        `Solo se pueden despachar lotes aceptados (el lote ${loteActual.getString("codigo")} está en '${loteActual.getString("estado")}').`
      );
    }

    const vidaUtilDias = Math.trunc(producto.getFloat("vidaUtilDias"));
    const hoyISO = reglas.obtenerHoyLocalISO();
    const vencimientoLoteISO = reglas.calcularFechaVencimientoISO(
      loteActual.getString("fechaRecepcion"),
      vidaUtilDias
    );

    // Regla 2: prohibido despachar un lote vencido
    if (!vencimientoLoteISO || vencimientoLoteISO < hoyISO) {
      throw new BadRequestError(
        `No se puede despachar el lote ${loteActual.getString("codigo")} porque está vencido (venció el ${vencimientoLoteISO}).`
      );
    }

    // Regla 3: existencias disponibles del lote
    const existenciaDisponible = reglas.calcularExistenciaLote(
      txApp,
      loteActual
    );
    if (existenciaDisponible <= 0) {
      throw new BadRequestError(
        `El lote ${loteActual.getString("codigo")} ya no tiene existencias disponibles (0 kg).`
      );
    }
    if (cantidad > existenciaDisponible + 1e-9) {
      throw new BadRequestError(
        `Existencia insuficiente en el lote ${loteActual.getString("codigo")}: disponible ${existenciaDisponible} kg, solicitado ${cantidad} kg.`
      );
    }

    // Regla 4: Primero vence, primero sale (FIFO por vencimiento).
    // No se puede despachar este lote mientras exista otro lote aceptado del
    // mismo producto, vigente (no vencido), con existencias > 0 y con fecha
    // de vencimiento estrictamente anterior.
    const otrosLotesAceptados = txApp.findRecordsByFilter(
      "lotes",
      "producto = {:prodId} && estado = 'aceptado' && id != {:loteId}",
      "",
      0,
      0,
      { prodId: productoId, loteId: loteActual.id }
    );

    let loteAnteriorPrioritario = null;
    let vencimientoMasTemprano = vencimientoLoteISO;
    let existenciaPrioritaria = 0;

    for (const otro of otrosLotesAceptados) {
      const vencOtro = reglas.calcularFechaVencimientoISO(
        otro.getString("fechaRecepcion"),
        vidaUtilDias
      );
      // Los lotes ya vencidos no pueden despacharse, por lo que no bloquean a los vigentes
      if (!vencOtro || vencOtro < hoyISO) {
        continue;
      }
      if (vencOtro < vencimientoMasTemprano) {
        const existOtro = reglas.calcularExistenciaLote(txApp, otro);
        if (existOtro > 0) {
          vencimientoMasTemprano = vencOtro;
          loteAnteriorPrioritario = otro;
          existenciaPrioritaria = existOtro;
        }
      }
    }

    if (loteAnteriorPrioritario !== null) {
      throw new BadRequestError(
        `Regla FIFO (Primero vence, primero sale): no se puede despachar ${loteActual.getString("codigo")} (vence ${vencimientoLoteISO}) mientras el lote ${loteAnteriorPrioritario.getString("codigo")} del mismo producto vence antes (${vencimientoMasTemprano}) y aún tiene ${existenciaPrioritaria} kg en existencia.`
      );
    }

    e.record.set("cantidad", cantidad);
    e.record.set("fecha", new DateTime());
    e.next();
  });
}, "despachos");

onRecordUpdateRequest((e) => {
  throw new ForbiddenError("Los despachos registrados no pueden modificarse.");
}, "despachos");

onRecordDeleteRequest((e) => {
  throw new ForbiddenError(
    "Los despachos no pueden eliminarse; el historial se conserva siempre."
  );
}, "despachos");

// ============================================================================
// 5. PAGOS: tope de saldo pendiente del productor, concurrencia e inmutabilidad
// ============================================================================

onRecordCreateRequest((e) => {
  const reglas = require(`${__hooks}/reglas_centro.js`);

  const productorId = e.record.getString("productor").trim();
  const monto = reglas.redondear2(e.record.getFloat("monto"));

  if (!productorId) {
    throw new BadRequestError("Debe indicar el productor que recibe el pago.");
  }
  if (!Number.isFinite(monto) || monto <= 0) {
    throw new BadRequestError("El monto del pago debe ser mayor que cero.");
  }

  e.app.runInTransaction((txApp) => {
    e.app = txApp;

    // Bloqueo SQLite sobre la fila del productor: si dos pagos simultáneos
    // llegan a la vez, el segundo espera a que el primero confirme y lee el
    // nuevo saldo reducido.
    reglas.adquirirBloqueoRegistro(txApp, "productores", productorId);

    // Verificar existencia del productor
    const productor = txApp.findRecordById("productores", productorId);

    const cuenta = reglas.calcularCuentaProductor(txApp, productorId);

    if (cuenta.saldo <= 0) {
      throw new BadRequestError(
        `El productor ${productor.getString("nombre")} (${productor.getString("codigo")}) no tiene saldo pendiente por pagar (saldo actual: 0.00).`
      );
    }

    if (monto > cuenta.saldo + 1e-9) {
      throw new BadRequestError(
        `El pago de ${monto.toFixed(2)} supera el saldo pendiente del productor (${cuenta.saldo.toFixed(2)}).`
      );
    }

    e.record.set("monto", monto);
    e.record.set("fecha", new DateTime());
    e.next();
  });
}, "pagos");

onRecordUpdateRequest((e) => {
  throw new ForbiddenError("Los pagos no pueden editarse.");
}, "pagos");

onRecordDeleteRequest((e) => {
  throw new ForbiddenError("Los pagos no pueden eliminarse.");
}, "pagos");

// ============================================================================
// 6. EVENTOS: bloqueo absoluto de escritura/edición/borrado por API
// ============================================================================

onRecordCreateRequest((e) => {
  throw new ForbiddenError(
    "Nadie puede crear eventos a través de la API. Solo el servidor los registra al validar un cambio de etapa."
  );
}, "eventos");

onRecordUpdateRequest((e) => {
  throw new ForbiddenError(
    "Nadie puede editar eventos a través de la API."
  );
}, "eventos");

onRecordDeleteRequest((e) => {
  throw new ForbiddenError(
    "Nadie puede eliminar eventos a través de la API."
  );
}, "eventos");
