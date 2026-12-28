const http=require("node:http"),fs=require("node:fs")
const paths={"/":"web/setup.html","/setup.js":"web/setup.js","/ethers.js":"node_modules/ethers/dist/ethers.umd.min.js"}
for(const n of ["Identity","Credentials","Risk"])paths["/"+n+".json"]="artifacts/contracts/"+n+".sol/"+n+".json"
http.createServer((req,res)=>{
 const file=paths[req.url]
 if(typeof file!=="string"||!fs.existsSync(file)){res.writeHead(404);return res.end()}
 res.setHeader("Content-Type",file.endsWith(".js")?"text/javascript":file.endsWith(".json")?"application/json":"text/html; charset=utf-8")
 res.setHeader("Cache-Control","no-store")
 fs.createReadStream(file).pipe(res)
}).listen(8792,"127.0.0.1",()=>console.log("http://127.0.0.1:8792"))
