const assert = require("node:assert/strict");
const { createHash } = require("node:crypto");
const fs = require("node:fs");
const http = require("node:http");
const path = require("node:path");
const { ethers } = require("ethers");

const chainId = 1337;
const rpc = "http://127.0.0.1:7545";
const sampleId = "INSP-2026-001";
const original = "output/pdf/inspection-original.pdf";
const deploymentFile = path.join(__dirname, "deployment.json");
const filePath = (file) => path.join(__dirname, file);
const hash = (file) => "0x" + createHash("sha256").update(fs.readFileSync(file)).digest("hex");

async function deploy(provider) {
    const source = fs.readFileSync(filePath("contracts/CertificateRegistry.sol"), "utf8");
    const output = JSON.parse(require("solc").compile(JSON.stringify({
        language: "Solidity",
        sources: { "CertificateRegistry.sol": { content: source } },
        settings: {
            evmVersion: "paris",
            outputSelection: { "*": { "*": ["abi", "evm.bytecode.object"] } }
        }
    })));
    const errors = (output.errors || []).filter((entry) => entry.severity === "error");
    if (errors.length) throw new Error(errors.map((entry) => entry.formattedMessage).join("\n"));

    const artifact = output.contracts["CertificateRegistry.sol"].CertificateRegistry;
    const college = await provider.getSigner(0);
    const factory = new ethers.ContractFactory(artifact.abi, "0x" + artifact.evm.bytecode.object, college);
    const registry = await factory.deploy();
    await registry.waitForDeployment();
    return { registry, abi: artifact.abi, college: await college.getAddress() };
}

async function test(provider) {
    const { registry, college } = await deploy(provider);
    const other = registry.connect(await provider.getSigner(1));
    const digest = ethers.sha256(ethers.toUtf8Bytes("test certificate"));
    const rejected = (attempt, reason) => assert.rejects(attempt, (error) => error.reason === reason);

    assert.equal(await registry.college(), college);
    assert.equal((await registry.certificates(sampleId)).pdfHash, ethers.ZeroHash);
    await rejected(registry.issue.staticCall("", digest), "Empty ID");
    await rejected(registry.issue.staticCall(sampleId, ethers.ZeroHash), "Zero hash");
    await rejected(other.issue.staticCall(sampleId, digest), "Only college");
    await rejected(registry.revoke.staticCall(sampleId), "Unknown ID");
    await (await registry.issue(sampleId, digest)).wait();
    const issued = await registry.certificates(sampleId);
    assert.equal(issued.pdfHash, digest);
    assert(issued.issuedAt > 0n);
    assert.equal(issued.revokedAt, 0n);
    await rejected(registry.issue.staticCall(sampleId, digest), "Duplicate ID");
    await rejected(other.revoke.staticCall(sampleId), "Only college");
    await (await registry.revoke(sampleId)).wait();
    const revoked = await registry.certificates(sampleId);
    assert.equal(revoked.pdfHash, issued.pdfHash);
    assert.equal(revoked.issuedAt, issued.issuedAt);
    assert(revoked.revokedAt >= issued.issuedAt);
    await rejected(registry.revoke.staticCall(sampleId), "Already revoked");
    await rejected(registry.issue.staticCall(sampleId, digest), "Duplicate ID");
    console.log("Passed: college-only writes, empty ID, zero hash, unknown ID, duplicate ID, issuance, and retained revocation.");
}

function browserRoutes() {
    const routes = new Map([
        ["/", ["web/index.html", "text/html"]],
        ["/style.css", ["web/style.css", "text/css"]],
        ["/app.js", ["web/app.js", "text/javascript"]],
        ["/certificate.js", ["web/certificate.js", "text/javascript"]],
        ["/certificate-pdf.js", ["web/certificate-pdf.js", "text/javascript"]],
        ["/ethers.js", ["node_modules/ethers/dist/ethers.umd.min.js", "text/javascript"]],
        ["/qrcode.js", ["node_modules/qrcode-generator/dist/qrcode.js", "text/javascript"]],
        ["/pdfkit.js", ["node_modules/pdfkit/js/pdfkit.standalone.js", "text/javascript"]],
        ["/svg-to-pdfkit.js", ["node_modules/svg-to-pdfkit/source.js", "text/javascript"]],
        ["/deployment.json", ["deployment.json", "application/json"]],
        ["/samples/original.pdf", [original, "application/pdf"]],
        ["/samples/edited.pdf", ["output/pdf/inspection-edited.pdf", "application/pdf"]]
    ]);
    for (const family of ["cinzel", "playfair-display", "inter", "jetbrains-mono"]) {
        routes.set(`/fonts/${family}.woff`, [
            `node_modules/@fontsource/${family}/files/${family}-latin-400-normal.woff`, "font/woff"
        ]);
    }
    return routes;
}

function serve() {
    const routes = browserRoutes();
    http.createServer((req, res) => {
        const route = routes.get(req.url.split("?", 1)[0]);
        if (req.method !== "GET" || !route) {
            res.writeHead(404).end();
            return;
        }

        const [file, type] = route;
        fs.readFile(filePath(file), (error, body) => {
            if (error) {
                res.writeHead(error.code === "ENOENT" ? 404 : 500).end();
                return;
            }
            res.writeHead(200, { "Content-Type": type, "Cache-Control": "no-store" }).end(body);
        });
    }).listen(8080, "127.0.0.1", () => console.log("Verifier: http://127.0.0.1:8080"));
}

async function main() {
    const [command, id, pdf] = process.argv.slice(2);
    if (command === "serve") {
        serve();
        return;
    }
    if (command === "test") {
        const chain = require("ganache").provider({
            chain: { chainId, hardfork: "shanghai" },
            logging: { quiet: true }
        });
        const provider = new ethers.BrowserProvider(chain);
        try {
            await test(provider);
        } finally {
            provider.destroy();
            await chain.disconnect();
        }
        return;
    }

    const provider = new ethers.JsonRpcProvider(rpc);
    try {
        const network = await provider.getNetwork();
        if (network.chainId !== BigInt(chainId)) throw new Error("Expected local chain ID " + chainId);

        if (command === "deploy") {
            const { registry, abi, college } = await deploy(provider);
            const digest = hash(filePath(original));
            await (await registry.issue(sampleId, digest)).wait();
            const address = await registry.getAddress();
            fs.writeFileSync(deploymentFile, JSON.stringify({ address, college, chainId, rpc, abi }, null, 2));
            console.log("Registry:", address, "| Issuer:", college);
            console.log("Issued:", sampleId, "| SHA-256:", digest);
        } else if (id && ((command === "issue" && pdf) || command === "revoke")) {
            const config = JSON.parse(fs.readFileSync(deploymentFile, "utf8"));
            const registry = new ethers.Contract(config.address, config.abi, await provider.getSigner(0));
            if ((await registry.college()) !== config.college) throw new Error("Configured college does not match");
            const tx = command === "issue" ? await registry.issue(id, hash(pdf)) : await registry.revoke(id);
            await tx.wait();
            console.log(command === "issue" ? "Issued" : "Revoked", id, "| Transaction:", tx.hash);
        } else {
            throw new Error("Use test, deploy, serve, issue <id> <pdf>, or revoke <id>.");
        }
    } finally {
        provider.destroy();
    }
}

module.exports = { browserRoutes };

if (require.main === module) {
    main().catch((error) => {
        console.error(error.shortMessage || error.message);
        process.exitCode = 1;
    });
}
