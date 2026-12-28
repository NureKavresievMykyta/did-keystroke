require("dotenv").config()
require("@nomicfoundation/hardhat-ethers")
require("@nomicfoundation/hardhat-chai-matchers")
require("@nomicfoundation/hardhat-verify")
require("solidity-coverage")
const {subtask}=require("hardhat/config")
subtask("compile:solidity:solc:get-build").setAction(async()=>({
 compilerPath:require.resolve("solc/soljson.js"),isSolcJs:true,version:"0.8.26",longVersion:require("solc").version()
}))
module.exports={paths:{tests:"./tests"},solidity:{version:"0.8.26",settings:{optimizer:{enabled:true,runs:200}}},
 networks:{localhost:{url:"http://127.0.0.1:8754",gas:"auto"},sepolia:{url:process.env.RPC_URL||"https://rpc.sepolia.org",chainId:11155111,accounts:process.env.TEST_KEY?[process.env.TEST_KEY]:[]}},
 etherscan:{apiKey:process.env.ETHERSCAN_API_KEY||""}}


