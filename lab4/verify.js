const e=require('ethers'),assert=require('node:assert/strict'),fs=require('node:fs')
const rpc=new e.JsonRpcProvider('https://ethereum-sepolia-rpc.publicnode.com',11155111,{batchMaxCount:1})
const {limit,version}=require('../lab3/predict')
const risk=require('../results/sepolia.json').contracts.find(c=>c.name==='Risk').address
const data=new e.Interface(['function setPolicy(uint8,bytes32)']).encodeFunctionData('setPolicy',[limit,version])
async function main(){
 const file='docs/lr4/sepolia.json'
 const rows=JSON.parse(fs.readFileSync(process.argv[2]||file))
 assert.equal(new Set(rows.map(r=>r.tx)).size,5)
 let account
 for(const row of rows){
  const tx=await rpc.getTransaction(row.tx),r=await rpc.getTransactionReceipt(row.tx)
  account??=tx.from
  assert(tx.from===account&&tx.chainId===11155111n&&tx.value===0n)
  assert(r.status===1&&r.blockNumber===row.block&&Number(r.gasUsed)===row.gas)
  const events=new e.Interface(['event PolicySet(address indexed service,uint8 limit,bytes32 model)'])
  const logs=r.logs.filter(l=>l.address===risk&&l.topics[0]===events.getEvent('PolicySet').topicHash)
  assert.equal(logs.length,1)
  const event=events.parseLog(logs[0])
  assert(event.args.service===account&&Number(event.args.limit)===limit&&event.args.model===version)
  if(tx.to===risk)assert.equal(tx.data,data)
  row.route=tx.to===risk?'direct':'indirect'
  console.log(row.block,row.ms,'OK')
 }
 if(process.argv[2])fs.writeFileSync(file,JSON.stringify(rows,null,2))
 rpc.destroy()
}
main().catch(err=>{console.error(err.message);process.exit(1)})
