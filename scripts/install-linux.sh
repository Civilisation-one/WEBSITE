#!/usr/bin/env bash
set -euo pipefail

APP_NAME="Civilisation.One"
REPO_URL="https://github.com/Civilisation-one/WEBSITE.git"
INSTALL_DIR="${HOME}/.local/share/civilisation-one"
BIN_DIR="${HOME}/.local/bin"
APP_DIR="${HOME}/.local/share/applications"
ICON_DIR="${HOME}/.local/share/icons/hicolor/256x256/apps"
DESKTOP_FILE="${APP_DIR}/civilisation-one.desktop"
ICON_FILE="${ICON_DIR}/civilisation-one.jpg"
LAUNCHER="${BIN_DIR}/civilisation-one"

say() { printf '[Civilisation.One] %s\n' "$*"; }
fail() { printf '[Civilisation.One] ERROR: %s\n' "$*" >&2; exit 1; }

for command in git node npm curl; do
  command -v "$command" >/dev/null 2>&1 || fail "Missing prerequisite: $command. Install Git, Node.js (>=20.9), npm and curl, then rerun."
done

node_version="$(node -p 'process.versions.node')"
node_major="${node_version%%.*}"
node_minor="${node_version#*.}"\nnode_minor="${node_minor%%.*}"
if (( node_major < 20 || (node_major == 20 && node_minor < 9) )); then
  fail "Node.js 20.9+ is required; found $node_version."
fi

mkdir -p "$INSTALL_DIR" "$BIN_DIR" "$APP_DIR" "$ICON_DIR"

if [[ -d "$INSTALL_DIR/.git" ]]; then
  say "Updating existing checkout…"
  git -C "$INSTALL_DIR" pull --ff-only
else
  if [[ -e "$INSTALL_DIR" && ! -d "$INSTALL_DIR/.git" ]]; then
    fail "$INSTALL_DIR exists but is not a Git checkout. Move it aside and rerun."
  fi
  say "Downloading website source…"
  git clone --depth 1 "$REPO_URL" "$INSTALL_DIR"
fi

say "Installing Node dependencies…"
npm --prefix "$INSTALL_DIR" install

say "Building production website…"
npm --prefix "$INSTALL_DIR" run build

say "Downloading application icon…"
curl -fsSL "https://raw.githubusercontent.com/Civilisation-one/WEBSITE/main/public/civilisation-one-logo.jpg" -o "$ICON_FILE" || {
  rm -f "$ICON_FILE"
  say "Logo download unavailable; using generic web icon."
  ICON_FILE="web-browser"
}

cat > "$LAUNCHER" <<'LAUNCH'
#!/usr/bin/env bash
set -euo pipefail
APP_DIR="${HOME}/.local/share/civilisation-one"
PORT="${CIV1_PORT:-3000}"
URL="http://127.0.0.1:${PORT}/hub"
PID_FILE="${HOME}/.local/share/civilisation-one/server.pid"
LOG_FILE="${HOME}/.local/share/civilisation-one/server.log"

mkdir -p "$(dirname "$PID_FILE")"
if [[ -f "$PID_FILE" ]] && kill -0 "$(cat "$PID_FILE")" 2>/dev/null; then
  :
else
  rm -f "$PID_FILE"
  (cd "$APP_DIR" && nohup npm run start -- --hostname 127.0.0.1 --port "$PORT" >>"$LOG_FILE" 2>&1 & echo $! > "$PID_FILE")
fi

# Wait briefly for the local service, then open the Hub in the user's browser.
for _ in {1..30}; do
  if curl -fsS "$URL" >/dev/null 2>&1; then break; fi
  sleep 1
done
if command -v xdg-open >/dev/null 2>&1; then
  xdg-open "$URL" >/dev/null 2>&1 &
else
  printf 'Civilisation.One is running at %s\n' "$URL"
fi
LAUNCH
chmod +x "$LAUNCHER"

cat > "$DESKTOP_FILE" <<DESKTOP
[Desktop Entry]
Version=1.0
Type=Application
Name=Civilisation.One
GenericName=Global Intelligence Hub
Comment=Open the Civilisation.One Global Hub
Exec=$LAUNCHER
Icon=$ICON_FILE
Terminal=false
Categories=Network;Science;
StartupNotify=true
DESKTOP
chmod 644 "$DESKTOP_FILE"

# Add a desktop shortcut when the user's desktop directory exists.
DESKTOP_DIR="$(xdg-user-dir DESKTOP 2>/dev/null || printf '%s/Desktop' "$HOME")"
if [[ -d "$DESKTOP_DIR" ]]; then
  cp "$DESKTOP_FILE" "$DESKTOP_DIR/Civilisation.One.desktop"
  chmod +x "$DESKTOP_DIR/Civilisation.One.desktop"
fi

if command -v desktop-file-validate >/dev/null 2>&1; then
  desktop-file-validate "$DESKTOP_FILE" || say "Desktop entry validation reported warnings."
fi

say "Installation complete."
say "Launch from your Applications menu or Desktop shortcut."
say "The website will start locally and open the Global Hub at http://127.0.0.1:3000/hub"
say "Install location: $INSTALL_DIR"
