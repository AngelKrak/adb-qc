# ADB Quick Connect (adb-qc)

[English](README.md) | **Español**

[![npm Version](https://img.shields.io/npm/v/adb-qc.svg)](https://www.npmjs.com/package/adb-qc)
[![npm total downloads](https://img.shields.io/npm/dt/adb-qc.svg)](https://www.npmjs.com/package/adb-qc)
[![CI](https://github.com/AngelKrak/adb-qc/actions/workflows/ci.yml/badge.svg)](https://github.com/AngelKrak/adb-qc/actions/workflows/ci.yml)
[![License](https://img.shields.io/npm/l/adb-qc.svg)](https://www.npmjs.com/package/adb-qc)

![Portada](https://raw.githubusercontent.com/AngelKrak/adb-qc/main/screens/cover.png)

**ADB Quick Connect (adb-qc)** es una herramienta que simplifica la conexión y emparejamiento de dispositivos Android con ADB (Android Debug Bridge) a través de Wi-Fi. Permite realizar emparejamientos utilizando códigos QR o códigos de emparejamiento, y también conectar a dispositivos disponibles en la red.

## Características

-  **Emparejamiento con Código QR**: Facilita el emparejamiento de dispositivos utilizando códigos QR.

-  **Emparejamiento con Código de Emparejamiento**: Permite emparejar dispositivos utilizando un código de emparejamiento.

-  **Conexión a Dispositivos**: Conecta a dispositivos disponibles en la red.

-  **Conexión automática**: Después de emparejar, puede conectarse al dispositivo sin pasos extra.

## Requisitos

-  [Node.js](https://nodejs.org/) 18 o superior.
-  [Android SDK Platform-Tools](https://developer.android.com/tools/releases/platform-tools) **versión 30 o superior** (`adb` debe estar en tu `PATH`). Puedes revisar tu versión con `adb version`.
-  Un dispositivo con **Android 11 o superior** (la depuración inalámbrica no existe en versiones anteriores).
-  La computadora y el dispositivo deben estar conectados a la **misma red Wi-Fi**.

## Instalación

<table>
<tr>
  <th>npm</th>
  <th>yarn</th>
</tr>
<tr>
<td>

```sh
npm install -g adb-qc
```

</td>
<td>

```sh
yarn global add adb-qc
```

</td>
</tr>
</table>

## Uso

Una vez instalado globalmente, puedes ejecutar la herramienta desde la línea de comandos con diferentes opciones:

### Opciones de Línea de Comandos

-  `--devices` o `-d`: Muestra los dispositivos conectados a adb con su tipo de conexión (modo TCP/IP, Depuración inalámbrica o USB). Desde la lista puedes desconectar un dispositivo, cambiarlo a modo TCP/IP o devolverlo a Depuración inalámbrica.

-  `--qr` o `-q`: Muestra un código QR para el emparejamiento.

-  `--qr_connect` o `-qc`: Muestra un código QR para el emparejamiento y se conecta automáticamente al dispositivo sin necesidad de usar posteriormente --connect.

-  `--pair` o `-p`: Empareja un dispositivo utilizando un código de emparejamiento.

-  `--pair_connect` o `-pc`: Empareja un dispositivo utilizando un código de emparejamiento y se conecta automáticamente al dispositivo sin necesidad de usar posteriormente --connect.

-  `--tcpip` o `-t`: Cambia un teléfono conectado a modo TCP/IP en el puerto `5555`, para que la conexión se mantenga disponible cuando cambia la conexión Wi-Fi (ver [La conexión se interrumpe al cambiar de habitación o de módem](#la-conexión-se-interrumpe-al-cambiar-de-habitación-o-de-módem)).

-  `--connect` o `-c`: Conecta a un dispositivo disponible en la red.

-  `--version` o `-v`: Muestra la versión de adb-qc, Node.js y adb.

-  `--help` o `-h`: Muestra la ayuda con todas las opciones.

### Idioma

Los mensajes se muestran en español o en inglés según el idioma de tu sistema. Para elegirlo manualmente usa la variable `ADB_QC_LANG`:

```sh
ADB_QC_LANG=en adb-qc
```

### Versiones nuevas

Una vez al día, adb-qc pregunta al registro de npm cuál es la última versión. Si hay una más nueva, te avisa al final con el comando para actualizar (`npm install -g adb-qc`). La consulta nunca hace esperar a la herramienta: si la red es lenta o no hay conexión, se omite. No se hace en CI ni cuando la salida no es una terminal. Para desactivarla, usa `ADB_QC_NO_UPDATE_CHECK=1` (o la variable común `NO_UPDATE_NOTIFIER=1`).

### Ejemplos

1.  **Mostrar Código QR para Emparejamiento**:

Ejecuta el comando `adb-qc --qr` para mostrar un código QR.

![Código QR para Emparejamiento](https://raw.githubusercontent.com/AngelKrak/adb-qc/main/screens/qr.gif)

2.  **Emparejar Dispositivo con Código de Emparejamiento**:

Ejecuta el comando `adb-qc --pair` para emparejar un dispositivo utilizando un código de emparejamiento.

![Emparejamiento con Código](https://raw.githubusercontent.com/AngelKrak/adb-qc/main/screens/pair.gif)

3.  **Conectar a un Dispositivo**:

Ejecuta `adb-qc --connect` para conectar a un dispositivo disponible en la red. El menú muestra los dispositivos detectados y guardados cuyo puerto responde a ADB, con su modelo cuando se conoce. También puedes escribir la IP a mano. El menú se actualiza durante unos 60 segundos. Usa ↑ y ↓ para elegir un dispositivo y pulsa Enter en cuanto aparezca.

![Conectar a un Dispositivo](https://raw.githubusercontent.com/AngelKrak/adb-qc/main/screens/connect.gif)

4.  **Mantener la conexión cuando cambia el Wi-Fi**:

Con el teléfono conectado, ejecuta `adb-qc --tcpip`. El teléfono queda escuchando en el puerto `5555` y `adb-qc --connect` lo vuelve a encontrar después.

![Modo TCP/IP](https://raw.githubusercontent.com/AngelKrak/adb-qc/main/screens/tcpip.gif)

5.  **Administrar los dispositivos conectados**:

Ejecuta `adb-qc --devices` para listar todos los dispositivos que adb conoce, por ejemplo `192.168.1.19:5555` (modo TCP/IP) o `adb-1ef6d377-UtpUVU._adb-tls-connect._tcp` (Depuración inalámbrica). Selecciona uno para desconectarlo, cambiarlo a modo TCP/IP o, si está en modo TCP/IP, devolverlo a Depuración inalámbrica. La Depuración inalámbrica sigue activada en el teléfono, pero usa un puerto nuevo, que adb-qc guarda para el siguiente `--connect`.

![Dispositivos conectados](https://raw.githubusercontent.com/AngelKrak/adb-qc/main/screens/devices.gif)

6.  **Si no se proporcionan parámetros**, se te pedirá que selecciones una acción a través de un menú interactivo.

![Menú Interactivo](https://raw.githubusercontent.com/AngelKrak/adb-qc/main/screens/menu.gif)

## Cómo Habilitar la Depuración Inalámbrica

Para utilizar **ADB Quick Connect**, necesitas habilitar la depuración inalámbrica en tu dispositivo Android. Sigue estos pasos:

1. **Habilitar las Opciones de Desarrollador**:
   - Ve a **Configuración** en tu dispositivo Android.
   - Desplázate hacia abajo y selecciona **Acerca del teléfono**.
   - Busca el **Número de compilación** y tócalo siete veces. Verás un mensaje indicando que ahora eres un desarrollador.

2. **Activar la Depuración Inalámbrica**:
   - Regresa a **Configuración** y selecciona **Sistema**.
   - Toca **Avanzado** y luego **Opciones de desarrollador**.
   - Activa **Depuración inalámbrica** (puede que esté en una sección diferente dependiendo del fabricante).

3. **Conectar a la Red Wi-Fi**:
   - Asegúrate de que tu dispositivo esté conectado a la misma red Wi-Fi que tu computadora.

   ![Habilitar Depuración Inalámbrica](https://raw.githubusercontent.com/AngelKrak/adb-qc/main/screens/developer-settings.jpg)

4. **Emparejar el Dispositivo**:
   - Usa **ADB Quick Connect** para mostrar un código QR o ingresar un código de emparejamiento.

   ![Emparejar dispositivo](https://raw.githubusercontent.com/AngelKrak/adb-qc/main/screens/wireless-debugging.jpg)

## Cómo Funciona

1.  **Generación de Identificadores**: La herramienta genera un nombre único y una contraseña para el emparejamiento.

2.  **Descubrimiento de Dispositivos**: Utiliza `mDNS` para descubrir dispositivos disponibles para emparejamiento o conexión.

3.  **Emparejamiento con QR o Código**: Dependiendo de la opción seleccionada, muestra un código QR o solicita un código de emparejamiento.

4.  **Conexión**: Permite conectar a dispositivos disponibles en la red.

## Solución de Problemas

### `error: unknown host service` al emparejar

El servidor de adb que está corriendo es una versión antigua que no soporta emparejamiento (por ejemplo, el adb que trae **Genymotion**). adb-qc intenta reiniciar el servidor automáticamente, pero si otra aplicación lo vuelve a iniciar, configúrala para que use tu adb:

-  **Genymotion**: ve a **Settings → ADB**, selecciona **Use custom Android SDK tools** y escribe la ruta de tu Android SDK (por ejemplo `~/Library/Android/sdk` en macOS). Después cierra Genymotion, ejecuta `adb kill-server` y vuelve a abrirlo.

### No se encuentra ningún dispositivo

-  Verifica que la computadora y el dispositivo estén en la misma red Wi-Fi.
-  Algunas redes (de oficinas, escuelas o redes de invitados) bloquean mDNS, que se usa para encontrar los dispositivos.
-  Para emparejar con código, deja abierta en el teléfono la ventana **Vincular dispositivo con código de vinculación** mientras usas adb-qc.

### La conexión se interrumpe al cambiar de habitación o de módem

La Depuración inalámbrica (Android 11 o posterior) usa un puerto aleatorio, y el teléfono puede desactivarla o cambiar el puerto cuando pierde la conexión Wi-Fi unos segundos, por ejemplo al cambiar entre dos módems o puntos de acceso con el mismo nombre de red. Cuando esto ocurre, `adb devices` deja de mostrar el teléfono.

El modo TCP/IP clásico de adb (`adb tcpip 5555`) evita este problema: el teléfono escucha siempre en el puerto `5555`, y el puerto solo cambia cuando el teléfono se reinicia.

Ejecuta `adb-qc --tcpip` (o `-t`) con el teléfono conectado. El comando activa el modo TCP/IP en el puerto `5555`, se conecta a él y guarda el dispositivo. Como resultado:

-  Si se interrumpe la conexión Wi-Fi, adb se reconecta automáticamente. En caso contrario, ejecuta `adb-qc -c` o `adb connect 192.168.1.19:5555` (usa la IP de tu teléfono).
-  El modo TCP/IP se desactiva al reiniciar el teléfono. Para volver a activarlo, enciende la Depuración inalámbrica y ejecuta `adb-qc -t`.
-  Mientras esté activo, cualquier equipo de tu red puede intentar conectarse a ese puerto. El teléfono solo acepta computadoras que ya hayas autorizado.

### El emparejamiento funciona pero no conecta

Las versiones recientes de adb conectan automáticamente los dispositivos emparejados. Revisa con `adb devices` si ya aparece; si no, ejecuta `adb-qc --connect`.

Algunos teléfonos (por ejemplo el **OnePlus 13**) no anuncian su puerto de conexión en la red después de emparejar. Escribe la IP a mano para que adb-qc busque el puerto o escribe la **Dirección IP y puerto** que aparece en la pantalla de Depuración inalámbrica del teléfono. El dispositivo seguirá apareciendo en el menú mientras su puerto guardado responda a ADB.

## Desarrollo

```sh
git clone https://github.com/AngelKrak/adb-qc.git
cd adb-qc
npm install
npm link   # para usar el comando adb-qc con tu copia local
npm test   # ejecuta las pruebas
npm run lint   # revisa el estilo del código con ESLint (Node.js 20.19+)
```

## Contribuciones

¡Las contribuciones son bienvenidas! Si tienes ideas para mejoras o encuentras errores, no dudes en abrir un **issue** o enviar un **pull request**. Consulta [CONTRIBUTING.md](CONTRIBUTING.md) (en inglés).

## Seguridad

adb-qc ejecuta el comando `adb` y envía consultas mDNS en tu red local para encontrar dispositivos. [SECURITY.md](SECURITY.md) (en inglés) explica por qué y cómo reportar una vulnerabilidad.

# License

ADB Quick Connect is licensed under the [MIT license](https://github.com/AngelKrak/adb-qc/blob/main/LICENSE) © [Angel Ramirez](https://github.com/AngelKrak/)

