const {spawn}=require('node:child_process'),net=require('node:net')
const {Wallet}=require('ethers')
const lock=net.createServer()
lock.on('error',()=>{console.error('Порт 8756 зайнятий. Зупиніть попередній стенд.');process.exit(1)})
lock.listen(8756,'127.0.0.1',()=>lock.close(()=>{
 const node=spawn(process.execPath,['node_modules/hardhat/internal/cli/cli.js','node','--hostname','127.0.0.1','--port','8756'],{stdio:['ignore','ignore','inherit']})
 let api
 const stop=()=>{if(api)api.kill();node.kill()}
 process.on('SIGINT',stop);process.on('SIGTERM',stop)
 node.on('exit',()=>{if(api)api.kill();process.exit()})
 const env={...process.env,ORACLE_KEY:Wallet.createRandom().privateKey}
 function run(){
   api=spawn(process.execPath,['lab3/server.js'],{env,stdio:'inherit'})
   api.on('exit',code=>{if(code===75)run();else node.kill()})
 }
 run()
}))
