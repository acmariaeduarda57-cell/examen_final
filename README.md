# AgroAcopio — Plataforma de Gestión para Centro de Acopio Agropecuario

Plataforma integral de tres componentes conectada a un único servidor central **PocketBase**, diseñada para gestionar la recepción, pesaje, control de calidad, inventario perecedero (FIFO por vencimiento), despachos a puntos de venta y liquidación de pagos a productores de la cooperativa agropecuaria **AgroAcopio**.

---

## 1. Versiones y Datos Técnicos Obligatorios

| Componente | Tecnología / Detalle |
| :--- | :--- |
| **Sistema Operativo objetivo** | Windows 10 / Windows 11 (PowerShell o CMD) |
| **Backend (Servidor central)** | **PocketBase v0.40.6** (`pocketbase_0.40.6_windows_amd64.zip`) |
| **Panel Web (Personal del centro)** | **React 19.3.1 + Vite 6.4.6** (JavaScript ES6+) + SDK oficial `pocketbase` (`0.26.9`) |
| **Node.js / npm** | Compatible con **Node.js v26.13.1 LTS** (y Node 20+) en Windows |
| **App Móvil (Productores - Android)** | **Flutter 3.24+ / 3.50.x (canal stable)** — Dart SDK `>=3.3.0 <4.0.0` + SDK oficial `pocketbase` (`>=0.23.0 <1.0.0`, probado contra `0.25.2`) |
| **Application ID (Android)** | `com.agroacopio.mobile` |

---

## 2. Estructura de Carpetas del Repositorio

```text
examen_final\
├── README.md                              # Guía completa paso a paso en Windows
├── .gitignore                             # Reglas globales de Git (conserva backend\pb_data\)
├── backend\                               # 1. Servidor Central PocketBase
│   ├── .gitignore                         # Ignora pocketbase.exe pero incluye pb_data\
│   ├── pb_migrations\                     # Esquema de colecciones, reglas API y semilla automática
│   │   ├── 1732838400_create_agroacopio_schema.js
│   │   └── 1732838401_seed_datos_prueba.js
│   ├── pb_hooks\                          # Garantías del servidor, máquina de estados, FIFO y pagos
│   │   ├── main.pb.js
│   │   └── reglas_centro.js
│   └── pb_data\                           # Base de datos SQLite con los datos de prueba ya cargados
│       ├── data.db
│       ├── auxiliary.db
│       └── storage\
├── web\                                   # 2. Panel Administrativo Web (React + Vite)
│   ├── .gitignore
│   ├── index.html
│   ├── package.json
│   ├── vite.config.js
│   └── src\
│       ├── main.jsx
│       ├── App.jsx
│       ├── styles\
│       │   └── theme.css                  # Paleta nude/mate/pastel + Modo Claro y Oscuro (:root / [data-theme="dark"])
│       ├── services\
│       │   └── pb.js                      # Cliente oficial PocketBase JS SDK
│       ├── utils\
│       │   └── calculos.js                # Fórmulas puras: peso neto, valor, vencimiento, existencia, saldo
│       └── components\
│           ├── DashboardView.jsx          # Visión de conjunto en vivo
│           ├── LotesView.jsx              # Recepción con/sin aviso, pesaje, control, aceptación/rechazo e historial
│           ├── InventarioDespachosView.jsx# Inventario FIFO por vencimiento, por vencer y registro de despachos
│           ├── ProductoresPagosView.jsx   # Registro de productores, cuentas, pagos e historial por productor
│           └── CatalogoView.jsx           # Productos, puntos de venta e historial por punto de venta
└── mobile\                                # 3. Aplicación Android para Productores (Flutter)
    ├── .gitignore
    ├── pubspec.yaml
    ├── analysis_options.yaml
    ├── android\                           # Configuración nativa Android (Application ID: com.agroacopio.mobile)
    │   ├── build.gradle
    │   ├── settings.gradle
    │   ├── gradle.properties
    │   └── app\
    │       ├── build.gradle
    │       └── src\main\
    │           ├── AndroidManifest.xml    # Permiso INTERNET y usesCleartextTraffic="true" para HTTP local
    │           └── kotlin\com\agroacopio\mobile\MainActivity.kt
    └── lib\
        ├── main.dart                      # Punto de entrada, ThemeMode claro/oscuro y carga de sesión
        ├── theme\
        │   └── app_theme.dart             # Paleta nude/mate/pastel optimizada para pantallas pequeñas
        ├── services\
        │   ├── pb_service.dart            # Cliente PocketBase Dart SDK + suscripciones SSE en tiempo real
        │   └── cache_service.dart         # Caché offline local con shared_preferences
        ├── utils\
        │   └── calculos.dart              # Fórmulas puras: peso neto, factor calidad, valor, vencimiento, saldo
        └── screens\
            ├── acceso_screen.dart         # Ingreso con código de productor y ajuste de URL del servidor
            ├── home_screen.dart           # Contenedor compacto con aviso offline y navegación inferior
            ├── mis_lotes_tab.dart         # Lista densa filtrable por etapa + botón anunciar entrega
            ├── anunciar_lote_screen.dart  # Formulario de anuncio con hasta 3 fotos
            ├── detalle_lote_screen.dart   # Línea de tiempo de eventos, pesaje, valor, motivo rechazo y cancelación
            ├── mi_cuenta_tab.dart         # Acreditado, pagado, saldo pendiente e historial de pagos
            └── precios_tab.dart           # Precios vigentes y factores por calidad (A=100%, B=70%, C=40%)
```

---

## 3. Guía Paso a Paso para Levantar desde Cero en Windows

Sigue este orden exacto: **1. Servidor (PocketBase) → 2. Panel Web (React) → 3. App Móvil (Flutter)**.

### Paso 1: Levantar el Servidor Central (PocketBase en Windows)

1. Abre tu navegador y entra a **[https://pocketbase.io/docs/](https://pocketbase.io/docs/)** (o directamente a la página de descargas en GitHub Releases de PocketBase **v0.40.6**).
2. Descarga el archivo para Windows de 64 bits: **`pocketbase_0.40.6_windows_amd64.zip`**.
3. Haz clic derecho sobre el `.zip` descargado → **Extraer todo...** y copia únicamente el archivo **`pocketbase.exe`** dentro de la carpeta **`backend\`** de este repositorio (de modo que quede al mismo nivel que `pb_migrations\`, `pb_hooks\` y `pb_data\`).
4. Abre **PowerShell** o **Símbolo del sistema (CMD)** en Windows y entra a la carpeta `backend`:
   ```powershell
   cd C:\ruta\a\examen_final\backend
   ```
5. Ejecuta el servidor en Windows:
   - **Si vas a probar solo en tu PC (Web o celular conectado por cable USB con `adb reverse`)**:
     - En **CMD**:
       ```cmd
       pocketbase.exe serve
       ```
     - En **PowerShell** (PowerShell exige `.\` delante de ejecutables locales):
       ```powershell
       .\pocketbase.exe serve
       ```
   - **Si vas a conectar tu teléfono Android físico por la misma red Wi-Fi**:
     Escucha en todas las interfaces de red con `--http=0.0.0.0:8090`:
     ```powershell
     .\pocketbase.exe serve --http=0.0.0.0:8090
     ```
     *(Si Windows Defender Firewall muestra una ventana emergente, marca **Redes privadas** y pulsa **Permitir acceso**).*
6. **Abrir el Panel de Administración de PocketBase y crear la cuenta Superusuario (Admin)**:
   - Con `pocketbase.exe` corriendo, abre en tu navegador:
     **http://127.0.0.1:8090/_/**
   - Si es la primera vez que creas el administrador (o usando el enlace que imprime la consola de `pocketbase.exe` al iniciar), ingresa un correo (por ejemplo `admin@agroacopio.local`) y una contraseña de al menos 10 caracteres (por ejemplo `AgroAcopio2026!`).
   - Alternativamente, puedes crear o actualizar el administrador desde otra ventana de PowerShell en `backend\` ejecutando:
     ```powershell
     .\pocketbase.exe superuser upsert admin@agroacopio.local AgroAcopio2026!
     ```
   - Al entrar a **http://127.0.0.1:8090/_/** verás todas las colecciones (`productores`, `productos`, `puntos_venta`, `lotes`, `despachos`, `pagos`, `eventos`) con los **datos de prueba ya cargados** desde `backend\pb_data\`.
   - **Nota sobre la API REST**: las aplicaciones web y móvil se conectan a `http://127.0.0.1:8090` (sin `/_/`), sin requerir inicio de sesión.

---

### Paso 2: Levantar el Panel Web (React + Vite en Windows)

> **Deja la ventana de `pocketbase.exe serve` abierta** y abre una **segunda terminal** de PowerShell o CMD.

1. Entra a la carpeta `web`:
   ```powershell
   cd C:\ruta\a\examen_final\web
   ```
2. **Solución de errores comunes de Node.js / npm en Windows (antes de instalar)**:
   - **Error de PowerShell `No se puede cargar el archivo ...\npm.ps1 porque la ejecución de scripts está deshabilitada en este sistema`**:
     Ejecuta una sola vez en PowerShell:
     ```powershell
     Set-ExecutionPolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned
     ```
     *(O bien utiliza siempre `npm.cmd` en lugar de `npm`, por ejemplo: `npm.cmd install` y `npm.cmd run dev`).*
   - **Error de red `EAI_AGAIN` o fallo de resolución de registro npm**:
     Restaura el registro oficial de npm ejecutando:
     ```powershell
     npm config set registry https://registry.npmjs.org/
     ```
3. Instala las dependencias del proyecto web:
   ```powershell
   npm install
   ```
4. Inicia el servidor de desarrollo de Vite:
   ```powershell
   npm run dev
   ```
5. Abre en tu navegador la dirección que muestra la consola (por defecto **http://localhost:5173**).
   El panel se conecta automáticamente a `http://127.0.0.1:8090` (puedes personalizarlo con la variable `VITE_PB_URL` si lo deseas) y recibe cambios en vivo sin recargar.

---

### Paso 3: Levantar la Aplicación Móvil (Flutter en Windows y Teléfono Android Físico)

#### 3.1. Preparar la conexión entre el teléfono Android físico y `pocketbase.exe` en tu PC Windows

Tienes **dos formas** de que el celular vea el servidor `pocketbase.exe` de tu PC:

- **Opción A — Por la misma red Wi-Fi (sin cables después de instalar)**:
  1. Asegúrate de haber iniciado PocketBase con `.\pocketbase.exe serve --http=0.0.0.0:8090`.
  2. En tu PC Windows abre PowerShell y averigua tu dirección IPv4 local:
     ```powershell
     ipconfig
     ```
     Busca el adaptador **Adaptador de LAN inalámbrica Wi-Fi → Dirección IPv4** (por ejemplo `192.168.1.45`).
  3. En la pantalla de ingreso de la app móvil AgroAcopio, pulsa **"Configurar servidor"** y escribe `http://192.168.1.45:8090`.

- **Opción B — Por cable USB usando `adb reverse` (no depende del Wi-Fi ni del Firewall)**:
  1. Con el teléfono conectado por USB y la **Depuración por USB** activa, ejecuta en PowerShell:
     ```powershell
     adb reverse tcp:8090 tcp:8090
     ```
  2. En la app móvil deja la URL del servidor como `http://127.0.0.1:8090`.

#### 3.2. Ejecutar en modo desarrollo desde Visual Studio Code / PowerShell

1. Abre una nueva terminal en `mobile\`:
   ```powershell
   cd C:\ruta\a\examen_final\mobile
   flutter pub get
   ```
2. Conecta tu teléfono Android por cable USB (con **Opciones de desarrollador → Depuración por USB** activada) y verifica que aparezca:
   ```powershell
   flutter devices
   ```
3. Ejecuta la aplicación directamente en tu celular:
   ```powershell
   flutter run
   ```
4. Ingresa con cualquiera de los **códigos de productor** de prueba:
   - `PROD-0001` — Mateo Quispe Condori *(lotes aceptados, saldo cero)*
   - `PROD-0002` — Lucía Mamani Vargas *(lotes aceptados y anunciados, saldo pendiente)*
   - `PROD-0003` — Carlos Rojas Flores *(lote aceptado calidad C, saldo pendiente)*
   - `PROD-0004` — Elena Guzmán Pérez *(lote aceptado, lote en control y lote rechazado con motivo)*
   - `PROD-0005` — Roberto Torrez Aguilar *(lotes recibidos, anunciados para probar cancelación y cancelado)*
   - `PROD-0006` — Sofía Mendoza Chávez *(productora registrada sin lotes aún)*

---

## 4. Cómo Generar e Instalar el APK Release en tu Teléfono Android Físico

### 4.1. Generar el archivo APK Release en Windows

1. Abre PowerShell o CMD en la carpeta `mobile\`:
   ```powershell
   cd C:\ruta\a\examen_final\mobile
   ```
2. Descarga dependencias y compila el APK de producción:
   ```powershell
   flutter pub get
   flutter build apk --release
   ```
3. Al finalizar la compilación, el archivo instalable queda generado exactamente en la ruta:
   ```text
   mobile\build\app\outputs\flutter-apk\app-release.apk
   ```

### 4.2. Instalar el APK en tu Teléfono Android Físico

#### Opción 1 — Instalación manual copiando el archivo `.apk` al celular:
1. **Transferir el archivo**:
   - Conecta tu celular Android a la PC con cable USB, desliza la barra de notificaciones del teléfono, toca **"Cargando este dispositivo por USB"** y cámbialo a **"Transferencia de archivos / Android Auto (MTP)"**.
   - Abre el **Explorador de archivos de Windows**, copia `mobile\build\app\outputs\flutter-apk\app-release.apk` y pégalo en la carpeta **`Descargas` (`Download`)** de tu teléfono *(o envíatelo por WhatsApp / Telegram / Google Drive)*.
2. **Habilitar la instalación de aplicaciones de origen desconocido**:
   - En el teléfono abre la aplicación **Archivos** (o **Mis Archivos**), entra a **Descargas** y toca **`app-release.apk`**.
   - Android mostrará el aviso: *"Por motivos de seguridad, tu teléfono no puede instalar aplicaciones desconocidas de esta fuente"*.
   - Toca **Configuración** en ese aviso y activa el interruptor **"Permitir desde esta fuente"** (en Android 8 o superior se otorga por aplicación; en Android 7 o anterior ve a **Ajustes → Seguridad → Orígenes desconocidos** y actívalo).
3. Regresa atrás, pulsa **Instalar** y, si Google Play Protect pregunta *"¿Enviar app para analizar?"* o *"App bloqueada por no reconocer al desarrollador"*, toca **"Más detalles" → "Instalar de todas formas"**.
4. Pulsa **Abrir** (la app aparecerá como **AgroAcopio** en tu cajón de aplicaciones).

#### Opción 2 — Instalación directa por cable USB con Flutter / ADB:
Con el teléfono conectado por USB y Depuración USB activa, ejecuta en `mobile\`:
```powershell
flutter install --release
```

---

## 5. Limitación de Seguridad Documentada (Ausencia de Autenticación)

Por requisito expreso de diseño del sistema, **no existe autenticación, cuentas de usuario, contraseñas ni roles** en ninguna de las tres piezas:
- El servidor PocketBase no puede distinguir criptográficamente si una petición HTTP proviene del panel web del personal del centro o de la app móvil de un productor (o de una herramienta externa como `curl` o Postman).
- En consecuencia, cualquier persona con acceso de red a la dirección del servidor que conozca o adivine el código de otro productor (`PROD-XXXX`) puede consultar sus lotes, pagos y saldo, y una petición HTTP construida manualmente contra la API podría registrar pesajes, avanzar etapas de un lote, registrar despachos o emitir pagos haciéndose pasar por personal del centro (aunque siempre sujeta a todas las validaciones del servidor: orden de etapas, FIFO, existencias, topes de saldo e inmutabilidad).
- El código de productor actúa únicamente como identificador operativo y barrera mínima de comodidad, **no como medida de seguridad fuerte**.
- **Cómo cerrarla en producción**: incorporar colecciones de autenticación (`auth`) con tokens firmados (JWT) en PocketBase y **control de acceso basado en roles (RBAC)** en las reglas de API y hooks (`@request.auth.rol = 'operador'`, `'calidad'`, `'almacen'`, `'caja'` para operaciones del centro, y `@request.auth.id = productor` para restringir a cada productor exclusivamente a la lectura de sus propios registros y al anuncio/cancelación de sus propios lotes).

---

## 6. Guía Rápida de Equivalencias para Programadores Java

Si vienes de programar en **Java**, esta tabla te permite leer todo el código del repositorio de inmediato:

| Concepto en Java | Equivalente en JavaScript / React (`web\`) | Equivalente en Dart / Flutter (`mobile\`) |
| :--- | :--- | :--- |
| `final Tipo x = ...;` | `const x = ...;` | `final x = ...;` |
| `Tipo x = ...;` (mutable) | `let x = ...;` | `var x = ...;` o `String x = ...;` |
| `Optional<String>` / `@Nullable` | Valor que puede ser `null` o `undefined` | `String?` (nullable verificado por compilador) |
| Expresión lambda `(a) -> a * 2` | `(a) => a * 2` | `(a) => a * 2` |
| `CompletableFuture<T>` | `Promise` con `async / await` | `Future<T>` con `async / await` |
| `public static void main(...)` | `web\src\main.jsx` (`createRoot(...).render(<App />)`) | `mobile\lib\main.dart` (`void main() => runApp(...)`) |
| `JPanel` + `repaint()` automático | Componente funcional React + `useState(...)` | `StatefulWidget` + `setState(() { ... })` |
| `java.util.prefs.Preferences` | `window.localStorage` | Paquete `shared_preferences` |
| `@Transactional` + `@PrePersist` (Spring) | `e.app.runInTransaction((txApp) => { ... })` en `pb_hooks\main.pb.js` | *(Ejecutado en el servidor PocketBase)* |

