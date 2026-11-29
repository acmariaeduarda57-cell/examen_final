import 'package:flutter/material.dart';
import 'package:pocketbase/pocketbase.dart';
import '../theme/app_theme.dart';
import '../utils/calculos.dart';

/// ============================================================================
/// PESTAÑA 2: CUENTA DEL PRODUCTOR E HISTORIAL DE PAGOS
/// Archivo: mobile\lib\screens\mi_cuenta_tab.dart
/// ============================================================================
///
/// Usa CustomScrollView + SliverList para máxima eficiencia en pantallas chicas:
/// - Muestra acreditado, pagado y saldo pendiente (todo calculado, no guardado).
/// - Muestra el historial de pagos recibidos con sus fechas y montos.
class MiCuentaTab extends StatelessWidget {
  final List<RecordModel> lotes;
  final List<RecordModel> pagos;
  final Map<String, RecordModel> mapaProductos;

  const MiCuentaTab({
    super.key,
    required this.lotes,
    required this.pagos,
    required this.mapaProductos,
  });

  @override
  Widget build(BuildContext context) {
    final cuenta = CalculosCentro.calcularCuenta(lotes, pagos);
    final lotesAceptados = lotes
        .where((l) => l.getStringValue('estado') == 'aceptado')
        .toList();

    final colorSec = Theme.of(context).brightness == Brightness.dark
        ? AppTheme.darkTextSecondary
        : AppTheme.lightTextSecondary;

    return CustomScrollView(
      slivers: [
        SliverPadding(
          padding: const EdgeInsets.fromLTRB(10, 10, 10, 6),
          sliver: SliverToBoxAdapter(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                // Resumen compacto en 3 tarjetas horizontales con Expanded
                Row(
                  children: [
                    Expanded(
                      child: _ResumenCifra(
                        titulo: 'Acreditado',
                        monto: CalculosCentro.formatearMoneda(cuenta.acreditado),
                      ),
                    ),
                    const SizedBox(width: 6),
                    Expanded(
                      child: _ResumenCifra(
                        titulo: 'Pagado',
                        monto: CalculosCentro.formatearMoneda(cuenta.pagado),
                      ),
                    ),
                    const SizedBox(width: 6),
                    Expanded(
                      child: _ResumenCifra(
                        titulo: 'Saldo',
                        monto: CalculosCentro.formatearMoneda(cuenta.saldo),
                        resaltar: cuenta.saldo > 0,
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 12),
                Text(
                  'Historial de Pagos Recibidos (${pagos.length})',
                  style: const TextStyle(
                    fontSize: 13.5,
                    fontWeight: FontWeight.w700,
                  ),
                ),
                const SizedBox(height: 4),
                if (pagos.isEmpty)
                  PanelMate(
                    padding: const EdgeInsets.all(10),
                    child: Text(
                      'Aún no se registran pagos emitidos a tu cuenta.',
                      style: TextStyle(fontSize: 12.5, color: colorSec),
                    ),
                  ),
              ],
            ),
          ),
        ),

        if (pagos.isNotEmpty)
          SliverPadding(
            padding: const EdgeInsets.symmetric(horizontal: 10),
            sliver: SliverList(
              delegate: SliverChildBuilderDelegate(
                (context, index) {
                  final pago = pagos[index];
                  return Padding(
                    padding: const EdgeInsets.only(bottom: 6),
                    child: PanelMate(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 10,
                        vertical: 8,
                      ),
                      child: Row(
                        children: [
                          const Icon(
                            Icons.payments_outlined,
                            size: 18,
                            color: AppTheme.accentSage,
                          ),
                          const SizedBox(width: 8),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                const Text(
                                  'Pago liquidado por el centro',
                                  style: TextStyle(
                                    fontSize: 12.5,
                                    fontWeight: FontWeight.w600,
                                  ),
                                ),
                                Text(
                                  CalculosCentro.formatearFecha(
                                    pago.getStringValue('fecha'),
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
                          Text(
                            CalculosCentro.formatearMoneda(
                              pago.getDoubleValue('monto'),
                            ),
                            style: const TextStyle(
                              fontSize: 13.5,
                              fontWeight: FontWeight.w700,
                            ),
                          ),
                        ],
                      ),
                    ),
                  );
                },
                childCount: pagos.length,
              ),
            ),
          ),

        SliverPadding(
          padding: const EdgeInsets.fromLTRB(10, 10, 10, 10),
          sliver: SliverToBoxAdapter(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Text(
                  'Lotes Aceptados que Acreditan Saldo (${lotesAceptados.length})',
                  style: const TextStyle(
                    fontSize: 13.5,
                    fontWeight: FontWeight.w700,
                  ),
                ),
                const SizedBox(height: 6),
                if (lotesAceptados.isEmpty)
                  PanelMate(
                    padding: const EdgeInsets.all(10),
                    child: Text(
                      'Todavía no tienes lotes aceptados.',
                      style: TextStyle(fontSize: 12.5, color: colorSec),
                    ),
                  )
                else
                  ...lotesAceptados.map((l) {
                    final prod = mapaProductos[l.getStringValue('producto')];
                    final neto = CalculosCentro.calcularPesoNeto(l);
                    final valor = CalculosCentro.calcularValorLote(l);
                    final cal = l.getStringValue('calidad');

                    return Padding(
                      padding: const EdgeInsets.only(bottom: 6),
                      child: PanelMate(
                        padding: const EdgeInsets.symmetric(
                          horizontal: 10,
                          vertical: 8,
                        ),
                        child: Row(
                          children: [
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(
                                    '${l.getStringValue('codigo')} · ${prod?.getStringValue('nombre') ?? ''}',
                                    style: const TextStyle(
                                      fontSize: 12.5,
                                      fontWeight: FontWeight.w700,
                                    ),
                                  ),
                                  Text(
                                    '${CalculosCentro.formatearKilos(neto)} × ${CalculosCentro.formatearMoneda(l.getDoubleValue('precioKilo'))} × Cal. $cal',
                                    style: TextStyle(
                                      fontSize: 11.5,
                                      color: colorSec,
                                    ),
                                  ),
                                ],
                              ),
                            ),
                            Text(
                              CalculosCentro.formatearMoneda(valor),
                              style: const TextStyle(
                                fontSize: 13,
                                fontWeight: FontWeight.w700,
                              ),
                            ),
                          ],
                        ),
                      ),
                    );
                  }),
              ],
            ),
          ),
        ),
      ],
    );
  }
}

class _ResumenCifra extends StatelessWidget {
  final String titulo;
  final String monto;
  final bool resaltar;

  const _ResumenCifra({
    required this.titulo,
    required this.monto,
    this.resaltar = false,
  });

  @override
  Widget build(BuildContext context) {
    final colorSec = Theme.of(context).brightness == Brightness.dark
        ? AppTheme.darkTextSecondary
        : AppTheme.lightTextSecondary;

    return PanelMate(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 9),
      borderColor: resaltar ? AppTheme.accentAmber : null,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            titulo,
            style: TextStyle(
              fontSize: 11,
              fontWeight: FontWeight.w600,
              color: colorSec,
            ),
          ),
          const SizedBox(height: 3),
          FittedBox(
            fit: BoxFit.scaleDown,
            alignment: Alignment.centerLeft,
            child: Text(
              monto,
              style: const TextStyle(
                fontSize: 14.5,
                fontWeight: FontWeight.w700,
              ),
            ),
          ),
        ],
      ),
    );
  }
}
