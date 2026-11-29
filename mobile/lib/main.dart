import 'package:flutter/material.dart';
import 'screens/acceso_screen.dart';
import 'screens/home_screen.dart';
import 'services/cache_service.dart';
import 'services/pb_service.dart';
import 'theme/app_theme.dart';

/// ============================================================================
/// PUNTO DE ENTRADA PRINCIPAL — AGROACOPIO ANDROID (FLUTTER)
/// Archivo: mobile\lib\main.dart
/// ============================================================================
///
/// EXPLICACIÓN PARA PROGRAMADORES JAVA:
/// - "void main()" es idéntico a "public static void main(String[] args)" en Java.
/// - "WidgetsFlutterBinding.ensureInitialized()" prepara los canales nativos de
///   Android antes de leer SharedPreferences.
/// - Al arrancar, recupera de SharedPreferences:
///     1) La preferencia de Modo Claro / Modo Oscuro.
///     2) La URL del servidor PocketBase.
///     3) El código del productor guardado (si ya había entrado antes), para
///        entrar directamente sin volver a pedirlo, funcionando incluso sin
///        conexión con el último snapshot guardado en caché local.
Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();

  final modoOscuroInicial = await CacheService.leerModoOscuro();
  final urlServidor = await CacheService.leerUrlServidor();
  final codigoGuardado = await CacheService.leerCodigoProductor();

  runApp(
    AgroAcopioApp(
      modoOscuroInicial: modoOscuroInicial,
      urlServidorInicial: urlServidor,
      codigoGuardadoInicial: codigoGuardado,
    ),
  );
}

class AgroAcopioApp extends StatefulWidget {
  final bool modoOscuroInicial;
  final String urlServidorInicial;
  final String? codigoGuardadoInicial;

  const AgroAcopioApp({
    super.key,
    required this.modoOscuroInicial,
    required this.urlServidorInicial,
    required this.codigoGuardadoInicial,
  });

  @override
  State<AgroAcopioApp> createState() => _AgroAcopioAppState();
}

class _AgroAcopioAppState extends State<AgroAcopioApp> {
  late bool _esModoOscuro;
  late final PbService _pbService;

  bool _inicializandoSesion = true;
  SnapshotProductorOffline? _sesionActiva;
  bool _enLinea = true;

  @override
  void initState() {
    super.initState();
    _esModoOscuro = widget.modoOscuroInicial;
    _pbService = PbService(widget.urlServidorInicial);
    _restaurarSesionGuardada();
  }

  Future<void> _restaurarSesionGuardada() async {
    final codigo = widget.codigoGuardadoInicial;
    if (codigo == null || codigo.isEmpty) {
      setState(() => _inicializandoSesion = false);
      return;
    }

    try {
      final datosEnLinea = await _pbService.sincronizarDatosProductor(codigo);
      if (!mounted) return;
      setState(() {
        _sesionActiva = datosEnLinea;
        _enLinea = true;
        _inicializandoSesion = false;
      });
    } catch (_) {
      // Si no hay conexión al iniciar, cargar la caché local si existe
      final datosOffline = await CacheService.leerSnapshotProductor(codigo);
      if (!mounted) return;
      setState(() {
        _sesionActiva = datosOffline;
        _enLinea = false;
        _inicializandoSesion = false;
      });
    }
  }

  Future<void> _alternarTema() async {
    final nuevo = !_esModoOscuro;
    setState(() => _esModoOscuro = nuevo);
    await CacheService.guardarModoOscuro(nuevo);
  }

  Future<void> _cerrarOCambiarProductor() async {
    await _pbService.detenerSuscripcionesTiempoReal();
    await CacheService.borrarCodigoProductor();
    if (!mounted) return;
    setState(() {
      _sesionActiva = null;
    });
  }

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'AgroAcopio',
      debugShowCheckedModeBanner: false,
      theme: AppTheme.construirTemaClaro(),
      darkTheme: AppTheme.construirTemaOscuro(),
      themeMode: _esModoOscuro ? ThemeMode.dark : ThemeMode.light,
      home: _inicializandoSesion
          ? const Scaffold(
              body: Center(
                child: CircularProgressIndicator(strokeWidth: 2.5),
              ),
            )
          : _sesionActiva != null
              ? HomeScreen(
                  pbService: _pbService,
                  snapshotInicial: _sesionActiva!,
                  enLineaInicial: _enLinea,
                  esModoOscuro: _esModoOscuro,
                  onAlternarTema: _alternarTema,
                  onCambiarProductor: _cerrarOCambiarProductor,
                )
              : AccesoScreen(
                  pbService: _pbService,
                  esModoOscuro: _esModoOscuro,
                  onAlternarTema: _alternarTema,
                  onIngresoExitoso: (datos, enLinea) {
                    setState(() {
                      _sesionActiva = datos;
                      _enLinea = enLinea;
                    });
                  },
                ),
    );
  }
}
