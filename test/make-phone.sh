#!/bin/sh
# Builds test/phone.html: the game plus a probe that reports errors and frame times to the local server's log.
cd "$(dirname "$0")/.." && sed 's|<head>|<head><base href="../"><script src="test/probe.js"></script>|' index.html > test/phone.html
