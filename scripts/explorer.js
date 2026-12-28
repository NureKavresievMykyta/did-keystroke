const http=require("node:http")
const {JsonRpcProvider,Interface}=require("ethers")
const provider=new JsonRpcProvider("http://127.0.0.1:8754")
const cfg=require("../data/localhost/contracts.json")
const contracts=['Identity','Credentials','Risk']
async function page(){
 const last=await provider.getBlockNumber()
 let rows=''
 for(let n=last;n>Math.max(0,last-18);n--){
  const block=await provider.getBlock(n,true)
  for(const tx of block.prefetchedTransactions){
   const rc=await tx.wait()
   const name=contracts.find(k=>cfg[k]===(tx.to||rc.contractAddress))
   if(!name)continue
   const abi=new Interface(require('../artifacts/contracts/'+name+'.sol/'+name+'.json').abi)
   const method=tx.to?abi.parseTransaction({data:tx.data})?.name:'deploy'
   rows+='<tr><td>'+n+'</td><td>'+name+'</td><td>'+method+'</td><td>'+rc.gasUsed+'</td><td>'+rc.status+'</td><td title="'+tx.hash+'">'+tx.hash.slice(0,18)+'…</td></tr>'
  }
 }
 return '<!doctype html><meta charset=utf-8><title>Локальний оглядач</title><style>body{margin:30px;font:18px Segoe UI;color:#183c49}table{border-collapse:collapse;width:100%}td,th{padding:8px 12px;text-align:left;border-bottom:1px solid #bdcacf}th{background:#154d59;color:white}td:last-child{font:16px Consolas}small{color:#276659}</style><small>HARDHAT / 31337 / LOCALHOST</small><h2>Транзакції реєстру DID</h2><table><tr><th>Блок</th><th>Контракт</th><th>Операція</th><th>Газ</th><th>Статус</th><th>Хеш транзакції</th></tr>'+rows+'</table><p>1 - успішно. Дані з локального вузла. Останні 18 блоків.</p>'
}
http.createServer(async(req,res)=>{try{res.end(await page())}catch{res.writeHead(503);res.end("Start the local node")}}).listen(8793,"127.0.0.1",()=>console.log("http://127.0.0.1:8793"))
