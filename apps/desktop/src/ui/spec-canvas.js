/**
 * Apogee Spec Canvas & Rich Markdown Engine (Phase 4).
 * Standalone, zero-CDN, lightweight GFM parser, micro syntax highlighter,
 * 1-click code copying, and checklist-to-moons converter.
 */

import { escapeHtml, showToast } from "../core/utils.js";

// --- 1. MICRO SYNTAX HIGHLIGHTER (Single-pass lexer) ---
const LANG_RULES = {
    js: {
        keywords: 'async|await|break|case|catch|class|const|continue|debugger|default|delete|do|else|export|extends|finally|for|function|if|import|in|instanceof|new|return|super|switch|this|throw|try|typeof|var|void|while|with|yield|let|enum|implements|interface|package|private|protected|public|static',
        comments: '//.*|/\\*[\\s\\S]*?\\*/'
    },
    ts: {
        keywords: 'async|await|break|case|catch|class|const|continue|debugger|default|delete|do|else|export|extends|finally|for|function|if|import|in|instanceof|new|return|super|switch|this|throw|try|typeof|var|void|while|with|yield|let|enum|implements|interface|package|private|protected|public|static|type|namespace|declare|readonly|keyof',
        comments: '//.*|/\\*[\\s\\S]*?\\*/'
    },
    python: {
        keywords: 'and|as|assert|async|await|break|class|continue|def|del|elif|else|except|finally|for|from|global|if|import|in|is|lambda|nonlocal|not|or|pass|raise|return|try|while|with|yield',
        comments: '#.*'
    },
    rust: {
        keywords: 'as|async|await|break|const|continue|crate|dyn|else|enum|extern|false|fn|for|if|impl|in|let|loop|match|mod|move|mut|pub|ref|return|self|Self|static|struct|super|trait|true|type|unsafe|use|where|while',
        comments: '//.*|/\\*[\\s\\S]*?\\*/'
    },
    sql: {
        keywords: 'SELECT|FROM|WHERE|INSERT|INTO|UPDATE|DELETE|JOIN|LEFT|RIGHT|INNER|OUTER|GROUP|BY|ORDER|HAVING|LIMIT|OFFSET|CREATE|TABLE|DROP|ALTER|INDEX|PRIMARY|KEY|FOREIGN|REFERENCES|AND|OR|NOT|NULL|IS|AS|IN|EXISTS|LIKE|UNION|ALL|CASE|WHEN|THEN|ELSE|END',
        comments: '--.*'
    },
    bash: {
        keywords: 'if|then|else|elif|fi|case|esac|for|while|until|do|done|in|function|select|time|source|export|echo|cat|grep|sed|awk|curl|chmod|mkdir|rm|cd|sudo|git|npm|node|cargo|tauri',
        comments: '#.*'
    }
};

export function highlightCode(code, lang = '') {
    if (!code) return '';
    const cleanLang = (lang || '').toLowerCase().trim();
    const lKey = cleanLang === 'javascript' ? 'js' : (cleanLang === 'typescript' ? 'ts' : (cleanLang === 'py' ? 'python' : (cleanLang === 'rs' ? 'rust' : (cleanLang === 'shell' || cleanLang === 'sh' ? 'bash' : cleanLang))));

    const rule = LANG_RULES[lKey];
    if (!rule) {
        return escapeHtml(code);
    }

    const commentPat = rule.comments;
    const kwPat = rule.keywords;
    const strPat = '"[^"\\n]*"|\'[^\'\\n]*\'|`[^`]*`';
    const numPat = '\\b\\d+(?:\\.\\d+)?\\b';
    const boolPat = '\\b(?:true|false|null|undefined|None|True|False)\\b';

    const combined = new RegExp(`(${commentPat})|(${strPat})|(\\b(?:${kwPat})\\b)|(${numPat})|(${boolPat})`, lKey === 'sql' ? 'gi' : 'g');

    let lastIndex = 0;
    const parts = [];
    let match;

    while ((match = combined.exec(code)) !== null) {
        if (match.index > lastIndex) {
            parts.push(escapeHtml(code.slice(lastIndex, match.index)));
        }
        const [full, comment, str, kw, num, bool] = match;
        if (comment) {
            parts.push(`<span class="hl-comment">${escapeHtml(comment)}</span>`);
        } else if (str) {
            parts.push(`<span class="hl-str">${escapeHtml(str)}</span>`);
        } else if (kw) {
            parts.push(`<span class="hl-kw">${escapeHtml(kw)}</span>`);
        } else if (num) {
            parts.push(`<span class="hl-num">${escapeHtml(num)}</span>`);
        } else if (bool) {
            parts.push(`<span class="hl-bool">${escapeHtml(bool)}</span>`);
        } else {
            parts.push(escapeHtml(full));
        }
        lastIndex = combined.lastIndex;
    }

    if (lastIndex < code.length) {
        parts.push(escapeHtml(code.slice(lastIndex)));
    }

    return parts.join('');
}

// --- 2. GFM MARKDOWN PARSER & SANITIZER ---
export function renderMarkdownToHtml(markdownText) {
    if (!markdownText || typeof markdownText !== 'string') {
        return '<p class="text-slate-500 italic text-xs">No description or technical specification provided.</p>';
    }

    const lines = markdownText.split(/\r?\n/);
    const htmlParts = [];
    let inCodeBlock = false;
    let codeBlockLang = '';
    let codeBlockLines = [];
    let inTable = false;
    let tableRows = [];
    let inList = false;
    let listType = 'ul';

    function closeList() {
        if (inList) {
            htmlParts.push(`</${listType}>`);
            inList = false;
        }
    }

    function closeTable() {
        if (inTable && tableRows.length > 0) {
            let tableHtml = '<div class="overflow-x-auto my-3 rounded-lg border border-slate-700/70 shadow-sm"><table class="w-full text-xs text-left border-collapse">';
            tableRows.forEach((row, rIdx) => {
                if (rIdx === 0) {
                    tableHtml += '<thead class="bg-slate-900/90 text-slate-300 border-b border-slate-700 font-semibold"><tr>';
                    row.forEach(cell => {
                        tableHtml += `<th class="px-3 py-2 border-r border-slate-800 last:border-r-0">${cell}</th>`;
                    });
                    tableHtml += '</tr></thead><tbody>';
                } else if (rIdx === 1 && row.every(c => /^:?-+:?$/.test(c.trim()))) {
                    // separator line, skip
                } else {
                    tableHtml += `<tr class="border-b border-slate-800/80 hover:bg-slate-800/40 transition-colors">`;
                    row.forEach(cell => {
                        tableHtml += `<td class="px-3 py-2 border-r border-slate-800/60 last:border-r-0 text-slate-300 text-[11px]">${cell}</td>`;
                    });
                    tableHtml += '</tr>';
                }
            });
            tableHtml += '</tbody></table></div>';
            htmlParts.push(tableHtml);
            inTable = false;
            tableRows = [];
        }
    }

    for (let i = 0; i < lines.length; i++) {
        const line = lines[i];

        // Fenced Code Blocks (```lang)
        const codeFenceMatch = line.match(/^```([a-zA-Z0-9_-]*)/);
        if (codeFenceMatch) {
            closeList();
            closeTable();
            if (!inCodeBlock) {
                inCodeBlock = true;
                codeBlockLang = codeFenceMatch[1] || 'text';
                codeBlockLines = [];
            } else {
                inCodeBlock = false;
                const rawCode = codeBlockLines.join('\n');
                const highlighted = highlightCode(rawCode, codeBlockLang);
                const safeLang = escapeHtml(codeBlockLang || 'CODE');
                const encodedRaw = encodeURIComponent(rawCode);

                htmlParts.push(`
                    <div class="spec-code-block relative group rounded-lg overflow-hidden border border-slate-700/80 bg-slate-950/90 my-3 font-mono text-xs shadow-md">
                        <div class="flex items-center justify-between px-3 py-1.5 bg-slate-900/90 border-b border-slate-800 text-[11px] text-slate-400 select-none">
                            <span class="font-bold tracking-wider uppercase text-sky-400 text-[10px] flex items-center gap-1.5">
                                <i class="fa-solid fa-code text-[10px]"></i> ${safeLang}
                            </span>
                            <button type="button" class="spec-code-copy-btn flex items-center gap-1.5 px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition-all text-[10px] border border-slate-700/60 shadow-sm" data-code="${encodedRaw}" onclick="copySpecSnippet(this)">
                                <i class="fa-regular fa-copy text-[10px]"></i> Copy
                            </button>
                        </div>
                        <pre class="p-3 overflow-x-auto text-slate-200 leading-relaxed font-mono"><code>${highlighted}</code></pre>
                    </div>
                `);
            }
            continue;
        }

        if (inCodeBlock) {
            codeBlockLines.push(line);
            continue;
        }

        // Table Rows (| col | col |)
        if (line.trim().startsWith('|') && line.trim().endsWith('|')) {
            closeList();
            inTable = true;
            const cells = line.trim().slice(1, -1).split('|').map(c => parseInlineMarkdown(c.trim()));
            tableRows.push(cells);
            continue;
        } else {
            closeTable();
        }

        // Empty line
        if (!line.trim()) {
            closeList();
            continue;
        }

        // GitHub Alert / Callout Blockquotes (> [!NOTE], > [!TIP], > [!WARNING], > [!IMPORTANT])
        const alertMatch = line.match(/^>\s*\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]\s*(.*)$/i);
        if (alertMatch) {
            closeList();
            const type = alertMatch[1].toUpperCase();
            const alertText = parseInlineMarkdown(alertMatch[2] || '');
            let colorClasses = 'border-sky-500/70 bg-sky-950/30 text-sky-200';
            let icon = 'fa-circle-info text-sky-400';
            if (type === 'TIP') {
                colorClasses = 'border-emerald-500/70 bg-emerald-950/30 text-emerald-200';
                icon = 'fa-lightbulb text-emerald-400';
            } else if (type === 'WARNING' || type === 'CAUTION') {
                colorClasses = 'border-amber-500/70 bg-amber-950/30 text-amber-200';
                icon = 'fa-triangle-exclamation text-amber-400';
            } else if (type === 'IMPORTANT') {
                colorClasses = 'border-purple-500/70 bg-purple-950/30 text-purple-200';
                icon = 'fa-circle-exclamation text-purple-400';
            }

            htmlParts.push(`
                <div class="my-2.5 p-3 rounded-lg border-l-4 ${colorClasses} text-xs flex items-start gap-2.5 shadow-sm">
                    <i class="fa-solid ${icon} mt-0.5 shrink-0 text-sm"></i>
                    <div class="flex-1 leading-relaxed">
                        <strong class="font-bold uppercase tracking-wider text-[10px] block mb-0.5">${type}</strong>
                        <span>${alertText}</span>
                    </div>
                </div>
            `);
            continue;
        }

        // Standard Blockquotes (> quote)
        const quoteMatch = line.match(/^>\s*(.*)$/);
        if (quoteMatch) {
            closeList();
            htmlParts.push(`
                <blockquote class="my-2.5 pl-3 border-l-2 border-slate-600 text-slate-400 italic text-xs leading-relaxed">
                    ${parseInlineMarkdown(quoteMatch[1])}
                </blockquote>
            `);
            continue;
        }

        // Horizontal Rule (---, ***, ___)
        if (/^(?:-{3,}|\*{3,}|_{3,})\s*$/.test(line.trim())) {
            closeList();
            htmlParts.push('<hr class="my-3 border-slate-700/80" />');
            continue;
        }

        // Headings (# .. ####)
        const h4 = line.match(/^####\s+(.*)$/);
        if (h4) {
            closeList();
            htmlParts.push(`<h4 class="text-[11px] font-bold uppercase tracking-wider text-sky-300 mt-2.5 mb-1 flex items-center gap-1.5"><span class="text-slate-500">####</span> ${parseInlineMarkdown(h4[1])}</h4>`);
            continue;
        }
        const h1 = line.match(/^#\s+(.*)$/);
        if (h1) {
            closeList();
            htmlParts.push(`<h1 class="text-base font-bold text-white mt-4 mb-2 pb-1 border-b border-slate-700/80 flex items-center gap-2"><span class="text-sky-400">#</span> ${parseInlineMarkdown(h1[1])}</h1>`);
            continue;
        }
        const h2 = line.match(/^##\s+(.*)$/);
        if (h2) {
            closeList();
            htmlParts.push(`<h2 class="text-sm font-bold text-sky-200 mt-3.5 mb-1.5 flex items-center gap-2"><span class="text-sky-500">##</span> ${parseInlineMarkdown(h2[1])}</h2>`);
            continue;
        }
        const h3 = line.match(/^###\s+(.*)$/);
        if (h3) {
            closeList();
            htmlParts.push(`<h3 class="text-xs font-bold uppercase tracking-wider text-slate-300 mt-3 mb-1 flex items-center gap-1.5"><span class="text-slate-500">###</span> ${parseInlineMarkdown(h3[1])}</h3>`);
            continue;
        }

        // Checklist items (- [ ] or - [x])
        const checkMatch = line.match(/^[-*]\s+\[([ xX])\]\s+(.*)$/);
        if (checkMatch) {
            if (!inList || listType !== 'ul') {
                closeList();
                inList = true;
                listType = 'ul';
                htmlParts.push('<ul class="space-y-1.5 my-2">');
            }
            const isChecked = checkMatch[1].toLowerCase() === 'x';
            const itemText = parseInlineMarkdown(checkMatch[2]);
            const icon = isChecked 
                ? '<i class="fa-solid fa-square-check text-emerald-400 text-sm"></i>' 
                : '<i class="fa-regular fa-square text-slate-500 text-sm"></i>';
            const strikeClass = isChecked ? 'line-through text-slate-400' : 'text-slate-200';

            htmlParts.push(`
                <li class="flex items-center gap-2.5 text-xs py-0.5">
                    <span class="shrink-0 flex items-center">${icon}</span>
                    <span class="${strikeClass} flex-1 leading-snug">${itemText}</span>
                </li>
            `);
            continue;
        }

        // Regular Unordered List (- item or * item)
        const ulMatch = line.match(/^[-*]\s+(.*)$/);
        if (ulMatch) {
            if (!inList || listType !== 'ul') {
                closeList();
                inList = true;
                listType = 'ul';
                htmlParts.push('<ul class="list-disc list-inside space-y-1 my-2 text-xs text-slate-300">');
            }
            htmlParts.push(`<li class="leading-relaxed">${parseInlineMarkdown(ulMatch[1])}</li>`);
            continue;
        }

        // Ordered List (1. item)
        const olMatch = line.match(/^\d+\.\s+(.*)$/);
        if (olMatch) {
            if (!inList || listType !== 'ol') {
                closeList();
                inList = true;
                listType = 'ol';
                htmlParts.push('<ol class="list-decimal list-inside space-y-1 my-2 text-xs text-slate-300">');
            }
            htmlParts.push(`<li class="leading-relaxed font-sans">${parseInlineMarkdown(olMatch[1])}</li>`);
            continue;
        }

        // Standard Paragraph
        closeList();
        htmlParts.push(`<p class="text-xs text-slate-300 leading-relaxed my-1.5">${parseInlineMarkdown(line)}</p>`);
    }

    closeList();
    closeTable();
    if (inCodeBlock) {
        const rawCode = codeBlockLines.join('\n');
        const highlighted = highlightCode(rawCode, codeBlockLang);
        const safeLang = escapeHtml(codeBlockLang || 'CODE');
        const encodedRaw = encodeURIComponent(rawCode);
        htmlParts.push(`
            <div class="spec-code-block relative group rounded-lg overflow-hidden border border-slate-700/80 bg-slate-950/90 my-3 font-mono text-xs shadow-md">
                <div class="flex items-center justify-between px-3 py-1.5 bg-slate-900/90 border-b border-slate-800 text-[11px] text-slate-400 select-none">
                    <span class="font-bold tracking-wider uppercase text-sky-400 text-[10px] flex items-center gap-1.5">
                        <i class="fa-solid fa-code text-[10px]"></i> ${safeLang}
                    </span>
                    <button type="button" class="spec-code-copy-btn flex items-center gap-1.5 px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition-all text-[10px] border border-slate-700/60 shadow-sm" data-code="${encodedRaw}" onclick="copySpecSnippet(this)">
                        <i class="fa-regular fa-copy text-[10px]"></i> Copy
                    </button>
                </div>
                <pre class="p-3 overflow-x-auto text-slate-200 leading-relaxed font-mono"><code>${highlighted}</code></pre>
            </div>
        `);
        inCodeBlock = false;
    }

    return htmlParts.join('\n');
}

// --- 3. INLINE MARKDOWN PARSER (Bold, Italic, Code, Links) ---
export function parseInlineMarkdown(text) {
    if (!text) return '';
    let safe = escapeHtml(text);
    const placeholders = [];
    const stash = (html) => {
        const token = `\x00SPEC_${placeholders.length}\x00`;
        placeholders.push(html);
        return token;
    };

    // Protect inline code & markdown links BEFORE emphasis formatting so URLs/identifiers containing '_' or '*' remain intact
    safe = safe.replace(/`([^`]+)`/g, (_, code) =>
        stash(`<code class="px-1.5 py-0.5 rounded bg-slate-800 text-sky-300 font-mono text-[11px] border border-slate-700/70">${code}</code>`)
    );

    safe = safe.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (match, label, url) => {
        const cleanUrl = url.trim();
        if (/^(https?:\/\/|file:\/\/\/|#)/i.test(cleanUrl) && !/[\s"'<>]/.test(cleanUrl)) {
            return stash(`<a href="${cleanUrl}" target="_blank" rel="noopener noreferrer" class="text-sky-400 hover:text-sky-300 underline underline-offset-2 inline-flex items-center gap-1">${label} <i class="fa-solid fa-arrow-up-right-from-square text-[9px]"></i></a>`);
        }
        return label;
    });

    // Bold: **text** or __text__
    safe = safe.replace(/\*\*([^*]+)\*\*/g, '<strong class="font-bold text-white">$1</strong>');
    safe = safe.replace(/__([^_]+)__/g, '<strong class="font-bold text-white">$1</strong>');

    // Italic: *text* or _text_
    safe = safe.replace(/\*([^*]+)\*/g, '<em class="italic text-slate-300">$1</em>');
    safe = safe.replace(/\b_([^_]+)_\b/g, '<em class="italic text-slate-300">$1</em>');

    // Strikethrough: ~~text~~
    safe = safe.replace(/~~([^~]+)~~/g, '<span class="line-through text-slate-500">$1</span>');

    safe = safe.replace(/\x00SPEC_(\d+)\x00/g, (_, idx) => placeholders[Number(idx)] || '');

    return safe;
}

// --- 4. SPEC TEMPLATES ---
export const SPEC_TEMPLATES = {
    feature: `### Objective
Briefly describe the business value and goal of this feature.

### Proposed Technical Approach
1. Define API schema and client contracts.
2. Implement backend route handler and input validation.
3. Hook up responsive UI state and loading skeletons.

### Example Request / Usage
\`\`\`bash
curl -X POST http://localhost:1420/api/v1/action \\
  -H "Content-Type: application/json" \\
  -d '{"enabled": true, "orbit": "inner"}'
\`\`\`

### Acceptance Criteria
- [ ] Core unit tests pass with zero regressions
- [ ] API error handling covers network timeouts
- [ ] Verified on desktop and dark theme
`,

    bug: `### Bug Summary
Concise explanation of the unexpected failure.

### Steps to Reproduce
1. Select satellite in Middle orbit.
2. Open Inspector and trigger action.
3. Observe unexpected behavior.

### Expected vs Actual
- **Expected:** Task transitions smoothly to Completed.
- **Actual:** UI throws error or hangs.

### Error Trace / Logs
\`\`\`text
TypeError: Cannot read properties of undefined (reading 'phase')
    at updateSimulation (src/celestial/canvas.js:412)
\`\`\`
`,

    api: `### API Specification: \`POST /api/v1/telemetry\`

#### Headers
- \`Authorization: Bearer <token>\`
- \`Content-Type: application/json\`

#### Request Payload
\`\`\`json
{
  "taskId": "task-1789",
  "status": "In Progress",
  "oeiPoints": 5
}
\`\`\`

#### Response \`200 OK\`
\`\`\`json
{
  "success": true,
  "timestamp": "2026-09-20T22:00:00.000Z"
}
\`\`\`
`,

    sql: `### Schema & Migration Specification

#### Up Migration
\`\`\`sql
CREATE TABLE IF NOT EXISTS satellite_specs (
    id VARCHAR(64) PRIMARY KEY,
    task_id VARCHAR(64) NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
    spec_markdown TEXT NOT NULL DEFAULT '',
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_specs_task ON satellite_specs(task_id);
\`\`\`

#### Rollback
\`\`\`sql
DROP TABLE IF EXISTS satellite_specs;
\`\`\`
`
};

// --- 5. CHECKLIST TO ORBITAL MOONS CONVERTER ---
export function extractChecklistFromMarkdown(markdown) {
    if (!markdown) return [];
    const lines = markdown.split(/\r?\n/);
    const items = [];
    let inFence = false;
    lines.forEach(line => {
        if (/^```/.test(line.trim())) {
            inFence = !inFence;
            return;
        }
        if (inFence) return;
        const m = line.match(/^[-*]\s+\[([ xX])\]\s+(.+)$/);
        if (m) {
            items.push({
                title: m[2].trim(),
                completed: m[1].toLowerCase() === 'x'
            });
        }
    });
    return items;
}

export function convertMarkdownChecklistToMoons(task, onSave) {
    if (!task) return 0;
    const items = extractChecklistFromMarkdown(task.desc || '');
    if (items.length === 0) {
        if (typeof showToast === 'function' && typeof document !== 'undefined') {
            showToast("No checklist items (- [ ]) found in description.", "fa-info-circle", "text-slate-400");
        }
        return 0;
    }

    task.moons = task.moons || [];
    let addedCount = 0;
    items.forEach(item => {
        // Prevent duplicate moon titles
        const exists = task.moons.some(m => m.title.toLowerCase() === item.title.toLowerCase());
        if (!exists) {
            task.moons.push({
                id: 'moon_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5),
                title: item.title,
                completed: item.completed,
                createdAt: new Date().toISOString()
            });
            addedCount++;
        }
    });

    task.updates = task.updates || [];
    task.updates.push({
        date: new Date().toISOString(),
        text: `Promoted ${addedCount} markdown checklist item(s) to Orbital Moons.`
    });

    if (typeof onSave === 'function') {
        onSave();
    }

    if (typeof showToast === 'function' && typeof document !== 'undefined') {
        showToast(`🌙 Converted ${addedCount} items into Orbital Moons!`, "fa-moon", "text-indigo-400");
    }
    return addedCount;
}

// --- 6. 1-CLICK CODE COPY HANDLER ---
export async function copySpecSnippet(btnElement) {
    if (!btnElement) return;
    const encoded = btnElement.getAttribute('data-code');
    const code = encoded ? decodeURIComponent(encoded) : '';
    if (!code) return;

    try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
            await navigator.clipboard.writeText(code);
        } else {
            const ta = document.createElement('textarea');
            ta.value = code;
            document.body.appendChild(ta);
            ta.select();
            document.execCommand('copy');
            document.body.removeChild(ta);
        }

        const origHtml = btnElement.innerHTML;
        btnElement.innerHTML = '<i class="fa-solid fa-check text-emerald-400"></i> Copied!';
        btnElement.classList.add('border-emerald-500/60', 'text-emerald-300');
        setTimeout(() => {
            btnElement.innerHTML = origHtml;
            btnElement.classList.remove('border-emerald-500/60', 'text-emerald-300');
        }, 2000);
        showToast("Code copied to clipboard", "fa-clipboard-check", "text-emerald-400");
    } catch (err) {
        console.error("Copy failed:", err);
        showToast("Failed to copy code snippet", "fa-triangle-exclamation", "text-rose-400");
    }
}

// Global browser bridge
if (typeof window !== "undefined") {
    window.copySpecSnippet = copySpecSnippet;
    window.renderMarkdownToHtml = renderMarkdownToHtml;
    window.highlightCode = highlightCode;
    window.extractChecklistFromMarkdown = extractChecklistFromMarkdown;
    window.convertMarkdownChecklistToMoons = convertMarkdownChecklistToMoons;
    window.SPEC_TEMPLATES = SPEC_TEMPLATES;
}

export default {
    highlightCode,
    renderMarkdownToHtml,
    parseInlineMarkdown,
    SPEC_TEMPLATES,
    extractChecklistFromMarkdown,
    convertMarkdownChecklistToMoons,
    copySpecSnippet
};
