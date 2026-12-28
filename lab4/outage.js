// Use the actual browser API client against a silent local HTTP fixture.
const fs=require('node:fs'),http=require('node:http'),assert=require('node:assert/strict')
const source=fs.readFileSync('lab3/app.js','utf8')
const script=source.slice(source.indexOf('async function api('),source.indexOf('function txLink'))
const vm=require('node:vm')
const server=http.createServer((req,res)=>{req.resume()})
server.listen(0,'127.0.0.1',async()=>{
 const url='http://127.0.0.1:'+server.address().port
 const ctx=vm.createContext({AbortSignal,fetch:(path,init)=>fetch(url+path,init)})
 vm.runInContext(script,ctx)
 try{
  const rows=await Promise.all(Array.from({length:20},async()=>{
   const t=performance.now()
   try{await ctx.api('login',{});throw Error('Unexpected response')}
   catch(err){assert.match(err.message,/Оракул/);return {ms:performance.now()-t,result:'DENY',message:err.message}}
  }))
  fs.writeFileSync('docs/lr4/outage.json',JSON.stringify(rows,null,1))
  console.log(rows.length,Math.min(...rows.map(r=>r.ms)),Math.max(...rows.map(r=>r.ms)))
 }finally{server.closeAllConnections();server.close()}
})
