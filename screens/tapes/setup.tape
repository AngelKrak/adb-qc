# Hidden shell setup; Source it after any Set overrides (VHS ignores Set after a command).
Hide
Type "export ADB_QC_LANG=en ADB_QC_NO_UPDATE_CHECK=1" Enter
Type `adb-qc() { script -q /dev/null node src/index.js "$@" | screens/tapes/redact.pl; }` Enter
Type `adb() { command adb "$@" | screens/tapes/redact.pl; }` Enter
Type "clear" Enter
# Give clear time to repaint, or the hidden setup flashes in the first frame.
Sleep 1s
Show
