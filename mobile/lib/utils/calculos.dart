import 'package:pocketbase/pocketbase.dart';

/// ============================================================================
/// REGLAS Y CÁLCULOS PUROS DEL CENTRO — AGROACOPIO MOBILE
/// Archivo: mobile\lib\utils\calculos.dart
/// ============================================================================
///
/// EXPLICACIÓN PARA PROGRAMADORES JAVA:
/// - Clase utilitaria con métodos estáticos ("static double ...") equivalente a
///   una clase de cálculos financieros en Java.
/// - Ninguno de estos campos (peso neto, valor, vencimiento ni saldo) se guarda
///   en PocketBase; siempre se calcula con las mismas reglas del servidor.
class CalculosCentro {
  /// Redondea a 2 cifras decimales exactas.
  static double redondear2(num valor) {
    return ((valor.toDouble() + 1e-12) * 100).roundToDouble() / 100.0;
  }

  /// Factor de pago sobre el precio del producto según calidad:
  ///   A = 100 % (1.0), B = 70 % (0.7), C = 40 % (0.4).
  static double factorCalidad(String calidad) {
    switch (calidad) {
      case 'A':
        return 1.0;
      case 'B':
        return 0.7;
      case 'C':
        return 0.4;
      default:
        return 0.0;
    }
  }

  /// Peso neto = peso bruto − peso del recipiente.
  static double calcularPesoNeto(RecordModel lote) {
    final bruto = lote.getDoubleValue('pesoBruto');
    final recipiente = lote.getDoubleValue('pesoRecipiente');
    if (bruto <= 0) return 0.0;
    return redondear2(bruto - recipiente);
  }

  /// Valor acreditado de un lote aceptado = peso neto × precioKilo × factorCalidad.
  static double calcularValorLote(RecordModel lote) {
    if (lote.getStringValue('estado') != 'aceptado') return 0.0;
    final neto = calcularPesoNeto(lote);
    final precio = lote.getDoubleValue('precioKilo');
    final factor = factorCalidad(lote.getStringValue('calidad'));
    if (neto <= 0 || precio <= 0 || factor <= 0) return 0.0;
    return redondear2(neto * precio * factor);
  }

  /// Vencimiento = fechaRecepcion + vidaUtilDias del producto.
  static String calcularVencimientoISO(
    RecordModel lote,
    Map<String, RecordModel> mapaProductos,
  ) {
    final recepcion = extraerFechaISO(lote.getStringValue('fechaRecepcion'));
    if (recepcion.isEmpty) return '';
    final prod = mapaProductos[lote.getStringValue('producto')];
    if (prod == null) return '';
    final dias = prod.getIntValue('vidaUtilDias');
    final partes = recepcion.split('-');
    if (partes.length != 3) return '';
    final base = DateTime.utc(
      int.parse(partes[0]),
      int.parse(partes[1]),
      int.parse(partes[2]),
    ).add(Duration(days: dias));
    return _formatearDateUTC(base);
  }

  /// Calcula el estado de cuenta del productor:
  ///   acreditado = suma del valor de sus lotes aceptados
  ///   pagado     = suma de sus pagos
  ///   saldo      = acreditado - pagado
  static CuentaProductorResumen calcularCuenta(
    List<RecordModel> lotes,
    List<RecordModel> pagos,
  ) {
    double acreditado = 0.0;
    for (final lote in lotes) {
      if (lote.getStringValue('estado') == 'aceptado') {
        acreditado += calcularValorLote(lote);
      }
    }
    acreditado = redondear2(acreditado);

    double pagado = 0.0;
    for (final pago in pagos) {
      pagado += pago.getDoubleValue('monto');
    }
    pagado = redondear2(pagado);

    final saldo = redondear2(acreditado - pagado);
    return CuentaProductorResumen(
      acreditado: acreditado,
      pagado: pagado,
      saldo: saldo,
    );
  }

  /// Fecha local actual en formato "YYYY-MM-DD".
  static String obtenerHoyISO() {
    final ahora = DateTime.now();
    final y = ahora.year.toString().padLeft(4, '0');
    final m = ahora.month.toString().padLeft(2, '0');
    final d = ahora.day.toString().padLeft(2, '0');
    return '$y-$m-$d';
  }

  /// Extrae "YYYY-MM-DD" de una fecha PocketBase.
  static String extraerFechaISO(String valor) {
    final limpio = valor.trim();
    if (limpio.length < 10) return '';
    return limpio.substring(0, 10);
  }

  /// Formatea como "DD/MM/YYYY" o "DD/MM/YYYY HH:mm".
  static String formatearFecha(String valor, {bool conHora = false}) {
    final iso = extraerFechaISO(valor);
    if (iso.isEmpty) return '—';
    final partes = iso.split('-');
    if (partes.length != 3) return valor;
    final base = '${partes[2]}/${partes[1]}/${partes[0]}';
    if (!conHora) return base;

    final normalizado = valor.trim().replaceFirst(' ', 'T');
    final dt = DateTime.tryParse(normalizado)?.toLocal();
    if (dt == null) return base;
    final hh = dt.hour.toString().padLeft(2, '0');
    final mm = dt.minute.toString().padLeft(2, '0');
    return '$base $hh:$mm';
  }

  static String formatearMoneda(num valor) {
    return '\$ ${redondear2(valor).toStringAsFixed(2)}';
  }

  static String formatearKilos(num kg) {
    final r = redondear2(kg);
    if (r == r.roundToDouble()) {
      return '${r.toInt()} kg';
    }
    return '${r.toStringAsFixed(2)} kg';
  }

  static String _formatearDateUTC(DateTime dt) {
    final y = dt.year.toString().padLeft(4, '0');
    final m = dt.month.toString().padLeft(2, '0');
    final d = dt.day.toString().padLeft(2, '0');
    return '$y-$m-$d';
  }
}

/// DTO inmutable (equivalente a un Java record) para el resumen de cuenta.
class CuentaProductorResumen {
  final double acreditado;
  final double pagado;
  final double saldo;

  const CuentaProductorResumen({
    required this.acreditado,
    required this.pagado,
    required this.saldo,
  });
}
