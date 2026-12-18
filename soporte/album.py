from pathlib import Path
import sys,os,time
test=len(sys.argv)>1 and sys.argv[1]=='--check'
p=Path('gateway-before.py' if test else '/opt/ladybird-private-mcp-gateway/whatsapp-read-mcp.py')
o=Path('observer-before.js' if test else '/opt/ladybird-dot-forwarder/whatsapp-attachment-events.js')
s=p.read_text(encoding='utf8')
common="""async function original(m,limit) {
    const hash=m.filehash??m.mediaObject?.filehash;
    const get=async()=>{
        let cached;
        try { if(hash)cached=window.require("WAWebMediaInMemoryBlobCache").InMemoryMediaBlobCache.get(hash); } catch {}
        for (let candidate of [cached,m.mediaData?.mediaBlob,m.mediaObject?.mediaBlob]) {
            try { candidate=await candidate?.forceToBlob?.()??candidate; } catch { continue; }
            if (!(candidate instanceof Blob)||!candidate.size||candidate.size>limit) continue;
            if (Number(m.size)>0&&Number(m.size)!==candidate.size) continue;
            if (hash&&btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.digest('SHA-256',await candidate.arrayBuffer()))))!==hash) continue;
            return candidate;
        }
    };
    let blob=await get();
    if(blob)return blob;
    const delay=ms=>new Promise(r=>setTimeout(r,ms));
    try { await Promise.race([m.downloadMedia({downloadEvenIfExpensive:true,rmrReason:1,isUserInitiated:false}),delay(1800)]); } catch {}
    for(let i=0;i<5;i++){
        blob=await get();
        if(blob)return blob;
        await delay(200);
    }
}"""
source=common+"\n"+"""const {Chat,Msg}=window.require("WAWebCollections");
const key=x=>typeof x==="string"?x:x?._serialized??x?.$1;
const rows=document.querySelectorAll('#main [data-testid="msg-container"]');
const row=rows[rows.length-pos];
const album=row?.querySelector('[data-testid="media-album"]')?.closest('[data-id]')?.dataset.id;
if(!album||key(Chat.getActive()?.id)!==chat)return null;
const children=Msg.getModelsArray().filter(m=>m.parentMsgKey?.id===album&&key(m.id.remote)===chat);
const m=children[cell-1];
if(!m||m.type!=='image'||!m.filehash||m.isViewOnce||m.isViewOnceV2||m.isViewOnceV2Extension||m.isEphemeral||m.ephemeralDuration>0||m.chat?.ephemeralDuration>0)return null;
const token=key(m.id);
if(!token||expected&&expected!==token||m.size>33554432)return null;
const b=await original(m,33554432);
if(!b||key(Chat.getActive()?.id)!==chat||Msg.get(token)!==m||!row.isConnected)return null;
const bytes=new Uint8Array(await b.slice(offset,offset+196608).arrayBuffer());
let out='';for(let i=0;i<bytes.length;i+=4096)out+=String.fromCharCode(...bytes.subarray(i,i+4096));
return {token,sha:m.filehash,size:b.size,part:btoa(out)};"""
def sub(a,b):
 global s
 assert s.count(a)==1,a
 s=s.replace(a,b)
sub('"media": {"position"}','"media": {"position","filename"}')
sub('selection["position"] = position','''selection["position"] = position
            if "filename" in args:
                if not __import__("re").fullmatch(r"album:([1-9]|[1-9][0-9]|100)",args["filename"]):raise ToolError("Indique album:N con la posiciÃ³n de la foto")
                selection["cell"]=int(args["filename"][6:])''')
sub('target = (profile, name, identity, label, "save_archive")','''if "cell" in selection:label+=" foto "+str(selection["cell"])
            target = (profile, name, identity, label, "save_archive")''')
sub('browser.read_attachment(name, args["position"], identity)','browser.read_attachment(name, args["position"], identity,args.get("cell"))')
sub('def read_attachment(self, name, position, identity=None):','def read_attachment(self, name, position, identity=None,cell=None):')

needle='        rows = self.elements(tab, f"#main {MESSAGE_ROWS}")'
idx=s.index(needle,s.index('def read_attachment('))
s=s[:idx]+'''        if cell:
            import base64,hashlib,json
            if not identity:raise ToolError("Falta la identidad del chat")
            data=bytearray()
            token=None
            while True:
                args=json.dumps([position,cell,identity,len(data),token])
                script="const [pos,cell,chat,offset,expected]="+args+";"+ALBUM_SOURCE
                block=self.call("eval_js",tab_id=tab,script=script).get("value")
                if not block or not 0<block["size"]<=33554432:raise ToolError("Foto no disponible")
                token=block["token"]
                chunk=base64.b64decode(block["part"],validate=True)
                if len(chunk)!=min(196608,block["size"]-len(data)):raise ToolError("Parte incompleta")
                data.extend(chunk)
                if len(data)==block["size"]:break
            if base64.b64encode(hashlib.sha256(data).digest()).decode()!=block["sha"]:raise ToolError("Foto invÃ¡lida")
            self.check_shared_chat_identity(tab,name,identity)
            mime=attachment_mime(data)
            if not mime.startswith("image/"):raise ToolError("No es foto")
            return bytes(data),mime,"album-"+hashlib.sha256(data).hexdigest()[:20]+"."+mime.split("/")[1]
'''.replace('ALBUM_SOURCE',repr(source))+s[idx:]
compile(s,str(p),'exec')
g=s
s=o.read_text(encoding='utf8')
sub('apiVersion === 5','apiVersion === 6')
sub('apiVersion: 5','apiVersion: 6')
sub('"change:mimetype"','"change:mimetype","change:parentMsgKey","change:mediaData"')
sub('const prepared = new Map();','const prepared = new Map();\n'+common)
i=s.index('            await message.downloadMedia(')
j=s.index('            prepared.set(',i)
s=s[:i]+'''            const media=message.mediaObject??message.mediaData;
            const blob=await original(message,expected.limit);
            const current=entry(message);
            if(!blob||!current||current.watchId!==expected.watchId||
               current.timestamp!==expected.timestamp||current.kind!==expected.kind||
               current.messageId!==messageId)return {status:"pending"};
'''+s[j:]
sub('message.filehash !== undefined ? message.filehash : media.filehash','message.filehash ?? media?.filehash')
sub('const onUpdate = message => observe(message);','''const onUpdate = message => {
        if(message?.type==="album"){
            const k=serialize(message.id);
            if(k)for(const child of Msg.getModelsArray())if(serialize(child.parentMsgKey)===k)observe(child);
        } else if(message)observe(message);
    };''')
sub('...(multi?{remote,mid:', '...(message.parentMsgKey?{inAlbum:true}:{}),...(multi?{remote,mid:')
sub('if (Number(message.size) > expected.limit)', 'if (message.parentMsgKey && !message.filehash) return { status: "pending" };\n            if (Number(message.size) > expected.limit)')

# Sin consentimiento explícito se mantienen las exclusiones de WhatsApp.
start=0
consent=Path("temporales.check" if test else "/data/secrets/pioneros-temporales")
option=os.getenv("LB_TEMPORALES","0")
if option not in ("0","1"):raise ValueError("LB_TEMPORALES debe ser 0 o 1")
if option=="1":
 if not consent.exists():
  with consent.open("x") as f:f.write(str(int(time.time())+1))
 start=int(consent.read_text())
 if start<=0:raise ValueError("Consentimiento temporal inválido")
else:consent.unlink(missing_ok=True)

def gate(v,c):
 if not start:return f'({v}.isEphemeral||Number({v}.ephemeralDuration)>0||{c}?.ephemeralDuration>0)'
 return f'({v}.isEphemeral||{v}.ephemeralDuration>0||{c}?.ephemeralDuration>0)&&({v}.t<{start}||!({v}.t>0)||!(Number({v}.ephemeralDuration||{c}?.ephemeralDuration)>0)||Number({v}.t)+Number({v}.ephemeralDuration||{c}?.ephemeralDuration)<=Date.now()/1000)'
sub('message.isEphemeral ||\n            Number(message.ephemeralDuration) > 0',gate('message','message.chat'))
sub('message.isViewOnceV2Extension || message.chat?.ephemeralDuration>0','message.isViewOnceV2Extension')
aa=s
pp=o.with_name('personal-before.mjs' if test else 'personal.mjs')
s=pp.read_text(encoding="utf8")
sub('||m.isEphemeral||Number(m.ephemeralDuration)>0','')
sub('||c?.ephemeralDuration>0','||'+gate('m','c'))
compile(g,str(p),"exec")
(Path("personal.mjs") if test else pp).write_text(s,encoding="utf8")
s=aa

if test:
 p=Path("gateway-after.py")
 o=Path("observer-after.js")
p.write_text(g,encoding="utf8")
o.write_text(s,encoding="utf8")
print("Album adapter installed")
