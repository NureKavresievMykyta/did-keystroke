const {ethers:e,network}=require('hardhat'),solc=require('solc'),fs=require('fs')
const assert=require('node:assert/strict')
function compile(before){
 const sources={}
 for(const name of ['Identity','Credentials','Risk']){
  const path='contracts/'+name+'.sol'
  let content=fs.readFileSync(path,'utf8')
  if(before){
   content=content.replace('address key;\n        uint64 epoch;\n        address[3] guardians;', 'address key;\n        address[3] guardians;\n        uint64 epoch;')
   .replace('address service;\n        uint64 until;','address service;\n        uint256 until;')
  }
  sources[path]={content}
 }
 const config={language:'Solidity',sources,settings:{optimizer:{enabled:true,runs:200},evmVersion:'paris',outputSelection:{'*':{'*':['abi','evm.bytecode']}}}}
 return JSON.parse(solc.compile(JSON.stringify(config),{import:p=>({contents:fs.readFileSync('node_modules/'+p,'utf8')})})).contracts
}
async function bench(before){
 const code=compile(before),rows={}
 const [admin,u,g,b,c,i,s,o,n]=await e.getSigners()
 const salt=e.id('salt'),vc=e.id('vc'),m=e.id('stub-v1')
 const id=e.keccak256(e.AbiCoder.defaultAbiCoder().encode(['address','bytes32'],[u.address,salt]))
 async function measure(k,p){rows[k]=Number((await (await p).wait()).gasUsed)}
 async function deploy(k,...args){
  const a=code['contracts/'+k+'.sol'][k]
  const obj=await new e.ContractFactory(a.abi,a.evm.bytecode.object,admin).deploy(...args)
  await measure('deploy '+k,obj.deploymentTransaction())
  return obj
 }
 const I=await deploy('Identity'),C=await deploy('Credentials',I.target),R=await deploy('Risk',I.target,o.address)
 const now=2000000000
 await network.provider.send('evm_setNextBlockTimestamp',[now])
 await measure('setIssuer',C.setIssuer(i.address,true))
 await measure('setPolicy',R.connect(s).setPolicy(70,m))
 await measure('create',I.connect(u).create(salt,[g.address,b.address,c.address]))
 await measure('issue',C.connect(i).issue(vc,id,now+3600))
 for(const score of [18,87]){
  const r=e.id('req'+score)
  await measure('record '+score,R.connect(o).record(s.address,r,score,m,e.id('sample'+score),now+80))
  assert.equal((await R.decisions(r)).stepUp,score>=70)
 }
 await measure('rotate',I.connect(u).rotate(id,n.address))
 await measure('revoke',C.connect(i).revoke(vc))
 await measure('approve 1',I.connect(g).approve(id,u.address,2,now+60))
 await measure('approve 2',I.connect(b).approve(id,u.address,2,now+60))
 await measure('stop true',I.stop(true))
 await measure('setOracle',R.setOracle(n.address))
 await measure('stop false',I.stop(false))
 assert.equal((await I.resolve(id))[1],3n)
 return rows
}
async function main(){
 if(network.name!=='hardhat')throw Error('Isolated network only')
 const snap=await network.provider.send('evm_snapshot')
 const before=await bench(true)
 await network.provider.send('evm_revert',[snap])
 const after=await bench(false)
 const total=['create','issue','record 18','record 87','rotate','revoke'].reduce((a,k)=>a+after[k],0)
 const data={before,after,total}
 fs.writeFileSync('results/gas.json',JSON.stringify(data,null,2))
 console.log(data)
}
main().catch(e=>{console.error(e);process.exitCode=1})
