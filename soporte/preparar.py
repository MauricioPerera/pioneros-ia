"""Genera el Compose público de la clase usando solo el original con SHA-256 comprobado."""
from pathlib import Path
import base64,hashlib,urllib.request,zlib
base=Path(__file__).resolve().parent
url='https://raw.githubusercontent.com/MauricioPerera/ladybird-agentic/352147177a652172ce835a78b4c9c0ab4ce7ab1e/docker-compose.yaml'
with urllib.request.urlopen(url,timeout=25) as r:data=r.read()
if hashlib.sha256(data).hexdigest()!='f1324569f7408fa278b614a24ce0dee5e927286c6453ecf898a1fba3cc13cb4c':raise ValueError('Revisar el Compose original')
code=(base/'puente.py').read_bytes().replace(b'\r\n',b'\n')
compile(code,'puente.py','exec')
payload=base64.b64encode(zlib.compress(code,9)).decode()
s=data.decode().replace('      LB_PAIRING:', '''      LB_TEMPORALES: "${LB_TEMPORALES:-0}"
      LB_REINTENTOS: "${LB_REINTENTOS:-}"
      LB_ENLACE: "${LB_ENLACE:-}"
      LB_PROBAR_FOLIO: "${LB_PROBAR_FOLIO:-0}"
      LB_VINCULAR_DOT: "${LB_VINCULAR_DOT:-0}"
      LB_PAIRING:''')
s=s.replace('git ca-certificates >/dev/null','git ca-certificates python3 >/dev/null')
s=s.replace('        exec bash Tools/Hostinger/boot.sh','''        cd Tools/Hostinger
        git restore --source=HEAD -- boot.sh serve.py tls.sh prepare.py
        sed -i '/^if not native.exists():/i if native.exists():\\n    try: verify.native(native)\\n    except ValueError:\\n        print("Rebuilding verified browser runtime")\\n        shutil.rmtree(native)' prepare.py
        python3 -IB -c "import zlib,base64;open('/run/pioneros.py','wb').write(zlib.decompress(base64.b64decode('PAYLOAD')))"
        python3 -IB -c "import hashlib,pathlib,urllib.request; p=pathlib.Path('/opt/assets/album-HASH.py'); p.parent.mkdir(exist_ok=True,parents=True); data=p.read_bytes() if p.exists() else urllib.request.urlopen('https://raw.githubusercontent.com/MauricioPerera/pioneros-ia/606df5671cf12ee79e9369b3ecb758067cab8bb8/soporte/album.py',timeout=30).read(); assert hashlib.sha256(data).hexdigest()=='HASH'; p.write_bytes(data) if not p.exists() else None; pathlib.Path('/run/album.py').write_bytes(data)"
        sed -i '/^python3 -I -B prepare.py/a python3 -IB /run/album.py' boot.sh
        sed -i '/^bash state.sh/a python3 -IB /run/pioneros.py; python3 -IB /run/avisos.py --receipts' boot.sh
        (
          for i in {1..210}; do
            if test -e /run/lb-ready;then
              sleep 8
              bash health.sh && echo 'HTTPS y MCP listos'
              python3 -IBu check-browser.py
              break
            fi
            sleep 5
          done
        ) &
        exec bash boot.sh'''.replace('PAYLOAD',payload).replace('HASH',hashlib.sha256((base/'album.py').read_bytes().replace(b'\r\n',b'\n')).hexdigest()))
avisos=(base/'avisos.py').read_bytes().replace(b'\r\n',b'\n')
compile(avisos,'avisos.py','exec')
loader=next(line for line in s.splitlines() if "pathlib.Path('/run/album.py')" in line)
extra=(loader.replace('album','avisos')
       .replace('606df5671cf12ee79e9369b3ecb758067cab8bb8','41f7d3d058d12585704a6064b499e8a10dbada5f')
       .replace(hashlib.sha256((base/'album.py').read_bytes().replace(b'\r\n',b'\n')).hexdigest(),hashlib.sha256(avisos).hexdigest()))
s=s.replace(loader,loader+'\n'+extra).replace("a python3 -IB /run/album.py'","a python3 -IB /run/album.py; python3 -IB /run/avisos.py'")
if len(s.encode())>8192 or payload not in s:raise ValueError('Compose incompatible')
(base/'docker-compose.yaml').write_bytes(s.encode())
