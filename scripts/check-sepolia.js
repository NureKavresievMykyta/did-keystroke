// Перевірка опублікованих контрактів без підпису й надсилання транзакцій.
const { Contract, JsonRpcProvider, id, ZeroAddress } = require('ethers')
const assert = require('node:assert/strict')
const { contracts, chainId } = require('../results/sepolia.json')

async function main() {
  const rpc = new JsonRpcProvider(process.env.RPC_URL || 'https://ethereum-sepolia-rpc.publicnode.com',
    undefined, { batchMaxCount: 1 })
  try {
    assert.equal((await rpc.getNetwork()).chainId, 11155111n)
    assert.equal(chainId, 11155111)
    const deployed = {}
    for (const c of contracts) {
      const receipt = await rpc.getTransactionReceipt(c.transaction)
      assert.equal(receipt?.status, 1)
      assert.equal(receipt.contractAddress, c.address)
      assert.equal(receipt.blockNumber, c.block)
      assert.equal(receipt.gasUsed, BigInt(c.gas))
      assert.notEqual(await rpc.getCode(c.address), '0x')
      const { abi } = require('../artifacts/contracts/' + c.name + '.sol/' + c.name + '.json')
      deployed[c.name] = new Contract(c.address, abi, rpc)
      console.log(c.name, c.address, 'block', c.block, 'OK')
    }
    const { Identity, Credentials, Risk } = deployed
    assert.equal(await Credentials.identity(), Identity.target)
    assert.equal(await Risk.identity(), Identity.target)
    const oracle = await Risk.oracle()
    const admin = await Identity.admin()
    assert.notEqual(oracle, ZeroAddress)
    assert.notEqual(oracle, admin)
    console.log('Identity references OK | oracle distinct from admin')
    // Симуляція без підпису. Адміністратор не має права записувати бал.
    const until = (await rpc.getBlock('latest')).timestamp + 75
    await assert.rejects(
      Risk.record.staticCall(admin, id('check'), 18, id('stub-v1'), id('sample'), until, { from: admin }),
      error => error.data === Risk.interface.getError('Forbidden').selector
    )
    console.log('Risk.record from admin: Forbidden (eth_call) OK')
  } finally {
    rpc.destroy()
  }
}
main().catch(error => { console.error(error.shortMessage || error.message); process.exitCode = 1 })
