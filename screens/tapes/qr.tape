# Pairing with a QR code. The QR is generated with a random password on every run.
Output screens/qr.gif
Source screens/tapes/settings.tape
Set FontSize 16
Set Height 900
Source screens/tapes/setup.tape

Type "adb-qc --qr" Sleep 300ms Enter
Sleep 6s
# Stop off camera so the GIF ends on the waiting screen.
Hide
Ctrl+C
Sleep 500ms
