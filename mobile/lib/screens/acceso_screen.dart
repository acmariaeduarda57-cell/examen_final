import 'package:flutter/material.dart';
import '../services/cache_service.dart';
import '../services/pb_service.dart';
import '../theme/app_theme.dart';

/// ============================================================================
/// PANTALLA DE ACCESO POR CÓDIGO DE PRODUCTOR
/// Archivo: mobile\lib\screens\acceso_screen.dart
/// ============================================================================
///
/// EXPLICACIÓN PARA PROGRAMADORES JAVA:
/// - Un "StatefulWidget" equivale a una ventana con estado mutable (como un
///   JDialog con campos JTextField). Al llamar a "setState(() { ... })",
///   Flutter vuelve a ejecutar "build()" para actualizar la pantalla.
/// - Los productores NO se registran solos: ingresan el código único (ej.
///   PROD-0001) asignado por el centro, el cual se guarda en SharedPreferences.
class AccesoScreen extends StatefulWidget {
  final PbService pbService;
  final bool esModoOscuro;
  final VoidCallback onAlternarTema;
  final void Function(SnapshotProductorOffline datos, bool enLinea)
      onIngresoExitoso;

  const AccesoScreen({
    super.key,
    required this.pbService,
    required this.esModoOscuro,
    required this.onAlternarTema,
    required this.onIngresoExitoso,
  });

  @override
  State<AccesoScreen> createState() => _AccesoScreenState();
}

class _AccesoScreenState extends State<AccesoScreen> {
  final TextEditingController _codigoCtrl = TextEditingController();
  final TextEditingController _urlCtrl = TextEditingController();

  bool _mostrarConfigServidor = false;
  bool _cargando = false;
  String? _mensajeError;

  @override
  void initState() {
    super.initState();
    _urlCtrl.text = widget.pbService.baseUrl;
  }

  @override
  void dispose() {
    _codigoCtrl.dispose();
    _urlCtrl.dispose();
    super.dispose();
  }

  Future<void> _ingresar() async {
    final codigo = _codigoCtrl.text.trim().toUpperCase();
    final nuevaUrl = _urlCtrl.text.trim();

    if (codigo.isEmpty) {
      setState(() {
        _mensajeError = 'Ingresa tu código de productor (ejemplo: PROD-0001).';
      });
      return;
    }

    if (nuevaUrl.isEmpty ||
        (!nuevaUrl.startsWith('http://') && !nuevaUrl.startsWith('https://'))) {
      setState(() {
        _mensajeError =
            'La URL del servidor debe comenzar con http:// o https://';
      });
      return;
    }

    setState(() {
      _cargando = true;
      _mensajeError = null;
    });

    await CacheService.guardarUrlServidor(nuevaUrl);
    widget.pbService.actualizarUrl(nuevaUrl);

    try {
      final datos = await widget.pbService.sincronizarDatosProductor(codigo);
      await CacheService.guardarCodigoProductor(codigo);
      if (!mounted) return;
      widget.onIngresoExitoso(datos, true);
    } catch (err) {
      // Si no hay conexión al servidor pero ya teníamos datos guardados en
      // caché local para este código, permitir entrar en modo offline.
      final cache = await CacheService.leerSnapshotProductor(codigo);
      if (cache != null) {
        await CacheService.guardarCodigoProductor(codigo);
        if (!mounted) return;
        widget.onIngresoExitoso(cache, false);
        return;
      }

      if (!mounted) return;
      setState(() {
        _mensajeError = PbService.formatearError(err);
        _cargando = false;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final textoSecundario = Theme.of(context).brightness == Brightness.dark
        ? AppTheme.darkTextSecondary
        : AppTheme.lightTextSecondary;

    return Scaffold(
      appBar: AppBar(
        title: const Text('AgroAcopio — Productores'),
        actions: [
          IconButton(
            tooltip: widget.esModoOscuro ? 'Modo claro' : 'Modo oscuro',
            onPressed: widget.onAlternarTema,
            icon: Icon(
              widget.esModoOscuro
                  ? Icons.light_mode_outlined
                  : Icons.dark_mode_outlined,
              size: 20,
            ),
          ),
        ],
      ),
      body: SingleChildScrollView(
        padding: const EdgeInsets.all(12),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            PanelMate(
              padding: const EdgeInsets.all(12),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  const Text(
                    'Identificación del Productor',
                    style: TextStyle(fontSize: 16, fontWeight: FontWeight.w700),
                  ),
                  const SizedBox(height: 4),
                  Text(
                    'Ingresa el código asignado por el centro de acopio. Se guardará en tu teléfono para futuras aperturas.',
                    style: TextStyle(fontSize: 12.5, color: textoSecundario),
                  ),
                  const SizedBox(height: 12),
                  TextField(
                    controller: _codigoCtrl,
                    textCapitalization: TextCapitalization.characters,
                    decoration: const InputDecoration(
                      labelText: 'Código de productor',
                      hintText: 'Ej. PROD-0001',
                      prefixIcon: Icon(Icons.badge_outlined, size: 20),
                    ),
                    onSubmitted: (_) => _ingresar(),
                  ),
                  const SizedBox(height: 8),

                  // Códigos rápidos de prueba para agilizar demostración
                  Wrap(
                    spacing: 6,
                    runSpacing: 6,
                    children: [
                      for (final cod in [
                        'PROD-0001',
                        'PROD-0002',
                        'PROD-0004',
                        'PROD-0005',
                      ])
                        ActionChip(
                          visualDensity: VisualDensity.compact,
                          label: Text(
                            cod,
                            style: const TextStyle(fontSize: 11.5),
                          ),
                          onPressed: () {
                            setState(() {
                              _codigoCtrl.text = cod;
                            });
                          },
                        ),
                    ],
                  ),

                  if (_mensajeError != null) ...[
                    const SizedBox(height: 10),
                    PanelMate(
                      padding: const EdgeInsets.all(9),
                      backgroundColor:
                          Theme.of(context).brightness == Brightness.dark
                              ? const Color(0xFF3B282C)
                              : const Color(0xFFF1E2E5),
                      borderColor: AppTheme.accentRose,
                      child: Text(
                        _mensajeError!,
                        style: TextStyle(
                          fontSize: 12.5,
                          color: Theme.of(context).brightness == Brightness.dark
                              ? const Color(0xFFE8C2C9)
                              : const Color(0xFF6B3C46),
                        ),
                      ),
                    ),
                  ],

                  const SizedBox(height: 12),
                  ElevatedButton.icon(
                    onPressed: _cargando ? null : _ingresar,
                    icon: _cargando
                        ? const SizedBox(
                            width: 15,
                            height: 15,
                            child: CircularProgressIndicator(
                              strokeWidth: 2,
                              color: Colors.white,
                            ),
                          )
                        : const Icon(Icons.login, size: 18),
                    label: Text(_cargando ? 'Conectando...' : 'Entrar'),
                  ),
                ],
              ),
            ),

            const SizedBox(height: 10),

            // Configuración compacta de dirección del servidor PocketBase en Windows
            PanelMate(
              padding: const EdgeInsets.all(10),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  InkWell(
                    onTap: () {
                      setState(() {
                        _mostrarConfigServidor = !_mostrarConfigServidor;
                      });
                    },
                    child: Row(
                      children: [
                        const Icon(Icons.dns_outlined, size: 18),
                        const SizedBox(width: 8),
                        Expanded(
                          child: Text(
                            'Servidor PocketBase: ${_urlCtrl.text}',
                            style: const TextStyle(
                              fontSize: 12.5,
                              fontWeight: FontWeight.w600,
                            ),
                            overflow: TextOverflow.ellipsis,
                          ),
                        ),
                        Icon(
                          _mostrarConfigServidor
                              ? Icons.expand_less
                              : Icons.expand_more,
                          size: 20,
                        ),
                      ],
                    ),
                  ),
                  if (_mostrarConfigServidor) ...[
                    const SizedBox(height: 8),
                    TextField(
                      controller: _urlCtrl,
                      keyboardType: TextInputType.url,
                      decoration: const InputDecoration(
                        labelText: 'URL de PocketBase en tu PC Windows',
                        hintText: 'http://192.168.1.45:8090',
                      ),
                      onChanged: (_) => setState(() {}),
                    ),
                    const SizedBox(height: 6),
                    Wrap(
                      spacing: 6,
                      runSpacing: 6,
                      children: [
                        OutlinedButton(
                          onPressed: () => setState(
                            () => _urlCtrl.text = 'http://127.0.0.1:8090',
                          ),
                          child: const Text(
                            'USB (adb reverse)',
                            style: TextStyle(fontSize: 11.5),
                          ),
                        ),
                        OutlinedButton(
                          onPressed: () => setState(
                            () => _urlCtrl.text = 'http://10.0.2.2:8090',
                          ),
                          child: const Text(
                            'Emulador Android',
                            style: TextStyle(fontSize: 11.5),
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 6),
                    Text(
                      'En celular físico por Wi-Fi usa la IPv4 de tu PC Windows (comando ipconfig) e inicia pocketbase.exe serve --http=0.0.0.0:8090.',
                      style: TextStyle(fontSize: 11.5, color: textoSecundario),
                    ),
                  ],
                ],
              ),
            ),

            const SizedBox(height: 10),
            Text(
              'Nota: Los productores no se registran desde la aplicación. Solicita tu alta y código en recepción del centro AgroAcopio.',
              style: TextStyle(fontSize: 11.5, color: textoSecundario),
              textAlign: TextAlign.center,
            ),
          ],
        ),
      ),
    );
  }
}
