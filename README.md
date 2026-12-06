# Blockchain-based document verification

The sample equipment inspection records contain fictional data. The verifier supports certificates, licenses, and other registered PDFs. The account that deploys the registry is the only account that can issue or revoke records. The registry stores an opaque certificate ID, the SHA-256 hash, and issuance and revocation timestamps. Keep names and other personal data out of IDs. The verifier reads the configured contract and checks the expected chain ID and issuer address. The PDF stays in the browser.

## Run the project from GitHub on Windows

### 1. Download the project and install dependencies

Install [Node.js LTS](https://nodejs.org/en/download) and [Git for Windows](https://git-scm.com/install/windows). Open PowerShell in a folder where you want to keep the project.

```powershell
git clone https://github.com/Mohit1848/Digital_certificate-.git
cd Digital_certificate-
npm.cmd install
```

You can also use **Code → Download ZIP** on [GitHub](https://github.com/Mohit1848/Digital_certificate-), extract the ZIP, and open PowerShell in the folder containing `package.json`.

### 2. Start the local blockchain

Open Ganache Desktop and select **Quickstart Ethereum**. Confirm the RPC server is `http://127.0.0.1:7545` and leave Ganache Desktop open. If Ganache Desktop is unavailable, start the included Ganache CLI in its own PowerShell window and leave it running. Use one blockchain process on port 7545.

```powershell
npm.cmd run chain
```

### 3. Deploy the registry and open the verifier

In another PowerShell window opened at the project folder, run:

```powershell
npm.cmd test
npm.cmd run deploy
npm.cmd start
```

Wait for the deploy command to print `Issued: INSP-2026-001`. Leave the server terminal open and visit <http://127.0.0.1:8080> in Edge or Chrome. Deployment generates `deployment.json` for the local chain and registers the original inspection PDF. In Ganache Desktop, you can inspect the deployment and issuance under **Blocks**.

### 4. Verify the sample documents

Download both inspection PDFs from the verifier page.

| Document ID | PDF | Expected result |
| --- | --- | --- |
| `INSP-2026-001` | Original PDF | **Verified** |
| `INSP-2026-001` | Edited PDF | **File does not match** |
| `UNKNOWN-001` | Either PDF | **Document ID not found** |

After a successful match, the preview shows the verification certificate. Use **Download PDF** for an A4 landscape file with embedded fonts and vector artwork, or **Print Certificate** to open the system print dialog. Keep the browser's print headers and footers off for a full-page certificate.

The QR code and **Share Verification Link** open a live registry lookup scoped to the document ID and registry deployment. A recipient can check whether the record is active or revoked and select the original PDF to verify its contents. Links generated at `127.0.0.1` are usable from the machine running the demo. Sharing across devices requires a reachable HTTPS verifier and a registry RPC reachable by recipients' browsers.

To register another ID and test revocation, use a separate PowerShell window in the project folder. After the first command, verify the original with `DOC-2026-002`. After the second, repeat the verification to see **Revoked**.

```powershell
npm.cmd run issue -- DOC-2026-002 ".\output\pdf\inspection-original.pdf"
npm.cmd run revoke -- DOC-2026-002
```

For your own document, substitute its actual PDF path and choose a unique, case-sensitive ID. Keep quotes around any file path with spaces.

### Troubleshooting

| Symptom | What to check |
| --- | --- |
| Browser cannot open the page | Keep `npm.cmd start` running and open <http://127.0.0.1:8080>. |
| Certificate preview stays blank or shows its startup message | Run `npm.cmd install` in the current checkout, restart `npm.cmd start`, then refresh <http://127.0.0.1:8080> in Chrome or Edge. The Node server supplies the preview scripts and registry configuration. |
| Verification unavailable or RPC connection refused | Start Ganache on port 7545 with chain ID 1337. Run `npm.cmd run deploy` again if the local chain was restarted or reset. |
| `ENOENT` when issuing a document | Use a real PDF path. From the project folder, `.\output\pdf\inspection-original.pdf` is a working example. |
| `Duplicate ID` or `Already revoked` | Use a new ID. To reset the demo, run `npm.cmd run deploy` to create a fresh registry. |

The contract tests use the bundled Ganache 7.9.2 dependency. npm may report vulnerabilities in its dependencies, including packages bundled with Ganache. Keep the demo local and use its disposable accounts. A forced audit fix can replace Ganache with an incompatible version and change the Solidity compiler. If that happens, restore the tested versions with:

```powershell
npm.cmd install --save-exact ethers@6.13.5 ganache@7.9.2 solc@0.8.24
```

## Deploy the verifier on Vercel

Import this repository in Vercel. The included `vercel.json` builds the website into `dist/`. With no registry settings, the deployment opens as a frontend preview.

For live verification, deploy `contracts/CertificateRegistry.sol` to a publicly reachable Ethereum-compatible testnet and register the sample ID and hash using the deploying issuer account. The Remix steps below show the contract inputs. In Remix, select the wallet-connected testnet environment for this deployment.

Add these variables in the Vercel project settings, then redeploy.

| Variable | Value |
| --- | --- |
| `PUBLIC_REGISTRY_RPC_URL` | Public HTTPS JSON-RPC URL that supports browser requests from the site |
| `PUBLIC_REGISTRY_ADDRESS` | Deployed contract address on that network |
| `PUBLIC_REGISTRY_ISSUER` | Address of the account that deployed the contract |
| `PUBLIC_REGISTRY_CHAIN_ID` | Decimal chain ID for that network |

These values are published to the browser. Use a public RPC URL and keep wallet keys and private credentials outside the Vercel build. Ganache at `127.0.0.1:7545` serves the local classroom demo.

## Remix VM fallback

1. Open <https://remix.ethereum.org> and paste `contracts/CertificateRegistry.sol` into a new file. Select Solidity `0.8.24`. Under Advanced Configurations set the EVM version to `paris` and compile.
2. In Deploy & Run Transactions choose a **Remix VM** environment and deploy with the first account. Use that same account to call `issue` with `INSP-2026-001` and this hash for the original PDF:
   `0x44aff4cb994799597497c27833bc2b311402547e87d15c487ac65ffe7110534e`
3. Call `certificates` with the sample ID to read the stored hash and timestamps. The edited PDF hashes to `0x8af76eb3afe19fe9308891e2961708885f04ecfbdd272c55299006732bfde9a5`. An unknown ID returns a zero hash.
4. Repeat the original `issue` call to see the duplicate rejection. Switch to a second account and try to issue a new ID and revoke the sample. Both calls should revert.
5. Switch back to the deploying account and revoke the sample. Read it again to see the retained hash and nonzero revocation timestamp.

## Presentation script

“The issuer registers the certificate ID and the SHA-256 fingerprint of the issued PDF. The employer selects a PDF, and the browser checks it against the document registry without a wallet. The original verifies. Changing the inspection status changes the fingerprint, so the edited copy fails under the same ID. An unknown ID has no record. Now the issuer revokes the original. Its fingerprint remains in the registry, and the verifier reports Revoked.”
