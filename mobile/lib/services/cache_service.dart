import 'dart:convert';
import 'package:pocketbase/pocketbase.dart';
import 'package:shared_preferences/shared_preferences.dart';

/// ============================================================================
/// SERVICIO DE PREFERENCIAS Y CACHÉ OFFLINE — AGROACOPIO MOBILE
/// Archivo: mobile\lib\services\cache_service.dart
/// ============================================================================
///
/// EXPLICACIÓN PARA PROGRAMADORES JAVA:
/// - "SharedPreferences" en Flutter/Android es equivalente a
///   "java.util.prefs.Preferences" o "android.content.SharedPreferences":
///   guarda pares clave-valor en el almacenamiento interno del teléfono.
/// - Cumple tres requisitos obligatorios del examen:
///   1) Guardar la preferencia de Modo Claro / Oscuro.
///   2) Guardar el código de productor para no volver a pedirlo al abrir la app.
///   3) Guardar el último dato conocido (productor, lotes, eventos, pagos y
///      precios) para funcionar SIN CONEXIÓN mostrando un aviso claro.
class CacheService {
  static const String _keyTemaOscuro = 'agroacopio_tema_oscuro';
  static const String _keyCodigoProductor = 'agroacopio_codigo_productor';
  static const String _keyServerUrl = 'agroacopio_pb_url';
  static const String _prefijoSnapshot = 'agroacopio_snapshot_';

  /// URL por defecto (funciona con "adb reverse tcp:8090 tcp:8090" por USB,
  /// o se puede cambiar desde la pantalla inicial por la IP Wi-Fi de la PC Windows).
  static const String urlPorDefecto = 'http://127.0.0.1:8090';

  static Future<bool> leerModoOscuro() async {
    final prefs = await SharedPreferences.getInstance();
    return prefs.getBool(_keyTemaOscuro) ?? false;
  }

  static Future<void> guardarModoOscuro(bool esOscuro) async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.setBool(_keyTemaOscuro, esOscuro);
  }

  static Future<String?> leerCodigoProductor() async {
    final prefs = await SharedPreferences.getInstance();
    final val = prefs.getString(_keyCodigoProductor)?.trim();
    return (val == null || val.isEmpty) ? null : val;
  }

  static Future<void> guardarCodigoProductor(String codigo) async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(_keyCodigoProductor, codigo.trim().toUpperCase());
  }

  static Future<void> borrarCodigoProductor() async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.remove(_keyCodigoProductor);
  }

  static Future<String> leerUrlServidor() async {
    final prefs = await SharedPreferences.getInstance();
    final guardada = prefs.getString(_keyServerUrl)?.trim();
    if (guardada == null || guardada.isEmpty) {
      return urlPorDefecto;
    }
    return guardada;
  }

  static Future<void> guardarUrlServidor(String url) async {
    final prefs = await SharedPreferences.getInstance();
    var limpia = url.trim();
    if (limpia.endsWith('/')) {
      limpia = limpia.substring(0, limpia.length - 1);
    }
    await prefs.setString(_keyServerUrl, limpia);
  }

  /// Guarda en disco el último estado conocido de un productor para uso sin conexión.
  static Future<void> guardarSnapshotProductor({
    required String codigoProductor,
    required RecordModel productor,
    required List<RecordModel> productos,
    required List<RecordModel> lotes,
    required List<RecordModel> eventos,
    required List<RecordModel> pagos,
  }) async {
    final prefs = await SharedPreferences.getInstance();
    final clave = '$_prefijoSnapshot${codigoProductor.trim().toUpperCase()}';

    final mapa = <String, dynamic>{
      'fechaSincronizacion': DateTime.now().toIso8601String(),
      'productor': productor.toJson(),
      'productos': productos.map((r) => r.toJson()).toList(),
      'lotes': lotes.map((r) => r.toJson()).toList(),
      'eventos': eventos.map((r) => r.toJson()).toList(),
      'pagos': pagos.map((r) => r.toJson()).toList(),
    };

    await prefs.setString(clave, jsonEncode(mapa));
  }

  /// Recupera la caché local cuando el teléfono no tiene conexión con PocketBase.
  static Future<SnapshotProductorOffline?> leerSnapshotProductor(
    String codigoProductor,
  ) async {
    final prefs = await SharedPreferences.getInstance();
    final clave = '$_prefijoSnapshot${codigoProductor.trim().toUpperCase()}';
    final crudo = prefs.getString(clave);
    if (crudo == null || crudo.isEmpty) return null;

    try {
      final json = jsonDecode(crudo) as Map<String, dynamic>;
      return SnapshotProductorOffline(
        fechaSincronizacion:
            (json['fechaSincronizacion'] as String?) ?? '',
        productor: RecordModel.fromJson(
          Map<String, dynamic>.from(json['productor'] as Map),
        ),
        productos: (json['productos'] as List<dynamic>)
            .map((e) => RecordModel.fromJson(Map<String, dynamic>.from(e as Map)))
            .toList(),
        lotes: (json['lotes'] as List<dynamic>)
            .map((e) => RecordModel.fromJson(Map<String, dynamic>.from(e as Map)))
            .toList(),
        eventos: (json['eventos'] as List<dynamic>)
            .map((e) => RecordModel.fromJson(Map<String, dynamic>.from(e as Map)))
            .toList(),
        pagos: (json['pagos'] as List<dynamic>)
            .map((e) => RecordModel.fromJson(Map<String, dynamic>.from(e as Map)))
            .toList(),
      );
    } catch (_) {
      return null;
    }
  }
}

class SnapshotProductorOffline {
  final String fechaSincronizacion;
  final RecordModel productor;
  final List<RecordModel> productos;
  final List<RecordModel> lotes;
  final List<RecordModel> eventos;
  final List<RecordModel> pagos;

  const SnapshotProductorOffline({
    required this.fechaSincronizacion,
    required this.productor,
    required this.productos,
    required this.lotes,
    required this.eventos,
    required this.pagos,
  });
}
