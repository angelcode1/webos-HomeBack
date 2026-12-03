#!/usr/bin/env bash
# Patches the built .ipk to add an `Installed-Size` field to its control file.
#
# @webosbrew/webos-packager-plugin (as of 2.0.4, the latest release) never writes
# Installed-Size into the control section, and offers no public option to inject one
# (appendControlSection's `overrides` param is private and always called with no
# arguments). webosbrew/apps-repo's own submission linter requires this field to read
# the IPK's appinfo.json, so without it every PR against apps-repo fails CI. This
# works around the upstream gap until the plugin fixes it, by unpacking the ipk's ar
# archive, adding the field to the control file, and repacking it.
set -euo pipefail

IPK="$(cd "$(dirname "$1")" && pwd)/$(basename "$1")"
WORKDIR="$(mktemp -d)"
trap 'rm -rf "$WORKDIR"' EXIT

cp "$IPK" "$WORKDIR/orig.ipk"
cd "$WORKDIR"
ar x orig.ipk

mkdir -p control_extract data_extract
tar xzf control.tar.gz -C control_extract
tar xzf data.tar.gz -C data_extract

INSTALLED_SIZE="$(du -sk data_extract | cut -f1)"
echo "Computed Installed-Size: ${INSTALLED_SIZE} KiB"

sed -i "/^Architecture:/a Installed-Size: ${INSTALLED_SIZE}" control_extract/control

# The plugin also omits webOS-Packager-Version, which apps-repo's ipk-verify
# requires (else "looks hand-rolled"). ares-package itself writes the literal x.y.x.
grep -q '^webOS-Packager-Version:' control_extract/control \
  || echo 'webOS-Packager-Version: x.y.x' >> control_extract/control

rm -f control.tar.gz
tar czf control.tar.gz -C control_extract control

rm -f patched.ipk
# Do NOT repack with GNU `ar rc`: its default deterministic mode writes member
# mode "644" (no S_IFREG bit) and GNU-style "name/" identifiers. webOS's
# BusyBox-based opkg rejects that ("unrecognized file type"), so the TV reports
# -5 "ipk verified failed" (issues #75, #79). Write the same header format the
# webos-packager-plugin itself emits: bare names and mode 100644.
node -e '
const fs = require("fs");
const [out, ...members] = process.argv.slice(1);
const mtime = Math.floor(Date.now() / 1000).toString();
const parts = [Buffer.from("!<arch>\n")];
for (const name of members) {
  const body = fs.readFileSync(name);
  parts.push(Buffer.from(
    name.padEnd(16) + mtime.padEnd(12) + "0".padEnd(6) + "0".padEnd(6) +
    "100644".padEnd(8) + body.length.toString().padEnd(10) + "`\n"));
  parts.push(body);
  if (body.length % 2) parts.push(Buffer.from("\n"));
}
fs.writeFileSync(out, Buffer.concat(parts));
' patched.ipk debian-binary control.tar.gz data.tar.gz

cp patched.ipk "$IPK"
echo "Patched $IPK in place."
