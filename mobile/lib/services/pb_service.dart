import 'package:http/http.dart' as http;
import 'package:image_picker/image_picker.dart';
import 'package:pocketbase/pocketbase.dart';
import 'cache_service.dart';

/// ============================================================================
/// SERVICIO DE COMUNICACIÓN CON POCKETBASE (SDK OFICIAL DART)
/// Archivo: mobile\lib\services\pb_service.dart
/// ============================================================================
///
/// EXPLICACIÓN PARA PROGRAMADORES JAVA:
/// - Equivalente a un repositorio/cliente REST asíncrono (como Retrofit o
///   HttpClient con CompletableFuture<T> en Java).
/// - En Dart, "Future<T>" equivale a "CompletableFuture<T>" y "async / await"
///   espera la respuesta de red sin congelar el hilo gráfico (UI Thread).
class PbService {
  PocketBase _pb;

  PbService(String baseUrl) : _pb = PocketBase(baseUrl);

  String get baseUrl => _pb.baseURL;

  void actualizarUrl(String nuevaUrl) {
    var limpia = nuevaUrl.trim();
    if (limpia.endsWith('/')) {
      limpia = limpia.substring(0, limpia.length - 1);
    }
    _pb = PocketBase(limpia);
  }

  /// Construye la URL pública de una foto adjunta a un lote.
  String obtenerUrlFoto(RecordModel lote, String nombreArchivo) {
    return _pb.files.getURL(lote, nombreArchivo).toString();
  }

  /// Busca un productor por su código único asignado por el centro (ej. PROD-0001).
  Future<RecordModel> buscarProductorPorCodigo(String codigo) async {
    final limpio = codigo.trim().toUpperCase().replaceAll("'", '');
    return _pb
        .collection('productores')
        .getFirstListItem("codigo = '$limpio'");
  }

  /// Descarga del servidor todos los datos pertinentes a este productor y
  /// actualiza automáticamente la caché local para soporte sin conexión.
  Future<SnapshotProductorOffline> sincronizarDatosProductor(
    String codigoProductor,
  ) async {
    final productor = await buscarProductorPorCodigo(codigoProductor);
    final prodId = productor.id;

    // Consultar en paralelo (equivalente a CompletableFuture.allOf en Java)
    final resultados = await Future.wait([
      _pb.collection('productos').getFullList(sort: 'nombre'),
      _pb.collection('lotes').getFullList(
            filter: "productor = '$prodId'",
            sort: '-codigo',
          ),
      _pb.collection('pagos').getFullList(
            filter: "productor = '$prodId'",
            sort: '-fecha',
          ),
      _pb.collection('eventos').getFullList(
            filter: "lote.productor = '$prodId'",
            sort: 'fecha',
          ),
    ]);

    final productos = resultados[0];
    final lotes = resultados[1];
    final pagos = resultados[2];
    final eventos = resultados[3];

    await CacheService.guardarSnapshotProductor(
      codigoProductor: productor.getStringValue('codigo'),
      productor: productor,
      productos: productos,
      lotes: lotes,
      eventos: eventos,
      pagos: pagos,
    );

    return SnapshotProductorOffline(
      fechaSincronizacion: DateTime.now().toIso8601String(),
      productor: productor,
      productos: productos,
      lotes: lotes,
      eventos: eventos,
      pagos: pagos,
    );
  }

  /// Anuncia una nueva entrega (producto, cantidad estimada, fecha prevista y hasta 3 fotos).
  /// Devuelve el registro creado con el código LOTE-XXXX generado por el servidor.
  Future<RecordModel> anunciarEntrega({
    required String productorId,
    required String productoId,
    required double cantidadEstimada,
    required String fechaPrevistaISO,
    required List<XFile> fotosSeleccionadas,
  }) async {
    final archivosMultipart = <http.MultipartFile>[];
    for (final foto in fotosSeleccionadas.take(3)) {
      final bytes = await foto.readAsBytes();
      archivosMultipart.add(
        http.MultipartFile.fromBytes(
          'fotos',
          bytes,
          filename: foto.name.isNotEmpty ? foto.name : 'cosecha.jpg',
        ),
      );
    }

    return _pb.collection('lotes').create(
      body: <String, dynamic>{
        'productor': productorId,
        'producto': productoId,
        'estado': 'anunciado',
        'cantidadEstimada': cantidadEstimada,
        'fechaPrevista': '$fechaPrevistaISO 12:00:00.000Z',
      },
      files: archivosMultipart,
    );
  }

  /// Cancela un anuncio mientras el lote permanezca en estado 'anunciado'.
  Future<RecordModel> cancelarAnuncioLote(String loteId) {
    return _pb.collection('lotes').update(
      loteId,
      body: <String, dynamic>{
        'estado': 'cancelado',
      },
    );
  }

  /// Consulta en vivo un lote específico y su línea de tiempo de eventos.
  Future<(RecordModel, List<RecordModel>)> obtenerDetalleLoteEnVivo(
    String loteId,
  ) async {
    final lote = await _pb.collection('lotes').getOne(loteId);
    final eventos = await _pb.collection('eventos').getFullList(
          filter: "lote = '$loteId'",
          sort: 'fecha',
        );
    return (lote, eventos);
  }

  /// Suscripción reactiva en tiempo real (SSE del SDK de PocketBase).
  /// Cuando el personal del centro pesa, clasifica, rechaza o paga desde la web,
  /// el callback dispara la actualización automática en pantalla sin refrescar.
  Future<void> iniciarSuscripcionesTiempoReal(
    void Function() alDetectarCambio,
  ) async {
    await detenerSuscripcionesTiempoReal();

    for (final coleccion in ['lotes', 'eventos', 'pagos', 'productos']) {
      try {
        await _pb.collection(coleccion).subscribe('*', (_) {
          alDetectarCambio();
        });
      } catch (_) {
        // Si no hay red en este instante, el modo offline mantiene la app operativa
      }
    }
  }

  Future<void> detenerSuscripcionesTiempoReal() async {
    for (final coleccion in ['lotes', 'eventos', 'pagos', 'productos']) {
      try {
        await _pb.collection(coleccion).unsubscribe('*');
      } catch (_) {}
    }
  }

  /// Extrae un mensaje claro en español a partir de errores del SDK o de red.
  static String formatearError(Object error) {
    if (error is ClientException) {
      if (error.statusCode == 404) {
        return 'No se encontró ningún productor con ese código. Verifica el código entregado por el centro.';
      }
      final msg = error.response['message']?.toString() ?? '';
      if (msg.isNotEmpty) {
        return msg;
      }
      if (error.statusCode == 0) {
        return 'No fue posible conectar con el servidor PocketBase. Revisa la URL o tu conexión Wi-Fi/USB.';
      }
    }
    return error.toString();
  }
}
