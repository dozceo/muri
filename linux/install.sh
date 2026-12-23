#!/bin/sh
# Adds "Muri" to the login screen on Ubuntu or Debian. Your normal desktop stays, and uninstall.sh removes this.
set -e
[ "$(id -u)" = 0 ] || { echo "Run it with: sudo sh linux/install.sh"; exit 1; }
cd "$(dirname "$0")/.."
apt-get update
apt-get install -y labwc xwayland foot swaylock swayidle wdisplays pavucontrol network-manager libglib2.0-bin nodejs npm
rm -rf /opt/muri.new && mkdir -p /opt/muri.new
cp -r *.cjs NEWS.md package.json icon.png icon.ico desk-helper.ps1 room linux /opt/muri.new/
( cd /opt/muri.new && npm install --no-audit --no-fund && { [ -x node_modules/electron/dist/electron ] || node node_modules/electron/install.js; } )
[ -x /opt/muri.new/node_modules/electron/dist/electron ] || { echo "The app did not finish downloading. Check your internet and run this again."; exit 1; }
chown root:root /opt/muri.new/node_modules/electron/dist/chrome-sandbox && chmod 4755 /opt/muri.new/node_modules/electron/dist/chrome-sandbox
chmod 755 /opt/muri.new/linux/muri-session /opt/muri.new/linux/start-room
rm -rf /opt/muri && mv /opt/muri.new /opt/muri
install -Dm644 /opt/muri/linux/muri.desktop /usr/share/wayland-sessions/muri.desktop
echo "Done. Log out, pick your name, click the gear, choose Muri, and log in."
