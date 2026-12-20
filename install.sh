#!/bin/bash
# Download the latest DexFinder release for the current platform.
set -euo pipefail

REPO="JuneLeGency/dexfinder"
INSTALL_DIR="${INSTALL_DIR:-/usr/local/bin}"
OS=$(uname -s | tr '[:upper:]' '[:lower:]')
ARCH=$(uname -m)
case "$ARCH" in
    x86_64|amd64) ARCH=amd64 ;;
    arm64|aarch64) ARCH=arm64 ;;
    *) echo "Unsupported architecture: $ARCH" >&2; exit 1 ;;
esac

EXT=""
case "$OS" in
    darwin|linux) SUFFIX=tar.gz ;;
    mingw*|msys*|cygwin*)
        OS=windows
        SUFFIX=zip
        EXT=.exe
        if [ "$ARCH" != amd64 ]; then echo "Windows requires amd64" >&2; exit 1; fi ;;
    *) echo "Unsupported OS: $OS" >&2; exit 1 ;;
esac

WORK=$(mktemp -d)
trap 'rm -rf "$WORK"' EXIT
# Resolve one release for both downloads without requiring GitHub API quota.
LATEST=$(curl -fsSLI --retry 3 -o /dev/null -w '%{url_effective}' "https://github.com/$REPO/releases/latest")
TAG=${LATEST##*/}
[[ "$TAG" =~ ^v[0-9]+\.[0-9]+\.[0-9]+$ ]] || { echo "Invalid release tag" >&2; exit 1; }
BASE="https://github.com/$REPO/releases/download/$TAG"
NAME="dexfinder-$OS-$ARCH"
ARCHIVE="$NAME.$SUFFIX"
echo "Downloading DexFinder $TAG for $OS/$ARCH..."
curl -fsSL --retry 3 "$BASE/$ARCHIVE" -o "$WORK/$ARCHIVE"
curl -fsSL --retry 3 "$BASE/checksums.txt" -o "$WORK/checksums.txt"
(
    cd "$WORK"
    awk -v file="$ARCHIVE" '$2 == file {print}' checksums.txt > selected.sha256
    if command -v sha256sum >/dev/null; then
        sha256sum -c selected.sha256
    else
        shasum -a 256 -c selected.sha256
    fi
    if [ "$SUFFIX" = zip ]; then
        unzip -q "$ARCHIVE"
    else
        tar xzf "$ARCHIVE"
    fi
)

install_command() {
    if [ -w "$INSTALL_DIR" ] || { [ ! -e "$INSTALL_DIR" ] && [ -w "$(dirname "$INSTALL_DIR")" ]; }; then
        "$@"
    else
        sudo "$@"
    fi
}
install_command mkdir -p "$INSTALL_DIR"
install_command install -m 755 "$WORK/$NAME$EXT" "$INSTALL_DIR/dexfinder$EXT"
# Older archives contain only the Go CLI.
if [ -f "$WORK/dexfinder-rs$EXT" ]; then
    install_command install -m 755 "$WORK/dexfinder-rs$EXT" "$INSTALL_DIR/dexfinder-rs$EXT"
fi
echo "Installed DexFinder $TAG in $INSTALL_DIR"
