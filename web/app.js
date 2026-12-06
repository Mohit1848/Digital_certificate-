import { certificateFields, certificateSvg, FONTS } from "./certificate.js";

const themePicker = document.querySelector("#theme");
const themeColor = document.querySelector('meta[name="theme-color"]');

function applyTheme(theme) {
    document.documentElement.dataset.theme = theme;
    themePicker.value = theme;
    const background = getComputedStyle(document.documentElement).getPropertyValue("--black").trim();
    themeColor.content = background;
}

try {
    const savedTheme = localStorage.getItem("verifier-theme");
    if (Array.from(themePicker.options).some((option) => option.value === savedTheme)) {
        applyTheme(savedTheme);
    }
} catch {
    // Theme selection still works when browser storage is unavailable.
}

themePicker.addEventListener("change", () => {
    applyTheme(themePicker.value);
    try {
        localStorage.setItem("verifier-theme", themePicker.value);
    } catch {
        // Keep the active theme for this page.
    }
});

const form = document.querySelector("#verification");
const idInput = document.querySelector("#certificate-id");
const pdfInput = document.querySelector("#pdf");
const submit = form.querySelector("button");
const result = document.querySelector("#result");
const outcome = document.querySelector("#outcome");
const detail = document.querySelector("#detail");
const previewLink = document.querySelector("#view-result");
const sheet = document.querySelector("#certificate-sheet");
const tray = sheet.parentElement;
const download = document.querySelector("#download");
const print = document.querySelector("#print");
const share = document.querySelector("#share");
const fullscreen = document.querySelector("#fullscreen");
const dialog = document.querySelector("#preview-dialog");
const fullscreenSheet = document.querySelector("#fullscreen-sheet");
const zoom = document.querySelector("#zoom");
const actionStatus = document.querySelector("#action-status");
const shareFallback = document.querySelector("#share-fallback");
const lookup = new URLSearchParams(location.search);
const targetRegistry = lookup.get("registry");
let current = { status: "pending" };
let exporting = false;

const fieldLabels = {
    status: "Verification status", name: "Document name", type: "Document type", id: "Certificate ID",
    authority: "Issuing authority", verified: "Verified at", issued: "Registry issuance date",
    hash: "SHA-256 document hash", reference: "Verification reference · chain / registry",
    website: "Verification website"
};

function renderCertificate() {
    sheet.innerHTML = certificateSvg(current);
    const list = document.querySelector("#record-fields");
    const fields = certificateFields(current);
    list.replaceChildren();
    for (const [key, label] of Object.entries(fieldLabels)) {
        if (!fields[key]) continue;
        const group = document.createElement("div");
        const term = document.createElement("dt");
        const description = document.createElement("dd");
        term.textContent = label;
        description.textContent = fields[key];
        if (["id", "authority", "hash", "reference"].includes(key)) description.className = "mono";
        group.append(term, description);
        list.append(group);
    }
    document.querySelector("#record-details").hidden = !current.id;
}

function show(status, title, description, data = {}) {
    current = { ...data, status };
    result.dataset.state = status;
    outcome.textContent = title;
    detail.textContent = description;
    previewLink.hidden = !data.id;
    download.disabled = status !== "verified" || exporting;
    print.disabled = status !== "verified";
    share.disabled = !data.url;
    shareFallback.hidden = true;
    actionStatus.textContent = "";
    renderCertificate();
}

function verificationUrl(id, registry) {
    const url = new URL(location.pathname, location.origin);
    url.searchParams.set("id", id);
    url.searchParams.set("registry", registry);
    return url.href;
}

async function verify(id, file) {
    const documentInfo = {
        id, name: file?.name,
        type: file?.type === "application/pdf" || /\.pdf$/i.test(file?.name || "") ? "PDF" : undefined
    };
    for (const control of [idInput, pdfInput, submit]) control.disabled = true;
    show("pending", "Checking registry…", "Reading the configured document registry.", documentInfo);
    let provider;

    try {
        if (!window.ethers) throw new Error("Run npm install and restart the verifier to load the registry library.");
        const response = await fetch("./deployment.json");
        if (!response.ok) {
            const local = ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname);
            throw new Error(local ? "Deploy the registry with npm run deploy." :
                "This deployment has no public document registry configured.");
        }
        const config = await response.json();
        provider = new ethers.JsonRpcProvider(config.rpc);
        const network = await provider.getNetwork();
        if (network.chainId !== BigInt(config.chainId)) {
            throw new Error("The blockchain does not match the configured network.");
        }

        const registry = new ethers.Contract(config.address, config.abi, provider);
        const authority = await registry.college();
        if (authority !== ethers.getAddress(config.college)) {
            throw new Error("The registry does not match the configured issuer.");
        }
        const reference = `${network.chainId}:${ethers.getAddress(config.address)}`;
        if (targetRegistry && targetRegistry !== reference) {
            throw new Error("This link refers to a different registry deployment.");
        }

        const record = await registry.certificates(id);
        if (record.pdfHash === ethers.ZeroHash) {
            show("failed", "Document ID not found", "No document has been registered with this ID.", documentInfo);
            return;
        }

        const data = {
            ...documentInfo, authority, registry: reference, url: verificationUrl(id, reference),
            issuedAt: Number(record.issuedAt) * 1000
        };
        if (record.revokedAt !== 0n) {
            show("revoked", "Revoked", "The issuer has revoked this document record.", data);
        } else if (!file) {
            show("pending", "Active registry record", "Select the issued PDF to check whether its contents match.", data);
        } else {
            const digest = await crypto.subtle.digest("SHA-256", await file.arrayBuffer());
            data.hash = ethers.hexlify(new Uint8Array(digest));
            if (data.hash === record.pdfHash) {
                data.verifiedAt = Date.now();
                show("verified", "Verified", "This PDF matches the registered original and the record is active.", data);
            } else {
                show("failed", "File does not match", "This PDF differs from the registered original.", data);
            }
        }
    } catch (error) {
        console.error(error);
        show("failed", "Verification unavailable", error.shortMessage || error.message, documentInfo);
    } finally {
        provider?.destroy();
        for (const control of [idInput, pdfInput, submit]) control.disabled = false;
    }
}

form.addEventListener("input", () => {
    if (!submit.disabled) show("pending", "Ready to verify", "Submit the selected ID and file to check the registry.");
});

form.addEventListener("submit", (event) => {
    event.preventDefault();
    const id = idInput.value;
    const file = pdfInput.files[0];
    if (!id.trim() || !file) {
        show("pending", "Document ID and PDF required", "Enter an ID and choose a document PDF.");
        return;
    }
    void verify(id, file);
});

document.querySelector("#verify-link").addEventListener("click", () => {
    requestAnimationFrame(() => (idInput.value.trim() ? pdfInput : idInput).focus());
});

print.addEventListener("click", async () => {
    await document.fonts.ready;
    if (current.status === "verified") window.print();
});

download.addEventListener("click", async () => {
    const data = current;
    exporting = true;
    download.disabled = true;
    actionStatus.textContent = "Preparing PDF…";
    try {
        await document.fonts.ready;
        const { downloadCertificate } = await import("./certificate-pdf.js");
        const snapshot = new DOMParser().parseFromString(certificateSvg(data), "image/svg+xml").documentElement;
        await downloadCertificate(snapshot, data);
        if (current === data) actionStatus.textContent = "Certificate PDF downloaded.";
    } catch (error) {
        console.error(error);
        if (current === data) actionStatus.textContent = "PDF download failed. Try again or use Print Certificate.";
    } finally {
        exporting = false;
        download.disabled = current.status !== "verified";
    }
});

share.addEventListener("click", async () => {
    const url = current.url;
    if (!url) return;
    try {
        if (navigator.share) {
            await navigator.share({ title: "Verify document", url });
            if (current.url === url) actionStatus.textContent = "Verification link shared.";
        } else {
            await navigator.clipboard.writeText(url);
            if (current.url === url) actionStatus.textContent = "Verification link copied.";
        }
        return;
    } catch (error) {
        if (error.name === "AbortError" || current.url !== url) return;
    }

    const field = document.querySelector("#share-url");
    field.value = url;
    shareFallback.hidden = false;
    field.focus();
    field.select();
    actionStatus.textContent = "Copy the selected verification link.";
});

fullscreen.addEventListener("click", () => {
    fullscreenSheet.append(sheet);
    dialog.showModal();
    dialog.requestFullscreen?.().catch(() => {});
});

document.querySelector("#close-preview").addEventListener("click", () => dialog.close());
dialog.addEventListener("close", () => {
    if (document.fullscreenElement === dialog) void document.exitFullscreen();
    tray.append(sheet);
    fullscreenSheet.classList.remove("zoomed");
    zoom.setAttribute("aria-pressed", "false");
    fullscreen.focus();
});
zoom.addEventListener("click", () => {
    const enlarged = fullscreenSheet.classList.toggle("zoomed");
    zoom.setAttribute("aria-pressed", String(enlarged));
});

renderCertificate();
fullscreen.disabled = false;
submit.disabled = false;
if (document.fonts) {
    Promise.allSettled(Object.keys(FONTS).map((font) => document.fonts.load(`16px "${font}"`))).then(renderCertificate);
}
const targetId = lookup.get("id");
if (targetId?.trim()) {
    idInput.value = targetId;
    void verify(targetId);
}
