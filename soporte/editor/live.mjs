// Sólo el consumidor de Artifacts publica a través del binding privado.
export class FolioLive {
 constructor(state){this.state=state}
 async fetch(request){
  const path=new URL(request.url).pathname
  const revision=path.match(/^\/publish\/([0-9a-f]{40})$/)?.[1]
  if(request.method==='POST'&&revision){
   for(const ws of this.state.getWebSockets()){
    try{
     if(!(ws.deserializeAttachment()?.exp>Date.now()/1000))ws.close(4001,'Sesión vencida')
     else ws.send(revision)
    }catch{try{ws.close(1011,'Reconectar')}catch{}}
   }
   return new Response(null,{status:204})
  }
  const exp=Number(request.headers.get('X-Expires'))
  if(path!=='/live'||request.headers.get('Upgrade')?.toLowerCase()!=='websocket'||!(exp>Date.now()/1000))return new Response(null,{status:403})
  const [client,server]=Object.values(new WebSocketPair())
  this.state.acceptWebSocket(server)
  server.serializeAttachment({exp})
  return new Response(null,{status:101,webSocket:client})
 }
 webSocketMessage(ws){ws.close(1008,'Solo lectura')}
 webSocketClose(ws,code,reason){ws.close(code,reason)}
}
