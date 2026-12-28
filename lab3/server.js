const fs=require('node:fs'),http=require('node:http'),e=require('ethers')
const {hash,predict,limit,version}=require('./predict')
const db='data/lab3/'
fs.mkdirSync(db,{recursive:true})
const sleep=t=>new Promise(r=>setTimeout(r,t))
const log=(event,data)=>fs.appendFileSync(db+'events.log',JSON.stringify({time:new Date(),event,data})+'\n')
const rpc=new e.JsonRpcProvider('http://127.0.0.1:8756',31337,{staticNetwork:true,cacheTimeout:-1})
rpc.pollingInterval=120
async function retry(fn){
 for(let i=0;i<4;i++)try{return await fn()}catch(err){
  if(i===3||err.code==='CALL_EXCEPTION')throw err
  log('retry',i);await sleep(300*2**i)
 }
}
const artifact=n=>require('../artifacts/contracts/'+n+'.sol/'+n+'.json')
async function main(){
 for(let n=0;n<40;n++){try{if(await rpc.send('eth_chainId',[])==='0x7a69')break}catch{}await sleep(250)}
 if(await rpc.send('eth_chainId',[])!=='0x7a69')throw Error('Wrong chain')
 const admin=await rpc.getSigner(0),issuer=await rpc.getSigner(1),service=await rpc.getSigner(2)
 const oracle=new e.Wallet(process.env.ORACLE_KEY,rpc)
 const load=f=>JSON.parse(fs.readFileSync(db+f))
 const save=(f,obj)=>{fs.writeFileSync(db+f+'.tmp',JSON.stringify(obj));fs.renameSync(db+f+'.tmp',db+f)}
 const now=async()=>Number((await rpc.getBlock('latest')).timestamp)
 const mine=async p=>{const t=await p;await t.wait();log('confirmed',t.hash);return t.hash}
 let cfg=fs.existsSync(db+'chain.json')?load('chain.json'):null
 if(!cfg||cfg.oracle!==oracle.address||await rpc.getCode(cfg.risk)==='0x'){
  async function deploy(n,...args){
   const a=artifact(n),c=await new e.ContractFactory(a.abi,a.bytecode,admin).deploy(...args)
   await c.waitForDeployment();return c.target
  }
  await rpc.send('hardhat_setBalance',[oracle.address,e.toQuantity(e.parseEther('10'))])
  const identity=await deploy('Identity')
  cfg={identity,credentials:await deploy('Credentials',identity),risk:await deploy('Risk',identity,oracle.address),oracle:oracle.address,
   service:service.address,guardians:(await rpc.listAccounts()).slice(4,7).map(w=>w.address)}
  await mine(new e.Contract(cfg.credentials,artifact('Credentials').abi,admin).setIssuer(issuer.address,true))
  cfg.tx=await mine(new e.Contract(cfg.risk,artifact('Risk').abi,service).setPolicy(limit,version))
  save('chain.json',cfg)
 }
 const I=new e.Contract(cfg.identity,artifact('Identity').abi,rpc)
 const C=new e.Contract(cfg.credentials,artifact('Credentials').abi,issuer)
 const R=new e.Contract(cfg.risk,artifact('Risk').abi,oracle)
 const vc=id=>e.id('library:'+id)
 const check=(ok,msg)=>{if(!ok)throw Error(msg)}
 const bytes=k=>{check(e.isHexString(k,32),'Некоректний ідентифікатор');return k}
 const history=async()=> (await R.queryFilter(R.filters.Recorded(),0)).reverse().map(l=>({
  tx:l.transactionHash,block:l.blockNumber,request:l.args.request,score:Number(l.args.score),model:l.args.model,inputHash:l.args.inputHash,step:l.args.stepUp}))
 const challenges=new Map()
 async function route(path,q){
  switch(path){
   case '/config':return {...cfg,limit,version,chain:31337,abi:artifact('Identity').abi,riskAbi:artifact('Risk').abi}
   case '/fund':
    check(e.isAddress(q.address)&&q.address!==e.ZeroAddress,'Невірна адреса')
    if(await rpc.getBalance(q.address)===0n)await rpc.send('hardhat_setBalance',[q.address,e.toQuantity(e.parseEther('1'))])
    return {ok:true}
   case '/issue':{
    const id=bytes(q.id);await I.resolve(id)
    return {tx:await mine(C.issue(vc(id),id,(await now())+86400))}
   }
   case '/challenge':{
    const id=bytes(q.id);check(await C.valid(vc(id),id),'Немає чинного посвідчення')
    const request=e.hexlify(e.randomBytes(32))
    const message='DID laboratory login | 31337 | '+id+' | '+request
    challenges.set(request,{message,id,until:Date.now()+90000})
    return {message,request}
   }
   case '/login':{
    const k=bytes(q.request),file=k+'.json',prior=(await history()).find(l=>l.request===k)
    if(prior)return {duplicate:true,tx:prior.tx}
    const ch=challenges.get(k)
    check(ch&&ch.until>Date.now(),'Запит застарів')
    check(e.verifyMessage(ch.message,q.signature)===(await I.resolve(ch.id))[0],'Ключ не належить власнику')
    check(await C.valid(vc(ch.id),ch.id),'Посвідчення недійсне')
    check(hash(fs.readFileSync('ml/network.json'))===version,'Файл моделі змінено')
    const out=predict(q.x)
    const packet={request:k,x:q.x}
    const digest=hash(JSON.stringify(packet))
    if(fs.existsSync(db+file))check(hash(fs.readFileSync(db+file))===digest,'Вхідні дані змінилися')
    else save(file,packet)
    const tx=await retry(async()=>{
     const recorded=(await history()).find(l=>l.request===k)
     if(recorded)return recorded.tx
     check(ch.until>Date.now(),'Час вичерпано')
     return mine(R.record(cfg.service,k,out.score,version,digest,(await now())+80))
    })
    challenges.delete(k)
    const d=await R.decisions(k)
    check(d.inputHash===digest&&d.model===version,'Рішення не збігається')
    return {...out,request:k,tx,step:d.stepUp,inputHash:d.inputHash}
   }
   case '/audit':return history()
   case '/packet':return load(bytes(q.request)+'.json')
   case '/verify':{
    const d=await R.decisions(bytes(q.request))
    check(d.service!==e.ZeroAddress,'Запис не знайдено')
    return {match:hash(q.content)===d.inputHash,model:hash(fs.readFileSync('ml/network.json'))===d.model}
   }
   case '/receipt':{
    const r=await rpc.getTransactionReceipt(bytes(q.tx));check(r,'Транзакцію не знайдено')
    return {tx:r.hash,block:r.blockNumber,status:r.status,gas:String(r.gasUsed),contract:r.to}
   }
   default:throw Error('Немає маршруту')
  }
 }
 const assets={'/':['lab3/index.html','text/html'],'/app.js':['lab3/app.js','text/javascript'],'/ethers.js':['node_modules/ethers/dist/ethers.umd.min.js','text/javascript'],'/api.md':['lab3/API.md','text/plain']}
 let queue=Promise.resolve()
 http.createServer(async(req,res)=>{
  try{
   check(req.headers.host==='127.0.0.1:8794'&&(!req.headers.origin||req.headers.origin==='http://127.0.0.1:8794'),'Невідоме джерело')
   if(Object.hasOwn(assets,req.url)){const [file,type]=assets[req.url];res.setHeader('Content-Type',type+'; charset=utf-8');return res.end(fs.readFileSync(file))}
   res.setHeader('Content-Type','application/json')
   check(req.method==='POST'&&req.headers['content-type']==='application/json','Потрібен JSON')
   let body='';for await(const part of req){body+=part;check(body.length<16000,'Пакет завеликий')}
   const result=queue.then(()=>route(req.url,JSON.parse(body)));queue=result.catch(()=>{})
   const data=await result;log('ok',req.url);res.end(JSON.stringify(data))
  }catch(err){const error=err.shortMessage||err.message;log('error',req.url);res.statusCode=400;res.end(JSON.stringify({error}))}
 }).listen(8794,'127.0.0.1',()=>console.log('http://127.0.0.1:8794'))
}
main().catch(err=>{console.error(err.shortMessage||err.message);process.exit(1)})
