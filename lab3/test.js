const {test}=require('node:test'),assert=require('node:assert/strict'),e=require('ethers')
const {version,limit}=require('./predict')
const post=async(path,data={},status=200)=>{
 const r=await fetch('http://127.0.0.1:8794/'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)})
 const json=await r.json()
 assert.equal(r.status,status,json.error);return json
}
const rpc=new e.JsonRpcProvider('http://127.0.0.1:8756',31337,{cacheTimeout:-1})
rpc.pollingInterval=120
const wallet=e.Wallet.createRandom().connect(rpc),other=e.Wallet.createRandom()
let cfg,id,c,payload,result,packet
test('chain',async()=>{cfg=await post('config');assert.equal(cfg.chain,31337)})
test('registered SHA-256 and threshold',async()=>{
 const r=new e.Contract(cfg.risk,cfg.riskAbi,rpc)
 const p=await r.policy(cfg.service);assert.equal(p.model,version);assert.equal(Number(p.limit),limit)
})
test('unknown endpoint',()=>post('bad',{},400))
test('reject invalid wallet',()=>post('fund',{address:'no'},400))
test('fund demo wallet',async()=>{await post('fund',{address:wallet.address});assert.ok(await rpc.getBalance(wallet.address)>0n)})
test('unknown DID',()=>post('issue',{id:e.id('none')},400))
test('challenge requires VC',async()=>{
 const i=new e.Contract(cfg.identity,cfg.abi,wallet),salt=e.hexlify(e.randomBytes(32))
 await (await i.create(salt,cfg.guardians)).wait()
 id=e.keccak256(e.AbiCoder.defaultAbiCoder().encode(['address','bytes32'],[wallet.address,salt]))
 await post('challenge',{id},400)
})
test('issue receipt',async()=>{const u=await post('issue',{id});assert.equal((await post('receipt',u)).status,1)})
test('duplicate VC',()=>post('issue',{id},400))
test('wrong signer',async()=>{
 c=await post('challenge',{id});await post('login',{request:c.request,signature:await other.signMessage(c.message),x:Array(31).fill(1)},400)
})
test('invalid feature count',async()=>{
 payload={request:c.request,signature:await wallet.signMessage(c.message),x:[0]}
 await post('login',payload,400)
})
test('reject outlier above clip',()=>post('login',{...payload,x:Array(31).fill(9)},400))
test('record decision',async()=>{
 payload.x=Array.from({length:31},(_,i)=>1+.55*Math.sin(i*3))
 result=await post('login',payload);assert.equal(result.score,1);assert.equal(result.step,false)
})
test('idempotent request',async()=>{
 const dup=await post('login',payload);assert.equal(dup.tx,result.tx);assert.ok(dup.duplicate)
})
test('one Recorded event',async()=>assert.equal((await post('audit')).filter(a=>a.request===c.request).length,1))
test('original packet',async()=>{
 packet=JSON.stringify(await post('packet',c));assert.ok((await post('verify',{request:c.request,content:packet})).match)
})
test('changed packet',async()=>assert.equal((await post('verify',{request:c.request,content:packet+' '})).match,false))
test('missing receipt',()=>post('receipt',{tx:e.id('missing')},400))
test('reject invalid file key',()=>post('packet',{request:'../chain'},400))
require('node:test').after(()=>rpc.destroy())
