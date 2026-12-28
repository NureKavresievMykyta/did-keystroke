const hre=require('hardhat'),cfg=require('../did-sepolia.json')
async function main(){
 if(cfg.chain!==11155111||hre.network.name!=='sepolia')throw Error('Sepolia only')
 for(const n of ['Identity','Credentials','Risk']){
  try{
   const args={Identity:[],Credentials:[cfg.Identity],Risk:[cfg.Identity,cfg.oracle]}
   await hre.run('verify:verify',{address:cfg[n],contract:'contracts/'+n+'.sol:'+n,constructorArguments:args[n]})
   console.log('https://sepolia.etherscan.io/address/'+cfg[n]+'#code')
  }catch(err){console.error(n,err.message);process.exitCode=1}
 }
}
main().catch(e=>{console.error(e.message);process.exitCode=1})
