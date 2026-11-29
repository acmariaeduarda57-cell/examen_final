import 'package:flutter/material.dart';
import 'package:pocketbase/pocketbase.dart';
import '../theme/app_theme.dart';
import '../utils/calculos.dart';

/// ============================================================================
/// PESTAÑA 3: PRECIOS VIGENTES Y FACTORES POR CALIDAD
/// Archivo: mobile\lib\screens\precios_tab.dart
/// ============================================================================
///
/// Cumple la Sección 9:
/// - Muestra los precios vigentes por kilo del catálogo del centro.
/// - Muestra explícitamente el factor de pago de cada calidad:
///     Calidad A = 100 %, Calidad B = 70 %, Calidad C = 40 %
///   y la tarifa efectiva resultante por kilo para cada producto.
class PreciosTab extends StatelessWidget {
  final List<RecordModel> productos;

  const PreciosTab({super.key, required this.productos});

  @override
  Widget build(BuildContext context) {
    final colorSec = Theme.of(context).brightness == Brightness.dark
        ? AppTheme.darkTextSecondary
        : AppTheme.lightTextSecondary;

    return ListView(
      padding: const EdgeInsets.all(10),
      children: [
        PanelMate(
          padding: const EdgeInsets.all(10),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Text(
                'Factores de Pago según Clasificación de Calidad',
                style: TextStyle(fontSize: 13.5, fontWeight: FontWeight.w700),
              ),
              const SizedBox(height: 6),
              Row(
                children: const [
                  Expanded(
                    child: _FactorChip(calidad: 'A', porcentaje: '100 %'),
                  ),
                  SizedBox(width: 6),
                  Expanded(
                    child: _FactorChip(calidad: 'B', porcentaje: '70 %'),
                  ),
                  SizedBox(width: 6),
                  Expanded(
                    child: _FactorChip(calidad: 'C', porcentaje: '40 %'),
                  ),
                ],
              ),
              const SizedBox(height: 6),
              Text(
                'El precio vigente se congela en tu lote en el momento en que es aceptado.',
                style: TextStyle(fontSize: 11.5, color: colorSec),
              ),
            ],
          ),
        ),
        const SizedBox(height: 8),
        const Text(
          'Catálogo Vigente de Productos',
          style: TextStyle(fontSize: 13.5, fontWeight: FontWeight.w700),
        ),
        const SizedBox(height: 6),
        ...productos.map((prod) {
          final base = prod.getDoubleValue('precioKilo');
          final vida = prod.getIntValue('vidaUtilDias');

          return Padding(
            padding: const EdgeInsets.only(bottom: 7),
            child: PanelMate(
              padding: const EdgeInsets.all(10),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Row(
                    children: [
                      Expanded(
                        child: Text(
                          prod.getStringValue('nombre'),
                          style: const TextStyle(
                            fontSize: 14,
                            fontWeight: FontWeight.w700,
                          ),
                        ),
                      ),
                      Text(
                        '${CalculosCentro.formatearMoneda(base)} / kg',
                        style: const TextStyle(
                          fontSize: 13.5,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 3),
                  Text(
                    'Vida útil de referencia en almacén: $vida días',
                    style: TextStyle(fontSize: 11.5, color: colorSec),
                  ),
                  const SizedBox(height: 6),
                  Row(
                    children: [
                      Expanded(
                        child: Text(
                          'A (100%): ${CalculosCentro.formatearMoneda(base)}',
                          style: const TextStyle(fontSize: 11.5),
                        ),
                      ),
                      Expanded(
                        child: Text(
                          'B (70%): ${CalculosCentro.formatearMoneda(base * 0.7)}',
                          style: const TextStyle(fontSize: 11.5),
                        ),
                      ),
                      Expanded(
                        child: Text(
                          'C (40%): ${CalculosCentro.formatearMoneda(base * 0.4)}',
                          style: const TextStyle(fontSize: 11.5),
                        ),
                      ),
                    ],
                  ),
                ],
              ),
            ),
          );
        }),
      ],
    );
  }
}

class _FactorChip extends StatelessWidget {
  final String calidad;
  final String porcentaje;

  const _FactorChip({required this.calidad, required this.porcentaje});

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(vertical: 6, horizontal: 6),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(6),
        border: Border.all(
          color: Theme.of(context).brightness == Brightness.dark
              ? AppTheme.darkBorder
              : AppTheme.lightBorder,
        ),
      ),
      child: Column(
        children: [
          Text(
            'Calidad $calidad',
            style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w700),
          ),
          Text(
            porcentaje,
            style: const TextStyle(fontSize: 12.5, fontWeight: FontWeight.w600),
          ),
        ],
      ),
    );
  }
}
