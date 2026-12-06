export const PAGE = { width: 1188, height: 840 };
export const FONTS = {
    Cinzel: "./fonts/cinzel.woff",
    "Playfair Display": "./fonts/playfair-display.woff",
    Inter: "./fonts/inter.woff",
    "JetBrains Mono": "./fonts/jetbrains-mono.woff"
};

const palette = {
    black: "#080808", surface: "#121212", gold: "#D4AF37", champagne: "#E6C77B",
    antique: "#8C6B32", text: "#F5F1E8", muted: "#A3A3A3", verified: "#22C55E",
    failed: "#EFA39E"
};

const states = {
    pending: { label: "Pending", color: palette.champagne, statement: "A document must complete verification before this certificate can confirm a match." },
    verified: { label: "Verified", color: palette.verified, statement: "This document successfully completed verification and matched the registered original." },
    failed: { label: "Failed", color: palette.failed, statement: "The verification process did not confirm this document." },
    revoked: { label: "Revoked", color: palette.failed, statement: "The issuer has revoked this document’s registry record." }
};

const utc = new Intl.DateTimeFormat("en-GB", {
    dateStyle: "medium", timeStyle: "medium", timeZone: "UTC", hour12: false
});
const formatDate = (value) => value ? `${utc.format(value)} UTC` : undefined;
const context = document.createElement("canvas").getContext("2d");
const graphemes = typeof Intl.Segmenter === "function"
    ? new Intl.Segmenter(undefined, { granularity: "grapheme" })
    : null;

function escapeXml(value) {
    return String(value).replace(/[&<>"']/g, (character) => ({
        "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;"
    })[character]);
}

function svgText(x, y, content, {
    font = "Inter", size = 16, color = palette.text, anchor = "start", spacing = 0
} = {}) {
    return `<text x="${x}" y="${y}" font-family="${font}" font-size="${size}" fill="${color}" text-anchor="${anchor}" letter-spacing="${spacing}">${escapeXml(content)}</text>`;
}

function fitText(value, font, size, width, maxLines = 1) {
    context.font = `${size}px "${font}"`;
    const fits = (text) => context.measureText(text).width <= width;
    const text = value.trim().replace(/\s+/gu, " ");
    if (fits(text)) return [text];

    const lines = [];
    const chars = graphemes ? Array.from(graphemes.segment(text), ({ segment }) => segment) : Array.from(text);
    let start = 0;
    while (start < chars.length && lines.length < maxLines) {
        let end = start;
        let space = start;
        let line = "";
        while (end < chars.length && fits(line + chars[end])) {
            if (chars[end] === " ") space = end;
            line += chars[end++];
        }
        if (end === chars.length) {
            lines.push(line);
            break;
        }
        if (lines.length === maxLines - 1) {
            while (end > start && !fits(chars.slice(start, end).join("") + "…")) end--;
            lines.push(chars.slice(start, end).join("").trimEnd() + "…");
            break;
        }
        if (space > start) end = space;
        lines.push(chars.slice(start, end).join(""));
        start = Math.max(start + 1, end);
        while (chars[start] === " ") start++;
    }
    return lines;
}

function rose(cx, cy, radius, depth, lobes, phase, flatten = 1) {
    const steps = lobes * 18;
    const points = Array.from({ length: steps }, (_, index) => {
        const angle = index * 2 * Math.PI / steps;
        const r = radius + depth * Math.cos(lobes * angle + phase);
        return `${(cx + r * Math.cos(angle)).toFixed(2)} ${(cy + flatten * r * Math.sin(angle)).toFixed(2)}`;
    });
    return `M${points.join("L")}Z`;
}

function corner(transform) {
    return `<g transform="${transform}" fill="none">
        <path d="M1 66V1h65M8 49V8h41M15 31V15h16M23 23l10-4 12 4-12 4zM23 23l4 12-4 12-4-12z"/>
        <path d="M7 79V49q0-10 12-22Q31 15 42 12h37M15 70V47q0-11 14-23Q39 15 53 15h19" opacity=".52"/>
        <path d="m30 30 8-8 8 8-8 8zM31 47l5-5 5 5-5 5zM44 35l5-5 5 5-5 5z" opacity=".7"/>
    </g>`;
}

const ornaments = `<defs>
        <radialGradient id="paper">
            <stop stop-color="${palette.surface}"/><stop offset="1" stop-color="${palette.black}"/>
        </radialGradient>
        <linearGradient id="metal" x1="0%" y1="0%" x2="95%" y2="100%">
            <stop stop-color="${palette.antique}"/><stop offset=".28" stop-color="${palette.champagne}"/>
            <stop offset=".52" stop-color="${palette.gold}"/><stop offset=".73" stop-color="${palette.antique}"/>
            <stop offset="1" stop-color="${palette.champagne}"/>
        </linearGradient>
    </defs>
    <rect width="1188" height="840" fill="url(#paper)"/>
    <path fill="none" stroke="#fff" stroke-width=".75" opacity=".065" d="${Array.from({ length: 1400 }, (_, i) => {
        const x = (i * 1597 % 8759) / 8759 * PAGE.width;
        const y = (i * 7919 % 8291) / 8291 * PAGE.height;
        return `M${x.toFixed(1)} ${y.toFixed(1)}h${i % 3 + 1}`;
    }).join("")}"/>
    <g fill="none" stroke="${palette.antique}" opacity=".16" stroke-width=".7">
        ${Array.from({ length: 8 }, (_, i) => `<path d="${rose(594, 424, 212 + i * 5, 40, 12, i * .62, .66)}"/>`).join("")}
        <circle cx="594" cy="424" r="102"/><circle cx="594" cy="424" r="110"/>
        <path d="M594 361l50 21v42c0 31-25 53-50 65-25-12-50-34-50-65v-42zM569 423l17 17 34-36"/>
    </g>
    <g fill="none" stroke="url(#metal)">
        <rect x="24" y="24" width="1140" height="792" stroke-width="1.6"/>
        <rect x="34" y="34" width="1120" height="772" stroke-width=".7" opacity=".9"/>
        ${corner("translate(34 34)")}${corner("translate(1154 34) scale(-1 1)")}
        ${corner("translate(34 806) scale(1 -1)")}${corner("translate(1154 806) scale(-1 -1)")}
    </g>`;

function seal(cx, cy) {
    const laurel = `<path d="M-12 29c-20-6-29-21-25-40" fill="none" stroke="url(#metal)" stroke-width="1.25"/>
        <path d="M-34 1q-12-5-8-14 9 5 8 14m5 11q-12-1-13-10 10 1 13 10m8 9q-13 2-16-6 11-3 16 6m-14-26q-1-9 7-12 2 10-7 12m3 13q-1-8 6-12 2 7-6 12m8 10q-3-8 3-12 4 7-3 12" fill="url(#metal)"/>`;
    return `<g transform="translate(${cx} ${cy})">
        <circle r="77" fill="#161209" stroke="url(#metal)" stroke-width="1.7"/>
        <circle r="73" fill="none" stroke="${palette.antique}" stroke-width=".7"/>
        <g fill="none" stroke="url(#metal)" stroke-width=".58" opacity=".8">
            ${Array.from({ length: 5 }, (_, i) => `<path d="${rose(0, 0, 64, 6.2, 27, i * 1.25)}"/>`).join("")}
            <circle r="56"/><circle r="53"/>
        </g>
        <path d="M0-33l22 9v18c0 13-10 23-22 29C-12 17-22 7-22-6v-18z" fill="url(#metal)" stroke="${palette.champagne}" stroke-width=".65"/>
        <path d="m-10-7 7 7 13-14" fill="none" stroke="${palette.black}" stroke-width="3.1" stroke-linecap="round" stroke-linejoin="round"/>
        ${laurel}<g transform="scale(-1 1)">${laurel}</g>
        ${svgText(0, 43, "VERIFIED", { anchor: "middle", size: 9, spacing: 2, color: palette.champagne })}
    </g>`;
}

function qrCode(url) {
    const qr = window.qrcode(0, "M");
    qr.addData(url, "Byte");
    qr.make();
    const size = qr.getModuleCount();
    const module = 122 / (size + 8);
    let path = "";
    for (let row = 0; row < size; row++) {
        for (let column = 0; column < size; column++) {
            if (qr.isDark(row, column)) path += `M${column + 4} ${row + 4}h1v1h-1Z`;
        }
    }
    return `<g transform="translate(920 571)">
        <rect x="-4" y="-4" width="130" height="130" fill="none" stroke="url(#metal)"/>
        <rect width="122" height="122" fill="#fff"/>
        <path d="${path}" transform="scale(${module})" fill="#080808" shape-rendering="crispEdges"/>
        ${svgText(61, 718 - 571, "SCAN TO VERIFY", { anchor: "middle", size: 11, spacing: 1.8, color: palette.champagne })}
    </g>`;
}

export function certificateFields(data) {
    const state = states[data.status];
    return {
        status: state.label,
        id: data.id,
        name: data.name,
        type: data.type,
        authority: data.authority,
        verified: formatDate(data.verifiedAt),
        issued: formatDate(data.issuedAt),
        hash: data.hash,
        reference: data.registry,
        website: data.url ? new URL(data.url).host : undefined
    };
}

function label(x, y, text, anchor = "start") {
    return svgText(x, y, text, { size: 11, color: palette.champagne, spacing: 1.6, anchor });
}

function field(x, y, title, value, width, { mono = false, color = palette.text } = {}) {
    const font = mono ? "JetBrains Mono" : "Inter";
    const size = mono ? 13.5 : 16;
    const [line] = fitText(value || "—", font, size, width);
    return label(x, y, title) + svgText(x, y + 23, line, { size, font, color });
}

export function certificateSvg(data) {
    const state = states[data.status];
    const fields = certificateFields(data);
    const nameFont = "Playfair Display";
    const nameSize = fields.name ? 40 : 36;
    const name = fitText(fields.name || "Awaiting document", nameFont, nameSize, 916, 2);
    let qr = "";
    if (data.url) {
        try {
            qr = qrCode(data.url);
        } catch {
            qr = label(981, 640, "USE VERIFICATION LINK", "middle");
        }
    }

    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${PAGE.width} ${PAGE.height}" role="img" aria-labelledby="certificate-title certificate-description">
        <title id="certificate-title">Certificate of Verification</title>
        <desc id="certificate-description">${escapeXml([state.label, fields.name, state.statement].filter(Boolean).join(". "))}</desc>
        ${ornaments}
        <path d="M594 62l25 15v29l-25 15-25-15V77zM594 68l19 12v23l-19 12-19-12V80z" fill="none" stroke="url(#metal)" stroke-width="1"/>
        ${svgText(594, 98, "DV", { font: "Cinzel", size: 18, color: palette.champagne, anchor: "middle" })}
        ${svgText(594, 146, "DOCUMENT VERIFICATION", { size: 13, spacing: 4.5, color: palette.champagne, anchor: "middle" })}
        <path d="M434 173h149m22 0h149m-167 0 7-5 7 5-7 5z" fill="none" stroke="url(#metal)"/>
        ${svgText(594, 235, "CERTIFICATE OF VERIFICATION", { font: "Cinzel", size: 50, spacing: 2.4, color: palette.champagne, anchor: "middle" })}
        ${svgText(594, 270, "DIGITAL DOCUMENT AUTHENTICATION", { size: 13, spacing: 4.5, color: palette.gold, anchor: "middle" })}
        ${svgText(594, 307, state.statement, { size: 15, color: palette.muted, anchor: "middle" })}
        ${label(594, 354, "DOCUMENT NAME", "middle")}
        ${name.map((line, index) => svgText(594, (name.length === 1 ? 408 : 396) + index * 42, line, {
            font: nameFont, size: nameSize, anchor: "middle"
        })).join("")}
        <path d="M104 462h980M865 462v267M104 748h980" fill="none" stroke="${palette.antique}" stroke-opacity=".65" stroke-width=".8"/>
        <path d="M104 566h714m-714 72h714" fill="none" stroke="${palette.antique}" stroke-opacity=".4" stroke-width=".65"/>
        ${field(104, 492, "CERTIFICATE ID", fields.id, 360, { mono: true })}
        ${field(470, 492, "VERIFICATION STATUS", fields.status, 360, { color: state.color })}
        ${field(104, 537, "DOCUMENT TYPE", fields.type, 360)}
        ${field(104, 585, "VERIFIED AT", fields.verified, 360)}
        ${field(470, 585, "ISSUING AUTHORITY", fields.authority, 360, { mono: true })}
        ${field(104, 664, "SHA-256 DOCUMENT HASH", fields.hash, 714, { mono: true })}
        ${field(104, 708, "VERIFICATION REFERENCE · CHAIN / REGISTRY", fields.reference, 714, { mono: true })}
        ${data.status === "verified" ? seal(981, 488) : label(981, 524, state.label.toUpperCase(), "middle")}
        ${qr}
        ${label(104, 770, "REGISTRY ISSUANCE DATE")}
        ${svgText(104, 788, fields.issued || "—", { size: 13 })}
        ${label(600, 770, "VERIFICATION WEBSITE")}
        ${svgText(600, 788, fitText(fields.website || "—", "Inter", 13, 474)[0], { size: 13 })}
    </svg>`;
}
