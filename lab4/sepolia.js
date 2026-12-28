// Run from repository root. Only the user signs, no keys on server.
const fs=require('node:fs'),http=require('node:http'),e=require('ethers')
const {limit,version}=require('../lab3/predict')
const risk=require('../results/sepolia.json').contracts.find(c=>c.name==='Risk').address
const data=new e.Interface(['function setPolicy(uint8,bytes32)']).encodeFunctionData('setPolicy',[limit,version])
const output='data/lr4-sepolia.json'
fs.mkdirSync('data',{recursive:true})
let rows=fs.existsSync(output)?JSON.parse(fs.readFileSync(output)):[]
const html=`<!doctype html><meta charset=utf-8><title>ЛР 4 • Sepolia</title>
<style>body{font:19px/1.5 Segoe UI;background:#f0f6f7;color:#153846;margin:7vh auto;padding:25px;max-width:820px}button{padding:15px;background:teal;color:white;font:inherit;border:0;border-radius:9px}button:disabled{opacity:.55}code{overflow-wrap:anywhere;font-size:15px}#info{font-weight:bold}</style>
<h1>ЛР 4. Час підтвердження у Sepolia</h1>
<p>П’ять послідовних викликів Risk.setPolicy з одного тестового акаунта. Поріг ${limit}, модель ЛР 3. Кожен виклик встановлює ту саму політику для вашої адреси. Переказ 0 ETH. Комісія в SepoliaETH.</p>
<code>Risk · ${risk}<br>MLP · ${version}</code>
<p>Оберіть Account 1 і мережу Ethereum Sepolia. Після запуску підтверджуйте запити по одному. Не закривайте сторінку.</p>
<button id="go">Почати вимірювання</button><p id="info"></p><ol id="historyList"></ol>
<script>
const go=document.getElementById('go'),info=document.getElementById('info')
const show=r=>{const li=document.createElement('li');li.innerHTML='<a target="_blank" href="https://sepolia.etherscan.io/tx/'+r.tx+'">Блок '+r.block+'</a> · '+(r.ms/1000).toFixed(2)+' с · газ '+r.gas;document.getElementById('historyList').append(li)}
let rows=${JSON.stringify(rows)}
rows.forEach(show)
const call=(method,...params)=>ethereum.request({method,params})
go.onclick=async()=>{
 go.disabled=true
 try{
 if(!window.ethereum)throw Error('Потрібен MetaMask у Chrome')
 const [from]=await call('eth_requestAccounts')
 if(!from)throw Error('Оберіть тестовий акаунт')
 if(await call('eth_chainId')!=='0xaa36a7')await call('wallet_switchEthereumChain',{chainId:'0xaa36a7'})
 while(rows.length<5){
 if(await call('eth_chainId')!=='0xaa36a7')throw Error('Перевірте мережу')
 info.textContent='Операція '+(rows.length+1)+' з 5. Очікування підтвердження…'
 let pending=JSON.parse(localStorage.getItem('lr4pending'))
 if(!pending){
 const tx=await call('eth_sendTransaction',{from,to:'${risk}',data:'${data}',value:'0x0'})
 pending={tx,start:Date.now()};localStorage.setItem('lr4pending',JSON.stringify(pending))
 }
 info.textContent='Очікування квитанції…'
 let r
 while(!(r=await call('eth_getTransactionReceipt',pending.tx)))await new Promise(ok=>setTimeout(ok,500))
 const row={...pending,ms:Date.now()-pending.start,block:Number(r.blockNumber),gas:Number(r.gasUsed)}
 if(Number(r.status)!==1){localStorage.removeItem('lr4pending');throw Error('Відхилено мережею')}
 const res=await fetch('/record',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(row)})
 if(!res.ok)throw Error('Помилка журналу')
 localStorage.removeItem('lr4pending');rows=await res.json();show(row)
 }
 info.textContent='Готово. 5 квитанцій збережено. Повідомте про завершення.'
 }catch(err){info.textContent=err.message;go.disabled=false}
}
</script>`
http.createServer(async(req,res)=>{
 if(req.headers.host!=='127.0.0.1:8796'){res.writeHead(403);return res.end()}
 if(req.url==='/record'&&req.headers.origin==='http://127.0.0.1:8796'&&req.method==='POST'){
 try{let buf='';for await(const part of req){buf+=part;if(buf.length>1000)throw Error()}
 const {tx,ms,block,gas,start}=JSON.parse(buf)
 if(!e.isHexString(tx,32)||![ms,block,gas,start].every(Number.isSafeInteger))throw Error()
 if(rows.length<5&&!rows.some(r=>r.tx===tx)){rows.push({tx,ms,block,gas,start});fs.writeFileSync(output,JSON.stringify(rows,null,2))}
 return res.end(JSON.stringify(rows))
 }catch{res.writeHead(400);return res.end()}
 }
 res.setHeader('Cache-Control','no-store');res.setHeader('Content-Type','text/html;charset=utf-8')
 res.end(html.replace('let rows='+JSON.stringify([]),'let rows='+JSON.stringify(rows)))
}).listen(8796,'127.0.0.1')
