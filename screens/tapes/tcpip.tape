# TCP/IP mode. Start with the phone connected through Wireless debugging.
Output screens/tcpip.gif
Source screens/tapes/settings.tape
Set Width 1520
Set Height 800
Set FontSize 16
Source screens/tapes/setup.tape

Type "adb-qc --tcpip" Sleep 300ms Enter
Sleep 9s
Type "adb devices" Sleep 300ms Enter
Sleep 3s
