import { FONTS, PAGE } from "./certificate.js";

function loadScript(url) {
    return new Promise((resolve, reject) => {
        const script = document.createElement("script");
        script.src = url;
        script.onload = resolve;
        script.onerror = () => {
            script.remove();
            reject(new Error(`Could not load ${url}.`));
        };
        document.head.append(script);
    });
}

let resources;
function loadResources() {
    resources ??= Promise.all([
        window.PDFDocument || loadScript("./pdfkit.js"),
        window.SVGtoPDF || loadScript("./svg-to-pdfkit.js"),
        Promise.all(Object.entries(FONTS).map(async ([family, url]) => {
            const response = await fetch(url);
            if (!response.ok) throw new Error(`Could not load ${family}.`);
            return [family, await response.arrayBuffer()];
        }))
    ]).then(([, , fonts]) => fonts).catch((error) => {
        resources = undefined;
        throw error;
    });
    return resources;
}

function preserveFallbackGlyphs(svg) {
    const canvas = document.createElement("canvas");
    const embeddedCharacters = /^[\x20-\x7E\u00A0-\u00FF\u2013-\u2014\u2018-\u201D\u2026]*$/u;
    // Preserve browser fallback glyphs at 406 DPI when the local Latin font lacks them.
    const density = 4;
    const padding = 2;
    for (const text of svg.querySelectorAll("text")) {
        const value = text.textContent;
        if (embeddedCharacters.test(value)) continue;
        const context = canvas.getContext("2d");
        const font = `${text.getAttribute("font-size")}px "${text.getAttribute("font-family")}"`;
        const alignment = text.getAttribute("text-anchor") === "middle" ? "center" : "left";
        context.font = font;
        context.textAlign = alignment;
        const bounds = context.measureText(value);
        const left = bounds.actualBoundingBoxLeft + padding;
        const top = bounds.actualBoundingBoxAscent + padding;
        canvas.width = Math.ceil((left + bounds.actualBoundingBoxRight + padding) * density);
        canvas.height = Math.ceil((top + bounds.actualBoundingBoxDescent + padding) * density);
        context.scale(density, density);
        context.font = font;
        context.textAlign = alignment;
        context.fillStyle = text.getAttribute("fill");
        context.fillText(value, left, top);

        const image = svg.ownerDocument.createElementNS(svg.namespaceURI, "image");
        image.setAttribute("x", Number(text.getAttribute("x")) - left);
        image.setAttribute("y", Number(text.getAttribute("y")) - top);
        image.setAttribute("width", canvas.width / density);
        image.setAttribute("height", canvas.height / density);
        image.setAttribute("href", canvas.toDataURL("image/png"));
        text.replaceWith(image);
    }
}

export async function downloadCertificate(svg, data) {
    const fonts = await loadResources();
    preserveFallbackGlyphs(svg);
    const pointsPerMillimeter = 72 / 25.4;
    const width = 297 * pointsPerMillimeter;
    const height = 210 * pointsPerMillimeter;
    const doc = new window.PDFDocument({
        size: [width, height], margin: 0,
        info: { Title: "Certificate of Verification", Author: "Document Verification" }
    });
    for (const [family, binary] of fonts) doc.registerFont(family, binary);

    const chunks = [];
    const pdf = new Promise((resolve, reject) => {
        doc.on("data", (chunk) => chunks.push(chunk));
        doc.once("end", () => resolve(new Blob(chunks, { type: "application/pdf" })));
        doc.once("error", reject);
    });

    const scale = width / PAGE.width;
    doc.save().scale(scale);
    window.SVGtoPDF(doc, svg, 0, 0, {
        width: PAGE.width,
        height: PAGE.height,
        assumePt: true,
        fontCallback: (family) => Object.hasOwn(FONTS, family) ? family : "Inter"
    });
    doc.restore();
    if (data.url) {
        doc.link(916 * scale, 567 * scale, 130 * scale, 155 * scale, data.url);
    }
    doc.end();

    const href = URL.createObjectURL(await pdf);
    const link = document.createElement("a");
    const safeId = Array.from(data.id.replace(/[^a-z0-9_-]+/gi, "-")).slice(0, 80).join("");
    link.href = href;
    link.download = `verification-${safeId || "certificate"}.pdf`;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(href), 30_000);
}
