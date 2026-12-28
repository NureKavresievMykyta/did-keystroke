const {ethers:e,network}=require('hardhat')
const fs=require('node:fs'),assert=require('node:assert/strict')
const {randomBytes}=require('node:crypto')
const local=()=>{if(!['localhost','hardhat'].includes(network.name)) throw Error('Local test accounts only')}
const dir='data/'+network.name
const names=['Identity','Credentials','Risk']
const model=e.id('stub-v1')
const fresh=()=>e.hexlify(randomBytes(32))
async function blockTime(){return (await e.provider.getBlock('latest')).timestamp}
async function tx(p){return (await p).wait()}
async function deploy(){
 const accounts=await e.getSigners()
 const oracle=network.name==='sepolia'?e.getAddress(process.env.ORACLE_ADDRESS):accounts[7].address
 if(!accounts.length||accounts[0].address===oracle)throw Error('Separate admin and oracle required')
 const cfg={chain:Number((await e.provider.getNetwork()).chainId),oracle,tx:[]}
 for(const n of names){
  const args={Identity:[],Credentials:[cfg.Identity],Risk:[cfg.Identity,oracle]}
  const obj=await e.deployContract(n,args[n])
  const receipt=await obj.deploymentTransaction().wait()
  cfg[n]=obj.target;cfg.tx.push(receipt.hash)
  console.log(n,obj.target,Number(receipt.gasUsed))
 }
 fs.mkdirSync(dir,{recursive:true})
 fs.writeFileSync(network.name==='sepolia'?'did-sepolia.json':dir+'/contracts.json',JSON.stringify(cfg,null,2))
}
async function open(){
 local()
 const cfg=JSON.parse(fs.readFileSync(dir+'/contracts.json'))
 const [I,C,R]=await Promise.all(names.map(n=>e.getContractAt(n,cfg[n])))
 const [admin,user,g1,g2,g3,issuer,service,oracle,next]=await e.getSigners()
 return {I,C,R,admin,user,guards:[g1.address,g2.address,g3.address],issuer,service,oracle,next}
}
async function seed(){
 const {C,R,issuer,service}=await open()
 await tx(C.setIssuer(issuer.address,true))
 await tx(R.connect(service).setPolicy(70,model))
 console.log('SEED | issuer active | threshold 70 | model stub-v1')
}
function storage(){
 const {DatabaseSync}=require('node:sqlite')
 const db=new DatabaseSync(dir+'/inputs.sqlite')
 db.exec('CREATE TABLE IF NOT EXISTS samples (request TEXT PRIMARY KEY, payload BLOB NOT NULL)')
 return db
}
async function submit(ctx,request,score){
 const {R,service,oracle}=ctx
 // Лише синтетичний пакет. ЛР 3 замінить заглушку реальною моделлю.
 const payload=Buffer.from(JSON.stringify({salt:fresh(),sample:score<70?'fixture-A':'fixture-B'}))
 const db=storage()
 try{db.prepare('INSERT INTO samples VALUES (?,?)').run(request,payload)}finally{db.close()}
 const until=await blockTime()+90
 const rc=await tx(R.connect(oracle).record(service.address,request,score,model,e.sha256(payload),until))
 const row=await R.decisions(request)
 assert.equal(row.model,model);assert.equal(row.inputHash,e.sha256(payload))
 assert.equal(row.service,service.address);assert.equal(row.score,BigInt(score))
 console.log('ORACLE | score',score,'| limit',Number(row.limit),'| stepUp',row.stepUp,'| block',rc.blockNumber)
 return row
}
async function oracle(){
 const ctx=await open(),score=Number(process.env.SCORE||25)
 if(!Number.isInteger(score)||score<0||score>100)throw Error('SCORE must be 0..100')
 await submit(ctx,fresh(),score)
}
async function scenario(){
 const ctx=await open(),{I,C,R,user,guards,issuer,service,next}=ctx
 const salt=fresh(),vc=fresh()
 const id=e.keccak256(e.AbiCoder.defaultAbiCoder().encode(['address','bytes32'],[user.address,salt]))
 await tx(I.connect(user).create(salt,guards))
 console.log('DID | Active | epoch 1')
 await tx(C.connect(issuer).issue(vc,id,await blockTime()+3600))
 assert(await C.valid(vc,id))
 console.log('VC | valid = true')
 async function login(signer,score){
  const [key,epoch]=await I.resolve(id)
  const challenge=e.id([id,vc,service.address,epoch,fresh(),await blockTime()+90].join(':'))
  const sig=await signer.signMessage(e.getBytes(challenge))
  if(e.verifyMessage(e.getBytes(challenge),sig)!==key)return 'INVALID_KEY'
  if(!await C.valid(vc,id))return 'INVALID_VC'
  const request=fresh(),row=await submit(ctx,request,score)
  if((await I.resolve(id))[1]!==epoch||!await C.valid(vc,id)||await blockTime()>=row.until)return 'EXPIRED'
  console.log('LOGIN |',signer.address.slice(0,10),row.stepUp?'SECOND_FACTOR':'ALLOW')
  return row.stepUp?'SECOND_FACTOR':'ALLOW'
 }
 assert.equal(await login(user,18),'ALLOW')
 assert.equal(await login(user,87),'SECOND_FACTOR')
 await tx(I.connect(user).rotate(id,next.address))
 assert.equal(await login(user,18),'INVALID_KEY')
 assert.equal((await I.resolve(id))[0],next.address)
 assert(await C.valid(vc,id))
 console.log('ROTATION | epoch 2 | old key INVALID_KEY | VC valid')
 await tx(C.connect(issuer).revoke(vc))
 assert.equal(await login(next,18),'INVALID_VC')
 console.log('REVOKE | valid = false')
}
async function integrity(){
 const {R}=await open()
 const db=storage()
 const row=db.prepare('SELECT * FROM samples ORDER BY rowid DESC LIMIT 1').get()
 db.close()
 if(!row)throw Error('Run scenario first')
 const expected=(await R.decisions(row.request)).inputHash
 const original=Buffer.from(row.payload)
 const changed=Buffer.concat([original,Buffer.from(' ')])
 for(const [label,bytes,ok] of [['original.json',original,true],['changed.json',changed,false]]){
  fs.writeFileSync(dir+'/'+label,bytes)
  const actual=e.sha256(fs.readFileSync(dir+'/'+label))
  console.log(label,actual)
  console.log('matches Risk.inputHash:',actual===expected)
  assert.equal(actual===expected,ok)
 }
}
module.exports={deploy,seed,scenario,integrity,oracle,async demo(){await deploy();await seed();await scenario();await integrity()}}
