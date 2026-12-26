# Vesper · Hardware-backed signing on a private Ethereum network

I built a local console to answer two questions. Can I keep the private keys for both wallets and validators inside AWS CloudHSM? And after signing a transaction, can I account for every token across three wallets?

Vesper at block 1499 showing one million LXB split across three wallets can be found at docs/dashboard.png

At block 1,499 the issuer held 500,000 LXB. Alice and Bob each held 250,000. Getting to that snapshot took **two mints, two transfers and one burn** in this demonstration.

## Walk through a 500,000 LXB transfer

I reviewed the amount, destination, chain and nonce in Vesper. I compared the transaction digest with the one in a separate terminal before authenticating. The wallet key signed the digest inside CloudHSM. The client checked the recovered sender before broadcasting to Besu.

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

The three wallet keys authorize account actions. The four validator keys serve the network. Both groups use secp256k1. The wallet signing path uses ECDSA. A validator signature cannot substitute for the issuer’s authorization to mint.

Two excerpts from the network checks showing three peers per node and advancing blocks can be found at docs/audit.png

I checked each node’s identity against its enrolled key and looked for default local key files. All four reported three peers. A separate check observed the block height move from 998 to 999. These checks show connectivity and progress during the observation. They do not establish failover readiness.

## Reproduce the balance check

With Node.js installed, run `node reconcile.mjs`. No packages, credentials or network connection are needed. I included a small offline replay derived from my private journal. It checks balances after each operation and stops on an inconsistency.

| Demonstration block | Action | Supply in LXB |
| --- | --- | ---: |
| 1,421 | Mint to issuer | 1,000,000 |
| 1,439 | Issuer sends Alice 500,000 | 1,000,000 |
| 1,455 | Alice sends Bob 250,000 | 1,000,000 |
| 1,467 | Alice burns her remaining 250,000 | 750,000 |
| 1,483 | Issuer mints 250,000 to Alice | 1,000,000 |

The full journal extends beyond the screenshot. Across 19 confirmed token calls, five mints issued 2,351,000 LXB, five transfers redistributed balances and nine burns retired the entire amount. One rejected request, one failed request and contract deployment are excluded. The replay checks arithmetic on selected journal fields. It cannot establish on-chain inclusion or verify HSM use.

## What the controls cover

[Bruno.sol](Bruno.sol) uses Solidity 0.8.30 and OpenZeppelin Contracts 5.4.0. The deployer starts as owner with zero supply. Only the current owner can mint. Holders burn their own tokens. Ownership transfer requires acceptance. LXB is an unbacked lab token with no issuance cap.

**The most important limitation was who could authorize signing.** One operator controlled the browser and the terminal. A separate CLI could submit directly. The HSM protected key material, while the application handled approval policy. For a production design I would require independent approval at the signing boundary, enforce issuance limits and test recovery and failover.

## My role and use of AI

I chose the custody requirements, manually provisioned the AWS lab resources and validated node behavior and token balances. I used ChatGPT and Codex to draft code, troubleshoot integration issues and prepare documentation. I checked the results against node output and transaction records.

This personal lab shares the contract, cropped evidence and offline replay. Infrastructure automation, signing services, credentials and the original transaction journal remain private.

NOTE: All resources have been officially decommissioned and deleted prior to uploading this project. 
