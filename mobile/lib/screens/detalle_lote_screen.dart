import 'package:flutter/material.dart';
import 'package:pocketbase/pocketbase.dart';
import '../services/pb_service.dart';
import '../theme/app_theme.dart';
import '../utils/calculos.dart';

/// ============================================================================
/// PANTALLA DE DETALLE Y LÍNEA DE TIEMPO DE UN LOTE
/// Archivo: mobile\lib\screens\detalle_lote_screen.dart
/// ============================================================================
///
/// Cumple la Sección 9:
/// - Etapa actual, línea de tiempo de eventos con fechas, peso neto, calidad,
///   precio por kilo congelado y valor calculado (si fue pesado/clasificado).
/// - Si fue rechazado, muestra de forma destacada el motivo del rechazo.
/// - Permite cancelar el anuncio mientras siga en 'anunciado', con confirmación,
///   deshabilitándolo si no hay conexión con el servidor.
/// - Escucha eventos en tiempo real: si el centro avanza el lote mientras esta
///   pantalla está abierta, los datos cambian en vivo sin refrescar.
class DetalleLoteScreen extends StatefulWidget {
  final PbService pbService;
  final String loteId;
  final RecordModel Function() obtenerLoteActual;
  final RecordModel? Function() obtenerProducto;
  final List<RecordModel> Function() obtenerEventos;
  final bool enLinea;
  final Future<void> Function() onCambioRealizado;

  const DetalleLoteScreen({
    super.key,
    required this.pbService,
    required this.loteId,
    required this.obtenerLoteActual,
    required this.obtenerProducto,
    required this.obtenerEventos,
    required this.enLinea,
    required this.onCambioRealizado,
  });

  @override
  State<DetalleLoteScreen> createState() => _DetalleLoteScreenState();
}

class _DetalleLoteScreenState extends State<DetalleLoteScreen> {
  RecordModel? _loteEnVivo;
  List<RecordModel>? _eventosEnVivo;
  bool _cancelando = false;
  String? _mensajeError;

  @override
  void initState() {
    super.initState();
    if (widget.enLinea) {
      _refrescarDetalleEnVivo();
    }
    // Si cambia cualquier etapa en el servidor mientras el productor mira este
    // detalle, se recarga tanto este detalle como la lista principal sin refrescar.
    widget.pbService.iniciarSuscripcionesTiempoReal(() async {
      await _refrescarDetalleEnVivo();
      await widget.onCambioRealizado();
    });
  }

  Future<void> _refrescarDetalleEnVivo() async {
    try {
      final (loteFresco, eventosFrescos) =
          await widget.pbService.obtenerDetalleLoteEnVivo(widget.loteId);
      if (!mounted) return;
      setState(() {
        _loteEnVivo = loteFresco;
        _eventosEnVivo = eventosFrescos;
      });
    } catch (_) {
      // Si se pierde la red, se conserva el último dato en memoria/caché
    }
  }

  Future<void> _confirmarCancelacion(RecordModel lote) async {
    final confirmar = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Cancelar anuncio'),
        content: Text(
          '¿Estás seguro de cancelar el anuncio del lote ${lote.getStringValue('codigo')}? Esta acción es definitiva.',
        ),
        actions: [
          OutlinedButton(
            onPressed: () => Navigator.of(ctx).pop(false),
            child: const Text('No, conservar'),
          ),
          ElevatedButton(
            style: ElevatedButton.styleFrom(
              backgroundColor: AppTheme.accentRose,
              foregroundColor: Colors.white,
            ),
            onPressed: () => Navigator.of(ctx).pop(true),
            child: const Text('Sí, cancelar lote'),
          ),
        ],
      ),
    );

    if (confirmar != true) return;

    setState(() {
      _cancelando = true;
      _mensajeError = null;
    });

    try {
      await widget.pbService.cancelarAnuncioLote(lote.id);
      await _refrescarDetalleEnVivo();
      await widget.onCambioRealizado();
      if (!mounted) return;
      setState(() => _cancelando = false);
    } catch (err) {
      if (!mounted) return;
      setState(() {
        _cancelando = false;
        _mensajeError = PbService.formatearError(err);
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final lote = _loteEnVivo ?? widget.obtenerLoteActual();
    final producto = widget.obtenerProducto();
    final eventos = List<RecordModel>.from(
      _eventosEnVivo ?? widget.obtenerEventos(),
    )..sort(
        (a, b) => a
            .getStringValue('fecha')
            .compareTo(b.getStringValue('fecha')),
      );

    final estado = lote.getStringValue('estado');
    final pesoBruto = lote.getDoubleValue('pesoBruto');
    final pesoRecipiente = lote.getDoubleValue('pesoRecipiente');
    final pesoNeto = CalculosCentro.calcularPesoNeto(lote);
    final valor = CalculosCentro.calcularValorLote(lote);
    final calidad = lote.getStringValue('calidad');
    final fotos = lote.getListValue<String>('fotos');

    final mapaProd = producto != null
        ? <String, RecordModel>{producto.id: producto}
        : <String, RecordModel>{};
    final vencimientoISO =
        CalculosCentro.calcularVencimientoISO(lote, mapaProd);

    final colorSec = Theme.of(context).brightness == Brightness.dark
        ? AppTheme.darkTextSecondary
        : AppTheme.lightTextSecondary;

    return Scaffold(
      appBar: AppBar(
        title: Text('Detalle ${lote.getStringValue('codigo')}'),
      ),
      body: ListView(
        padding: const EdgeInsets.all(10),
        children: [
          // Encabezado compacto con etapa y producto
          PanelMate(
            padding: const EdgeInsets.all(11),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Row(
                  children: [
                    Expanded(
                      child: Text(
                        producto?.getStringValue('nombre') ?? 'Producto',
                        style: const TextStyle(
                          fontSize: 16,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                    ),
                    EtapaBadge(estado: estado),
                  ],
                ),
                const SizedBox(height: 6),
                Text(
                  'Código: ${lote.getStringValue('codigo')} · Entrega prevista: ${CalculosCentro.formatearFecha(lote.getStringValue('fechaPrevista'))}',
                  style: TextStyle(fontSize: 12, color: colorSec),
                ),
                if (vencimientoISO.isNotEmpty) ...[
                  const SizedBox(height: 3),
                  Text(
                    'Recepción: ${CalculosCentro.formatearFecha(lote.getStringValue('fechaRecepcion'))} · Vencimiento calculado: ${CalculosCentro.formatearFecha(vencimientoISO)}',
                    style: TextStyle(fontSize: 12, color: colorSec),
                  ),
                ],
              ],
            ),
          ),

          // Si fue rechazado, mostrar motivo destacado
          if (estado == 'rechazado') ...[
            const SizedBox(height: 8),
            PanelMate(
              padding: const EdgeInsets.all(10),
              backgroundColor: Theme.of(context).brightness == Brightness.dark
                  ? const Color(0xFF3B282C)
                  : const Color(0xFFF1E2E5),
              borderColor: AppTheme.accentRose,
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Text(
                    'Motivo de rechazo (lote no acreditable)',
                    style: TextStyle(
                      fontSize: 12.5,
                      fontWeight: FontWeight.w700,
                      color: AppTheme.accentRose,
                    ),
                  ),
                  const SizedBox(height: 4),
                  Text(
                    lote.getStringValue('motivoRechazo'),
                    style: const TextStyle(fontSize: 13),
                  ),
                ],
              ),
            ),
          ],

          const SizedBox(height: 8),

          // Pesaje y liquidación calculada
          PanelMate(
            padding: const EdgeInsets.all(11),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                const Text(
                  'Pesaje y Liquidación',
                  style: TextStyle(fontSize: 13.5, fontWeight: FontWeight.w700),
                ),
                const SizedBox(height: 8),
                _FilaDato(
                  etiqueta: 'Cantidad estimada anunciada',
                  valor: CalculosCentro.formatearKilos(
                    lote.getDoubleValue('cantidadEstimada'),
                  ),
                ),
                if (pesoBruto > 0) ...[
                  _FilaDato(
                    etiqueta: 'Peso bruto en recepción',
                    valor: CalculosCentro.formatearKilos(pesoBruto),
                  ),
                  _FilaDato(
                    etiqueta: 'Peso del recipiente (tara)',
                    valor: CalculosCentro.formatearKilos(pesoRecipiente),
                  ),
                  _FilaDato(
                    etiqueta: 'Peso neto calculado',
                    valor: CalculosCentro.formatearKilos(pesoNeto),
                    destacar: true,
                  ),
                ],
                if (estado == 'aceptado') ...[
                  const Divider(height: 14),
                  _FilaDato(
                    etiqueta: 'Calidad asignada',
                    valor:
                        'Calidad $calidad (${(CalculosCentro.factorCalidad(calidad) * 100).round()}%)',
                  ),
                  _FilaDato(
                    etiqueta: 'Precio por kilo congelado',
                    valor:
                        '${CalculosCentro.formatearMoneda(lote.getDoubleValue('precioKilo'))} / kg',
                  ),
                  _FilaDato(
                    etiqueta: 'Valor acreditado calculado',
                    valor: CalculosCentro.formatearMoneda(valor),
                    destacar: true,
                  ),
                ],
              ],
            ),
          ),

          // Fotografías adjuntas
          if (fotos.isNotEmpty) ...[
            const SizedBox(height: 8),
            PanelMate(
              padding: const EdgeInsets.all(10),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    'Fotografías adjuntas (${fotos.length})',
                    style: const TextStyle(
                      fontSize: 13.5,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                  const SizedBox(height: 8),
                  SizedBox(
                    height: 86,
                    child: ListView.separated(
                      scrollDirection: Axis.horizontal,
                      itemCount: fotos.length,
                      separatorBuilder: (_, __) => const SizedBox(width: 8),
                      itemBuilder: (context, idx) {
                        final url = widget.pbService
                            .obtenerUrlFoto(lote, fotos[idx]);
                        return ClipRRect(
                          borderRadius: BorderRadius.circular(6),
                          child: Image.network(
                            url,
                            width: 112,
                            height: 86,
                            fit: BoxFit.cover,
                            errorBuilder: (_, __, ___) => Container(
                              width: 112,
                              height: 86,
                              color: AppTheme.lightMuted,
                              alignment: Alignment.center,
                              padding: const EdgeInsets.all(6),
                              child: const Text(
                                'Imagen no disponible sin red',
                                textAlign: TextAlign.center,
                                style: TextStyle(fontSize: 10.5),
                              ),
                            ),
                          ),
                        );
                      },
                    ),
                  ),
                ],
              ),
            ),
          ],

          const SizedBox(height: 8),

          // Línea de tiempo de eventos escrita por el servidor
          PanelMate(
            padding: const EdgeInsets.all(11),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text(
                  'Línea de Tiempo de Etapas',
                  style: TextStyle(fontSize: 13.5, fontWeight: FontWeight.w700),
                ),
                const SizedBox(height: 8),
                if (eventos.isEmpty)
                  Text(
                    'Sin eventos registrados.',
                    style: TextStyle(fontSize: 12.5, color: colorSec),
                  )
                else
                  ...List.generate(eventos.length, (i) {
                    final ev = eventos[i];
                    final de = ev.getStringValue('de');
                    final a = ev.getStringValue('a');
                    final esUltimo = i == eventos.length - 1;

                    return IntrinsicHeight(
                      child: Row(
                        crossAxisAlignment: CrossAxisAlignment.stretch,
                        children: [
                          Column(
                            children: [
                              Container(
                                width: 10,
                                height: 10,
                                margin: const EdgeInsets.only(top: 4),
                                decoration: BoxDecoration(
                                  shape: BoxShape.circle,
                                  color: esUltimo
                                      ? AppTheme.accentSage
                                      : AppTheme.accentAmber,
                                ),
                              ),
                              if (!esUltimo)
                                Expanded(
                                  child: Container(
                                    width: 1.5,
                                    color: AppTheme.lightBorder,
                                  ),
                                ),
                            ],
                          ),
                          const SizedBox(width: 10),
                          Expanded(
                            child: Padding(
                              padding: EdgeInsets.only(
                                bottom: esUltimo ? 2 : 10,
                              ),
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(
                                    de.isEmpty
                                        ? 'Anuncio registrado (${EtapaBadge.textoEtapa(a)})'
                                        : '${EtapaBadge.textoEtapa(de)} → ${EtapaBadge.textoEtapa(a)}',
                                    style: const TextStyle(
                                      fontSize: 13,
                                      fontWeight: FontWeight.w600,
                                    ),
                                  ),
                                  Text(
                                    CalculosCentro.formatearFecha(
                                      ev.getStringValue('fecha'),
                                      conHora: true,
                                    ),
                                    style: TextStyle(
                                      fontSize: 11.5,
                                      color: colorSec,
                                    ),
                                  ),
                                ],
                              ),
                            ),
                          ),
                        ],
                      ),
                    );
                  }),
              ],
            ),
          ),

          if (_mensajeError != null) ...[
            const SizedBox(height: 8),
            PanelMate(
              padding: const EdgeInsets.all(9),
              borderColor: AppTheme.accentRose,
              child: Text(
                _mensajeError!,
                style: const TextStyle(
                  fontSize: 12.5,
                  color: AppTheme.accentRose,
                ),
              ),
            ),
          ],

          // Acción de cancelar anuncio (únicamente mientras esté en 'anunciado')
          if (estado == 'anunciado') ...[
            const SizedBox(height: 10),
            OutlinedButton.icon(
              style: OutlinedButton.styleFrom(
                foregroundColor: AppTheme.accentRose,
                side: const BorderSide(color: AppTheme.accentRose),
              ),
              onPressed: (widget.enLinea && !_cancelando)
                  ? () => _confirmarCancelacion(lote)
                  : null,
              icon: const Icon(Icons.cancel_outlined, size: 18),
              label: Text(
                !widget.enLinea
                    ? 'Cancelar anuncio (requiere conexión)'
                    : _cancelando
                        ? 'Cancelando anuncio...'
                        : 'Cancelar anuncio de entrega',
              ),
            ),
          ],
        ],
      ),
    );
  }
}

class _FilaDato extends StatelessWidget {
  final String etiqueta;
  final String valor;
  final bool destacar;

  const _FilaDato({
    required this.etiqueta,
    required this.valor,
    this.destacar = false,
  });

  @override
  Widget build(BuildContext context) {
    final colorSec = Theme.of(context).brightness == Brightness.dark
        ? AppTheme.darkTextSecondary
        : AppTheme.lightTextSecondary;

    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 3),
      child: Row(
        children: [
          Expanded(
            child: Text(
              etiqueta,
              style: TextStyle(fontSize: 12.5, color: colorSec),
            ),
          ),
          Text(
            valor,
            style: TextStyle(
              fontSize: destacar ? 13.5 : 12.5,
              fontWeight: destacar ? FontWeight.w700 : FontWeight.w600,
            ),
          ),
        ],
      ),
    );
  }
}
