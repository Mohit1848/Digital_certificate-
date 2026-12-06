# Blockchain-based certificate verification

The BMSIT sample certificates use fictional student data and are for classroom demonstration. The account that deploys the registry is the only account that can issue or revoke records. The registry stores an opaque certificate ID, the SHA-256 hash, and issuance and revocation timestamps. Keep names and other personal data out of IDs. The verifier reads the configured contract and checks the expected chain ID and college address. The PDF stays in the browser.

## Windows classroom demo

Open Ganache Desktop and select **Quickstart Ethereum** or open your existing workspace. Confirm the RPC server is `http://127.0.0.1:7545`. Leave Ganache Desktop open. From PowerShell in this folder, install the pinned dependencies.

```powershell
npm.cmd install
```

The contract tests use the bundled Ganache 7.9.2 dependency. npm may report vulnerabilities in its dependencies, including packages bundled with Ganache. Keep the demo local and use its disposable accounts. A forced audit fix can replace Ganache with an incompatible version and change the Solidity compiler. If that happens, restore the tested versions with:

```powershell
npm.cmd install --save-exact ethers@6.13.5 ganache@7.9.2 solc@0.8.24
```

In PowerShell, run the isolated contract tests, deploy to Ganache Desktop, and start the verifier.

```powershell
npm.cmd test
npm.cmd run deploy
npm.cmd start
```

Open <http://127.0.0.1:8080> in Edge or Chrome. Deployment uses Ganache Desktop account 0 and registers the original PDF as `RC-2026-001`. It writes the contract address, expected chain ID, and college address to `deployment.json`. The Desktop RPC runs on port 7545 with chain ID 1337. Solidity 0.8.24 compiles for Paris, which matches the Desktop workspace's Merge hardfork. In Ganache Desktop, open **Transactions** to show the deployment and issuance. Open a fresh browser profile or private window to demonstrate wallet-free verification.

1. Download the original and edited PDFs using the links on the page. Enter `RC-2026-001`, select the original PDF, and verify. Expect **Verified**.
2. Select the edited PDF and verify with the same ID. Expect **File does not match**.
3. Enter `UNKNOWN-001` and verify with either file. Expect **Certificate ID not found**.
4. In another PowerShell window, run `npm.cmd run revoke -- RC-2026-001`. Restore the original ID and select the original PDF. Expect **Revoked**.
5. For a fresh run, run `npm.cmd run deploy` again while Ganache is running. The page reads the new deployment on the next verification.

To register another certificate as the college, run `npm.cmd run issue -- CERT-002 "C:\path\certificate.pdf"`. IDs are case-sensitive and are looked up exactly as entered.

## Remix VM fallback

1. Open <https://remix.ethereum.org> and paste `contracts/CertificateRegistry.sol` into a new file. Select Solidity `0.8.24`. Under Advanced Configurations set the EVM version to `paris` and compile.
2. In Deploy & Run Transactions choose a **Remix VM** environment and deploy with the first account. Use that same account to call `issue` with `RC-2026-001` and this hash for the original PDF:
   `0xe01c0136992733f799c47d11b80d372b476640acc71146817de3c001031d7ea1`
3. Call `certificates` with the sample ID to read the stored hash and timestamps. The edited PDF hashes to `0x4cf40c28e45f5445bad0d52ba11e2be0c31c449174f7b1ac60c7075d0c019cad`. An unknown ID returns a zero hash.
4. Repeat the original `issue` call to see the duplicate rejection. Switch to a second account and try to issue a new ID and revoke the sample. Both calls should revert.
5. Switch back to the deploying account and revoke the sample. Read it again to see the retained hash and nonzero revocation timestamp.

## Presentation script

“The college registers the certificate ID and the SHA-256 fingerprint of the issued PDF. The employer selects a PDF, and the browser checks it against the college registry without a wallet. The original verifies. Changing the program name changes the fingerprint, so the edited copy fails under the same ID. An unknown ID has no record. Now the college revokes the original. Its fingerprint remains in the registry, and the verifier reports Revoked.”
