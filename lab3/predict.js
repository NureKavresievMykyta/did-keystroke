const fs=require('node:fs'),crypto=require('node:crypto')
const hash=b=>'0x'+crypto.createHash('sha256').update(b).digest('hex')
const bytes=fs.readFileSync('ml/network.json')
const version=hash(bytes),{weights:w,bias:b,limit,names}=JSON.parse(bytes)
function predict(x){
  if(!Array.isArray(x)||x.length!==31||!x.every(t=>Number.isFinite(t)&&t>=0&&t<=8))throw Error('Потрібне 31 відхилення від 0 до 8')
  const layer=(z,i)=>b[i].map((t,j)=>z.reduce((s,v,k)=>s+v*w[i][k][j],t))
  const prob=z=>1/(1+Math.exp(-layer(layer(z,0).map(v=>Math.max(0,v)),1)[0]))
  const p=prob(x),score=Math.min(100,Math.floor(100*p))
  const factors=names.map((name,i)=>({name,delta:+((p-prob(x.with(i,0)))*100).toFixed(3)}))
    .sort((a,b)=>Math.abs(b.delta)-Math.abs(a.delta)).slice(0,3)
  return {score,p,confidence:100*(score>=limit?p:1-p),factors}
}
module.exports={hash,predict,version,limit}
