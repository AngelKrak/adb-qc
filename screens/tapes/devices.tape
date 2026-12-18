# Device list: returns a phone in TCP/IP mode to Wireless debugging.
# Start with the phone in TCP/IP mode (adb-qc -t).
Output screens/devices.gif
Source screens/tapes/settings.tape
Source screens/tapes/setup.tape

Type "adb-qc --devices" Sleep 300ms Enter
Sleep 3s
Enter
Sleep 2s
Down@600ms 1
Sleep 600ms
Enter
Sleep 12s
Down
Sleep 500ms
Enter
Sleep 2s
