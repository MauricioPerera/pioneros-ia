"""Complemento del Compose de Ladybird. Se ejecuta después de state.sh, antes de TLS."""
from pathlib import Path
import os, re, sqlite3, hashlib, time, subprocess
from urllib.parse import urlsplit,parse_qs

def change(path,old,new):
    p=Path(path)
    s=p.read_text()
    if s.count(old)!=1: raise ValueError('Versión de Ladybird no compatible')
    p.write_text(s.replace(old,new))

def dot():
    # El cliente debe haber probado ya su receptor propio en este mismo servidor.
    path=Path('/data/secrets/pioneros-dot')
    if not path.exists() and os.getenv('LB_VINCULAR_DOT')=='1':
        db=Path('/data/codex-webhook/events.sqlite')
        if db.is_file():
            try:
                with sqlite3.connect('file:'+str(db)+'?mode=ro',uri=True) as c:
                    rows=c.execute("""SELECT DISTINCT s.owner,c.client_id FROM demo_subscriptions s
                      JOIN mcp_subscription_scopes c ON s.id=c.id
                      JOIN mcp_verified_event_registrations v ON v.id=s.id AND v.owner=s.owner
                       AND v.topic=s.topic AND v.client_id=c.client_id
                      WHERE s.owner='operador' AND s.topic='whatsapp' AND c.container_id='personal'
                       AND c.include_self=1 AND s.expires_at>?""",(int(time.time()*1000),)).fetchall()
                if len(rows)==1:
                    with path.open('x') as fp:fp.write(hashlib.sha256('|'.join(rows[0]).encode()).hexdigest())
                else: print('Dot pendiente. Verificar el receptor de Mensaje para ti.')
            except sqlite3.Error:print('Dot pendiente. Revisar el estado de la suscripción.')
    if path.is_file():
        if not re.fullmatch('[0-9a-f]{64}',path.read_text()):raise ValueError('Registro de Dot inválido')
        change('serve.py','extra=dict(MCP_PUBLIC_URL=',"extra=dict(PIONEROS_DOT_CLIENT=Path('/data/secrets/pioneros-dot').read_text(),MCP_PUBLIC_URL=")
        print('Cliente de Dot vinculado')

def folio():
    root=os.getenv('LB_FOLIO','')
    marker=Path('/data/secrets/pioneros-folio')
    if marker.exists() and marker.read_text()!=root:raise RuntimeError('El origen de Folio cambió')
    if not root:
        print('Folio pendiente de configuración')
        return
    domain=os.environ['LB_DOMAIN']
    folder=Path('/data/ladybird-folio-bridge')
    bridge='/opt/ladybird-folio-bridge/bridge.py'
    cmd=['runuser','-u','lbfolio','--','python3','-B',bridge]
    if (folder/'folio.token').exists():
        if not marker.exists():raise RuntimeError('Folio ya existe. Conservar la configuración original')
        if not (folder/'folio.client').is_file():raise ValueError('Revisar cliente de Folio')
        change(bridge,"print('Folio conectado a',c['project'])",
               "names={t['name'] for t in rpc('folio','tools/list',{})['tools']}\n   if not {'folio_read_text','folio_propose_text'}<=names:raise ValueError('Texto completo pendiente')"+"""
   if os.getenv('LB_PROBAR_FOLIO')=='1':
    prueba=read('pioneros.prueba')
    if not prueba:
     prueba={'fecha':dt.datetime.now(dt.timezone.utc).isoformat(timespec='milliseconds').replace('+00:00','Z')}
     save('pioneros.prueba',prueba)
    msg='La próxima clase es sobre automatizaciones'
    if 'id' not in prueba:
     source=dict(tipo='pioneros',clave='prueba-pioneros-05',observacion='inicial',observado=prueba['fecha'])
     data=dict(proyecto=c['project'],entidad='pioneros',origen=source,datos=[dict(campo='titulo',valor='Prueba Pioneros 05')])
     res=folio('propose_text',base=c['head'],aporte=data,texto=msg)
     prueba['id']=res['id']
     save('pioneros.prueba',prueba)
    for espera in (0,2,5,10):
     time.sleep(espera)
     try: recibido=folio('read_text',id=prueba['id'])['texto']
     except (KeyError,ValueError,requests.RequestException):continue
     if recibido!=msg:raise ValueError('Lectura distinta')
     break
    else:raise ValueError('Lectura pendiente')
    print('Prueba Pioneros 05 verificada')""")
        result=subprocess.run(cmd+['check'],cwd=folder,capture_output=True,timeout=145)
        print('Folio con escritura y herramientas de texto' if result.returncode==0 else 'Folio requiere revisión. Se conservó el acceso existente.')
        if result.returncode==0 and b'Prueba Pioneros 05 verificada' in result.stdout:print('Prueba Pioneros 05 verificada')
        return
    key=os.environ.get('LB_ENLACE','')
    if not re.fullmatch('[a-f0-9]{48}',key):
        print('Folio pendiente. Preparar enlace privado.')
        return
    callback='https://'+domain+'/pioneros/folio'

    if not marker.exists():
        if (folder/'folio.client').exists():raise ValueError('Revisar autorización anterior')
        marker.write_text(root)
    change(bridge,'http://127.0.0.1:16283/folio',callback)
    result=subprocess.run(cmd+['folio'],capture_output=True,text=True,cwd=folder,timeout=50)
    url=result.stdout.strip()
    if result.returncode or not url.startswith(root+'/authorize?'):
        print('Folio rechazó el registro. Comprobar CLIENT_ORIGINS y permisos.')
        return
    if not re.fullmatch(r'[A-Za-z0-9./:%_?&=+~-]+',url):raise ValueError('URL inválida')
    q=parse_qs(urlsplit(url).query)
    if q.get('redirect_uri')!=[callback] or q.get('code_challenge_method')!=['S256']:raise ValueError('Destino inválido')
    # El servidor interno valida el estado, la caducidad y PKCE. Nunca se publica su puerto.
    config='''location = /pioneros/iniciar/KEY {
    access_log off;
    add_header Cache-Control no-store always;
    add_header Referrer-Policy no-referrer always;
    return 302 "URL";
  }
  location = /pioneros/folio {
    access_log off;
    limit_except GET { deny all; }
    add_header Referrer-Policy no-referrer always;
    proxy_pass http://127.0.0.1:16283/folio;
    proxy_pass_request_headers off;
    proxy_pass_request_body off;
    proxy_set_header Content-Length "";
    proxy_hide_header Server;
  }'''.replace('KEY',key).replace('URL',url)
    conf=Path('/run/pioneros-folio.conf')
    conf.write_text(config)
    conf.chmod(0o600)
    needle='  include /etc/nginx/snippets/ladybird-private-mcp.nginx.conf;'
    change('tls.sh',needle,'  include /run/pioneros-folio.conf;\n'+needle)
    print('Folio pendiente de consentimiento. Enlace listo por 20 minutos.')

os.umask(0o077)
dot()
try:folio()
except (ValueError,subprocess.TimeoutExpired) as e:print('Folio pendiente',type(e).__name__)
