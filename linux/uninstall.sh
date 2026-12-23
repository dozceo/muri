#!/bin/sh
[ "$(id -u)" = 0 ] || { echo "Run it with: sudo sh linux/uninstall.sh"; exit 1; }
rm -f /usr/share/wayland-sessions/muri.desktop; rm -rf /opt/muri
echo "Removed. Your files, and the programs installed alongside it, are still there."
