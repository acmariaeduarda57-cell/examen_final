import 'package:flutter/material.dart';
import 'package:pocketbase/pocketbase.dart';
import '../services/cache_service.dart';
import '../services/pb_service.dart';
import '../theme/app_theme.dart';
import '../utils/calculos.dart';
import 'anunciar_lote_screen.dart';
import 'mi_cuenta_tab.dart';
import 'mis_lotes_tab.dart';
import 'precios_tab.dart';

/// ============================================================================
/// PANTALLA PRINCIPAL DEL PRODUCTOR (CONTENEDOR REACTIVO + MODO OFFLINE)
/// Archivo: mobile\lib\screens\home_screen.dart
/// ============================================================================
///
/// Cumple las Secciones 3 y 9:
/// - Suscripción reactiva SSE del SDK de PocketBase: cualquier cambio de etapa
///   o pago registrado desde la web se refleja aquí sin refrescar manualmente.
/// - Funciona sin conexión mostrando el último dato conocido en caché local con
///   un aviso visible de posible desactualización y deshabilitando acciones que
///   requieren servidor (anunciar entrega, cancelar anuncio, cambiar código).
/// - Diseño denso sin SafeArea redundantes ni espacios desperdiciados.
class HomeScreen extends StatefulWidget {
  final PbService pbService;
  final SnapshotProductorOffline snapshotInicial;
  final bool enLineaInicial;
  final bool esModoOscuro;
  final VoidCallback onAlternarTema;
  final Future<void> Function() onCambiarProductor;

  const HomeScreen({
    super.key,
    required this.pbService,
    required this.snapshotInicial,
    required this.enLineaInicial,
    required this.esModoOscuro,
    required this.onAlternarTema,
    required this.onCambiarProductor,
  });

  @override
  State<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends State<HomeScreen> {
  late SnapshotProductorOffline _datos;
  late bool _enLinea;
  bool _sincronizando = false;
  int _indiceTab = 0;

  @override
  void initState() {
    super.initState();
    _datos = widget.snapshotInicial;
    _enLinea = widget.enLineaInicial;
    _configurarTiempoReal();
  }

  @override
  void dispose() {
    widget.pbService.detenerSuscripcionesTiempoReal();
    super.dispose();
  }

  Future<void> _configurarTiempoReal() async {
    await widget.pbService.iniciarSuscripcionesTiempoReal(() {
      if (mounted) {
        _sincronizarConServidor(silencioso: true);
      }
    });
  }

  Future<void> _sincronizarConServidor({bool silencioso = false}) async {
    if (_sincronizando) return;
    if (!silencioso) {
      setState(() => _sincronizando = true);
    }

    final codigo = _datos.productor.getStringValue('codigo');
    try {
      final fresco = await widget.pbService.sincronizarDatosProductor(codigo);
      final estabaOffline = !_enLinea;
      if (!mounted) return;
      setState(() {
        _datos = fresco;
        _enLinea = true;
        _sincronizando = false;
      });
      if (estabaOffline) {
        await _configurarTiempoReal();
      }
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _enLinea = false;
        _sincronizando = false;
      });
    }
  }

  Future<void> _abrirAnunciarEntrega() async {
    if (!_enLinea) return;

    final nuevoLote = await Navigator.of(context).push<RecordModel>(
      MaterialPageRoute(
        builder: (_) => AnunciarLoteScreen(
          pbService: widget.pbService,
          productorId: _datos.productor.id,
          productos: _datos.productos,
        ),
      ),
    );

    if (nuevoLote != null && mounted) {
      await _sincronizarConServidor();
      if (!mounted) return;
      await showDialog<void>(
        context: context,
        builder: (ctx) => AlertDialog(
          title: const Text('Entrega anunciada'),
          content: Text(
            'Tu anuncio fue registrado correctamente.\n\nCódigo asignado por el servidor:\n${nuevoLote.getStringValue('codigo')}',
          ),
          actions: [
            ElevatedButton(
              onPressed: () => Navigator.of(ctx).pop(),
              child: const Text('Entendido'),
            ),
          ],
        ),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    final mapaProductos = <String, RecordModel>{
      for (final p in _datos.productos) p.id: p,
    };

    final eventosPorLote = <String, List<RecordModel>>{};
    for (final ev in _datos.eventos) {
      final loteId = ev.getStringValue('lote');
      eventosPorLote.putIfAbsent(loteId, () => <RecordModel>[]).add(ev);
    }

    final codigoProd = _datos.productor.getStringValue('codigo');
    final nombreProd = _datos.productor.getStringValue('nombre');

    return Scaffold(
      appBar: AppBar(
        titleSpacing: 12,
        title: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          mainAxisSize: MainAxisSize.min,
          children: [
            Row(
              children: [
                Container(
                  width: 8,
                  height: 8,
                  decoration: BoxDecoration(
                    shape: BoxShape.circle,
                    color: _enLinea
                        ? AppTheme.accentSage
                        : AppTheme.accentRose,
                  ),
                ),
                const SizedBox(width: 6),
                Flexible(
                  child: Text(
                    nombreProd,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(
                      fontSize: 14.5,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                ),
              ],
            ),
            Text(
              '$codigoProd · ${_enLinea ? "En línea (tiempo real)" : "Modo sin conexión"}',
              style: TextStyle(
                fontSize: 11,
                fontWeight: FontWeight.w400,
                color: Theme.of(context).brightness == Brightness.dark
                    ? AppTheme.darkTextSecondary
                    : AppTheme.lightTextSecondary,
              ),
            ),
          ],
        ),
        actions: [
          IconButton(
            tooltip: 'Sincronizar ahora',
            onPressed: _sincronizando
                ? null
                : () => _sincronizarConServidor(silencioso: false),
            icon: _sincronizando
                ? const SizedBox(
                    width: 16,
                    height: 16,
                    child: CircularProgressIndicator(strokeWidth: 2),
                  )
                : const Icon(Icons.sync, size: 20),
          ),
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
          IconButton(
            tooltip: _enLinea
                ? 'Cambiar código de productor'
                : 'Cambio de productor deshabilitado sin conexión',
            onPressed: _enLinea ? widget.onCambiarProductor : null,
            icon: const Icon(Icons.logout, size: 20),
          ),
        ],
      ),
      body: Column(
        children: [
          // Aviso obligatorio cuando la app opera sin conexión mostrando caché local
          if (!_enLinea)
            Container(
              width: double.infinity,
              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 7),
              decoration: BoxDecoration(
                color: Theme.of(context).brightness == Brightness.dark
                    ? const Color(0xFF3B3023)
                    : const Color(0xFFF2E6D5),
                border: const Border(
                  bottom: BorderSide(color: Color(0xFFBA9364)),
                ),
              ),
              child: Row(
                children: [
                  const Icon(
                    Icons.cloud_off_outlined,
                    size: 17,
                    color: Color(0xFF8C6535),
                  ),
                  const SizedBox(width: 8),
                  Expanded(
                    child: Text(
                      'Sin conexión: mostrando último dato guardado (${CalculosCentro.formatearFecha(_datos.fechaSincronizacion, conHora: true)}). Puede estar desactualizado. Acciones de servidor deshabilitadas.',
                      style: TextStyle(
                        fontSize: 11.5,
                        color: Theme.of(context).brightness == Brightness.dark
                            ? const Color(0xFFEBD0AE)
                            : const Color(0xFF664B29),
                      ),
                    ),
                  ),
                  const SizedBox(width: 6),
                  TextButton(
                    style: TextButton.styleFrom(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 8,
                        vertical: 4,
                      ),
                      minimumSize: Size.zero,
                      tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                    ),
                    onPressed: () => _sincronizarConServidor(silencioso: false),
                    child: const Text(
                      'Reintentar',
                      style: TextStyle(fontSize: 11.5),
                    ),
                  ),
                ],
              ),
            ),

          // Contenido principal ocupando el 100% del alto restante
          Expanded(
            child: IndexedStack(
              index: _indiceTab,
              children: [
                MisLotesTab(
                  pbService: widget.pbService,
                  lotes: _datos.lotes,
                  mapaProductos: mapaProductos,
                  eventosPorLote: eventosPorLote,
                  enLinea: _enLinea,
                  onAnunciarEntrega: _abrirAnunciarEntrega,
                  onCambioRealizado: () =>
                      _sincronizarConServidor(silencioso: false),
                ),
                MiCuentaTab(
                  lotes: _datos.lotes,
                  pagos: _datos.pagos,
                  mapaProductos: mapaProductos,
                ),
                PreciosTab(
                  productos: _datos.productos,
                ),
              ],
            ),
          ),
        ],
      ),
      bottomNavigationBar: NavigationBar(
        height: 58,
        selectedIndex: _indiceTab,
        onDestinationSelected: (idx) => setState(() => _indiceTab = idx),
        destinations: const [
          NavigationDestination(
            icon: Icon(Icons.inventory_2_outlined, size: 20),
            selectedIcon: Icon(Icons.inventory_2, size: 20),
            label: 'Mis Lotes',
          ),
          NavigationDestination(
            icon: Icon(Icons.account_balance_wallet_outlined, size: 20),
            selectedIcon: Icon(Icons.account_balance_wallet, size: 20),
            label: 'Mi Cuenta',
          ),
          NavigationDestination(
            icon: Icon(Icons.sell_outlined, size: 20),
            selectedIcon: Icon(Icons.sell, size: 20),
            label: 'Precios',
          ),
        ],
      ),
    );
  }
}
