// Isolated local benchmark, no external transactions.
const {ethers:e,network}=require('hardhat'),{DatabaseSync}=require('node:sqlite')
const fs=require('node:fs'),http=require('node:http'),assert=require('node:assert/strict')
const {hash,version,limit,predict}=require('../lab3/predict')
const out='docs/lr4/',now=()=>performance.now(),rnd=()=>e.hexlify(e.randomBytes(32))
const save=(file,obj)=>fs.writeFileSync(out+file+'.json',JSON.stringify(obj,null,1))
const mine=async tx=>await (await tx).wait(),clock=async()=>(await e.provider.getBlock('latest')).timestamp
const X=Array.from({length:31},(_,i)=>1+.55*Math.sin(i*3))
const db=new DatabaseSync(':memory:')
db.exec('CREATE TABLE vc(id TEXT PRIMARY KEY, owner TEXT, expiry INTEGER);CREATE TABLE audit(k TEXT PRIMARY KEY,digest TEXT,score INTEGER,version TEXT)')
async function main(){
 assert.equal(network.name,'hardhat')
 const [admin,oracle,service,...guardians]=await e.getSigners()
 const I=await e.deployContract('Identity'),C=await e.deployContract('Credentials',[I.target])
 const R=(await e.deployContract('Risk',[I.target,oracle.address])).connect(oracle)
 await mine(C.setIssuer(admin.address,true))
 const policy=[]
 for(let j=0;j<6;j++){
  const t=now(),r=await mine(R.connect(service).setPolicy(limit,version))
  policy.push({ms:now()-t,gas:Number(r.gasUsed)})
 }
 const users=[],times=[],checks=[],micro=[],gas=[],load=[],raw=[]
 const t0=await clock()
 for(let i=0;i<120;i++){
  const w=new e.Wallet(e.hexlify(e.randomBytes(32)),e.provider)
  await network.provider.send('hardhat_setBalance',[w.address,e.toQuantity(e.parseEther('5'))])
  const salt=rnd(),id=e.keccak256(e.AbiCoder.defaultAbiCoder().encode(['address','bytes32'],[w.address,salt]))
  const t=now()
  await mine(I.connect(w).create(salt,guardians.slice(0,3).map(a=>a.address)))
  const t1=now();await mine(C.issue(e.id(id),id,t0+86400))
  times.push([t1-t,now()-t1]);users.push({w,id})
  db.prepare('INSERT INTO vc VALUES(?,?,?)').run(id,w.address,t0+86400)
 }
 for(let i=0;i<1100;i++){
  const t=now();predict(X);if(i>=100)micro.push(now()-t)
 }
 async function record(k,d,score){
  const until=await clock()+80
  return mine(R.record(service.address,k,score,version,d,until))
 }
 for(let n=0;n<115;n++){
  const bytes=[128,1024,8192][n%3]
  const packet='x'.repeat(bytes),key=rnd()
  const r=await record(key,hash(packet),1)
  if(n<15||n>=50&&n<65||n>=100)gas.push({n,bytes,gas:Number(r.gasUsed)})
 }
 const pending=new Map()
 async function request(u){
  const k=rnd();pending.set(k,u.id)
  return {k,id:u.id,sig:await u.w.signMessage(k),x:X}
 }
 async function login(q,chain){
  const {k,id,sig,x}=q
  assert.equal(pending.get(k),id,'used')
  const t=now(),owner=e.verifyMessage(k,sig)
  const t1=now()
  if(chain){
   assert.equal((await I.resolve(id))[0],owner)
   assert(await C.valid(e.id(id),id))
  }else{
   const v=db.prepare('SELECT * FROM vc WHERE id=?').get(id)
   assert.equal(v.owner,owner);assert(v.expiry>Date.now()/1000-3600)
  }
  pending.delete(k)
  const t2=now(),score=predict(x).score,t3=now()
  const digest=hash(JSON.stringify({k,x})),t4=now()
  let receipt
  if(chain)receipt=await record(k,digest,score)
  else db.prepare('INSERT INTO audit VALUES(?,?,?,?)').run(k,digest,score,version)
  const t5=now()
  if(chain)assert.equal((await R.decisions(k)).inputHash,digest)
  else assert.equal(db.prepare('SELECT digest FROM audit WHERE k=?').get(k).digest,digest)
  return {sig:t1-t,vc:t2-t1,model:t3-t2,hash:t4-t3,write:t5-t4,read:now()-t5,gas:receipt?Number(receipt.gasUsed):0}
 }
 let queue=Promise.resolve()
 const server=http.createServer(async(req,res)=>{
  let body='';for await(const s of req)body+=s
  const arrived=now()
  const job=queue.then(async()=>{const wait=now()-arrived;return {wait,...await login(JSON.parse(body),req.url==='/chain')}})
  queue=job.catch(()=>{})
  try{res.end(JSON.stringify(await job))}catch{res.statusCode=400;res.end('{}')}
 })
 await new Promise(r=>server.listen(0,'127.0.0.1',r))
 async function post(q,mode){
  const t=now()
  const r=await fetch('http://127.0.0.1:'+server.address().port+'/'+mode,{method:'POST',body:JSON.stringify(q)})
  const value=await r.json();return {mode,ok:r.ok,...value,ms:now()-t}
 }
 try{
 for(let i=0;i<100;i++){
  const u=users[i]
  for(const mode of (i%2?['db','chain']:['chain','db'])){
   const q=await request(u),res=await post(q,mode);assert(res.ok)
   raw.push(res)
   if(mode==='chain')checks.push(['Replay HTTP',!(await post(q,mode)).ok])
   else if(i<5){
    db.prepare('UPDATE audit SET digest=? WHERE k=?').run(hash('changed'),q.k)
    checks.push(['SQLite rewrite detected',db.prepare('SELECT digest FROM audit WHERE k=?').get(q.k).digest!==hash('changed')])
   }
  }
 }
 for(let i=0;i<5;i++)for(const n of [10,50,100,120]){
  const queries=await Promise.all(users.slice(0,n).map(request))
  const t=now(),responses=await Promise.all(queries.map(q=>post(q,'chain')))
  const ms=now()-t,ok=responses.filter(x=>x.ok).length
  load.push({i,n,ms,ok,rps:ok*1000/ms,responses})
  console.log(i,n,ms,ok)
 }
 }finally{server.close()}
 const events=(await R.queryFilter(R.filters.Recorded())).slice(-100)
 assert.equal(events.length,100)
 for(const ev of events){
  const tx=await e.provider.getTransaction(ev.transactionHash)
  const a=R.interface.parseTransaction({data:tx.data})
  checks.push(['ABI',a.fragment.inputs.map(f=>f.type).join()==='address,bytes32,uint8,bytes32,bytes32,uint64'&&ev.args.model===version&&ev.args.inputHash===a.args.inputHash])
 }
 save('bench',{raw,policy,micro,gas,times,load,checks})
 const fail=async(name,fn,pattern)=>{
  try{await fn();checks.push([name,false])}catch(err){checks.push([name,pattern.test(err.message)])}
 }
 for(let i=0;i<5;i++){
  const k=rnd(),t=await clock(),args=[service.address,k,1,version,hash('original'),t+75]
  await fail('Forbidden',()=>R.connect(admin).record(...args),/Forbidden/)
  await fail('Unknown version',()=>R.record(...args.with(3,rnd())),/WrongModel/)
  await fail('Bad vector',()=>predict(X.with(1,99)),/31/)
  await fail('Expired',()=>R.record(...args.with(5,t)),/Expired/)
  await mine(R.record(...args))
  await fail('Replay contract',()=>R.record(...args),/Replay/)
  checks.push(['Changed packet',(await R.decisions(k)).inputHash!==hash('original ')])
  const q=await request(users[i]);q.sig=await users[i+1].w.signMessage(q.k)
  await fail('Wrong signer',()=>login(q,true),/equal/)
  const cached=JSON.stringify({k:rnd(),x:X})
  const dir=fs.mkdtempSync(require('node:path').join(require('node:os').tmpdir(),'lr4-'))
  const file=dir+'/request'
  await fail('Storage',()=>fs.promises.writeFile(file+'/offline',cached),/ENOENT/)
  fs.writeFileSync(file,cached)
  await mine(I.stop(true))
  await fail('Stopped',()=>record(JSON.parse(cached).k,hash(cached),1),/Stopped/)
  await mine(I.stop(false))
  await record(JSON.parse(cached).k,hash(fs.readFileSync(file)),1)
  checks.push(['Recovered',(await R.decisions(JSON.parse(cached).k)).inputHash===hash(cached)])
  fs.unlinkSync(file);fs.rmdirSync(dir)
 }
 const timeout=await Promise.all(Array.from({length:20},async()=>{
  const t=now()
  const result=await Promise.race([new Promise(()=>{}),new Promise(r=>setTimeout(()=>r('DENY'),5000))])
  return {ms:now()-t,result}
 }))
 save('bench',{raw,policy,micro,gas,times,load,checks,timeout})
 console.log(checks.filter(x=>!x[1]))
}
main().catch(err=>{console.error(err);process.exitCode=1})
