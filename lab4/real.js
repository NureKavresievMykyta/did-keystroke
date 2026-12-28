const fs=require('node:fs'),assert=require('node:assert/strict'),e=require('ethers')
const rpc=new e.JsonRpcProvider('http://127.0.0.1:8756',31337,{cacheTimeout:-1})
rpc.pollingInterval=100
const now=()=>performance.now()
async function post(name,data={}){
 const r=await fetch('http://127.0.0.1:8794/'+name,{method:'POST',body:JSON.stringify(data),headers:{'Content-Type':'application/json'}})
 const a=await r.json();if(!r.ok)throw Error(a.error);return a
}
async function main(){
 const cfg=await post('config'),w=e.Wallet.createRandom().connect(rpc)
 assert.equal((await rpc.getNetwork()).chainId,31337n)
 await post('fund',{address:w.address})
 const salt=e.hexlify(e.randomBytes(32)),id=e.keccak256(e.AbiCoder.defaultAbiCoder().encode(['address','bytes32'],[w.address,salt]))
 const I=new e.Contract(cfg.identity,cfg.abi,w)
 await (await I.create(salt,cfg.guardians)).wait();await post('issue',{id})
 const results=[]
 for(let i=0;i<100;i++){
  const start=now(),c=await post('challenge',{id})
  const data={request:c.request,signature:await w.signMessage(c.message),x:Array(31).fill(1)}
  const result=await post('login',data),ms=now()-start
  const dup=await post('login',data)
  assert(dup.duplicate&&dup.tx===result.tx)
  results.push({ms,duplicate:dup.duplicate})
 }
 assert.equal((await post('audit')).length,100,'Use a fresh chain')
 fs.writeFileSync('docs/lr4/logins.json',JSON.stringify(results,null,1));rpc.destroy()
}
main().catch(err=>{console.error(err.message);process.exit(1)})
