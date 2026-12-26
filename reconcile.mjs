// Offline replay of the 19 confirmed token calls. All amounts are whole LXB.
// Each row contains the block, operation, signer, recipient and amount.
import assert from 'node:assert/strict'

const calls = [
  [696, "mint", "issuer", "issuer", 1_000_000n],
  [713, "transfer", "issuer", "alice", 1_000n],
  [727, "transfer", "alice", "bob", 500n],
  [738, "burn", "issuer", null, 100_000n],
  [825, "burn", "issuer", null, 899_000n],
  [832, "burn", "bob", null, 500n],
  [840, "burn", "alice", null, 500n],
  [1243, "mint", "issuer", "issuer", 1_000n],
  [1335, "burn", "issuer", null, 1_000n],
  [1421, "mint", "issuer", "issuer", 1_000_000n],
  [1439, "transfer", "issuer", "alice", 500_000n],
  [1455, "transfer", "alice", "bob", 250_000n],
  [1467, "burn", "alice", null, 250_000n],
  [1483, "mint", "issuer", "alice", 250_000n],
  [1560, "mint", "issuer", "issuer", 100_000n],
  [1579, "transfer", "issuer", "alice", 50_000n],
  [1589, "burn", "bob", null, 250_000n],
  [1805, "burn", "issuer", null, 550_000n],
  [1813, "burn", "alice", null, 300_000n],
]

const balances = { issuer: 0n, alice: 0n, bob: 0n }
let previous = 0, minted = 0n, burned = 0n
const counts = { mint: 0, transfer: 0, burn: 0 }

for (const [block, action, signer, recipient, amount] of calls) {
  assert(block > previous, 'This sample has one recorded call per listed block')
  previous = block
  assert(Object.hasOwn(counts, action) && amount > 0n)
  counts[action]++
  assert(Object.hasOwn(balances, signer))
  if (action === 'mint') {
    assert.equal(signer, 'issuer')
    minted += amount
  } else {
    assert(balances[signer] >= amount, 'Insufficient balance')
    balances[signer] -= amount
  }
  if (action === 'burn') {
    assert.equal(recipient, null)
    burned += amount
  } else {
    assert(Object.hasOwn(balances, recipient))
    balances[recipient] += amount
  }
  const supply = minted - burned
  assert.equal(Object.values(balances).reduce((a, b) => a + b), supply)
  if (block === 1467) assert.equal(supply, 750_000n)
  if (block === 1483) {
    assert.deepEqual(balances, { issuer: 500_000n, alice: 250_000n, bob: 250_000n })
  }
  console.log(block, action.padEnd(8), String(amount).padStart(9), 'LXB   supply', String(supply))
}
assert.deepEqual(counts, { mint: 5, transfer: 5, burn: 9 })
assert.equal(minted, 2_351_000n)
assert.equal(burned, minted)
assert.deepEqual(balances, { issuer: 0n, alice: 0n, bob: 0n })
console.log('PASS — 19 calls reconciled. All three closing balances are zero.')
