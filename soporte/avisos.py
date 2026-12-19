"""Contrato de eventos del emisor de Ladybird. Aplicar tras album.py."""
import json
import os
from pathlib import Path
import re
import sys

def receipts():
    # Run as the existing bridge user, after its OAuth check. No access token,
    # message, phone number or link crosses into the browser process.
    from bridge import folio
    data = folio('contract').get('recibos_personal')
    if not isinstance(data,dict): raise ValueError('Receipts unavailable')
    print(json.dumps(data))

def prepare_recovery():
    import grp, subprocess
    marker = Path('/data/secrets/pioneros-folio')
    folder = Path('/data/ladybird-folio-bridge')
    if not (marker.is_file() and marker.read_text()==os.getenv('LB_FOLIO') and
            (folder/'folio.token').is_file() and (folder/'events.db').is_file()): return
    try:
        Path('/run/avisos.py').chmod(0o644)
        proc = subprocess.run(['runuser','-u','lbfolio','--','python3','-IB','/run/avisos.py','--read-receipts'],
            capture_output=True,check=True,cwd=folder,timeout=30)
        data = json.loads(proc.stdout)
        keys, hashes = data['messages'], data['files']
        video=data.get('video')
        if video is not None:
            if (not isinstance(video,dict) or set(video)!={'chat','key','ts'} or
                not re.fullmatch('[0-9a-f]{16}',video['chat']) or
                not re.fullmatch('[0-9a-f]{32}',video['key']) or type(video['ts'])!=int):
                raise ValueError('Invalid video receipt')
        if not all(re.fullmatch('[0-9a-f]{32}',k) and type(t)==int for k,t in keys.items()): return
        if not all(re.fullmatch('[0-9a-f]{64}',h) for h in hashes): return
        path = Path('/run/lb-receipts.json')
        with path.open('x') as out:
            os.fchmod(out.fileno(),0o600)
            json.dump(data,out)
        os.chown(path,0,grp.getgrnam('ladybird-ui').gr_gid)
        path.chmod(0o640)
        print('Personal recovery candidates',len(keys))
        print('Group video recovery candidates',int(video is not None))
    except subprocess.CalledProcessError as e:
        trace=e.stderr.decode(errors='ignore')
        lines=re.findall(r'File "[^"]*/(avisos|bridge)\.py", line (\d+)',trace)
        kinds=re.findall(r'^([A-Za-z]+(?:Error|Exception)):',trace,re.M)
        print('Personal recovery deferred',e.returncode,lines[-4:],kinds[-1:])
    except Exception as e:
        print('Personal recovery deferred',type(e).__name__)

if sys.argv[1:]==['--read-receipts']:
    sys.path.append('/opt/ladybird-folio-bridge')
    receipts()
    sys.exit(0)
if sys.argv[1:]==['--receipts']:
    Path('/run/lb-receipts.json').unlink(missing_ok=True)
    prepare_recovery()
    sys.exit(0)

base = Path('/opt/ladybird-dot-forwarder')
if len(sys.argv) == 3 and sys.argv[1] == '--check':
    base = Path(sys.argv[2])

def patch(name, pairs):
    path = base / name
    code = path.read_text(encoding='utf8')
    for old, new in pairs:
        if code.count(old) != 1:
            raise ValueError(f'Revisar {name}, {code.count(old)} coincidencias en {old[:42]!r}')
        code = code.replace(old, new)
    path.write_text(code, encoding='utf8', newline='\n')

# Solo se reintentan entregas bloqueadas identificadas individualmente.
# La lista nunca contiene teléfonos, texto, URL de descarga ni claves OAuth.
retry = list(filter(None, os.getenv('LB_REINTENTOS', '').split(',')))
if len(retry) > 20 or any(not re.fullmatch('[0-9a-f]{64}', item) for item in retry):
    raise ValueError('Lista de entregas inválida')

# No inferir privacidad por la ausencia de una propiedad en el webhook.
# El observador resuelve la conversación antes de aceptar el mensaje.
privacy = """const conversation = window.require('WAWebCollections').Chat.get(message.id.remote) ?? message.chat;
        if (!conversation || message.isViewOnce || message.isViewOnceV2 || message.isViewOnceV2Extension) return null;
        const temporary = !!(message.isEphemeral || Number(message.ephemeralDuration)>0 || Number(conversation.ephemeralDuration)>0);
        """
patch('whatsapp-attachment-events.js', [
    ('const messageId = serialize(message?.id);', 'if (!remote) return null;\n        '+privacy+'const messageId = serialize(message.id);'),
    ('if(message.isViewOnceV2Extension)return null;', 'if (temporary && !(message.chat?.ephemeralDuration>0 || message.isEphemeral || message.ephemeralDuration>0)) return null;'),
    ('messageId,\n            watchId: watch.id,', '''messageId, temporary, fromMe:message.id.fromMe,
            ...(!temporary && ((self && message.type==='image') ||
                (multi && message.type==='video' && remote.endsWith('@g.us') &&
                 message.id.fromMe===false && !conversation.groupMetadata?.isNotParticipant)) ? {
                recoveryKey:remote+'|'+(message.id.id||messageId),
                recoveryHash:message.filehash??message.mediaObject?.filehash
            }:{}),
            watchId: watch.id,'''),
    ('size: blob.size,', 'size: blob.size, temporary:current.temporary,'),
])
patch('whatsapp-selected-chats.js', [
    ('if (message.isViewOnce ||', privacy+'if (temporary || message.isViewOnce ||'),
])
patch('whatsapp-self-signal.js', [
    ('const id = message.id.id;', privacy+'if (temporary) return;\n        const id = message.id.id;'),
])
patch('personal.mjs', [
    ('if(c?.isGroup&&', 'if(!c)return;\n        if(c?.isGroup&&'),
    ('return {account,chat,self:', 'return {temporary:!!(m.isEphemeral||Number(m.ephemeralDuration)>0||Number(c.ephemeralDuration)>0),account,chat,self:'),
])
patch('dot-forwarder.mjs', [
    ('const subscribedTabs = new Set();', '''const subscribedTabs = new Set();
// Startup only. Native invalidations handle messages after restoration.
// A closed tab during normal use is not an instruction to reopen it.
let restoreTimer;
let restoreAttempt = 0;
function schedulePersonalRestore() {
    // Let the browser finish startup and the one-shot MCP diagnostic first.
    const delay = [22000, 5000, 15000, 30000, 60000][restoreAttempt++];
    if (delay === undefined || stopEvents.signal.aborted) return;
    restoreTimer = setTimeout(() => wakeup("restore-personal"), delay);
}
stopEvents.signal.addEventListener("abort", () => clearTimeout(restoreTimer), {once:true});
async function restorePersonal() {
    const id = "personal";
    if (!target || target.expires <= Date.now() ||
        !target.scopes?.some(scope => scope.containerId === id) ||
        !eventPermission(id) || !readingAllowed(id)) return;
    if (!browser.allowed.has(id)) return schedulePersonalRestore();
    if (await resolveTab(id, browser.tabs) !== undefined) return;
    try {
        await tool("open_tab", {url:"https://web.whatsapp.com/", container_id:id,
            activate:false, wait_for_load:false});
        // Re-read and subscribe to this tab before attaching observers.
        await reconcileBrowser();
        if (await resolveTab(id, browser.tabs) === undefined) schedulePersonalRestore();
    } catch {
        // An uncertain open is reconciled against the live list before retry.
        schedulePersonalRestore();
    }
}'''),
    ('if (reconcile) await reconcileBrowser();', '''if (reconcile) await reconcileBrowser();
        if (resources.includes("bootstrap")) schedulePersonalRestore();
        if (resources.includes("restore-personal")) await restorePersonal();'''),
    ('resources.includes("directory_request");', 'resources.includes("directory_request") || resources.includes("restore-personal");'),
    ('AbortSignal.timeout(native ? 130_000 : 10000)', 'AbortSignal.timeout(native ? 130_000 : 30000)'),
    ('if (bufferedIds.has(id)) return true;', '''if (bufferedIds.has(id)) return true;
    if (envelope.source === 'whatsapp' && ['subscribed_message','whatsapp_attachment'].includes(envelope.tipo)) {
        const origin = new URL(process.env.LADYBIRD_PUBLIC_ORIGIN).origin;
        if (!origin.startsWith('https://') || !Number.isSafeInteger(timestamp)) return false;
        const attachment = envelope.tipo === 'whatsapp_attachment';
        if (attachment) {
            const url = new URL(envelope.enlace);
            if (url.origin !== origin || url.username || url.password ||
                !url.pathname.startsWith('/ladybird/auto-attachments/') ||
                !url.searchParams.has('sig') || !url.searchParams.has('grant') ||
                Number(url.searchParams.get('expires')) * 1000 !== envelope.expires_at ||
                envelope.expires_at <= Date.now()) return false;
        }
        envelope = {...envelope, policy_version:2, message_at:new Date(timestamp*1000).toISOString(),
            ladybird_origin:origin, temporal:envelope.temporal, view_once:false,
            privacy_checked:typeof envelope.temporal==='boolean', link_checked:attachment};
    }'''),
    ('if (event) enqueue(event.id, event.timestamp, event.envelope, event.watchId);',
     'if (event) enqueue(event.id, event.timestamp, {...event.envelope,temporal:false}, event.watchId);'),
    ('return event ? enqueue(event.id, event.timestamp, event.envelope, event.watchId) : true;',
     'return event ? enqueue(event.id, event.timestamp, {...event.envelope,temporal:false}, event.watchId) : true;'),
    ('const envelope={source:\'whatsapp\',tipo:\'subscribed_message\',containerId:', "const envelope={source:'whatsapp',tipo:'subscribed_message',temporal:a.temporary,containerId:"),
])
patch('dot-attachment-forwarding.mjs', [
    ('const maxBytes = 32 * 1024 * 1024;', '''const maxBytes = 32 * 1024 * 1024;
import { readFileSync } from 'node:fs';
let receipts;
try { receipts=JSON.parse(readFileSync('/run/lb-receipts.json','utf8')); } catch {}
function missingReceipt(event) {
    if (!receipts || !event.recoveryKey || typeof event.recoveryHash!=='string') return false;
    const key=createHash('sha256').update(event.recoveryKey).digest('hex').slice(0,32);
    const hash=Buffer.from(event.recoveryHash,'base64');
    const photo=event.self===true && event.kind==='image' && receipts.messages[key]===event.timestamp;
    const video=event.self===false && event.kind==='video' && event.scope==='group' && event.sent===false &&
        event.remote?.endsWith('@g.us') && receipts.video?.key===key && receipts.video.ts===event.timestamp &&
        createHash('sha256').update(event.remote).digest('hex').slice(0,16)===receipts.video.chat;
    return (photo||video) && hash.length===32 &&
        !receipts.files.includes(createHash('sha256').update('archivo:'+event.timestamp+':'+hash.toString('hex')).digest('hex'));
}'''),
    ('    async function acquire(tab,', '''    let recoveredTab, videoTab;
    async function acquire(tab,'''),
    ('        const result = await evalTab(\n            tab,\n            `\n            if(location.origin', '''        const self=directory.selfChat();
        const activeSelf=self && directory.active(self.id);
        const cutoff=Math.max(subscriptionStart,activeSelf?.since||0);
        const video=receipts?.video, inbox=directory.inbox?.();
        if (video && containerId==='personal' && inbox && directory.active(inbox.id) && videoTab!==tab &&
            video.ts*1000>=Math.max(subscriptionStart,inbox.since,Date.now()-86400000) && permitted(video.ts)) {
            // Resolve just the authorized group locally. Do not select or mark it read.
            try {
                const loaded=await evalTab(tab,`
                if(location.origin!=='https://web.whatsapp.com')return null;
                const {Chat}=window.require('WAWebCollections');
                const id=x=>typeof x==='string'?x:x?._serialized??x?.$1;
                const digest=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',
                    new TextEncoder().encode(s))),v=>v.toString(16).padStart(2,'0')).join('');
                const wanted=${JSON.stringify(video)};
                for(const c of Chat.getModelsArray()){
                    const remote=id(c.id);
                    if(!remote?.endsWith('@g.us') || c.groupMetadata?.isNotParticipant || c.ephemeralDuration>0 ||
                       (await digest(remote)).slice(0,16)!==wanted.chat)continue;
                    if(!c.msgs?.length)return null;
                    for(let i=0;i<=4;i++){
                        const list=c.msgs.getModelsArray(), before=list.length;
                        for(const m of list)if(m.t===wanted.ts && m.type==='video' && m.id?.fromMe===false &&
                            (await digest(remote+'|'+(m.id.id||id(m.id)))).slice(0,32)===wanted.key)
                            return {ladybirdToDot:true,message:true};
                        if(i===4 || c.noEarlierMsgs || !before || list[0].t<wanted.ts)break;
                        await window.require('WAWebChatLoadMessages').loadEarlierMsgs({chat:c});
                        if(c.msgs.length<=before)break;
                    }
                    return {ladybirdToDot:true,message:false};
                }
                return null;`);
                if(typeof loaded==='boolean')videoTab=tab;
            } catch { report('Group video recovery history unavailable'); }
        }
        if (receipts && containerId==='personal' && activeSelf &&
            recoveredTab!==tab && permitted()) {
            const times=Object.values(receipts.messages).filter(t=>t*1000>=cutoff && permitted(t));
            if(times.length) {
                const first=Math.min(...times);
                // WhatsApp may keep only the last member of a batch loaded.
                // Ask for earlier models in the self chat without selecting it.
                try {
                    const loaded=await evalTab(tab,`
                    if(location.origin!=='https://web.whatsapp.com') return null;
                    const {Chat}=window.require('WAWebCollections');
                    const p=window.require('WAWebUserPrefsMeUser');
                    const own=[p.getMaybeMePnUser?.(),p.getMaybeMeLidUser?.(),p.getMaybeMeUser?.()];
                    const c=own.filter(Boolean).map(k=>Chat.get(k)).find(x=>x?.msgs?.length);
                    if(!c || c.ephemeralDuration>0)return null;
                    const {loadEarlierMsgs}=window.require('WAWebChatLoadMessages');
                    let attempts=0;
                    while(!c.noEarlierMsgs && attempts<4) {
                        const before=c.msgs.length;
                        if(!before || c.msgs.getModelsArray()[0].t<${first})break;
                        ++attempts;
                        await loadEarlierMsgs({chat:c});
                        if(c.msgs.length<=before)break;
                    }
                    return {ladybirdToDot:true,message:{attempts}};`);
                    if (loaded) recoveredTab=tab;
                } catch { report('Personal recovery history unavailable'); }
            }
        }
        const result = await evalTab(
            tab,
            `
            if(location.origin'''),
    ('const linkTtlSeconds = 600;', 'const linkTtlSeconds = 600;\nconst recover = new Set('+json.dumps(retry)+');'),
    ('if (!wasScheduled(id) && legacyWasScheduled?.(event) !== true)\n            put.run(id, encrypt(JSON.stringify(event)), Date.now(), Date.now(), ...scope);',
     """let delivery = id;
        if (wasScheduled(id)) {
            if (containerId!=='personal' || event.temporary!==false ||
                Date.now()-event.timestamp*1000 > 86400000 ||
                !(missingReceipt(event) || (event.self===true && recover.has(createHash('sha256').update(event.messageId).digest('hex'))))) return event.messageId;
            delivery = 'wa_file_'+createHash('sha256').update('policy-v2:'+id).digest('hex');
            event = {...event, recovery_of:id};
        }
        if (!wasScheduled(delivery) && legacyWasScheduled?.(event) !== true)
            put.run(delivery, encrypt(JSON.stringify(event)), Date.now(), Date.now(), ...scope);"""),
    ('if (sourceHashPresent && metadata.filehash !== sha.toString("base64"))', '''if (event.recovery_of && event.recoveryHash &&
                    (metadata.temporary!==false || sha.toString("base64")!==event.recoveryHash))
                    throw new Error("Recovery content changed");
                if (sourceHashPresent && metadata.filehash !== sha.toString("base64"))'''),
    ('source_hash_verified: sourceHashPresent,', 'source_hash_verified: sourceHashPresent, temporal:metadata.temporary,'),
    ('tipo: "whatsapp_attachment",', '''tipo: "whatsapp_attachment",
                    ...(event.recovery_of ? {recovery_of:event.recovery_of} : {}),
                    ...(event.self ? {scope:'self',from_me:event.fromMe,message_type:event.kind} : {}),'''),
])
# Preserve the browser and the persistent queue if the native event channel
# drops during startup. Persistent failures still fail the container.
host = Path('serve.py') if base == Path('/opt/ladybird-dot-forwarder') else base / 'serve.py'
supervisor = host.read_text(encoding='utf8')
launch = supervisor[supervisor.index("    launch('forwarder',"):supervisor.index("    wait_for('/run/ladybird-folio-inbox/events.sock')")]
assert launch.count('launch(') == 1 and supervisor.count('def alive():') == 1
supervisor = supervisor.replace(launch, '    start_forwarder()\n')
supervisor = supervisor.replace('def alive():', '''forwarder_restarts=[]
def start_forwarder():
''' + launch + '''
def alive():''')
failed = "            raise RuntimeError(f'{name} exited ({p.returncode})')"
assert supervisor.count(failed) == 1
supervisor = supervisor.replace(failed, '''            if name == 'forwarder':
                now = time.monotonic()
                forwarder_restarts[:] = [t for t in forwarder_restarts if now-t < 180]
                if len(forwarder_restarts) < 3:
                    forwarder_restarts.append(now)
                    print('Restarting event listener only', len(forwarder_restarts), flush=True)
                    start_forwarder()
                    continue
''' + failed)
compile(supervisor, str(host), 'exec')
host.write_text(supervisor, encoding='utf8', newline='\n')
print('Ladybird event policy v2 installed')
print('WhatsApp Personal startup installed')
