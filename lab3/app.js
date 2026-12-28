const $=id=>document.getElementById(id),e=ethers
let cfg,rpc,wallet,id,ready=false,busy=false
const rand=()=>e.hexlify(e.randomBytes(32))
async function api(path,data={}){
 let r
 try{
  r=await fetch('/'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data),
   signal:AbortSignal.timeout(path==='login'?5000:15000)})
 }catch(err){
  if(path==='login')throw Error('Оракул не відповів. Вхід не дозволено. Перевірте аудит перед новою спробою.')
  throw Error('Сервер недоступний. Перевірте локальний стенд.')
 }
 const val=await r.json();if(!r.ok)throw Error(val.error);return val
}
function txLink(tx){
 const a=document.createElement('a');a.textContent=tx;a.href='#'+tx
 a.onclick=async ev=>{ev.preventDefault();try{
 const r=await api('receipt',{tx})
 $('detail').textContent='Блок '+r.block+' • статус '+r.status+' • газ '+r.gas+'\n'+r.tx+'\nКонтракт '+r.contract
 $('receipt').showModal()}catch(err){statusLine(err.message,null,true)}}
 return a
}
function statusLine(t,tx,err=false){
 $('status').className=err?'err':'';$('status').textContent=t
 if(tx)$('status').append(document.createElement('br'),txLink(tx))
}
function buttons(){
 for(const [k,allowed] of Object.entries({local:!wallet,meta:!wallet,create:wallet&&!id,issue:id&&!ready,rotate:ready,normal:ready,odd:ready,file:ready,home:true,audit:true}))$(k).disabled=busy||!allowed
}
async function run(f){
 if(busy)return
 busy=true;buttons();statusLine('Виконання операції · очікуйте підтвердження…')
 try{await f()}catch(err){statusLine(err.code===4001||err.code==='ACTION_REJECTED'?'Підпис скасовано':err.shortMessage||err.message,null,true)}
 finally{busy=false;buttons()}
}
function action(k,f){$(k).onclick=()=>run(f)}
function showKey(){ $('key').textContent='Ключ · '+wallet.address }
async function connect(meta){
 if(meta&&!window.ethereum)throw Error('Відкрийте браузер із MetaMask або оберіть тестовий гаманець.')
 if(meta){
  if(Number(await ethereum.request({method:'eth_chainId'}))!==31337)throw Error('Оберіть локальну мережу 31337, RPC http://127.0.0.1:8756')
  await ethereum.request({method:'eth_requestAccounts'})
  const provider=new e.BrowserProvider(ethereum)
  if(await provider.getCode(cfg.risk)!==await rpc.getCode(cfg.risk))throw Error('Інший вузол. Перевірте RPC.')
  wallet=await provider.getSigner()
 }else wallet=e.Wallet.createRandom().connect(rpc)
 await api('fund',{address:wallet.address});showKey()
 statusLine('Гаманець підключено · модель зареєстровано',cfg.tx)
}
action('local',()=>connect(false));action('meta',()=>connect(true))
const identity=()=>new e.Contract(cfg.identity,cfg.abi,wallet)
action('create',async()=>{
 const salt=rand(),tx=await identity().create(salt,cfg.guardians)
 await tx.wait()
 id=e.keccak256(e.AbiCoder.defaultAbiCoder().encode(['address','bytes32'],[wallet.address,salt]))
 $('did').textContent='DID · '+id
 statusLine('Ідентифікатор створено · версія ключа 1',tx.hash)
})
action('issue',async()=>{const a=await api('issue',{id});ready=true;statusLine('Університет видав посвідчення',a.tx)})
action('rotate',async()=>{
 const next=e.Wallet.createRandom().connect(rpc)
 await api('fund',{address:next.address})
 const tx=await identity().rotate(id,next.address);await tx.wait()
 const [key,epoch]=await identity().resolve(id)
 if(key!==next.address)throw Error('Невірний ключ')
 wallet=next;showKey();$('result').hidden=true
 statusLine('Новий тестовий ключ активний · версія '+epoch+' · DID збережено',tx.hash)
})
async function login(x){
 $('result').hidden=true
 const c=await api('challenge',{id})
 const signature=await wallet.signMessage(c.message)
 const a=await api('login',{request:c.request,signature,x})
 $('result').hidden=false;$('score').textContent=a.score+' / 100 · '+(a.step?'Додаткове підтвердження':'Вхід дозволено')
 $('score').className=a.step?'warn':''
 $('mark').style.left=cfg.limit+'%';$('bar').style.width=a.score+'%'
 $('out').textContent='Поріг '+cfg.limit+' · впевненість моделі '+a.confidence.toFixed(1)+' % · MLP'
 $('factors').replaceChildren(...a.factors.map(f=>{const b=document.createElement('b');b.textContent=f.name+' '+(f.delta>0?'+':'')+f.delta;return b}))
 statusLine('Рішення оракула підтверджено',a.tx)
}
for(const [k,s] of [['normal',1],['odd',1.42]])action(k,()=>login(Array.from({length:31},(_,i)=>s*(1+.55*Math.sin(3*i)))))
$('file').onchange=()=>run(async()=>{let x;try{x=JSON.parse(await $('file').files[0].text())}catch{throw Error('Файл має містити масив JSON')};await login(x)})
function view(a){$('owner').hidden=a;$('journal').hidden=!a;$('home').className=a?'':'on';$('audit').className=a?'on':''}
action('home',async()=>{view(false);statusLine('Модель зареєстровано',cfg.tx)})
action('audit',async()=>{
 view(true)
 const risk=new e.Contract(cfg.risk,cfg.riskAbi,rpc)
 const logs=(await risk.queryFilter(risk.filters.Recorded(),0)).reverse()
 $('entries').replaceChildren()
 for(const l of logs){
  const {score,stepUp,model,request,inputHash}=l.args
  const box=document.createElement('article');box.className=stepUp?'bad':''
  box.innerHTML='<h2>Блок '+l.blockNumber+' · '+score+' балів · '+(stepUp?'Додаткове підтвердження':'Вхід дозволено')+'</h2><p>Модель · '+model+'</p><p>Пакет · '+inputHash+'</p>'
  box.append(txLink(l.transactionHash))
  const div=document.createElement('div');div.className='row space'
  for(const fake of [false,true]){
   const b=document.createElement('button');b.textContent=fake?'Перевірити змінену копію':'Перевірити оригінал'
   b.onclick=()=>run(async()=>{
    const content=JSON.stringify(await api('packet',{request}))+(fake?' ':'')
    const check=await api('verify',{request,content})
    const ok=check.match&&check.model
    statusLine(!check.model?'Змінено модель':ok?'Оригінал та модель збігаються':'Виявлено підміну пакета · хеш не збігається',l.transactionHash,!ok)
   });div.append(b)
  }
  box.append(div);$('entries').append(box)
 }
 statusLine('Прочитано подій з блокчейну: '+logs.length)
})
run(async()=>{
 cfg=await api('config');rpc=new e.JsonRpcProvider('http://127.0.0.1:8756');rpc.pollingInterval=150
 if((await rpc.getNetwork()).chainId!==31337n)throw Error('Невірна мережа')
 $('net').textContent='● Hardhat · 31337';$('version').textContent=cfg.version
 statusLine('Модель зареєстровано · поріг '+cfg.limit,cfg.tx)
})
