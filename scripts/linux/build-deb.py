"""Repackage a verified portable archive as a root-owned Debian binary package."""
import gzip
import hashlib
import io
import os
import shutil
import sys
import tarfile
import tempfile
import xml.etree.ElementTree as ET
from pathlib import Path, PurePosixPath


SCRIPTS = Path(__file__).resolve().parent
APP = "./opt/pixel-repair-lab"


def add(tar, name, data=b"", mode=0o644, directory=False):
    info = tarfile.TarInfo(name)
    info.mode = mode
    if directory:
        info.type = tarfile.DIRTYPE
        tar.addfile(info)
    else:
        info.size = len(data)
        tar.addfile(info, io.BytesIO(data))


def contents(path):
    return path.read_bytes().replace(b"\r\n", b"\n")


def icon():
    # Package the same vector mascot in the formats expected by each desktop.
    vector = ET.parse(SCRIPTS.parent.parent / "native/android/res/drawable/sprout.xml").getroot()
    ns = "{http://schemas.android.com/apk/res/android}"
    svg = ET.Element("svg", xmlns="http://www.w3.org/2000/svg", viewBox="0 0 72 72")
    for child in vector.findall("path"):
        ET.SubElement(svg, "path", fill=child.attrib[ns + "fillColor"], d=child.attrib[ns + "pathData"])
    return ET.tostring(svg)


def add_apps(tar):
    for path in ("./usr", "./usr/bin", "./usr/share", "./usr/share/applications", "./usr/share/icons",
                 "./usr/share/icons/hicolor", "./usr/share/icons/hicolor/scalable", "./usr/share/icons/hicolor/scalable/apps"):
        add(tar, path, mode=0o755, directory=True)
    add(tar, APP + "/desktop.mjs", contents(SCRIPTS / "desktop.mjs"))
    add(tar, "./usr/bin/pixel-repair-lab", b'#!/bin/sh\nexec /opt/pixel-repair-lab/runtime/bin/node /opt/pixel-repair-lab/desktop.mjs "$@"\n', 0o755)
    add(tar, "./usr/share/applications/pixel-repair-lab.desktop", contents(SCRIPTS / "pixel-repair-lab.desktop"))
    add(tar, "./usr/share/icons/hicolor/scalable/apps/pixel-repair-lab.svg", icon())


def write_data(source, target):
    prefix = source.name[:-len(".tar.gz")]
    total = 0
    seen = set()
    with source.open("rb") as stream, tarfile.open(fileobj=stream, mode="r|gz") as portable:
        with target.open("wb") as raw, gzip.GzipFile(filename="", fileobj=raw, mode="wb", mtime=0, compresslevel=1) as zipped:
            with tarfile.open(fileobj=zipped, mode="w|", format=tarfile.GNU_FORMAT) as tar:
                add(tar, "./opt", mode=0o755, directory=True)
                for item in portable:
                    path = PurePosixPath(item.name)
                    if not path.parts or path.parts[0] != prefix or ".." in path.parts or not (item.isdir() or item.isfile()):
                        raise ValueError(f"Unexpected portable archive member: {item.name}")
                    rest = path.parts[1:]
                    member = "/".join(rest)
                    if member in seen:
                        raise ValueError(f"Duplicate member: {item.name}")
                    seen.add(member)
                    info = tarfile.TarInfo("/".join((APP, *rest)))
                    info.mode = 0o755 if item.isdir() or item.mode & 0o111 else 0o644
                    if item.isdir():
                        info.type = tarfile.DIRTYPE
                        tar.addfile(info)
                    elif member == "labs/prepare.sh":
                        data = contents(SCRIPTS.parent / "portable/labs-prepare.sh")
                        add(tar, info.name, data, 0o755)
                        total += len(data)
                    else:
                        info.size = item.size
                        tar.addfile(info, portable.extractfile(item))
                        total += item.size
                required = {"runtime/bin/node", "labs/prepare.sh", "server/index.mjs", "dist/index.html", "labs/portable/python.tar.gz"}
                if not required <= seen:
                    raise ValueError(f"Incomplete portable game: missing {required - seen}")
                add_apps(tar)
    return (total + 1023) // 1024


def append_ar(output, name, source, length):
    header = f"{name + '/':<16}{0:<12}{0:<6}{0:<6}{'100644':<8}{length:<10}`\n".encode("ascii")
    if len(header) != 60:
        raise ValueError("Invalid Debian archive member")
    output.write(header)
    shutil.copyfileobj(source, output, 1024 * 1024)
    if length % 2:
        output.write(b"\n")


def checksum(path):
    digest = hashlib.sha256()
    with path.open("rb") as f:
        for block in iter(lambda: f.read(1024 * 1024), b""):
            digest.update(block)
    return digest.hexdigest()


def build(source, output, version, arch):
    expected, filename = Path(str(source) + ".sha256").read_text().split()
    if filename != source.name or checksum(source) != expected:
        raise ValueError("Portable archive checksum mismatch: " + str(source))
    with tempfile.TemporaryDirectory(dir=output.parent) as temporary:
        stage = Path(temporary)
        data = stage / "data.tar.gz"
        size = write_data(source, data)
        control = f"""Package: pixel-repair-lab
Version: {version}
Architecture: {arch}
Maintainer: Pixel Repair Lab <maintainers@localhost>
Section: education
Priority: optional
Depends: libc6 (>= 2.28), libstdc++6, libgcc-s1, util-linux, xdg-utils | libglib2.0-bin, tar, gzip
Installed-Size: {size}
Description: Offline programming lessons and games for children
 Includes the complete workshop, game engine, Python labs and desktop launcher.
"""
        metadata = io.BytesIO()
        with gzip.GzipFile(fileobj=metadata, mode="wb", mtime=0) as compressed:
            with tarfile.open(fileobj=compressed, mode="w|", format=tarfile.GNU_FORMAT) as tar:
                add(tar, "./control", control.encode())
        metadata.seek(0)
        built = stage / output.name
        with built.open("wb") as result, data.open("rb") as payload:
            result.write(b"!<arch>\n")
            append_ar(result, "debian-binary", io.BytesIO(b"2.0\n"), 4)
            append_ar(result, "control.tar.gz", metadata, len(metadata.getbuffer()))
            append_ar(result, "data.tar.gz", payload, data.stat().st_size)
        digest = checksum(built)
        os.replace(built, output)
        Path(str(output) + ".sha256").write_text(digest + "  " + output.name + "\n", encoding="ascii")
        print(f"{output} ({output.stat().st_size // 1048576} MiB)")


if __name__ == "__main__":
    build(Path(sys.argv[1]), Path(sys.argv[2]), sys.argv[3], sys.argv[4])
