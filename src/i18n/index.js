const messages = {
  en: {
    bannerTitle: 'Welcome to ADB Quick Connect',
    bannerSubtitle: 'Wi-Fi - QR Code - Pairing Code',
    versionTitle: 'VERSION INFO:',
    versionUnknown: 'unknown',
    adbMissing: 'not found',
    adbNotFound: 'adb was not found. Install the Android SDK Platform-Tools and make sure adb is in your PATH.',
    adbTooOld: 'Your adb version ({major}) does not support wireless pairing. Update the Android SDK Platform-Tools to version {min} or newer.',
    outdatedServer: '⚠️ The running adb server does not support pairing (it is probably an old adb, e.g. from Genymotion).\n   Restarting the adb server with the adb found in your PATH...',
    unknownPairingError: 'Unknown pairing error.',
    unknownConnectionError: 'Unknown connection error.',
    notPairedHint: '   The phone may not recognize this computer (for example, if you removed it from "Paired devices"). Pair it again with: adb-qc -qc',
    relayNotice: '⚠️  The direct connection to this device was blocked (macOS Local Network), retrying through a local relay...',
    relayUnavailable: '⚠️  Could not start the local relay, retrying the direct connection...',
    localNetworkHint: '   The macOS Local Network permission is blocking this computer from reaching the device\'s network.',
    relayFailedHint: '   The relayed connection was refused. The phone\'s Wireless debugging port may have changed; try pairing again.',
    connected: 'Connected to device: {device}',
    connecting: 'Connecting to device: {device}',
    searchingLive: 'Searching for devices… · ↑↓ to select and Enter to connect',
    searching: 'Searching for devices...',
    noPairingDevices: 'No devices found. Open "Pair device with pairing code" in Wireless debugging on your phone.',
    noConnectDevices: 'No devices found. Make sure Wireless debugging is enabled on your phone.',
    selectPair: 'Select device to pair:',
    selectConnect: 'Select device to connect:',
    lastUsed: 'last used',
    manualEntry: '✏️  Enter IP or IP:PORT',
    pairing: 'Pairing your device: {device}',
    enterCode: 'Enter pairing code:',
    invalidCode: 'The pairing code has 6 digits.',
    pairingSuccess: 'Pairing successful!',
    pairingFailed: 'Pairing failed: {reason}',
    scanQr: 'Scan the QR code from "Wireless debugging > Pair device with QR code" on your phone.',
    waitingDevice: 'Waiting for your device...',
    qrTimeout: 'No device scanned the QR code in time. Please try again.',
    searchingConnect: 'Searching for device to connect to using address: {address}',
    connectNotFound: 'Device not found for connection. Check that Wireless debugging is still on and try again with: adb-qc --connect',
    connectNotFoundAskPort: 'The device was not found automatically. Keep Wireless debugging open on your phone and look at "IP address & Port" ({address}:PORT).',
    enterPort: 'Enter the port shown on your phone ({address}:____):',
    invalidPort: 'Enter a number between 1 and 65535.',
    scanningPorts: 'Looking for the Wireless debugging port on {address} (this may take a few seconds)...',
    connectNotFoundAskAddress: 'No devices were found automatically. Open Wireless debugging on your phone and look at "IP address & Port".',
    enterAddress: 'Enter the IP address of your phone, or IP:PORT (e.g. 192.168.1.19:33033):',
    invalidAddress: 'Use the format IP or IP:PORT, e.g. 192.168.1.19:33033.',
    menuTitle: '🚀 Please select an action to proceed:',
    menuQr: '📱 Pair device with QR code',
    menuQrConnect: '📱 Pair and connect device with QR code',
    menuPair: '🔑 Pair device with pairing code',
    menuPairConnect: '🔑 Pair and connect device with pairing code',
    menuConnect: '🔌 Connect to a device',
    menuFixedPort: '📌 Enable TCP/IP mode (port 5555)',
    selectFixedPort: 'Select the device to switch to TCP/IP mode:',
    fixedPortNoDevice: 'No connected device found. Connect your phone first with: adb-qc --connect',
    fixedPortNoWifi: 'The phone has no Wi-Fi address. Connect it to your Wi-Fi network and try again.',
    fixedPortSwitching: 'Switching {device} to TCP/IP mode on port {port}...',
    fixedPortFailed: 'Could not connect to {address}:{port} after switching. Check that the phone and this computer are on the same network, then run: adb-qc --connect',
    fixedPortAlready: '✅ {device} is already in TCP/IP mode.',
    fixedPortDone: '✅ TCP/IP mode enabled: {device}',
    fixedPortReconnect: '   The port does not change if the Wi-Fi connection drops (for example, when switching routers),\n   so adb reconnects automatically. Otherwise, run: adb-qc -c (or adb connect {device})',
    fixedPortReboot: '   TCP/IP mode is disabled when the phone restarts. To enable it again, turn on Wireless debugging and run: adb-qc -t',
    fixedPortSecurity: '   While it is enabled, any device on your network can attempt to connect; the phone only accepts computers you have already authorized.',
    menuDevices: '📋 Show connected devices',
    devicesNone: 'No devices are connected to adb. Connect a phone first with: adb-qc --connect',
    devicesSelect: 'Connected devices (select one to manage it):',
    devicesExit: 'Exit',
    typeTcpip: 'TCP/IP mode',
    typeWireless: 'Wireless debugging',
    typeUsb: 'USB',
    deviceActionsTitle: 'Select an action for {device}:',
    actionDisconnect: 'Disconnect',
    actionReturnWireless: 'Return to Wireless debugging',
    actionSwitchTcpip: 'Switch to TCP/IP mode (port 5555)',
    actionBack: 'Back',
    deviceDisconnected: '✅ Disconnected: {device}',
    wirelessReturning: 'Taking {device} out of TCP/IP mode...',
    wirelessNotFound: 'Could not find the phone through Wireless debugging. Make sure Wireless debugging is enabled on the phone and run: adb-qc --connect',
    cancelled: 'Cancelled.',
    updateAvailable: '⬆️  A new version of adb-qc is available: {current} → {latest}',
    updateCommand: '   Update with: npm install -g adb-qc',
    help: `
Usage: adb-qc [option]

Options:
  -d,  --devices        Show connected devices: disconnect them or change their mode
  -q,  --qr             Pair a device with a QR code
  -qc, --qr_connect     Pair and connect a device with a QR code
  -p,  --pair           Pair a device with a pairing code
  -pc, --pair_connect   Pair and connect a device with a pairing code
  -t,  --tcpip          Enable TCP/IP mode on port 5555 (stable over Wi-Fi changes)
  -c,  --connect        Connect to a paired device
  -v,  --version        Show version info
  -h,  --help           Show this help

Without options, an interactive menu is shown.
Set ADB_QC_LANG=en or ADB_QC_LANG=es to change the language.
Set ADB_QC_NO_UPDATE_CHECK=1 to stop checking npm for new versions.
`,
  },
  es: {
    bannerTitle: 'Bienvenido a ADB Quick Connect',
    bannerSubtitle: 'Wi-Fi - Código QR - Código de vinculación',
    versionTitle: 'INFORMACIÓN DE VERSIÓN:',
    versionUnknown: 'desconocida',
    adbMissing: 'no encontrado',
    adbNotFound: 'No se encontró adb. Instala Android SDK Platform-Tools y asegúrate de que adb esté en tu PATH.',
    adbTooOld: 'Tu versión de adb ({major}) no soporta el emparejamiento inalámbrico. Actualiza Android SDK Platform-Tools a la versión {min} o superior.',
    outdatedServer: '⚠️ El servidor de adb en ejecución no soporta emparejamiento (probablemente es un adb antiguo, por ejemplo el de Genymotion).\n   Reiniciando el servidor de adb con el adb de tu PATH...',
    unknownPairingError: 'Error de emparejamiento desconocido.',
    unknownConnectionError: 'Error de conexión desconocido.',
    notPairedHint: '   Puede que el teléfono no reconozca esta computadora (por ejemplo, si la quitaste de "Dispositivos vinculados"). Vuelve a emparejarlo con: adb-qc -qc',
    relayNotice: '⚠️  La conexión directa al dispositivo fue bloqueada (Red local de macOS), reintentando a través de un repetidor local...',
    relayUnavailable: '⚠️  No se pudo iniciar el repetidor local, reintentando la conexión directa...',
    localNetworkHint: '   El permiso Red local de macOS está bloqueando el acceso de esta computadora a la red del dispositivo.',
    relayFailedHint: '   La conexión a través del repetidor fue rechazada. Puede que el puerto de Depuración inalámbrica del teléfono haya cambiado; intenta vincular de nuevo.',
    connected: 'Conectado al dispositivo: {device}',
    connecting: 'Conectando al dispositivo: {device}',
    searchingLive: 'Buscando dispositivos… · ↑↓ para elegir y Enter para conectar',
    searching: 'Buscando dispositivos...',
    noPairingDevices: 'No se encontraron dispositivos. Abre "Vincular dispositivo con código de vinculación" en Depuración inalámbrica en tu teléfono.',
    noConnectDevices: 'No se encontraron dispositivos. Asegúrate de que la Depuración inalámbrica esté activada en tu teléfono.',
    selectPair: 'Selecciona el dispositivo a emparejar:',
    selectConnect: 'Selecciona el dispositivo a conectar:',
    lastUsed: 'último usado',
    manualEntry: '✏️  Escribir IP o IP:PUERTO',
    pairing: 'Emparejando tu dispositivo: {device}',
    enterCode: 'Escribe el código de vinculación:',
    invalidCode: 'El código de vinculación tiene 6 dígitos.',
    pairingSuccess: '¡Emparejamiento exitoso!',
    pairingFailed: 'Falló el emparejamiento: {reason}',
    scanQr: 'Escanea el código QR desde "Depuración inalámbrica > Vincular dispositivo mediante código QR" en tu teléfono.',
    waitingDevice: 'Esperando a tu dispositivo...',
    qrTimeout: 'Ningún dispositivo escaneó el código QR a tiempo. Inténtalo de nuevo.',
    searchingConnect: 'Buscando el dispositivo para conectar en la dirección: {address}',
    connectNotFound: 'No se encontró el dispositivo para conectar. Revisa que la Depuración inalámbrica siga activada e inténtalo de nuevo con: adb-qc --connect',
    connectNotFoundAskPort: 'No se encontró el dispositivo automáticamente. Deja abierta la Depuración inalámbrica en tu teléfono y busca "Dirección IP y puerto" ({address}:PUERTO).',
    enterPort: 'Escribe el puerto que aparece en tu teléfono ({address}:____):',
    invalidPort: 'Escribe un número entre 1 y 65535.',
    scanningPorts: 'Buscando el puerto de Depuración inalámbrica en {address} (puede tardar unos segundos)...',
    connectNotFoundAskAddress: 'No se encontraron dispositivos automáticamente. Abre la Depuración inalámbrica en tu teléfono y busca "Dirección IP y puerto".',
    enterAddress: 'Escribe la dirección IP de tu teléfono, o IP:PUERTO (ej. 192.168.1.19:33033):',
    invalidAddress: 'Usa el formato IP o IP:PUERTO, por ejemplo 192.168.1.19:33033.',
    menuTitle: '🚀 Selecciona una acción:',
    menuQr: '📱 Emparejar dispositivo con código QR',
    menuQrConnect: '📱 Emparejar y conectar dispositivo con código QR',
    menuPair: '🔑 Emparejar dispositivo con código de vinculación',
    menuPairConnect: '🔑 Emparejar y conectar dispositivo con código de vinculación',
    menuConnect: '🔌 Conectar a un dispositivo',
    menuFixedPort: '📌 Activar modo TCP/IP (puerto 5555)',
    selectFixedPort: 'Selecciona el dispositivo que cambiará a modo TCP/IP:',
    fixedPortNoDevice: 'No hay ningún dispositivo conectado. Conecta tu teléfono primero con: adb-qc --connect',
    fixedPortNoWifi: 'El teléfono no tiene dirección de Wi-Fi. Conéctalo a tu red Wi-Fi e inténtalo de nuevo.',
    fixedPortSwitching: 'Cambiando {device} a modo TCP/IP en el puerto {port}...',
    fixedPortFailed: 'No se pudo conectar a {address}:{port} después del cambio. Revisa que el teléfono y esta computadora estén en la misma red y ejecuta: adb-qc --connect',
    fixedPortAlready: '✅ {device} ya está en modo TCP/IP.',
    fixedPortDone: '✅ Modo TCP/IP activado: {device}',
    fixedPortReconnect: '   El puerto no cambia si se interrumpe la conexión Wi-Fi (por ejemplo, al cambiar de módem),\n   por lo que adb se reconecta automáticamente. En caso contrario, ejecuta: adb-qc -c (o adb connect {device})',
    fixedPortReboot: '   El modo TCP/IP se desactiva al reiniciar el teléfono. Para volver a activarlo, enciende la Depuración inalámbrica y ejecuta: adb-qc -t',
    fixedPortSecurity: '   Mientras esté activo, cualquier equipo de tu red puede intentar conectarse; el teléfono solo acepta computadoras que ya hayas autorizado.',
    menuDevices: '📋 Ver dispositivos conectados',
    devicesNone: 'No hay dispositivos conectados a adb. Conecta un teléfono primero con: adb-qc --connect',
    devicesSelect: 'Dispositivos conectados (selecciona uno para administrarlo):',
    devicesExit: 'Salir',
    typeTcpip: 'Modo TCP/IP',
    typeWireless: 'Depuración inalámbrica',
    typeUsb: 'USB',
    deviceActionsTitle: 'Selecciona una acción para {device}:',
    actionDisconnect: 'Desconectar',
    actionReturnWireless: 'Volver a Depuración inalámbrica',
    actionSwitchTcpip: 'Cambiar a modo TCP/IP (puerto 5555)',
    actionBack: 'Volver',
    deviceDisconnected: '✅ Desconectado: {device}',
    wirelessReturning: 'Sacando {device} del modo TCP/IP...',
    wirelessNotFound: 'No se encontró el teléfono mediante Depuración inalámbrica. Verifica que la Depuración inalámbrica esté activada en el teléfono y ejecuta: adb-qc --connect',
    cancelled: 'Cancelado.',
    updateAvailable: '⬆️  Hay una nueva versión de adb-qc disponible: {current} → {latest}',
    updateCommand: '   Actualiza con: npm install -g adb-qc',
    help: `
Uso: adb-qc [opción]

Opciones:
  -d,  --devices        Ver los dispositivos conectados: desconectarlos o cambiar su modo
  -q,  --qr             Emparejar un dispositivo con código QR
  -qc, --qr_connect     Emparejar y conectar un dispositivo con código QR
  -p,  --pair           Emparejar un dispositivo con código de vinculación
  -pc, --pair_connect   Emparejar y conectar un dispositivo con código de vinculación
  -t,  --tcpip          Activar el modo TCP/IP en el puerto 5555 (estable ante cambios de Wi-Fi)
  -c,  --connect        Conectar a un dispositivo emparejado
  -v,  --version        Mostrar información de la versión
  -h,  --help           Mostrar esta ayuda

Sin opciones, se muestra un menú interactivo.
Usa ADB_QC_LANG=en o ADB_QC_LANG=es para cambiar el idioma.
Usa ADB_QC_NO_UPDATE_CHECK=1 para no buscar versiones nuevas en npm.
`,
  },
};

/**
 * Detects the language from ADB_QC_LANG, the locale environment variables or the system locale.
 * @param {Object} env - The environment variables.
 * @returns {string} 'es' or 'en'.
 */
function detectLanguage(env = process.env) {
  const locale = env.ADB_QC_LANG || env.LC_ALL || env.LC_MESSAGES || env.LANG ||
    Intl.DateTimeFormat().resolvedOptions().locale || '';
  const language = locale.toLowerCase().slice(0, 2);
  return messages[language] ? language : 'en';
}

const language = detectLanguage();

/**
 * Returns the translated message for the given key.
 * @param {string} key - The message key.
 * @param {Object} params - Values to replace in the message, e.g. {device: '192.168.1.10:5555'}.
 * @returns {string}
 */
function t(key, params = {}) {
  const message = messages[language][key] || messages.en[key] || key;
  return message.replace(/\{(\w+)\}/g, (match, name) => (name in params ? String(params[name]) : match));
}

module.exports = { t, detectLanguage, messages };
