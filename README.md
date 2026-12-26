# Vesper · Hardware-backed tokenization on a private Ethereum network

I built the Vesper application and created the Bruno (LXB) token to follow a token mint, transfer and burn from a browser click to a confirmed block on the blockchain.

In my personal lab, I deployed four Hyperledger Besu validators on Amazon Linux EC2s, deployed a Private CA for trust, created security group for network access and security, generated seven blockchain key pairs in AWS CloudHSM and deployed Bruno (LXB), a Solidity ERC-20 token. I built the local Vesper UI console to review transactions, authorize signing and reconcile balances across three test wallets.

[Watch the full demo (4:39)](Vesper-Full-Demo.mp4) (Required Download) · [Read the contract](Bruno.sol) · [Inspect the offline replay](reconcile.mjs)

> [!NOTE]
> **Decommissioning notice**  
> I decommissioned and deleted all AWS resources used for this personal lab before publishing the project. The recording and transaction data document a completed experiment. No live network or signing service is available anymore. LXB was an unbacked test token. No real funds or data were involved.

## Why I built it

A valid signature tells a network which account authorized a transaction. It cannot tell an auditor whether a second person approved the payment, whether issuance stayed within a business limit or whether a corresponding entry exists in another ledger.

These questions matter for tokenized deposits, stablecoin issuance and digital asset custody. I used a synthetic token to explore the controls those systems need. The lab covered key custody, transaction review, contract execution and reconciliation. It did not model reserves, redemption or a bank’s deposit liabilities.

## What I built

| Component | Tools | What I used it for |
| --- | --- | --- |
| Private blockchain | Amazon EC2, Hyperledger Besu, QBFT | Ran four validators with a common genesis file and a defined validator set. Each node maintained its own copy of the ledger. |
| Hardware-backed keys | AWS CloudHSM, CloudHSM CLI, Besu HSM plugin, Java Cryptography Extension (JCE) | Generated separate wallet and validator keys. Besu used the JCE provider for node operations. A Python helper requested wallet signatures through the CloudHSM CLI. |
| Trust establishment | AWS Private CA, CloudHSM client software | Signed the cluster certificate request and configured clients to trust the issuing CA. This authenticated the HSM cluster to its clients. Wallet and validator identities came from separate key pairs. |
| Token contract | Solidity 0.8.30, OpenZeppelin Contracts 5.4.0 | Implemented owner-only issuance, holder-initiated burns, standard ERC-20 transfers and two-step ownership transfer. |
| Operator console | JavaScript, Node.js, ethers.js | Displayed balances, peer counts, key attributes and transaction history. Built unsigned transactions, queued requests and verified signatures before submission. |
| Network access | OpenSSH, Ethereum JSON-RPC | Forwarded the local RPC connection to a Besu node over SSH. A separate terminal handled interactive signing. |
| Reconciliation | Node.js, built-in assertions, BigInt | Replayed sanitized journal entries in block order and checked supply and wallet balances after each operation. |

### Two kinds of keys, two kinds of authority

I generated **seven secp256k1 key pairs** inside CloudHSM. I checked that the private keys were generated locally in the HSM, persistent, sensitive and non-extractable.

- **Three wallet keys** signed Ethereum transactions using ECDSA. The issuer deployed the contract and became its initial owner. Alice and Bob could transfer or burn their own balances. I disabled key derivation for these keys.
- **Four validator keys** identified the Besu nodes and supported consensus signing. I enabled key agreement for peer connections. Validator membership gave these nodes a role in finalizing blocks without granting them permission to mint LXB.

The HSM held the private keys. The contract stored each account’s LXB balance on the blockchain. A wallet signature authorized a call, and the contract decided whether the caller could perform it.

## Follow a 500,000 LXB transfer

At block **1,439**, the issuer sent half of its 1,000,000 LXB balance to Alice. The [recording](Vesper-Full-Demo.mp4) shows the transfer starting around **1:40** and the terminal comparison around **2:06**.

```mermaid
flowchart TD
 A[Local console] --> B{Review request}
 B -->|Reject| C[Close request locally]
 B -->|Approve| D[Compare digest and authenticate]
 D --> E[CloudHSM wallet signature]
 E --> F[Verify sender and transaction]
 F --> G[Besu QBFT on four EC2 instances]
 H[Four CloudHSM validator keys] --> G
 G --> I[Read receipt and reconcile balances]
```

1. **Build the request.** I selected the issuer, Alice and 500,000 LXB. The backend encoded the contract call and included the chain ID, nonce and gas parameters. It saved the unsigned transaction bytes and their Keccak-256 digest.
2. **Review the exact transaction.** I checked the amount, recipient and contract. On approval, the backend rebuilt the transaction and compared it with the queued bytes. A changed nonce or different payload required a new request.
3. **Authenticate and sign.** Terminal A kept the SSH tunnel open. In Terminal B, I compared the digest with the console and authenticated to CloudHSM. The HSM signed the digest with the issuer’s private key. The browser never needed my HSM password.
4. **Verify before broadcast.** The client recovered the signer’s address from the signature and compared it with the expected issuer. It rechecked the unsigned bytes and the 15-minute approval window before submitting the signed transaction to Besu.
5. **Check the outcome.** I inspected the receipt and refreshed the balances. The issuer and Alice each held 500,000 LXB. Bob held zero. Total supply remained 1,000,000 LXB.

The terminal comparison helped me catch a mismatch between two displays. Both were under my control and relied on the same application. That made this a single-operator workflow, even though it involved two interfaces.

## What I verified

**Network health.** All four nodes reported three peers and shared the same genesis hash. I compared their node identities with the enrolled public keys, checked for default local node-key files and observed the block height advance from 998 to 999. These checks established connectivity and block production during the observation. I did not test failover.

**Token accounting.** The contract started with zero supply. The recorded demonstration began after an earlier test cycle had returned supply to zero. These five operations explain the balances visible at the end of the video.

| Block | Operation | Issuer | Alice | Bob | Total LXB |
| ---: | --- | ---: | ---: | ---: | ---: |
| 1,421 | Mint to issuer | 1,000,000 | 0 | 0 | 1,000,000 |
| 1,439 | Issuer transfers to Alice | 500,000 | 500,000 | 0 | 1,000,000 |
| 1,455 | Alice transfers to Bob | 500,000 | 250,000 | 250,000 | 1,000,000 |
| 1,467 | Alice burns her balance | 500,000 | 0 | 250,000 | 750,000 |
| 1,483 | Issuer mints to Alice | 500,000 | 250,000 | 250,000 | 1,000,000 |

### Run the offline check

From the repository root, run the following command with Node.js installed. It needs no additional packages, credentials or network access.

```sh
node reconcile.mjs
```

Expected final line

```text
PASS — 19 calls reconciled. All three closing balances are zero.
```

**Why does the video end at one million while the replay ends at zero?** The replay covers the entire lab journal through block 1,813. Across 19 confirmed token calls, five mints issued 2,351,000 LXB, five transfers moved existing balances and nine burns retired all 2,351,000 LXB. The replay excludes deployment, one rejected request and one failed request.

The script checks that no sender spends more than its balance and that the sum of all three balances equals cumulative issuance minus burns after every call. It also checks specific balances and totals. It works from selected journal fields, so it cannot independently prove transaction inclusion, signature validity or HSM use.

## What I would change for production

The highest-priority change is **enforcing approval wherever a signing request can originate**. In this lab, a separate command-line path could submit transactions without passing through the console queue. An operator with access to that path and the signing credentials could bypass the review screen.

| Area | Lab design | Production design I would require |
| --- | --- | --- |
| Infrastructure and access | Manually provisioned EC2 hosts, SSH administration and one RPC tunnel | Reproducible infrastructure as code, private subnets, managed administrative access, authenticated RPC and separate validator and application endpoints. |
| Consensus and availability | Four validators under one operator | Place validators across independent failure domains. Four QBFT validators need three votes to finalize a block. Test the loss of a host, an Availability Zone and shared dependencies against that quorum. |
| HSM availability and recovery | Wallets and validators relied on a shared CloudHSM cluster | Run redundant HSMs across Availability Zones. Evaluate separate clusters for issuer and validator workloads. Test backup restoration, key access recovery and validator replacement. |
| Signing authorization | One person controlled the UI and terminal. A direct CLI path existed. | Route every request through a policy-enforcing signing service. Require distinct requester and approver identities, bind approval to the exact transaction and deny expired or replayed requests. Restrict direct key access. |
| Issuance and ownership | One owner could mint without a cap | Separate administration from issuance, require multiple approvals for privileged changes, enforce issuance limits and obtain independent contract review. |
| Monitoring and accounting | Local request journal and offline replay | Correlate approval records, HSM audit events, transaction hashes and receipts in tamper-resistant storage. Reconcile contract events and balances against an independent business ledger and investigate discrepancies. |

A concrete availability issue is easy to miss. If two of four validators share one Availability Zone, losing that zone leaves only two votes. A healthy HSM cluster alone cannot keep that network producing blocks. I would size and place the validator set around the outages the service must survive.

## What I intentionally left out

This repository contains the [Solidity contract](Bruno.sol), a [sanitized accounting replay](reconcile.mjs) and the [recorded demonstration](Vesper-Full-Demo.mp4). It is a portfolio case study. The live application cannot be deployed from these files alone.

| Private material | Why I left it out |
| --- | --- |
| Provisioning scripts, service definitions, genesis and peer configuration | These describe how the lab hosts were built, connected and administered. |
| CloudHSM enrollment tools, SSH helpers, signer and direct transaction CLI | These implement the operational paths for authenticating, selecting keys and submitting transactions. |
| Console frontend, API, session handling and approval queue | I retained the complete application privately. The video shows how I operated it. |
| Credentials, host inventories, identity mappings and raw request journal | The replay needs only block numbers, operations, wallet aliases and amounts. Publishing the original records would disclose unnecessary operational details. |

## Key takeaways

- **Key custody and authorization solve different problems.** Non-extractability protects private key material. A signing policy determines who can use that key, for which transactions and under what limits.
- **A receipt answers only part of the question.** For the transfer, I needed to verify that Alice gained exactly what the issuer lost and that total supply stayed constant.
- **Shared dependencies matter.** Four validators can still fail together if they depend on the same unavailable signing infrastructure. Recovery testing needs to cover the entire transaction path.

## My role and use of AI

I defined the custody requirements, manually provisioned the AWS resources, operated the network and tested the token lifecycle. I used ChatGPT and Codex to draft code, troubleshoot integration issues and prepare documentation. I checked the implementation against enrolled identities, node output, transaction records and observed balances. The offline replay gives readers a way to repeat the accounting checks after teardown.

## Technical references

- [Besu · QBFT consensus and validator requirements](https://docs.besu-eth.org/private-networks/how-to/configure/consensus/qbft)
- [AWS CloudHSM · Cluster high availability and load balancing](https://docs.aws.amazon.com/cloudhsm/latest/userguide/cluster-high-availability-load-balancing.html)
- [OpenZeppelin · ERC-20 implementation](https://docs.openzeppelin.com/contracts/5.x/erc20)
- [OpenZeppelin · Ownership and access control](https://docs.openzeppelin.com/contracts/5.x/access-control)
