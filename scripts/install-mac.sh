#!/bin/bash
# Puts Lock on a Mac: a local copy of the built site, and a Desktop app that serves it at localhost and opens it.
# Run it again to repair or update the app. It never touches what was logged, which lives in the browser.
set -euo pipefail

REPO=https://github.com/shaincarrasco/lock-in.git
PORT=4317
HOME_DIR="$HOME/Library/Application Support/Lock In"
APP="${1:-$HOME/Desktop}/Lock.app"
OLD="${1:-$HOME/Desktop}/Lock In.app"

mkdir -p "$HOME_DIR/www"
if [ -d "$HOME_DIR/www/lock-in/.git" ]; then
  git -C "$HOME_DIR/www/lock-in" pull -q --ff-only
else
  git clone -q --depth 1 --branch gh-pages "$REPO" "$HOME_DIR/www/lock-in"
fi

# The bare address leads to the app too, with its name, for anything that lists local servers.
echo '<!doctype html><title>Lock</title><meta http-equiv="refresh" content="0; url=/lock-in/">' > "$HOME_DIR/www/index.html"

mkdir -p "$APP/Contents/MacOS" "$APP/Contents/Resources"
cat > "$APP/Contents/MacOS/lock-in" <<LAUNCH
#!/bin/bash
DIR="\$HOME/Library/Application Support/Lock In"
URL=http://localhost:$PORT/lock-in/
up() { /usr/bin/curl -fs -m 2 "\$URL" 2>/dev/null | /usr/bin/grep -q '<title>Lock</title>'; }
# Only this Mac can reach it: it listens on 127.0.0.1.
if ! up; then
  nohup /usr/bin/python3 -m http.server $PORT --bind 127.0.0.1 --directory "\$DIR/www" >"\$DIR/server.log" 2>&1 &
  for _ in \$(seq 50); do up && break; sleep 0.1; done
fi
if up; then
  /usr/bin/open "\$URL"
else
  /usr/bin/osascript -e 'display alert "Lock could not start" message "Something else may be using port $PORT. The details are in server.log, in Library, Application Support, Lock In."'
fi
# The newest version is fetched for next time. Offline, the copy already here keeps working.
/usr/bin/git -C "\$DIR/www/lock-in" pull -q --ff-only >/dev/null 2>&1 &
LAUNCH
chmod +x "$APP/Contents/MacOS/lock-in"

cat > "$APP/Contents/Info.plist" <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>CFBundleName</key><string>Lock</string>
  <key>CFBundleIdentifier</key><string>io.github.lock-in.local</string>
  <key>CFBundleExecutable</key><string>lock-in</string>
  <key>CFBundleIconFile</key><string>icon</string>
  <key>CFBundlePackageType</key><string>APPL</string>
  <key>CFBundleShortVersionString</key><string>1.0</string>
  <key>LSUIElement</key><true/>
</dict></plist>
PLIST

ICONS=$(mktemp -d)/icon.iconset
mkdir -p "$ICONS"
for s in 16 32 128 256 512; do
  sips -z $s $s "$HOME_DIR/www/lock-in/lock-512.png" --out "$ICONS/icon_${s}x${s}.png" >/dev/null
  [ $s = 512 ] || sips -z $((s * 2)) $((s * 2)) "$HOME_DIR/www/lock-in/lock-512.png" --out "$ICONS/icon_${s}x${s}@2x.png" >/dev/null
done
iconutil -c icns "$ICONS" -o "$APP/Contents/Resources/icon.icns"
touch "$APP"
# It used to be called Lock In.
if grep -q io.github.lock-in.local "$OLD/Contents/Info.plist" 2>/dev/null; then rm -rf "$OLD"; fi
echo "Ready: $APP opens http://localhost:$PORT/lock-in/"
