const el=id=>document.getElementById(id)
const names=['Identity','Credentials','Risk']
const target=11155111
let provider,signer,admin,key,state,build
const log=s=>el('log').textContent=s
const persist=()=>localStorage.setItem(key,JSON.stringify(state))
function show(){
 el('steps').replaceChildren()
 names.forEach((n,i)=>{
  const li=document.createElement('li')
  li.textContent=n+' · '
  if(i<state.done.length){
   const a=document.createElement('a'),v=state.done[i]
   a.href='https://sepolia.etherscan.io/address/'+v+'#code'
   a.textContent=v;a.target='_blank';a.rel='noopener';li.append(a)
  }else li.append('очікує')
  el('steps').append(li)
 })
 const i=state.done.length
 el('step').textContent=i===3?'Готово':state.pending?'Перевірити квитанцію':'Розгорнути '+names[i]
 el('step').disabled=i===3
 el('save').disabled=i!==3
 el('oracle').disabled=!!state.oracle
 if(state.oracle)el('oracle').value=state.oracle
}
async function check(){
 if(Number(await window.ethereum.request({method:'eth_chainId'}))!==target)throw Error('Оберіть Ethereum Sepolia (11155111).')
 if((await window.ethereum.request({method:'eth_accounts'}))[0]?.toLowerCase()!==admin.toLowerCase())throw Error('Оберіть акаунт адміністратора.')
}
async function connect(){
 if(!window.ethereum)throw Error('Відкрийте сторінку у браузері з MetaMask.')
 await window.ethereum.request({method:'eth_requestAccounts'})
 provider=new ethers.BrowserProvider(window.ethereum)
 signer=await provider.getSigner();admin=await signer.getAddress()
 await check()
 key='did-lr2-v1-'+target+'-'+admin
 state=JSON.parse(localStorage.getItem(key)||'{"done":[],"tx":[]}')
 build=await Promise.all(names.map(async n=>(await fetch('/'+n+'.json')).json()))
 for(const addr of state.done)if(await provider.getCode(addr)==='0x')throw Error('Немає коду за збереженою адресою.')
 el('account').textContent=admin+' · '+ethers.formatEther(await provider.getBalance(admin))+' Sepolia ETH'
 log('Підключено. Перевіряйте кожну операцію перед підписом.')
}
async function step(){
 await check()
 const i=state.done.length
 if(i>=3)return
 if(!state.pending){
  if(i===2){
   const addr=el('oracle').value.trim()
   if(!ethers.isAddress(addr)||ethers.getAddress(addr)===ethers.ZeroAddress||ethers.getAddress(addr)===admin)throw Error('Для Risk вкажіть іншу публічну адресу оракула 0x…')
   state.oracle=ethers.getAddress(addr)
  }
  log('Очікування підпису MetaMask…')
  const factory=new ethers.ContractFactory(build[i].abi,build[i].bytecode,signer)
  const c=await factory.deploy(...[[],[state.done[0]],[state.done[0],state.oracle]][i])
  state.pending=c.deploymentTransaction().hash;persist()
 }
 log('Очікування квитанції · '+state.pending)
 const receipt=await provider.waitForTransaction(state.pending,1,150000)
 if(!receipt)throw Error('Перевірте квитанцію ще раз.')
 if(receipt.status!==1){delete state.pending;delete state.oracle;persist();throw Error('Транзакція не пройшла.')}
 if(!receipt.contractAddress)throw Error('Немає адреси контракту.')
 state.done.push(receipt.contractAddress);state.tx.push(receipt.hash)
 delete state.pending;persist()
 log('Підтверджено · блок '+receipt.blockNumber+' · газ '+receipt.gasUsed)
}
for(const [name,fn] of [['connect',connect],['step',step]]){
 el(name).onclick=async()=>{
  el('step').disabled=el('connect').disabled=true
  try{await fn()}catch(e){if(state&&!state.pending&&state.done.length<3)delete state.oracle;log(e.shortMessage||e.message)}
  finally{el('connect').disabled=false;if(build)show()}
 }
}
el('save').onclick=()=>{
 const cfg={chain:target,oracle:state.oracle,tx:state.tx}
 names.forEach((n,i)=>cfg[n]=state.done[i])
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([JSON.stringify(cfg,null,2)],{type:'application/json'}))
 a.download='did-sepolia.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
}
for(const event of ['chainChanged','accountsChanged'])window.ethereum?.on?.(event,()=>location.reload())
