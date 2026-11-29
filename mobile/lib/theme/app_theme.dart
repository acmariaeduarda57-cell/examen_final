import 'package:flutter/material.dart';

/// ============================================================================
/// TEMA VISUAL Y PALETA NUDE / MATE / PASTEL — AGROACOPIO MOBILE
/// Archivo: mobile\lib\theme\app_theme.dart
/// ============================================================================
///
/// EXPLICACIÓN PARA PROGRAMADORES JAVA:
/// - Equivalente a una clase de constantes de diseño (LookAndFeel en Java Swing).
/// - Define dos objetos ThemeData (Modo Claro y Modo Oscuro) con tonos nude,
///   mate y pasteles suaves, tipografía limpia Roboto y densidad compacta para
///   aprovechar toda la pantalla en teléfonos Android pequeños.
class AppTheme {
  // Paleta Modo Claro (idéntica en armonía al panel web)
  static const Color lightBgMain = Color(0xFFF5F0EB);
  static const Color lightSurface = Color(0xFFFCF9F5);
  static const Color lightMuted = Color(0xFFEAE0D5);
  static const Color lightBorder = Color(0xFFD5C7B9);
  static const Color lightTextPrimary = Color(0xFF3E3A36);
  static const Color lightTextSecondary = Color(0xFF6B6259);

  // Paleta Modo Oscuro
  static const Color darkBgMain = Color(0xFF1E1C1A);
  static const Color darkSurface = Color(0xFF282522);
  static const Color darkMuted = Color(0xFF332F2B);
  static const Color darkBorder = Color(0xFF433D37);
  static const Color darkTextPrimary = Color(0xFFECE5DD);
  static const Color darkTextSecondary = Color(0xFFB7ADA2);

  // Acentos mate y pasteles sobrios
  static const Color accentAmber = Color(0xFFA68A64);
  static const Color accentAmberDark = Color(0xFFC2A47C);
  static const Color accentSage = Color(0xFF8B9D83);
  static const Color accentRose = Color(0xFFB5838D);
  static const Color accentSlate = Color(0xFF7D8CA3);

  static ThemeData construirTemaClaro() {
    const scheme = ColorScheme.light(
      primary: accentAmber,
      onPrimary: Colors.white,
      secondary: accentSage,
      onSecondary: Colors.white,
      error: accentRose,
      onError: Colors.white,
      surface: lightSurface,
      onSurface: lightTextPrimary,
      outline: lightBorder,
    );

    return ThemeData(
      useMaterial3: true,
      brightness: Brightness.light,
      colorScheme: scheme,
      scaffoldBackgroundColor: lightBgMain,
      visualDensity: VisualDensity.compact,
      fontFamily: 'Roboto',
      dividerColor: lightBorder,
      appBarTheme: const AppBarTheme(
        backgroundColor: lightSurface,
        foregroundColor: lightTextPrimary,
        elevation: 0,
        scrolledUnderElevation: 0,
        centerTitle: false,
        toolbarHeight: 48,
        titleTextStyle: TextStyle(
          color: lightTextPrimary,
          fontSize: 16,
          fontWeight: FontWeight.w700,
          fontFamily: 'Roboto',
        ),
      ),
      inputDecorationTheme: InputDecorationTheme(
        filled: true,
        fillColor: Colors.white,
        isDense: true,
        contentPadding: const EdgeInsets.symmetric(horizontal: 10, vertical: 10),
        border: OutlineInputBorder(
          borderRadius: BorderRadius.circular(6),
          borderSide: const BorderSide(color: lightBorder),
        ),
        enabledBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(6),
          borderSide: const BorderSide(color: lightBorder),
        ),
        focusedBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(6),
          borderSide: const BorderSide(color: accentAmber, width: 1.4),
        ),
      ),
      elevatedButtonTheme: ElevatedButtonThemeData(
        style: ElevatedButton.styleFrom(
          backgroundColor: accentAmber,
          foregroundColor: Colors.white,
          elevation: 0,
          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(6)),
          textStyle: const TextStyle(fontSize: 13.5, fontWeight: FontWeight.w600),
        ),
      ),
      outlinedButtonTheme: OutlinedButtonThemeData(
        style: OutlinedButton.styleFrom(
          foregroundColor: lightTextPrimary,
          side: const BorderSide(color: lightBorder),
          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 9),
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(6)),
          textStyle: const TextStyle(fontSize: 13, fontWeight: FontWeight.w600),
        ),
      ),
    );
  }

  static ThemeData construirTemaOscuro() {
    const scheme = ColorScheme.dark(
      primary: accentAmberDark,
      onPrimary: darkBgMain,
      secondary: Color(0xFF98AC90),
      onSecondary: darkBgMain,
      error: Color(0xFFC896A0),
      onError: darkBgMain,
      surface: darkSurface,
      onSurface: darkTextPrimary,
      outline: darkBorder,
    );

    return ThemeData(
      useMaterial3: true,
      brightness: Brightness.dark,
      colorScheme: scheme,
      scaffoldBackgroundColor: darkBgMain,
      visualDensity: VisualDensity.compact,
      fontFamily: 'Roboto',
      dividerColor: darkBorder,
      appBarTheme: const AppBarTheme(
        backgroundColor: darkSurface,
        foregroundColor: darkTextPrimary,
        elevation: 0,
        scrolledUnderElevation: 0,
        centerTitle: false,
        toolbarHeight: 48,
        titleTextStyle: TextStyle(
          color: darkTextPrimary,
          fontSize: 16,
          fontWeight: FontWeight.w700,
          fontFamily: 'Roboto',
        ),
      ),
      inputDecorationTheme: InputDecorationTheme(
        filled: true,
        fillColor: const Color(0xFF221F1D),
        isDense: true,
        contentPadding: const EdgeInsets.symmetric(horizontal: 10, vertical: 10),
        border: OutlineInputBorder(
          borderRadius: BorderRadius.circular(6),
          borderSide: const BorderSide(color: darkBorder),
        ),
        enabledBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(6),
          borderSide: const BorderSide(color: darkBorder),
        ),
        focusedBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(6),
          borderSide: const BorderSide(color: accentAmberDark, width: 1.4),
        ),
      ),
      elevatedButtonTheme: ElevatedButtonThemeData(
        style: ElevatedButton.styleFrom(
          backgroundColor: accentAmberDark,
          foregroundColor: darkBgMain,
          elevation: 0,
          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(6)),
          textStyle: const TextStyle(fontSize: 13.5, fontWeight: FontWeight.w600),
        ),
      ),
      outlinedButtonTheme: OutlinedButtonThemeData(
        style: OutlinedButton.styleFrom(
          foregroundColor: darkTextPrimary,
          side: const BorderSide(color: darkBorder),
          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 9),
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(6)),
          textStyle: const TextStyle(fontSize: 13, fontWeight: FontWeight.w600),
        ),
      ),
    );
  }
}

/// Contenedor sobrio reutilizable con borde fino de 1px y sin sombras pesadas.
class PanelMate extends StatelessWidget {
  final Widget child;
  final EdgeInsetsGeometry padding;
  final EdgeInsetsGeometry? margin;
  final Color? backgroundColor;
  final Color? borderColor;

  const PanelMate({
    super.key,
    required this.child,
    this.padding = const EdgeInsets.all(10),
    this.margin,
    this.backgroundColor,
    this.borderColor,
  });

  @override
  Widget build(BuildContext context) {
    final esOscuro = Theme.of(context).brightness == Brightness.dark;
    final bg = backgroundColor ??
        (esOscuro ? AppTheme.darkSurface : AppTheme.lightSurface);
    final borde = borderColor ??
        (esOscuro ? AppTheme.darkBorder : AppTheme.lightBorder);

    return Container(
      margin: margin,
      padding: padding,
      decoration: BoxDecoration(
        color: bg,
        borderRadius: BorderRadius.circular(7),
        border: Border.all(color: borde, width: 1),
      ),
      child: child,
    );
  }
}

/// Etiqueta compacta en tonos pasteles mate para mostrar la etapa de un lote.
class EtapaBadge extends StatelessWidget {
  final String estado;

  const EtapaBadge({super.key, required this.estado});

  static String textoEtapa(String estado) {
    switch (estado) {
      case 'anunciado':
        return 'Anunciado';
      case 'recibido':
        return 'Recibido';
      case 'en_control':
        return 'En control';
      case 'aceptado':
        return 'Aceptado';
      case 'rechazado':
        return 'Rechazado';
      case 'cancelado':
        return 'Cancelado';
      default:
        return estado;
    }
  }

  @override
  Widget build(BuildContext context) {
    final oscuro = Theme.of(context).brightness == Brightness.dark;

    Color fondo;
    Color texto;
    Color borde;

    switch (estado) {
      case 'anunciado':
        fondo = oscuro ? const Color(0xFF363029) : const Color(0xFFEDE5DA);
        texto = oscuro ? const Color(0xFFDFD0BD) : const Color(0xFF594B3B);
        borde = oscuro ? const Color(0xFFC2AE95) : const Color(0xFFB09B82);
        break;
      case 'recibido':
        fondo = oscuro ? const Color(0xFF262E3A) : const Color(0xFFE2E7EF);
        texto = oscuro ? const Color(0xFFC5D2E6) : const Color(0xFF38475D);
        borde = oscuro ? const Color(0xFF93A3BC) : const Color(0xFF7D8CA3);
        break;
      case 'en_control':
        fondo = oscuro ? const Color(0xFF3B3023) : const Color(0xFFF2E6D5);
        texto = oscuro ? const Color(0xFFEBD0AE) : const Color(0xFF664B29);
        borde = oscuro ? const Color(0xFFCFA878) : const Color(0xFFBA9364);
        break;
      case 'aceptado':
        fondo = oscuro ? const Color(0xFF293327) : const Color(0xFFE3EBE0);
        texto = oscuro ? const Color(0xFFC5D7BE) : const Color(0xFF394A33);
        borde = oscuro ? const Color(0xFF98AC90) : const Color(0xFF8B9D83);
        break;
      case 'rechazado':
        fondo = oscuro ? const Color(0xFF3B282C) : const Color(0xFFF1E2E5);
        texto = oscuro ? const Color(0xFFE8C2C9) : const Color(0xFF6B3C46);
        borde = oscuro ? const Color(0xFFC896A0) : const Color(0xFFB5838D);
        break;
      default: // cancelado
        fondo = oscuro ? const Color(0xFF32302D) : const Color(0xFFE7E4E0);
        texto = oscuro ? const Color(0xFFCFCAC4) : const Color(0xFF4F4B47);
        borde = oscuro ? const Color(0xFFA39D96) : const Color(0xFF96908A);
        break;
    }

    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2.5),
      decoration: BoxDecoration(
        color: fondo,
        borderRadius: BorderRadius.circular(999),
        border: Border.all(color: borde, width: 0.9),
      ),
      child: Text(
        textoEtapa(estado),
        style: TextStyle(
          color: texto,
          fontSize: 11.5,
          fontWeight: FontWeight.w600,
        ),
      ),
    );
  }
}
