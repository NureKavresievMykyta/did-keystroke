const e=require('ethers'),assert=require('node:assert/strict'),fs=require('node:fs')
const rpc=new e.JsonRpcProvider('http://127.0.0.1:8756',31337,{cacheTimeout:-1})
rpc.pollingInterval=120
const api=async(route,body={})=>{
 const r=await fetch('http://127.0.0.1:8794/'+route,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})
 const data=await r.json();if(!r.ok)throw Error(data.error);return data
}
async function run(){
 const cfg=await api('config'),rows=[],now=()=>performance.now()
 assert.equal((await rpc.getNetwork()).chainId,31337n)
 for(let i=0;i<5;i++){
  const w=e.Wallet.createRandom().connect(rpc),next=e.Wallet.createRandom()
  await api('fund',{address:w.address})
  const I=new e.Contract(cfg.identity,cfg.abi,w),salt=e.hexlify(e.randomBytes(32))
  const id=e.keccak256(e.AbiCoder.defaultAbiCoder().encode(['address','bytes32'],[w.address,salt]))
  const start=now()
  await (await I.create(salt,cfg.guardians)).wait()
  const a=now();await api('issue',{id});const b=now()
  async function login(scale){
   const c=await api('challenge',{id})
   const out=await api('login',{request:c.request,signature:await w.signMessage(c.message),x:Array.from({length:31},(_,i)=>scale*(1+.55*Math.sin(3*i)))})
   assert.equal(out.step,scale>1)
   return out.request
  }
  await login(1);const c=now();const request=await login(1.42);const d=now()
  await (await I.rotate(id,next.address)).wait();const f=now()
  const content=JSON.stringify(await api('packet',{request}))
  assert((await api('verify',{request,content})).match)
  assert(!(await api('verify',{request,content:content+' '})).match)
  assert((await api('audit')).some(l=>l.request===request))
  const end=now()
  rows.push({create:a-start,issue:b-a,low:c-b,high:d-c,rotate:f-d,audit:end-f,total:end-start})
 }
 console.table(rows);fs.writeFileSync('docs/lr4/flow.json',JSON.stringify(rows,null,2));rpc.destroy()
}
run().catch(err=>{console.error(err.message);process.exit(1)})
