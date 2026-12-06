const form = document.querySelector("#verification");
const idInput = document.querySelector("#certificate-id");
const pdfInput = document.querySelector("#pdf");
const submit = form.querySelector("button");
const result = document.querySelector("#result");
const outcome = document.querySelector("#outcome");
const detail = document.querySelector("#detail");

function show(state, title, description) {
    result.dataset.state = state;
    outcome.textContent = title;
    detail.textContent = description;
}

form.addEventListener("input", () => {
    if (!submit.disabled) show("", "Ready to verify", "Submit the selected ID and file to check the register.");
});

form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const id = idInput.value;
    const file = pdfInput.files[0];
    if (!id.trim() || !file) {
        show("error", "Certificate ID and PDF required", "Enter an ID and choose a certificate PDF.");
        return;
    }

    for (const control of [idInput, pdfInput, submit]) control.disabled = true;
    show("", "Checking certificate…", "Reading the college register.");
    let provider;
    try {
        const response = await fetch("/deployment.json");
        if (!response.ok) throw new Error("Deploy the registry with npm run deploy.");
        const config = await response.json();
        provider = new ethers.JsonRpcProvider(config.rpc);
        const network = await provider.getNetwork();
        if (network.chainId !== BigInt(config.chainId)) {
            throw new Error("The blockchain does not match the configured network.");
        }

        const registry = new ethers.Contract(config.address, config.abi, provider);
        if ((await registry.college()) !== ethers.getAddress(config.college)) {
            throw new Error("The registry does not match the configured college.");
        }

        const record = await registry.certificates(id);
        if (record.pdfHash === ethers.ZeroHash) {
            show("missing", "Certificate ID not found", "No certificate has been issued with this ID.");
        } else if (record.revokedAt !== 0n) {
            show("error", "Revoked", "The college has revoked this certificate.");
        } else {
            const digest = await crypto.subtle.digest("SHA-256", await file.arrayBuffer());
            if (ethers.hexlify(new Uint8Array(digest)) === record.pdfHash) {
                show("success", "Verified", "This PDF matches the college record and the certificate is active.");
            } else {
                show("error", "File does not match", "This PDF differs from the file the college registered.");
            }
        }
    } catch (error) {
        console.error(error);
        show("error", "Verification unavailable", error.shortMessage || error.message);
    } finally {
        provider?.destroy();
        for (const control of [idInput, pdfInput, submit]) control.disabled = false;
    }
});
