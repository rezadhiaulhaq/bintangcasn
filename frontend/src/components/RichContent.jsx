import React from 'react';

const MATH_SYMBOLS = {
  '\\times': '×',
  '\\div': '÷',
  '\\pm': '±',
  '\\mp': '∓',
  '\\cdot': '·',
  '\\leq': '≤',
  '\\le': '≤',
  '\\geq': '≥',
  '\\ge': '≥',
  '\\neq': '≠',
  '\\ne': '≠',
  '\\approx': '≈',
  '\\equiv': '≡',
  '\\infty': '∞',
  '\\pi': 'π',
  '\\alpha': 'α',
  '\\beta': 'β',
  '\\gamma': 'γ',
  '\\theta': 'θ',
  '\\Delta': 'Δ',
  '\\delta': 'δ',
  '\\sigma': 'σ',
  '\\sum': '∑',
  '\\prod': '∏',
  '\\int': '∫',
  '\\rightarrow': '→',
  '\\to': '→',
  '\\Rightarrow': '⇒',
  '\\leftarrow': '←',
  '\\leftrightarrow': '↔',
  '\\in': '∈',
  '\\subset': '⊂',
  '\\cup': '∪',
  '\\cap': '∩',
  '\\%': '%',
};

function readBracedGroup(str, startIdx) {
  if (str[startIdx] !== '{') return null;
  let depth = 0;
  for (let i = startIdx; i < str.length; i += 1) {
    if (str[i] === '{') depth += 1;
    else if (str[i] === '}') {
      depth -= 1;
      if (depth === 0) {
        return { content: str.slice(startIdx + 1, i), nextIdx: i + 1 };
      }
    }
  }
  return null;
}

function renderMathNodes(expr, keyPrefix = 'm') {
  const nodes = [];
  let i = 0;
  let buf = '';
  let k = 0;

  const flushBuf = () => {
    if (buf) {
      nodes.push(<span key={`${keyPrefix}-t-${k++}`}>{buf}</span>);
      buf = '';
    }
  };

  while (i < expr.length) {
    if (expr.startsWith('\\frac', i)) {
      const num = readBracedGroup(expr, i + 5);
      const den = num ? readBracedGroup(expr, num.nextIdx) : null;
      if (num && den) {
        flushBuf();
        nodes.push(
          <span
            key={`${keyPrefix}-f-${k++}`}
            className="inline-flex flex-col items-center align-middle mx-1 leading-tight text-[0.9em]"
          >
            <span className="border-b border-current px-1 pb-0.5">
              {renderMathNodes(num.content, `${keyPrefix}-fn-${k}`)}
            </span>
            <span className="px-1 pt-0.5">
              {renderMathNodes(den.content, `${keyPrefix}-fd-${k}`)}
            </span>
          </span>
        );
        i = den.nextIdx;
        continue;
      }
    }

    if (expr.startsWith('\\sqrt', i)) {
      const arg = readBracedGroup(expr, i + 5);
      if (arg) {
        flushBuf();
        nodes.push(
          <span key={`${keyPrefix}-sq-${k++}`} className="inline-flex items-baseline mx-0.5">
            <span className="mr-0.5">√</span>
            <span className="border-t border-current px-0.5">
              {renderMathNodes(arg.content, `${keyPrefix}-sqc-${k}`)}
            </span>
          </span>
        );
        i = arg.nextIdx;
        continue;
      }
    }

    if (expr[i] === '^' || expr[i] === '_') {
      const isSup = expr[i] === '^';
      const group = readBracedGroup(expr, i + 1);
      if (group) {
        flushBuf();
        const Tag = isSup ? 'sup' : 'sub';
        nodes.push(
          <Tag key={`${keyPrefix}-s-${k++}`} className="text-[0.75em] leading-none">
            {renderMathNodes(group.content, `${keyPrefix}-sc-${k}`)}
          </Tag>
        );
        i = group.nextIdx;
        continue;
      }
      if (i + 1 < expr.length) {
        flushBuf();
        const Tag = isSup ? 'sup' : 'sub';
        nodes.push(
          <Tag key={`${keyPrefix}-s-${k++}`} className="text-[0.75em] leading-none">
            {expr[i + 1]}
          </Tag>
        );
        i += 2;
        continue;
      }
    }

    if (expr[i] === '\\') {
      const matched = Object.keys(MATH_SYMBOLS)
        .sort((a, b) => b.length - a.length)
        .find((cmd) => expr.startsWith(cmd, i));
      if (matched) {
        buf += MATH_SYMBOLS[matched];
        i += matched.length;
        continue;
      }
    }

    buf += expr[i];
    i += 1;
  }

  flushBuf();
  return nodes;
}

function renderInline(text, keyPrefix = 'in') {
  if (!text) return null;
  const parts = [];
  const pattern = /(\$\$[^$]+\$\$|\$[^$\n]+\$|\*\*[^*\n]+\*\*|__[^_\n]+__|(?<!\*)\*[^*\n]+\*(?!\*)|`[^`\n]+`)/g;
  let lastIdx = 0;
  let match;
  let idx = 0;

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIdx) {
      parts.push(text.slice(lastIdx, match.index));
    }
    const token = match[0];
    if (token.startsWith('$$') && token.endsWith('$$')) {
      const inner = token.slice(2, -2).trim();
      parts.push(
        <span
          key={`${keyPrefix}-dm-${idx++}`}
          className="inline-block font-serif italic bg-slate-100/80 px-2 py-0.5 rounded mx-0.5 text-slate-900"
        >
          {renderMathNodes(inner, `${keyPrefix}-dmn-${idx}`)}
        </span>
      );
    } else if (token.startsWith('$') && token.endsWith('$')) {
      const inner = token.slice(1, -1).trim();
      parts.push(
        <span
          key={`${keyPrefix}-m-${idx++}`}
          className="font-serif italic text-slate-900 px-0.5"
        >
          {renderMathNodes(inner, `${keyPrefix}-mn-${idx}`)}
        </span>
      );
    } else if (token.startsWith('**') && token.endsWith('**')) {
      parts.push(<strong key={`${keyPrefix}-b-${idx++}`}>{renderInline(token.slice(2, -2), `${keyPrefix}-bi-${idx}`)}</strong>);
    } else if (token.startsWith('__') && token.endsWith('__')) {
      parts.push(<u key={`${keyPrefix}-u-${idx++}`}>{renderInline(token.slice(2, -2), `${keyPrefix}-ui-${idx}`)}</u>);
    } else if (token.startsWith('*') && token.endsWith('*')) {
      parts.push(<em key={`${keyPrefix}-i-${idx++}`}>{renderInline(token.slice(1, -1), `${keyPrefix}-ii-${idx}`)}</em>);
    } else if (token.startsWith('`') && token.endsWith('`')) {
      parts.push(
        <code key={`${keyPrefix}-c-${idx++}`} className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-800 font-mono text-[0.9em]">
          {token.slice(1, -1)}
        </code>
      );
    }
    lastIdx = match.index + token.length;
  }

  if (lastIdx < text.length) {
    parts.push(text.slice(lastIdx));
  }
  return parts;
}

const isTableRow = (line) => {
  const t = line.trim();
  return t.startsWith('|') && t.includes('|', 1);
};

const isTableSeparator = (line) => /^\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)+\|?$/.test(line.trim());

const splitTableRow = (line) => {
  const trimmed = line.trim().replace(/^\|/, '').replace(/\|$/, '');
  return trimmed.split('|').map((cell) => cell.trim());
};

export default function RichContent({ text, className = '', inline = false }) {
  if (text === null || text === undefined || text === '') return null;
  const raw = String(text);

  if (inline && !raw.includes('\n') && !isTableRow(raw)) {
    return <span className={className}>{renderInline(raw, 'opt')}</span>;
  }

  const lines = raw.split(/\r?\n/);
  const blocks = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    // Display math block $$...$$ spanning multiple lines or single line
    if (line.trim().startsWith('$$')) {
      if (line.trim().endsWith('$$') && line.trim().length > 4) {
        const inner = line.trim().slice(2, -2).trim();
        blocks.push(
          <div key={`b-${blocks.length}`} className="my-2 px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 font-serif italic text-center text-slate-900 overflow-x-auto">
            {renderMathNodes(inner, `dm-${blocks.length}`)}
          </div>
        );
        i += 1;
        continue;
      }
      const mathLines = [line.trim().slice(2)];
      let j = i + 1;
      let closed = false;
      while (j < lines.length) {
        if (lines[j].trim().endsWith('$$')) {
          mathLines.push(lines[j].trim().slice(0, -2));
          closed = true;
          break;
        }
        mathLines.push(lines[j]);
        j += 1;
      }
      if (closed) {
        blocks.push(
          <div key={`b-${blocks.length}`} className="my-2 px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 font-serif italic text-center text-slate-900 overflow-x-auto">
            {renderMathNodes(mathLines.join(' ').trim(), `dm-${blocks.length}`)}
          </div>
        );
        i = j + 1;
        continue;
      }
    }

    // Markdown table
    if (i + 1 < lines.length && isTableRow(line) && isTableSeparator(lines[i + 1])) {
      const headers = splitTableRow(line);
      const bodyRows = [];
      let j = i + 2;
      while (j < lines.length && isTableRow(lines[j])) {
        bodyRows.push(splitTableRow(lines[j]));
        j += 1;
      }
      blocks.push(
        <div key={`b-${blocks.length}`} className="my-2 overflow-x-auto rounded-lg border border-slate-200">
          <table className="w-full text-xs sm:text-sm text-left border-collapse">
            <thead className="bg-slate-100 text-slate-800">
              <tr>
                {headers.map((h, hIdx) => (
                  <th key={hIdx} className="px-3 py-2 border-b border-r last:border-r-0 border-slate-200 font-bold">
                    {renderInline(h, `th-${blocks.length}-${hIdx}`)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 bg-white">
              {bodyRows.map((row, rIdx) => (
                <tr key={rIdx}>
                  {headers.map((_, cIdx) => (
                    <td key={cIdx} className="px-3 py-2 border-r last:border-r-0 border-slate-200 text-slate-700">
                      {renderInline(row[cIdx] || '', `td-${blocks.length}-${rIdx}-${cIdx}`)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
      i = j;
      continue;
    }

    // Unordered list
    if (/^\s*[-*]\s+/.test(line)) {
      const items = [];
      let j = i;
      while (j < lines.length && /^\s*[-*]\s+/.test(lines[j])) {
        items.push(lines[j].replace(/^\s*[-*]\s+/, ''));
        j += 1;
      }
      blocks.push(
        <ul key={`b-${blocks.length}`} className="list-disc pl-5 my-1.5 space-y-1">
          {items.map((item, idx) => (
            <li key={idx}>{renderInline(item, `ul-${blocks.length}-${idx}`)}</li>
          ))}
        </ul>
      );
      i = j;
      continue;
    }

    // Ordered list
    if (/^\s*\d+\.\s+/.test(line)) {
      const items = [];
      let j = i;
      while (j < lines.length && /^\s*\d+\.\s+/.test(lines[j])) {
        items.push(lines[j].replace(/^\s*\d+\.\s+/, ''));
        j += 1;
      }
      blocks.push(
        <ol key={`b-${blocks.length}`} className="list-decimal pl-5 my-1.5 space-y-1">
          {items.map((item, idx) => (
            <li key={idx}>{renderInline(item, `ol-${blocks.length}-${idx}`)}</li>
          ))}
        </ol>
      );
      i = j;
      continue;
    }

    if (line.trim() === '') {
      blocks.push(<div key={`b-${blocks.length}`} className="h-2" />);
      i += 1;
      continue;
    }

    blocks.push(
      <div key={`b-${blocks.length}`}>
        {renderInline(line, `ln-${blocks.length}`)}
      </div>
    );
    i += 1;
  }

  return <div className={className}>{blocks}</div>;
}
