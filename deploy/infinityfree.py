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
    (public / "market" / ".htaccess").write_text("DirectoryIndex index.html\n")
    (dst / "index.php").write_text("<?php header('Location: /public/market/', true, 302); exit;\n")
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


def deploy(dst):
    with ftplib.FTP_TLS(context=ssl.create_default_context(), timeout=35) as ftp:
        ftp.connect(os.environ["FTP_SERVER"], 21)
        ftp.login(os.environ["FTP_USERNAME"], os.environ["FTP_PASSWORD"])
        ftp.prot_p()
        choose_webroot(ftp)
        root = ftp.pwd()
        for path in sorted((p for p in dst.rglob("*") if p.is_dir()), key=lambda p: len(p.parts)):
            relative = path.relative_to(dst).as_posix()
            try:
                ftp.mkd(relative)
            except ftplib.error_perm:
                ftp.cwd(relative)
                ftp.cwd(root)
        # Protect server-side configuration before uploading it. Publish the entry point last.
        priority = [".htaccess", "commerce/.htaccess"]
        paths = [p.relative_to(dst).as_posix() for p in sorted(dst.rglob("*")) if p.is_file()]
        order = priority + [p for p in paths if p not in {*priority, "index.php"}] + ["index.php"]
        for name in order:
            with (dst / name).open("rb") as content:
                ftp.storbinary("STOR " + name, content)
            if name in priority:
                check = io.BytesIO()
                ftp.retrbinary("RETR " + name, check.write)
                if check.getvalue() != (dst / name).read_bytes():
                    raise ValueError("Access protection could not be verified over FTP")
        ftp.voidcmd("TYPE I")
        if ftp.size("index.php") != (dst / "index.php").stat().st_size:
            raise ValueError("Deployed entry point size does not match")
        print(f"Uploaded {len(order)} files via encrypted FTP for {DOMAIN}. No files were deleted.")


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
