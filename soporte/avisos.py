"""Contrato de eventos del emisor de Ladybird. Aplicar tras album.py."""
import json
import os
from pathlib import Path
import re
import sys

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
    ('messageId,\n            watchId: watch.id,', 'messageId, temporary, fromMe:message.id.fromMe,\n            watchId: watch.id,'),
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
    ('const linkTtlSeconds = 600;', 'const linkTtlSeconds = 600;\nconst recover = new Set('+json.dumps(retry)+');'),
    ('if (!wasScheduled(id) && legacyWasScheduled?.(event) !== true)\n            put.run(id, encrypt(JSON.stringify(event)), Date.now(), Date.now(), ...scope);',
     """let delivery = id;
        if (wasScheduled(id)) {
            if (containerId!=='personal' || event.self!==true || event.temporary!==false ||
                Date.now()-event.timestamp*1000 > 86400000 ||
                !recover.has(createHash('sha256').update(event.messageId).digest('hex'))) return event.messageId;
            delivery = 'wa_file_'+createHash('sha256').update('policy-v2:'+id).digest('hex');
            event = {...event, recovery_of:id};
        }
        if (!wasScheduled(delivery) && legacyWasScheduled?.(event) !== true)
            put.run(delivery, encrypt(JSON.stringify(event)), Date.now(), Date.now(), ...scope);"""),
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
