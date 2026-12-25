#!/bin/bash
# Installs Full-Luna! for the current user. No administrator password needed.
# The app is copied already unpacked: no mounting, no FUSE.
set -e
cd "$(dirname "$(readlink -f "$0")")"
case "$(uname -m)" in
  x86_64) ARCH=x86_64 ;;
  aarch64) ARCH=arm64 ;;
  *) echo "Unsupported processor: $(uname -m)"; exit 1 ;;
esac
[ -d "app-$ARCH" ] || { echo "This package is not for your processor ($(uname -m)): download the other one."; exit 1; }
DIR="$HOME/Applications/Full-Luna"; DESK="$HOME/.local/share/applications"
mkdir -p "$DIR" "$DESK"
cp -r --remove-destination "app-$ARCH/." "$DIR/"
cp full-luna.png "$DIR/full-luna.png"
chmod +x "$DIR/full-luna" "$DIR/full-luna-bin"
cat > "$DESK/full-luna.desktop" <<D
[Desktop Entry]
Type=Application
Name=Full-Luna
Comment=Unofficial client for Amazon Luna
Exec=$DIR/full-luna
Path=$DIR
Icon=$DIR/full-luna.png
Terminal=false
Categories=Game;
StartupWMClass=full-luna
D
chmod +x "$DESK/full-luna.desktop"
echo "Installed in $DIR"
if command -v steamos-add-to-steam >/dev/null; then steamos-add-to-steam "$DIR/full-luna" || true; fi
echo "If it does not appear in Steam: Games > Add a Non-Steam Game > Browse,"
echo "and choose the file: $DIR/full-luna"
