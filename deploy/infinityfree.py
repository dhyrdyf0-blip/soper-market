"""Package and deploy Qitaf to the designated InfinityFree web root using FTPS."""
import base64
import ftplib
import io
import json
import os
from pathlib import Path
import re
import shutil
import ssl
import subprocess
import sys
import tempfile
import time

ROOT = Path(__file__).resolve().parents[1]
DOMAIN = "qitaf.wuaze.com"
DB_KEYS = {"host": "DB_HOST", "database": "DB_NAME", "user": "DB_USER", "password": "DB_PASSWORD"}
FTP_KEYS = ("FTP_SERVER", "FTP_USERNAME", "FTP_PASSWORD")


def read_settings():
    required = [*DB_KEYS.values(), *FTP_KEYS]
    missing = [key for key in required if not os.getenv(key)]
    if missing:
        raise ValueError("Missing GitHub secrets: " + ", ".join(missing))
    for key in ("DB_HOST", "FTP_SERVER"):
        if not re.fullmatch(r"[a-zA-Z0-9.-]{1,253}", os.environ[key]):
            raise ValueError(f"{key} must contain the hostname only")
    if not re.fullmatch(r"[a-zA-Z0-9_]{1,100}", os.environ["DB_NAME"]):
        raise ValueError("DB_NAME must be the database name only")
    return {name: os.environ[key] for name, key in DB_KEYS.items()}


def package(dst, db):
    commerce = dst / "commerce"
    commerce.mkdir()
    for name in ("database.php", "services.php", "actions.php", "products.php"):
        shutil.copy2(ROOT / "commerce" / name, commerce / name)
    shutil.copy2(ROOT / "market.php", dst / "market.php")
    shutil.copy2(ROOT / "notifications.php", dst / "notifications.php")
    (commerce / ".htaccess").write_text("Require all denied\n")
    payload = base64.b64encode(json.dumps(db, ensure_ascii=False).encode()).decode("ascii")
    secret_config = commerce / "infinityfree.local.php"
    secret_config.write_text(
        "<?php\nif (!defined('QITAF_HOSTED_DATABASE')) { http_response_code(404); exit; }\n"
        f"return json_decode(base64_decode('{payload}', true), true, 512, JSON_THROW_ON_ERROR);\n"
    )
    secret_config.chmod(0o600)
    subprocess.run(["php", "-l", str(secret_config)], check=True, stdout=subprocess.DEVNULL)

    public = dst / "public"
    public.mkdir()
    for path in (ROOT / "public").iterdir():
        if path.suffix in {".png", ".svg", ".woff2", ".css"} or path.name == "cairo-OFL.txt":
            shutil.copy2(path, public / path.name)
    shutil.copytree(ROOT / "public" / "market", public / "market", ignore=shutil.ignore_patterns("*.mjs"))
    market = public / "market"
    # Version the public bundle from its deployed contents, not request/session data.
    from hashlib import sha256
    digest = sha256()
    for path in sorted(p for p in public.rglob("*") if p.is_file()):
        digest.update(path.relative_to(public).as_posix().encode() + b"\0")
        digest.update(sha256(path.read_bytes()).digest())
    version = digest.hexdigest()[:12]
    index = market / "index.html"
    index.write_text(re.sub(
        r'((?:src|href)=")([./A-Za-z0-9_-]+\.(?:css|js|webmanifest))(")',
        lambda m: m[1] + m[2] + "?v=" + version + m[3],
        index.read_text(encoding="utf-8"), flags=re.ASCII
    ), encoding="utf-8")
    worker = market / "sw.js"
    worker.write_text(worker.read_text(encoding="utf-8").replace(
        "const release = '';", f"const release = '{version}';", 1
    ), encoding="utf-8")
    (market / ".htaccess").write_text(
        'DirectoryIndex index.html\n'
        '<FilesMatch "^(index\\.html|sw\\.js)$">\n'
        '  <IfModule mod_headers.c>\n'
        '    Header always set Cache-Control "no-cache, must-revalidate"\n'
        '  </IfModule>\n'
        '</FilesMatch>\n'
    )
    (dst / "index.php").write_text(
        "<?php header('Cache-Control: no-store'); "
        f"header('Location: /public/market/?v={version}' . "
        "(($_GET['portal'] ?? '') === 'management' ? '&portal=management' : ''), true, 302); exit;\n"
    )
    (dst / ".htaccess").write_text(
        'DirectoryIndex index.php\n'
        '<FilesMatch "^(market|notifications)\\.php$">\n'
        '    Require all denied\n'
        '</FilesMatch>\n'
    )


def choose_webroot(ftp):
    original = ftp.pwd()
    for candidate in (f"{DOMAIN}/htdocs", "htdocs"):
        try:
            ftp.cwd(candidate)
            return
        except ftplib.error_perm:
            ftp.cwd(original)
    raise ValueError("No writable InfinityFree web root found")


class FTPSession:
    """Retry interrupted transfers from the current file, not the full package."""

    def __init__(self):
        self.ftp = None
        self.root = None

    def connect(self):
        ftp = ftplib.FTP_TLS(context=ssl.create_default_context(), timeout=35)
        try:
            ftp.connect(os.environ["FTP_SERVER"], 21)
            ftp.auth()
            ftp.login(os.environ["FTP_USERNAME"], os.environ["FTP_PASSWORD"])
            ftp.prot_p()
            if self.root is None:
                choose_webroot(ftp)
                self.root = ftp.pwd()
            else:
                ftp.cwd(self.root)
        except (ftplib.Error, OSError, EOFError, ValueError):
            ftp.close()
            raise
        self.ftp = ftp

    def close(self):
        if self.ftp is not None:
            ftp, self.ftp = self.ftp, None
            ftp.close()

    def run(self, label, operation):
        for delay in (2, 4, 8, 12, 20, None):
            try:
                if self.ftp is None:
                    self.connect()
                return operation(self.ftp)
            except (ftplib.error_temp, OSError, EOFError) as exc:
                if isinstance(exc, ssl.SSLCertVerificationError) or delay is None:
                    raise
                self.close()
                print(f"Transfer interrupted at {label}; retrying in {delay}s.", flush=True)
                time.sleep(delay)


def remote_contents(ftp, name):
    data = io.BytesIO()
    try:
        ftp.retrbinary("RETR " + name, data.write)
    except ftplib.error_perm as exc:
        if str(exc).startswith("550"):
            return None
        raise
    return data.getvalue()


def deploy(dst):
    session = FTPSession()
    priority = [".htaccess", "commerce/.htaccess", "public/market/.htaccess"]
    secret = "commerce/infinityfree.local.php"
    paths = [p.relative_to(dst).as_posix() for p in sorted(dst.rglob("*")) if p.is_file()]
    entrypoints = ["public/market/index.html", "public/market/sw.js", "index.php"]
    order = priority + [p for p in paths if p not in {*priority, *entrypoints}] + entrypoints
    directories = set()
    transferred = reused = 0

    def send_file(ftp, name, content):
        for path in reversed(Path(name).parents):
            directory = path.as_posix()
            if directory == "." or directory in directories:
                continue
            try:
                ftp.mkd(directory)
            except ftplib.error_perm:
                ftp.cwd(directory)
                ftp.cwd(session.root)
            directories.add(directory)
        # Do not download the hosted database configuration. Always upload it only
        # after the enclosing access guard has been verified.
        if name != secret and remote_contents(ftp, name) == content:
            return False
        ftp.storbinary("STOR " + name, io.BytesIO(content))
        if name in priority or name == "index.php":
            if remote_contents(ftp, name) != content:
                raise ValueError("Access protection or entry point could not be verified over FTP")
        return True

    try:
        for name in order:
            payload = (dst / name).read_bytes()
            changed = session.run(name, lambda ftp: send_file(ftp, name, payload))
            transferred += int(changed)
            reused += int(not changed)
            if name != secret:
                print(f"{'Uploaded' if changed else 'Already current'} {name}", flush=True)
    finally:
        session.close()
    print(f"Verified Qitaf deployment for {DOMAIN}: {transferred} uploaded, {reused} already current, {len(order)} total. No files were deleted.")


def main():
    try:
        settings = read_settings()
        with tempfile.TemporaryDirectory() as d:
            path = Path(d)
            package(path, settings)
            if sys.argv[1:] == ["--package-only"]:
                print("Deployment package checks passed; no files uploaded.")
            elif not sys.argv[1:]:
                deploy(path)
            else:
                raise ValueError("Unsupported deploy argument")
    except ftplib.all_errors as exc:
        # Store only an FTP status code; never log account credentials or connection strings.
        status = re.match(r"^\d{3}\b", str(exc))
        print(f"Encrypted FTP upload failed ({status.group() if status else type(exc).__name__}).", file=sys.stderr)
        raise SystemExit(1) from None
    except (ValueError, subprocess.CalledProcessError) as exc:
        print(str(exc), file=sys.stderr)
        raise SystemExit(1) from None


if __name__ == "__main__":
    main()
