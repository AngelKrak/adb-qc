# Pairing with a code. Needs a phone showing Wireless debugging > Pair device with pairing code.
# The published GIF types the phone's one-time code after the prompt (Type "123456" Enter); it is
# left out here because it changes every time.
Output screens/pair.gif
Source screens/tapes/settings.tape
Source screens/tapes/setup.tape

Type "adb-qc --pair" Sleep 300ms Enter
# With a single phone announced there is no device list: adb-qc goes straight to the code prompt.
Sleep 5s
# Stop off camera so the GIF ends on the waiting screen.
Hide
Ctrl+C
Sleep 500ms
