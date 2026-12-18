import React from 'react';

interface FormattedMessageProps {
  content: string;
  className?: string;
}

function renderTextWithBreaks(text: string, keyPrefix: string): React.ReactNode {
  const parts = text.split(/<br\s*\/?>/gi);
  if (parts.length === 1) {
    return renderInlineTokens(text, keyPrefix);
  }
  return (
    <span className="block space-y-1.5">
      {parts.map((part, idx) => {
        const trimmed = part.trim();
        if (!trimmed) return null;
        return (
          <span key={`${keyPrefix}-br-${idx}`} className="block">
            {renderInlineTokens(trimmed, `${keyPrefix}-seg-${idx}`)}
          </span>
        );
      })}
    </span>
  );
}

function renderInlineTokens(text: string, keyPrefix: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  // Order matters: code -> links -> bold -> italic (*...* or _..._)
  const tokenRegex =
    /(`[^`\n]+`)|(\[[^\]]+\]\(https?:\/\/[^\s)]+\))|(\*\*[^*\n]+?\*\*|__[^_\n]+?__)|(\*(?!\s)[^*\n]+?(?<!\s)\*)|((?<![\w])_(?!\s)[^_\n]+?(?<!\s)_(?![\w]))/g;

  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let tokenIndex = 0;

  while ((match = tokenRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }

    const fullMatch = match[0];
    const key = `${keyPrefix}-${tokenIndex++}`;

    if (match[1]) {
      // Inline code
      const codeText = fullMatch.slice(1, -1);
      nodes.push(
        <code
          key={key}
          className="rounded-md border border-zinc-800 bg-black px-1.5 py-0.5 text-[11px] text-zinc-100"
        >
          {codeText}
        </code>
      );
    } else if (match[2]) {
      // Safe HTTP/HTTPS link
      const linkMatch = /^\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)$/.exec(fullMatch);
      if (linkMatch) {
        nodes.push(
          <a
            key={key}
            href={linkMatch[2]}
            target="_blank"
            rel="noopener noreferrer"
            className="text-white underline decoration-zinc-500 underline-offset-2 hover:decoration-white"
          >
            {renderInlineTokens(linkMatch[1], `${key}-lnk`)}
          </a>
        );
      } else {
        nodes.push(fullMatch);
      }
    } else if (match[3]) {
      // Bold (**...** or __...__)
      const inner = fullMatch.slice(2, -2);
      nodes.push(
        <strong key={key} className="font-semibold text-white">
          {renderInlineTokens(inner, `${key}-b`)}
        </strong>
      );
    } else if (match[4] || match[5]) {
      // Italic (*...* or _..._)
      const inner = fullMatch.slice(1, -1);
      nodes.push(
        <em key={key} className="italic text-zinc-200">
          {renderInlineTokens(inner, `${key}-i`)}
        </em>
      );
    }

    lastIndex = tokenRegex.lastIndex;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }

  return nodes;
}

function isTableSeparatorLine(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed.includes('|')) return false;
  const cells = trimmed
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|');
  return cells.length >= 2 && cells.every((c) => /^\s*:?-{2,}:?\s*$/.test(c));
}

function splitTableRow(line: string): string[] {
  const trimmed = line.trim().replace(/^\|/, '').replace(/\|$/, '');
  return trimmed.split('|').map((cell) => cell.trim());
}

function isListLine(line: string): boolean {
  return /^\s*(?:[-*•]|\d+\.)\s+/.test(line);
}

function isHeadingLine(line: string): boolean {
  return /^\s*#{1,6}\s+/.test(line);
}

function isStandaloneBoldTitle(line: string): boolean {
  const trimmed = line.trim();
  return /^\*\*[^*\n]{3,120}\*\*:?$/.test(trimmed);
}

function isHrLine(line: string): boolean {
  return /^\s*(?:-{3,}|\*{3,}|_{3,})\s*$/.test(line);
}

function isBlockquoteLine(line: string): boolean {
  return /^\s*>\s?/.test(line);
}

export const FormattedMessage: React.FC<FormattedMessageProps> = ({
  content,
  className = '',
}) => {
  const normalized = content.replace(/\r\n/g, '\n').trim();
  if (!normalized) return null;

  const lines = normalized.split('\n');
  const blocks: React.ReactNode[] = [];
  let i = 0;
  let blockKey = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      i++;
      continue;
    }

    // 1. Fenced code block ```...```
    if (trimmed.startsWith('```')) {
      const lang = trimmed.slice(3).trim();
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i]);
        i++;
      }
      if (i < lines.length) i++; // skip closing ```
      const key = `code-${blockKey++}`;
      blocks.push(
        <div
          key={key}
          className="overflow-hidden rounded-2xl border border-zinc-800 bg-black"
        >
          {lang && (
            <div className="border-b border-zinc-800 bg-zinc-900/70 px-4 py-1.5 text-[11px] text-zinc-400">
              {lang}
            </div>
          )}
          <pre className="overflow-x-auto p-4 text-xs text-zinc-200 leading-relaxed">
            <code>{codeLines.join('\n')}</code>
          </pre>
        </div>
      );
      continue;
    }

    // 2. Markdown table (header line + separator line)
    if (
      line.includes('|') &&
      i + 1 < lines.length &&
      isTableSeparatorLine(lines[i + 1])
    ) {
      const headers = splitTableRow(line);
      i += 2; // skip header and separator
      const rows: string[][] = [];
      while (i < lines.length) {
        const rowLine = lines[i];
        if (!rowLine.trim() || !rowLine.includes('|')) break;
        if (isTableSeparatorLine(rowLine)) {
          i++;
          continue;
        }
        rows.push(splitTableRow(rowLine));
        i++;
      }

      const key = `tbl-${blockKey++}`;
      blocks.push(
        <div
          key={key}
          className="overflow-x-auto rounded-2xl border border-zinc-800 bg-black/80"
        >
          <table className="w-full min-w-[520px] border-collapse text-left text-xs">
            <thead className="border-b border-zinc-800 bg-zinc-900/80">
              <tr>
                {headers.map((h, hIdx) => (
                  <th
                    key={`${key}-th-${hIdx}`}
                    className="px-4 py-3 font-semibold text-white whitespace-nowrap"
                  >
                    {renderTextWithBreaks(h, `${key}-h-${hIdx}`)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/70">
              {rows.map((row, rIdx) => (
                <tr
                  key={`${key}-tr-${rIdx}`}
                  className="align-top transition-colors hover:bg-zinc-900/35"
                >
                  {headers.map((_, cIdx) => {
                    const cell = row[cIdx] ?? '';
                    const segments = cell
                      .split(/<br\s*\/?>/gi)
                      .map((s) => s.trim())
                      .filter(Boolean);
                    return (
                      <td
                        key={`${key}-td-${rIdx}-${cIdx}`}
                        className="px-4 py-3 text-zinc-200 leading-relaxed"
                      >
                        {segments.length <= 1 ? (
                          renderInlineTokens(segments[0] || '', `${key}-c-${rIdx}-${cIdx}`)
                        ) : (
                          <div className="space-y-1.5">
                            {segments.map((seg, sIdx) => (
                              <div key={`${key}-c-${rIdx}-${cIdx}-${sIdx}`}>
                                {renderInlineTokens(
                                  seg,
                                  `${key}-c-${rIdx}-${cIdx}-${sIdx}`
                                )}
                              </div>
                            ))}
                          </div>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
      continue;
    }

    // 3. Horizontal rule
    if (isHrLine(line)) {
      blocks.push(<hr key={`hr-${blockKey++}`} className="border-zinc-800/80" />);
      i++;
      continue;
    }

    // 4. Headings (#, ##, ###...)
    if (isHeadingLine(line)) {
      const m = /^\s*(#{1,6})\s+(.+)$/.exec(line);
      const level = m ? m[1].length : 3;
      const headingText = m ? m[2].trim() : trimmed;
      const key = `hd-${blockKey++}`;
      const sizeClass =
        level === 1
          ? 'text-base font-semibold text-white'
          : level === 2
            ? 'text-sm font-semibold text-white'
            : 'text-xs font-semibold text-white';
      blocks.push(
        <div key={key} className={`${sizeClass} pt-1`}>
          {renderInlineTokens(headingText, key)}
        </div>
      );
      i++;
      continue;
    }

    // 5. Standalone bold title line (e.g. **Possible causes...**)
    if (isStandaloneBoldTitle(line)) {
      const titleText = trimmed.replace(/^\*\*/, '').replace(/\*\*:?$/, '');
      const key = `bhd-${blockKey++}`;
      blocks.push(
        <div key={key} className="text-sm font-semibold text-white pt-1">
          {renderInlineTokens(titleText, key)}
        </div>
      );
      i++;
      continue;
    }

    // 6. Blockquote
    if (isBlockquoteLine(line)) {
      const quoteLines: string[] = [];
      while (i < lines.length && isBlockquoteLine(lines[i])) {
        quoteLines.push(lines[i].replace(/^\s*>\s?/, ''));
        i++;
      }
      const key = `bq-${blockKey++}`;
      blocks.push(
        <blockquote
          key={key}
          className="rounded-r-2xl border-l-2 border-zinc-600 bg-black/40 px-4 py-2.5 text-xs text-zinc-300 leading-relaxed space-y-1.5"
        >
          {quoteLines.map((ql, qIdx) => (
            <div key={`${key}-${qIdx}`}>
              {renderTextWithBreaks(ql, `${key}-${qIdx}`)}
            </div>
          ))}
        </blockquote>
      );
      continue;
    }

    // 7. Unordered or ordered lists
    if (isListLine(line)) {
      const isOrdered = /^\s*\d+\.\s+/.test(line);
      const items: Array<{ marker: string; text: string }> = [];
      while (i < lines.length && isListLine(lines[i])) {
        const cur = lines[i];
        const ordMatch = /^\s*(\d+\.)\s+(.+)$/.exec(cur);
        const unordMatch = /^\s*(?:[-*•])\s+(.+)$/.exec(cur);
        if (ordMatch) {
          items.push({ marker: ordMatch[1], text: ordMatch[2] });
        } else if (unordMatch) {
          items.push({ marker: '•', text: unordMatch[1] });
        }
        i++;
      }

      const key = `list-${blockKey++}`;
      blocks.push(
        <div
          key={key}
          className="rounded-2xl border border-zinc-800/70 bg-black/40 px-4 py-3 space-y-2"
        >
          {items.map((item, idx) => (
            <div
              key={`${key}-li-${idx}`}
              className="flex items-start gap-2.5 text-xs text-zinc-200 leading-relaxed"
            >
              <span
                className={`shrink-0 text-zinc-400 ${
                  isOrdered ? 'tabular-nums font-medium text-white' : ''
                }`}
              >
                {item.marker}
              </span>
              <div className="min-w-0 flex-1">
                {renderTextWithBreaks(item.text, `${key}-li-${idx}`)}
              </div>
            </div>
          ))}
        </div>
      );
      continue;
    }

    // 8. Normal paragraph (collect consecutive non-special lines)
    const paraLines: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() !== '' &&
      !lines[i].trim().startsWith('```') &&
      !(lines[i].includes('|') && i + 1 < lines.length && isTableSeparatorLine(lines[i + 1])) &&
      !isHrLine(lines[i]) &&
      !isHeadingLine(lines[i]) &&
      !isStandaloneBoldTitle(lines[i]) &&
      !isBlockquoteLine(lines[i]) &&
      !isListLine(lines[i])
    ) {
      paraLines.push(lines[i].trim());
      i++;
    }

    const key = `p-${blockKey++}`;
    blocks.push(
      <p key={key} className="text-xs text-zinc-200 leading-relaxed">
        {renderTextWithBreaks(paraLines.join(' '), key)}
      </p>
    );
  }

  return <div className={`space-y-3.5 ${className}`}>{blocks}</div>;
};
