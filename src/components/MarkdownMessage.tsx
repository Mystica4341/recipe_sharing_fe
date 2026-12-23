import { Fragment, type ReactNode } from 'react';

function renderInline(text: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  const tokenRegex = /(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = tokenRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    const key = `${match.index}-${token.length}`;
    if (token.startsWith('**') && token.endsWith('**')) {
      nodes.push(
        <strong key={key} className="font-semibold text-[#1C1917]">
          {token.slice(2, -2)}
        </strong>,
      );
    } else if (token.startsWith('*') && token.endsWith('*')) {
      nodes.push(
        <em key={key} className="italic">
          {token.slice(1, -1)}
        </em>,
      );
    } else if (token.startsWith('`') && token.endsWith('`')) {
      nodes.push(
        <code
          key={key}
          className="rounded bg-[#F2ECE1] px-1 py-0.5 font-mono text-[12px] text-[#7A271A]"
        >
          {token.slice(1, -1)}
        </code>,
      );
    }
    lastIndex = match.index + token.length;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }

  return nodes;
}

interface MarkdownMessageProps {
  content: string;
}

export function MarkdownMessage({ content }: MarkdownMessageProps) {
  const lines = content.replace(/\r\n/g, '\n').split('\n');
  const blocks: ReactNode[] = [];
  let idx = 0;

  while (idx < lines.length) {
    const line = lines[idx]?.trim() ?? '';

    if (!line) {
      idx += 1;
      continue;
    }

    // Headings (## or ###)
    const headingMatch = line.match(/^#{1,3}\s+(.+)$/);
    if (headingMatch?.[1]) {
      blocks.push(
        <p key={`h-${idx}`} className="font-semibold text-[#1C1917]">
          {renderInline(headingMatch[1])}
        </p>,
      );
      idx += 1;
      continue;
    }

    // Unordered list (-, *, •)
    if (/^[-*•]\s+/.test(line)) {
      const items: string[] = [];
      while (idx < lines.length) {
        const current = lines[idx]?.trim() ?? '';
        const match = current.match(/^[-*•]\s+(.+)$/);
        if (!match?.[1]) break;
        items.push(match[1]);
        idx += 1;
      }
      blocks.push(
        <ul key={`ul-${idx}`} className="list-disc space-y-1 pl-4">
          {items.map((item, itemIdx) => (
            <li key={itemIdx}>{renderInline(item)}</li>
          ))}
        </ul>,
      );
      continue;
    }

    // Ordered list (1. 2. ...)
    if (/^\d+\.\s+/.test(line)) {
      const items: string[] = [];
      while (idx < lines.length) {
        const current = lines[idx]?.trim() ?? '';
        const match = current.match(/^\d+\.\s+(.+)$/);
        if (!match?.[1]) break;
        items.push(match[1]);
        idx += 1;
      }
      blocks.push(
        <ol key={`ol-${idx}`} className="list-decimal space-y-1 pl-4">
          {items.map((item, itemIdx) => (
            <li key={itemIdx}>{renderInline(item)}</li>
          ))}
        </ol>,
      );
      continue;
    }

    // Regular paragraph (group consecutive plain lines)
    const paragraphLines: string[] = [];
    while (idx < lines.length) {
      const current = lines[idx]?.trim() ?? '';
      if (
        !current ||
        /^#{1,3}\s+/.test(current) ||
        /^[-*•]\s+/.test(current) ||
        /^\d+\.\s+/.test(current)
      ) {
        break;
      }
      paragraphLines.push(current);
      idx += 1;
    }

    blocks.push(
      <p key={`p-${idx}`} className="leading-relaxed">
        {paragraphLines.map((pLine, pIdx) => (
          <Fragment key={pIdx}>
            {pIdx > 0 && <br />}
            {renderInline(pLine)}
          </Fragment>
        ))}
      </p>,
    );
  }

  return <div className="space-y-1.5">{blocks}</div>;
}
