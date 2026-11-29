import 'package:flutter/material.dart';
import 'package:pocketbase/pocketbase.dart';
import '../services/pb_service.dart';
import '../theme/app_theme.dart';
import '../utils/calculos.dart';
import 'detalle_lote_screen.dart';

/// ============================================================================
/// PESTAÑA 1: LISTA COMPACTA Y FILTRABLE DE LOTES DEL PRODUCTOR
/// Archivo: mobile\lib\screens\mis_lotes_tab.dart
/// ============================================================================
///
/// Diseño móvil optimizado:
/// - Barra superior compacta con botón "Anunciar entrega" (deshabilitado sin red)
///   y chips horizontales para filtrar por etapa.
/// - ListView.builder eficiente con padding de 8-10 px y Expanded/Flexible.
class MisLotesTab extends StatefulWidget {
  final PbService pbService;
  final List<RecordModel> lotes;
  final Map<String, RecordModel> mapaProductos;
  final Map<String, List<RecordModel>> eventosPorLote;
  final bool enLinea;
  final VoidCallback onAnunciarEntrega;
  final Future<void> Function() onCambioRealizado;

  const MisLotesTab({
    super.key,
    required this.pbService,
    required this.lotes,
    required this.mapaProductos,
    required this.eventosPorLote,
    required this.enLinea,
    required this.onAnunciarEntrega,
    required this.onCambioRealizado,
  });

  @override
  State<MisLotesTab> createState() => _MisLotesTabState();
}

class _MisLotesTabState extends State<MisLotesTab> {
  String _etapaFiltro = 'todos';

  static const List<MapEntry<String, String>> _filtros = [
    MapEntry('todos', 'Todos'),
    MapEntry('anunciado', 'Anunciado'),
    MapEntry('recibido', 'Recibido'),
    MapEntry('en_control', 'En control'),
    MapEntry('aceptado', 'Aceptado'),
    MapEntry('rechazado', 'Rechazado'),
    MapEntry('cancelado', 'Cancelado'),
  ];

  @override
  Widget build(BuildContext context) {
    final lotesFiltrados = _etapaFiltro == 'todos'
        ? widget.lotes
        : widget.lotes
            .where((l) => l.getStringValue('estado') == _etapaFiltro)
            .toList();

    final colorSec = Theme.of(context).brightness == Brightness.dark
        ? AppTheme.darkTextSecondary
        : AppTheme.lightTextSecondary;

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        // Barra compacta: acción de anunciar + filtro horizontal de etapas
        Container(
          padding: const EdgeInsets.fromLTRB(10, 8, 10, 6),
          child: Row(
            children: [
              Expanded(
                child: Text(
                  'Mis entregas (${lotesFiltrados.length}/${widget.lotes.length})',
                  style: const TextStyle(
                    fontSize: 13.5,
                    fontWeight: FontWeight.w700,
                  ),
                ),
              ),
              ElevatedButton.icon(
                onPressed: widget.enLinea ? widget.onAnunciarEntrega : null,
                style: ElevatedButton.styleFrom(
                  padding: const EdgeInsets.symmetric(
                    horizontal: 11,
                    vertical: 7,
                  ),
                  minimumSize: Size.zero,
                  tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                ),
                icon: const Icon(Icons.add, size: 16),
                label: Text(
                  widget.enLinea ? 'Anunciar entrega' : 'Sin conexión',
                  style: const TextStyle(fontSize: 12.5),
                ),
              ),
            ],
          ),
        ),

        SizedBox(
          height: 34,
          child: ListView.separated(
            scrollDirection: Axis.horizontal,
            padding: const EdgeInsets.symmetric(horizontal: 10),
            itemCount: _filtros.length,
            separatorBuilder: (_, __) => const SizedBox(width: 6),
            itemBuilder: (context, index) {
              final item = _filtros[index];
              final activo = _etapaFiltro == item.key;
              return ChoiceChip(
                label: Text(item.value, style: const TextStyle(fontSize: 11.5)),
                selected: activo,
                visualDensity: VisualDensity.compact,
                materialTapTargetSize: MaterialTapTargetSize.shrinkWrap,
                onSelected: (_) => setState(() => _etapaFiltro = item.key),
              );
            },
          ),
        ),

        const SizedBox(height: 6),

        // Lista densa y eficiente con ListView.builder
        Expanded(
          child: lotesFiltrados.isEmpty
              ? Center(
                  child: Padding(
                    padding: const EdgeInsets.all(16),
                    child: Text(
                      widget.lotes.isEmpty
                          ? 'Aún no tienes lotes registrados en el centro.'
                          : 'No tienes lotes en la etapa seleccionada.',
                      style: TextStyle(fontSize: 13, color: colorSec),
                      textAlign: TextAlign.center,
                    ),
                  ),
                )
              : ListView.builder(
                  padding: const EdgeInsets.fromLTRB(10, 2, 10, 10),
                  itemCount: lotesFiltrados.length,
                  itemBuilder: (context, index) {
                    final lote = lotesFiltrados[index];
                    final prod =
                        widget.mapaProductos[lote.getStringValue('producto')];
                    final estado = lote.getStringValue('estado');
                    final pesoNeto = CalculosCentro.calcularPesoNeto(lote);
                    final valor = CalculosCentro.calcularValorLote(lote);

                    return Padding(
                      padding: const EdgeInsets.only(bottom: 7),
                      child: InkWell(
                        borderRadius: BorderRadius.circular(7),
                        onTap: () async {
                          await Navigator.of(context).push(
                            MaterialPageRoute(
                              builder: (_) => DetalleLoteScreen(
                                pbService: widget.pbService,
                                loteId: lote.id,
                                obtenerLoteActual: () => widget.lotes.firstWhere(
                                  (x) => x.id == lote.id,
                                  orElse: () => lote,
                                ),
                                obtenerProducto: () => widget.mapaProductos[
                                    lote.getStringValue('producto')],
                                obtenerEventos: () =>
                                    widget.eventosPorLote[lote.id] ??
                                    const <RecordModel>[],
                                enLinea: widget.enLinea,
                                onCambioRealizado: widget.onCambioRealizado,
                              ),
                            ),
                          );
                        },
                        child: PanelMate(
                          padding: const EdgeInsets.symmetric(
                            horizontal: 10,
                            vertical: 9,
                          ),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.stretch,
                            children: [
                              Row(
                                children: [
                                  Expanded(
                                    child: Text(
                                      '${lote.getStringValue('codigo')} · ${prod?.getStringValue('nombre') ?? 'Producto'}',
                                      style: const TextStyle(
                                        fontSize: 13.5,
                                        fontWeight: FontWeight.w700,
                                      ),
                                      overflow: TextOverflow.ellipsis,
                                    ),
                                  ),
                                  const SizedBox(width: 6),
                                  EtapaBadge(estado: estado),
                                ],
                              ),
                              const SizedBox(height: 5),
                              Row(
                                children: [
                                  Expanded(
                                    child: Text(
                                      pesoNeto > 0
                                          ? 'Peso neto: ${CalculosCentro.formatearKilos(pesoNeto)}'
                                          : 'Estimado: ${CalculosCentro.formatearKilos(lote.getDoubleValue('cantidadEstimada'))}',
                                      style: TextStyle(
                                        fontSize: 12,
                                        color: colorSec,
                                      ),
                                    ),
                                  ),
                                  if (estado == 'aceptado')
                                    Text(
                                      'Cal. ${lote.getStringValue('calidad')} · ${CalculosCentro.formatearMoneda(valor)}',
                                      style: const TextStyle(
                                        fontSize: 12.5,
                                        fontWeight: FontWeight.w700,
                                      ),
                                    )
                                  else
                                    Text(
                                      'Prev.: ${CalculosCentro.formatearFecha(lote.getStringValue('fechaPrevista'))}',
                                      style: TextStyle(
                                        fontSize: 11.5,
                                        color: colorSec,
                                      ),
                                    ),
                                ],
                              ),
                              if (estado == 'rechazado' &&
                                  lote
                                      .getStringValue('motivoRechazo')
                                      .isNotEmpty) ...[
                                const SizedBox(height: 4),
                                Text(
                                  'Motivo: ${lote.getStringValue('motivoRechazo')}',
                                  maxLines: 1,
                                  overflow: TextOverflow.ellipsis,
                                  style: const TextStyle(
                                    fontSize: 11.5,
                                    color: AppTheme.accentRose,
                                  ),
                                ),
                              ],
                            ],
                          ),
                        ),
                      ),
                    );
                  },
                ),
        ),
      ],
    );
  }
}
