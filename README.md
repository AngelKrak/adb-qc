# ADB Quick Connect (adb-qc)

**English** | [Español](README.es.md)

[![npm Version](https://img.shields.io/npm/v/adb-qc.svg)](https://www.npmjs.com/package/adb-qc)
[![npm total downloads](https://img.shields.io/npm/dt/adb-qc.svg)](https://www.npmjs.com/package/adb-qc)
[![CI](https://github.com/AngelKrak/adb-qc/actions/workflows/ci.yml/badge.svg)](https://github.com/AngelKrak/adb-qc/actions/workflows/ci.yml)
[![License](https://img.shields.io/npm/l/adb-qc.svg)](https://www.npmjs.com/package/adb-qc)

![Cover](https://raw.githubusercontent.com/AngelKrak/adb-qc/main/screens/cover.png)

**ADB Quick Connect (adb-qc)** is a tool that makes it easy to pair and connect Android devices with ADB (Android Debug Bridge) over Wi-Fi. It can pair devices with a QR code or a pairing code, and connect to devices available on the network.

## Features

-  **QR code pairing**: Pair devices by scanning a QR code.

-  **Pairing code**: Pair devices with a 6-digit pairing code.

-  **Device connection**: Connect to devices available on the network.

-  **Auto-connect**: After pairing, it can connect to the device with no extra steps.

## Requirements

-  [Node.js](https://nodejs.org/) 18 or newer.
-  [Android SDK Platform-Tools](https://developer.android.com/tools/releases/platform-tools) **version 30 or newer** (`adb` must be in your `PATH`). You can check your version with `adb version`.
-  A device with **Android 11 or newer** (wireless debugging doesn't exist on older versions).
-  The computer and the device must be on the **same Wi-Fi network**.

## Installation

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

## Usage

Once installed globally, you can run the tool from the command line with different options:

### Command Line Options

-  `--devices` or `-d`: Lists the devices connected to adb with their connection type (TCP/IP mode, Wireless debugging or USB). From the list you can disconnect a device, switch it to TCP/IP mode or return it to Wireless debugging.

-  `--qr` or `-q`: Shows a QR code for pairing.

-  `--qr_connect` or `-qc`: Shows a QR code for pairing and connects to the device automatically, without needing `--connect` afterwards.

-  `--pair` or `-p`: Pairs a device with a pairing code.

-  `--pair_connect` or `-pc`: Pairs a device with a pairing code and connects to it automatically, without needing `--connect` afterwards.

-  `--tcpip` or `-t`: Switches a connected phone to TCP/IP mode on port `5555`, so the connection remains available when the Wi-Fi connection changes (see [The connection drops when moving between rooms or routers](#the-connection-drops-when-moving-between-rooms-or-routers)).

-  `--connect` or `-c`: Connects to a device available on the network.

-  `--version` or `-v`: Shows the adb-qc, Node.js and adb versions.

-  `--help` or `-h`: Shows the help with all the options.

### Language

Messages are shown in English or Spanish depending on your system language. To choose it manually, use the `ADB_QC_LANG` variable:

```sh
ADB_QC_LANG=es adb-qc
```

### New versions

Once a day, adb-qc asks the npm registry for the latest version. If there is a newer one, it tells you at the end with the command to update (`npm install -g adb-qc`). The check never delays the tool: if the network is slow or offline, it is skipped. It doesn't run in CI or when the output isn't a terminal. To turn it off, set `ADB_QC_NO_UPDATE_CHECK=1` (or the common `NO_UPDATE_NOTIFIER=1`).

### Examples

1.  **Show a QR code for pairing**:

Run `adb-qc --qr` to show a QR code.

![QR code pairing](https://raw.githubusercontent.com/AngelKrak/adb-qc/main/screens/qr.gif)

2.  **Pair a device with a pairing code**:

Run `adb-qc --pair` to pair a device with a pairing code.

![Pairing code](https://raw.githubusercontent.com/AngelKrak/adb-qc/main/screens/pair.gif)

3.  **Connect to a device**:

Run `adb-qc --connect` to connect to a device available on the network. The menu lists discovered and previously connected devices whose ports currently answer ADB, with their model when known. You can also enter the IP address manually. The menu updates for up to 60 seconds. Use ↑ and ↓ to select a device and press Enter as soon as it appears.

![Connect to a device](https://raw.githubusercontent.com/AngelKrak/adb-qc/main/screens/connect.gif)

4.  **Keep the connection when the Wi-Fi changes**:

With the phone connected, run `adb-qc --tcpip`. The phone keeps listening on port `5555` and `adb-qc --connect` finds it again later.

![TCP/IP mode](https://raw.githubusercontent.com/AngelKrak/adb-qc/main/screens/tcpip.gif)

5.  **Manage connected devices**:

Run `adb-qc --devices` to list every device adb knows about, for example `192.168.1.19:5555` (TCP/IP mode) or `adb-1ef6d377-UtpUVU._adb-tls-connect._tcp` (Wireless debugging). Select one to disconnect it, switch it to TCP/IP mode or, if it is in TCP/IP mode, return it to Wireless debugging. Wireless debugging stays enabled on the phone, but it uses a new port, which adb-qc saves for the next `--connect`.

![Connected devices](https://raw.githubusercontent.com/AngelKrak/adb-qc/main/screens/devices.gif)

6.  **If no options are given**, an interactive menu lets you choose an action.

![Interactive menu](https://raw.githubusercontent.com/AngelKrak/adb-qc/main/screens/menu.gif)

## How to Enable Wireless Debugging

To use **ADB Quick Connect**, you need to enable wireless debugging on your Android device:

1. **Enable Developer Options**:
   - Go to **Settings** on your Android device.
   - Scroll down and select **About phone**.
   - Find the **Build number** and tap it seven times. You'll see a message saying you are now a developer.

2. **Turn on Wireless Debugging**:
   - Go back to **Settings** and select **System**.
   - Tap **Advanced** and then **Developer options**.
   - Turn on **Wireless debugging** (it may be in a different section depending on the manufacturer).

3. **Connect to the Wi-Fi Network**:
   - Make sure your device is on the same Wi-Fi network as your computer.

   ![Enable wireless debugging](https://raw.githubusercontent.com/AngelKrak/adb-qc/main/screens/developer-settings.jpg)

4. **Pair the Device**:
   - Use **ADB Quick Connect** to show a QR code or enter a pairing code.

   ![Pair device](https://raw.githubusercontent.com/AngelKrak/adb-qc/main/screens/wireless-debugging.jpg)

## How It Works

1.  **Identifier generation**: The tool generates a unique name and password for QR pairing.

2.  **Device discovery**: It uses `mDNS` (through adb and its own queries) to find devices available for pairing or connection.

3.  **QR or code pairing**: Depending on the selected option, it shows a QR code or asks for a pairing code.

4.  **Connection**: It connects to devices available on the network.

## Troubleshooting

### `error: unknown host service` when pairing

The running adb server is an old version that doesn't support pairing (for example, the adb bundled with **Genymotion**). adb-qc tries to restart the server automatically, but if another app starts it again, configure that app to use your adb:

-  **Genymotion**: go to **Settings → ADB**, select **Use custom Android SDK tools** and enter the path to your Android SDK (for example `~/Library/Android/sdk` on macOS). Then close Genymotion, run `adb kill-server` and open it again.

### No devices are found

-  Check that the computer and the device are on the same Wi-Fi network.
-  Some networks (offices, schools or guest networks) block mDNS, which is used to find the devices.
-  To pair with a code, keep the **Pair device with pairing code** window open on your phone while using adb-qc.

### Pairing or connecting fails inside tmux or SSH on macOS

macOS asks for the **Local Network** permission per app, but a terminal multiplexer or SSH session has no app identity, so the prompt never appears and its network traffic to the LAN is blocked. When that happens, adb-qc retries the pairing and the connection through a small relay on `127.0.0.1` (the system's `dns-sd` and `nc` tools keep their network access), and says so in the output.

Known limitation: the relay accepts the first connection and stays up as long as adb keeps the device connected. If adb reconnects later (device sleep, `adb kill-server`), run `adb-qc --connect` again and a fresh relay starts.

### Connecting to a phone over Tailscale (optional)

If your phone is a peer in your tailnet and you want the connection to survive network changes, run with `ADB_QC_PREFER_TAILNET=1` on macOS: adb-qc matches the phone's name against your Tailscale peers (once per search) and prefers the peer's tailnet IPv4, keeping the wireless debugging port. If nothing matches, or more than one peer could be the phone, the LAN address is used. macOS only: the preference lives in the `dns-sd` discovery path. Off by default: without the flag, Tailscale is never run and addresses are exactly as before. Connecting over the tailnet itself works everywhere: `adb connect` to a 100.x address succeeds on Windows and Linux too, so pairing once with the phone's tailnet IP on any platform is remembered and connects like any other address.

### The connection drops when moving between rooms or routers

Wireless debugging (Android 11 and later) uses a random port, and the phone may turn it off or change the port when it briefly loses Wi-Fi, for example when it switches between two routers or access points with the same network name. When this happens, `adb devices` no longer lists the phone.

adb's classic TCP/IP mode (`adb tcpip 5555`) avoids this: the phone always listens on port `5555`, and the port only changes when the phone restarts.

Run `adb-qc --tcpip` (or `-t`) while the phone is connected. The command enables TCP/IP mode on port `5555`, connects to it and saves the device. As a result:

-  If the Wi-Fi connection drops, adb reconnects automatically. Otherwise, run `adb-qc -c` or `adb connect 192.168.1.19:5555` (use your phone's IP).
-  TCP/IP mode is disabled when the phone restarts. To enable it again, turn on Wireless debugging and run `adb-qc -t`.
-  While it is enabled, any device on your network can attempt to connect to that port. The phone only accepts computers you have already authorized.

### Pairing works but it doesn't connect

Recent adb versions connect paired devices automatically. Check with `adb devices` whether it is already listed; if not, run `adb-qc --connect`.

Some phones (for example the **OnePlus 13**) don't announce their connection port on the network after pairing. Enter the IP address manually to have adb-qc look for the port, or enter the **IP address & Port** shown on the phone's Wireless debugging screen. The device appears in the menu on later runs while its saved port still answers ADB.

## Development

```sh
git clone https://github.com/AngelKrak/adb-qc.git
cd adb-qc
npm install
npm link       # use the adb-qc command with your local copy
npm test       # run the tests
npm run lint   # check the code style with ESLint (Node.js 20.19+)
```

## Contributing

Contributions are welcome! If you have ideas for improvements or find bugs, feel free to open an **issue** or send a **pull request**. See [CONTRIBUTING.md](CONTRIBUTING.md).

## Security

adb-qc runs the `adb` command and sends mDNS queries on your local network to find devices. [SECURITY.md](SECURITY.md) explains why, and how to report a vulnerability.

# License

ADB Quick Connect is licensed under the [MIT license](https://github.com/AngelKrak/adb-qc/blob/main/LICENSE) © [Angel Ramirez](https://github.com/AngelKrak/)
