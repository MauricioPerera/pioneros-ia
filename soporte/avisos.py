"""Contrato de eventos del emisor de Ladybird. Aplicar tras album.py."""
import json
import os
from pathlib import Path
import re
import sys

if sys.argv[1:]==['--receipts']:
    # Backward compatibility for the Compose hook. No snapshot or credentials.
    print('Live recovery enabled')
    print('Indexed receipts v4 enabled')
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

# Reuse the peer-checked Unix socket, with no HTTP endpoint on the network.
inbox = base/'inbox.py' if sys.argv[1:2]==['--check'] else Path('/opt/ladybird-folio-bridge/personal.py')
inbox_code = inbox.read_text(encoding='utf8')
marker = 'class Handler(BaseHTTPRequestHandler):'
assert inbox_code.count(marker)==1
inbox_code = inbox_code.replace(marker, marker+"""
    def media_receipts(self):
        try:
            n=int(self.headers['Content-Length'])
            if not 0<n<=65536:raise ValueError()
            checks=json.loads(self.rfile.read(n))
            if not isinstance(checks,list) or len(checks)>300:raise ValueError()
            result=bridge.folio('media_receipts',checks=checks)
            if not result or result.get('version')!=4: raise ValueError()
            raw=json.dumps(result,separators=(',',':')).encode()
            if len(raw)>98304: raise ValueError()
        except Exception:
            self.send_error(503)
            return
        self.send_response(200)
        self.send_header('Content-Type','application/json')
        self.send_header('Content-Length',str(len(raw)))
        self.end_headers()
        self.wfile.write(raw)
""")
assert inbox_code.count('    def do_POST(self):')==1
inbox_code=inbox_code.replace('    def do_POST(self):', """    def do_POST(self):
        if self.path=='/media-receipts':return self.media_receipts()""")
compile(inbox_code,str(inbox),'exec')
inbox.write_text(inbox_code,encoding='utf8',newline='\n')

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
                (multi && ['image','video'].includes(message.type) && remote.endsWith('@g.us') &&
                 message.id.fromMe===false && !conversation.groupMetadata?.isNotParticipant)) ? {
                recoveryKey:remote+'|'+(message.id.id||messageId),
                recoveryHash:message.filehash??message.mediaObject?.filehash
            }:{}),
            watchId: watch.id,'''),
    ('        read() {', '''        async recover(wanted) {
            const {Chat}=window.require('WAWebCollections');
            const digest=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',
                new TextEncoder().encode(s))),v=>v.toString(16).padStart(2,'0')).join('');
            const found=[],keys=new Map(wanted.map(v=>[v.key,v]));
            if(!wanted.length)return found;
            const first=Math.min(...wanted.map(v=>v.ts));
            for(const c of Chat.getModelsArray()){
                const remote=serialize(c.id);
                if(!remote || (wanted[0].own?!own.has(remote):!remote.endsWith('@g.us')) ||
                   c.groupMetadata?.isNotParticipant || c.ephemeralDuration>0 ||
                   (await digest(remote)).slice(0,16)!==wanted[0].chat)continue;
                if(!c.msgs?.length)return found;
                for(let i=0;i<=5;i++){
                    const list=c.msgs.getModelsArray(), before=list.length;
                    for(const m of list){
                        if(m.t<first||!['image','video'].includes(m.type))continue;
                        const d=entry(m);
                        if(!d?.recoveryKey||d.temporary!==false||!d.recoveryHash)continue;
                        const k=(await digest(d.recoveryKey)).slice(0,32),v=keys.get(k);
                        if(!v||d.timestamp!==v.ts||d.kind!==v.kind||d.self!==v.own)continue;
                        found.push(d);keys.delete(k);
                    }
                    if(!keys.size||i===5||c.noEarlierMsgs||!before||list[0].t<first)break;
                    await window.require('WAWebChatLoadMessages').loadEarlierMsgs({chat:c});
                    if(c.msgs.length<=before)break;
                }
                break;
            }
            return found;
        },
        read() {'''),
    ('async function original(m,limit) {', 'async function original(m,limit,requested=false) {'),
    ('isUserInitiated:false}),delay(1800)]); } catch {}', '''isUserInitiated:requested}),delay(requested?6500:1800)]); } catch (e) {
        if(requested && e?.status===404)return;
    }'''),
    ('const blob=await original(message,expected.limit);', """const requested=!!(expected.recovery_of && matched.recoveryKey &&
                matched.recoveryKey===expected.recoveryKey && matched.recoveryHash &&
                matched.recoveryHash===expected.recoveryHash && !matched.temporary);
            let blob=await original(message,expected.limit,requested);
            // Background models may have no open conversation. Ask the
            // authenticated web client for the original, never its thumbnail.
            if(!blob && matched.recoveryKey && matched.recoveryKey===expected.recoveryKey &&
               matched.recoveryHash && matched.recoveryHash===expected.recoveryHash &&
               !matched.temporary && message.directPath && message.mediaKey && message.encFilehash &&
               Number.isSafeInteger(message.size) && message.size>0 && message.size<=expected.limit &&
               message.mediaData?.mediaStage==='INIT'){
                const ctrl=new AbortController();
                const timer=setTimeout(()=>ctrl.abort(),12000);
                try{
                    const {downloadManager}=window.require('WAWebDownloadManager');
                    const data=await downloadManager.downloadAndMaybeDecrypt({
                        directPath:message.directPath,encFilehash:message.encFilehash,
                        filehash:matched.recoveryHash,mediaKey:message.mediaKey,
                        mediaKeyTimestamp:message.mediaKeyTimestamp,type:message.type,
                        signal:ctrl.signal
                    });
                    if(data instanceof Blob || data instanceof ArrayBuffer || ArrayBuffer.isView(data)){
                        const b=data instanceof Blob?data:new Blob([data],{type:message.mimetype});
                        if(b.size===message.size && b.size<=expected.limit &&
                           btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.digest('SHA-256',
                               await b.arrayBuffer()))))===matched.recoveryHash)blob=b;
                    }
                 }catch(error){
                    const reason=String(error?.message||'').toLowerCase();
                    const code=Number(error?.status||error?.response?.status);
                    const status=code===404?'not_found':code===410?'gone':code===403?'denied':
                        ctrl.signal.aborted?'timed_out':reason.includes('qpl')?'client_qpl':
                        reason.includes('fetch')?'network':reason.includes('undefined')?'client_field':
                        error?.name==='TypeError'?'client_type':'client_pending';
                    return {status}
                }
                finally{clearTimeout(timer)}
                if(!blob)return {status:"client_mismatch"};
            }"""),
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
import {request as fetchReceipts} from 'node:http';
function readReceipts(checks=[]){
    const payload=JSON.stringify(checks);
    return new Promise((resolve,reject)=>{
        const req=fetchReceipts({socketPath:'/run/ladybird-folio-inbox/events.sock',path:'/media-receipts',method:'POST',headers:{'Content-Length':Buffer.byteLength(payload),'Content-Type':'application/json'},agent:false},res=>{
            if(res.statusCode!==200){res.resume();reject(Error('receipts unavailable'));return}
            let body='';
            res.on('data',part=>{body+=part;if(body.length>98304)req.destroy(Error('limit'))});
            res.on('error',reject);
            res.on('end',()=>{try{
                const value=JSON.parse(body);
                if(value.version!==4)throw Error('receipt version');
                if(checks.length){
                    if(!Array.isArray(value.found)||value.found.length!==checks.length||
                       value.found.some(b=>b!==null&&typeof b!=='boolean'))throw Error('receipt result');
                }else if(!Array.isArray(value.pending)||value.pending.length>300)throw Error('receipts');
                resolve(value);
            }catch(e){reject(e)}});
        });
        req.setTimeout(12000,()=>req.destroy(Error('timeout')));
        req.end(payload);
        req.on('error',reject);
    });
}'''),
    ('''    async function acquire(tab, { event = false, control = false } = {}) {
        if (closed || (!event && !control) || !permitted()) return;''', '''    // Live deadlines share the native delivery timer. No periodic WhatsApp scan.
    const counts=new Map();
    function metric(name,n=1){
        counts.set(name,(counts.get(name)||0)+n);
        if(counts.size===1&&counts.get(name)===n)setTimeout(()=>{
            for(const [label,total] of counts)console.info('LB receipt '+label+' '+total);
            counts.clear();
        },2500).unref();
    }
    const checks=new Set();
    function arm(at){
        if(containerId==='personal'&&Number.isSafeInteger(at)&&!closed)
            checks.add(Math.ceil(Math.max(at,Date.now()+1000)/15000)*15000);
    }
    arm(Date.now()+55000);
    const unresolved=new Map();
    let receiptsFailures=0;
    const previous=db.prepare('SELECT enqueued_at,payload IS NOT NULL AS queued FROM events WHERE id=?');
    function retryMissing(k){
        const step=unresolved.get(k)||0;
        if(step<3){unresolved.set(k,step+1);arm(Date.now()+[45000,120000,600000][step])}
    }
    async function reconcileReceipts(tab){
        for(const t of checks)if(t<=Date.now())checks.delete(t);
        const data=await readReceipts();
        if(closed||!permitted())return;
        metric("pending",data.pending.length);
        if(Number.isSafeInteger(data.next)&&data.next>Date.now())arm(data.next+3000);
        const groups=new Map(), candidates=[];
        for(const v of data.pending){
            if(!/^[a-f0-9]{32}$/.test(v.key)||!/^[a-f0-9]{16}$/.test(v.chat)||typeof v.own!=='boolean'||
               !Number.isSafeInteger(v.ts)||!['image','video'].includes(v.kind)||!permitted(v.ts))continue;
            const watch=v.own?directory.selfChat():directory.inbox?.();
            const active=watch&&directory.active(watch.id);
            if(!active){retryMissing(v.key);continue}
            if(v.ts*1000<Math.max(subscriptionStart,active.since,Date.now()-86400000))continue;
            if(!groups.has(v.chat))groups.set(v.chat,[]);
            groups.get(v.chat).push(v);
        }
        for(const wanted of groups.values()){
            if(closed||!permitted())return;
            metric("eligible",wanted.length);
            const missing=new Set(wanted.map(w=>w.key));
            try{
                const result=await evalTab(tab,expression(`({events:await globalThis[${observerKey}]?.recover(${JSON.stringify(wanted)})})`));
                const records=result?.events;
                metric("matched",records?.length||0);
                for(const e of records||[]){
                    if(!authorized(e)||e.temporary!==false||typeof e.recoveryHash!=='string')continue;
                    const k=createHash('sha256').update(e.recoveryKey).digest('hex').slice(0,32);
                    const v=wanted.find(x=>x.key===k);
                    if(!v||!missing.has(k)||v.ts!==e.timestamp||v.kind!==e.kind||v.own!==e.self)continue;
                    if(!v.own&&(e.scope!=='group'||e.sent!==false||!e.remote?.endsWith('@g.us')||
                        createHash('sha256').update(e.remote).digest('hex').slice(0,16)!==v.chat))continue;
                    const hash=Buffer.from(e.recoveryHash,'base64');
                    if(hash.length!==32)continue;
                    missing.delete(k);
                    unresolved.delete(k);
                    candidates.push({e,key:k,sha:hash.toString('hex')});
                }
            }catch(error){metric(error instanceof TypeError?"type_error":"selection_error");report('Retrying pending media selection')}
            for(const key of missing)retryMissing(key);
        }
        // No recovery link until the authenticated history lookup succeeds.
        if(candidates.length){
            const result=await readReceipts(candidates.map(({key,sha})=>({key,sha})));
            if(closed||!permitted())return;
            for(const [i,{e}] of candidates.entries()){
                if(result.found[i]===true){metric('history_hit');continue}
                if(result.found[i]===null){metric('no_longer_due');continue}
                if(permitted(e.timestamp)&&authorized(e))offer(e,true);
            }
        }
        receiptsFailures=0;
    }
    async function acquire(tab, { event = false, control = false } = {}) {
        const due=[...checks].some(t=>t<=Date.now());
        if (closed || (!event && !control && !due) || !permitted()) return;
        if (due) {
            try { await reconcileReceipts(tab) }
            catch {metric("receipts_error");if(receiptsFailures<3)arm(Date.now()+[30000,120000,600000][receiptsFailures++])}
        }'''),
    ('function offer(event) {', 'function offer(event, recoverNow=false) {'),
    ('        nextDue() {\n            return (', '''        nextDue() {
            const workDue = ('''),
    ('        },\n        cleanupDue,', '''            return checks.size ? Math.min(workDue??Infinity,...checks) : workDue;
        },
        cleanupDue,'''),
    ('if (accepted === true || wasScheduled(row.id)) remove.run(row.id, ...scope);\n            else {', '''if (accepted === true || wasScheduled(row.id)) {
                if(event.recoveryKey)arm(Date.now()+660000);
                remove.run(row.id, ...scope);
            }
            else {'''),
    ('if (accepted === true || wasScheduled(row.id)) remove.run(row.id, ...scope);\n            else retry.run', '''if (accepted === true || wasScheduled(row.id)) {
                if(event.recoveryKey)arm(Date.now()+660000);
                remove.run(row.id, ...scope);
            }
            else retry.run'''),
    ('const linkTtlSeconds = 600;', 'const linkTtlSeconds = 600;\nconst recover = new Set('+json.dumps(retry)+');'),
    ('if (!wasScheduled(id) && legacyWasScheduled?.(event) !== true)\n            put.run(id, encrypt(JSON.stringify(event)), Date.now(), Date.now(), ...scope);',
     """let delivery = id;
        if (wasScheduled(id)) {
            if (containerId!=='personal' || event.temporary!==false ||
                Date.now()-event.timestamp*1000 > 86400000 ||
                !(recoverNow===true || (event.self===true && recover.has(createHash('sha256').update(event.messageId).digest('hex'))))) return event.messageId;
            for(let attempt=1;attempt<=3;attempt++){
                const prior=previous.get(delivery);
                if(!prior||prior.queued){metric("busy");arm(Date.now()+600000);return event.messageId}
                const after=Number(prior.enqueued_at)+660000;
                if(after>Date.now()){metric("grace");arm(after);return event.messageId}
                delivery='wa_file_'+createHash('sha256').update((attempt===1?'policy-v2:':'retry-'+attempt+':')+id).digest('hex');
                if(!wasScheduled(delivery))break;
            }
            event = {...event, recovery_of:id};
        } else if(recoverNow===true) {metric("original_missing");return event.messageId;}
        if(recoverNow===true)metric(wasScheduled(delivery)?"exhausted":"offer");
        if (!wasScheduled(delivery) && legacyWasScheduled?.(event) !== true)
            put.run(delivery, encrypt(JSON.stringify(event)), Date.now(), Date.now(), ...scope);"""),
    ('if (metadata?.status === "too_large")', '''if(event.recovery_of){
                const allowed=['ready','unavailable','client_pending','client_mismatch','not_found','gone','denied','timed_out','client_qpl','network','client_field','client_type'];
                metric(allowed.includes(metadata?.status)?metadata.status:metadata?.status==="pending"?"pending_file":"other");
            }
            if (metadata?.status === "too_large")'''),
    ('file = await createLink(tab, event, row.id);', '''if(event.recovery_of)metric("start");
            file = await createLink(tab, event, row.id);
            if(event.recovery_of&&file?.status==="ready")metric("link");'''),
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
supervisor = supervisor.replace('def alive():', '''receipt_log_pos=0
def alive():
    global receipt_log_pos
    path=Path('/run/forwarder.log')
    try:
        if path.stat().st_size<receipt_log_pos: receipt_log_pos=0
        with path.open('rb') as source:
            source.seek(receipt_log_pos)
            for line in source:
                if __import__('re').fullmatch(b'LB receipt [a-z_]{1,20} [0-9]{1,7}',line.rstrip()):
                    print(line.decode('ascii').strip(),flush=True)
            receipt_log_pos=source.tell()
    except OSError: pass''')
compile(supervisor, str(host), 'exec')
host.write_text(supervisor, encoding='utf8', newline='\n')
print('Ladybird event policy v2 installed')
print('WhatsApp Personal startup installed')
