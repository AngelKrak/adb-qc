# Shared look for every recording. Run tapes from the repository root:
#   ADB_QC_REDACT="192.168.1.11=192.168.1.19" vhs screens/tapes/menu.tape
# Each tape sources this file, sets its own size, then sources setup.tape.
# ADB_QC_REDACT hides real addresses and device names (see redact.pl).
Set Shell "bash"
Set FontSize 22
Set Width 1200
Set Height 760
Set Padding 40
Set WindowBar Colorful
Set Margin 20
Set MarginFill "#222222"
Set BorderRadius 12
Set TypingSpeed 60ms
