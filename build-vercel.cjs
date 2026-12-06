const fs = require("node:fs");
const path = require("node:path");
const { getAddress } = require("ethers");
const { browserRoutes } = require("./demo.cjs");

const output = path.join(__dirname, "dist");
const rpc = process.env.PUBLIC_REGISTRY_RPC_URL;
const address = process.env.PUBLIC_REGISTRY_ADDRESS;
const issuer = process.env.PUBLIC_REGISTRY_ISSUER;
const chainId = Number(process.env.PUBLIC_REGISTRY_CHAIN_ID);
let deployment;

if ([rpc, address, issuer, process.env.PUBLIC_REGISTRY_CHAIN_ID].some(Boolean)) {
    const endpoint = new URL(rpc);
    if (endpoint.protocol !== "https:" || endpoint.username || endpoint.password ||
        ["localhost", "127.0.0.1", "[::1]"].includes(endpoint.hostname)) {
        throw new Error("PUBLIC_REGISTRY_RPC_URL must be a browser-accessible public HTTPS endpoint.");
    }
    if (!Number.isSafeInteger(chainId) || chainId <= 0) {
        throw new Error("PUBLIC_REGISTRY_CHAIN_ID must be a positive integer.");
    }
    deployment = {
        rpc,
        address: getAddress(address),
        college: getAddress(issuer),
        chainId,
        abi: [
            "function college() view returns (address)",
            "function certificates(string) view returns (bytes32 pdfHash, uint64 issuedAt, uint64 revokedAt)"
        ]
    };
}

for (const [route, [source]] of browserRoutes()) {
    if (route === "/deployment.json") continue;
    const destination = path.join(output, route === "/" ? "index.html" : route.slice(1));
    fs.mkdirSync(path.dirname(destination), { recursive: true });
    fs.copyFileSync(path.join(__dirname, source), destination);
}

const configPath = path.join(output, "deployment.json");
if (deployment) {
    fs.writeFileSync(configPath, JSON.stringify(deployment, null, 2));
} else if (fs.existsSync(configPath)) {
    fs.unlinkSync(configPath);
}
console.log(deployment ? "Built verifier with public registry configuration." :
    "Built frontend preview. Set the public registry variables to enable verification.");
