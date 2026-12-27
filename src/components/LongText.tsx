import React, { useId, useLayoutEffect, useRef, useState } from 'react';
import { ChevronRight } from 'lucide-react';

type DescriptionBlock = { paragraph: string } | { points: string[] };

const PREVIEW_LINES = 5;

function CollapsibleLongText({ children, compact }: { children: React.ReactNode; compact: boolean }) {
  const contentRef = useRef<HTMLDivElement>(null);
  const contentId = useId();
  const [expanded, setExpanded] = useState(false);
  const [heights, setHeights] = useState<{ preview: number; full: number }>();

  useLayoutEffect(() => {
    const content: HTMLDivElement | null = contentRef.current;
    if (!content) return;

    const measure = () => {
      const range = document.createRange();
      const lines = Array.from(content.querySelectorAll('p, li > span')).flatMap(element => {
        range.selectNodeContents(element);
        return Array.from(range.getClientRects()).filter(rect => rect.width > 0);
      });
      const lastVisibleLine = lines[PREVIEW_LINES - 1];
      const bounds = content.getBoundingClientRect();
      // Scroll animations may be shrinking the card while it is measured
      const scale = bounds.height / content.offsetHeight || 1;
      setHeights(lines.length > PREVIEW_LINES
        ? { preview: Math.ceil((lastVisibleLine.bottom - bounds.top) / scale), full: content.offsetHeight }
        : undefined);
    };

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(content);
    return () => observer.disconnect();
  }, [children]);

  return (
    <div className="w-full min-w-0">
      <div
        id={contentId}
        className="overflow-hidden transition-[max-height] duration-500 ease-in-out motion-reduce:transition-none"
        style={heights ? { maxHeight: expanded ? heights.full : heights.preview } : undefined}
      >
        <div ref={contentRef} className="flow-root">{children}</div>
      </div>
      {heights && (
        <button
          type="button"
          aria-expanded={expanded}
          aria-controls={contentId}
          onClick={() => setExpanded(value => !value)}
          className={`mt-1.5 ${compact ? 'text-[13px]' : 'text-sm'} font-semibold text-brand-600 hover:underline dark:text-brand-400`}
        >
          {expanded ? 'See less' : 'See more'}
        </button>
      )}
    </div>
  );
}

function parseDescription(description: string): DescriptionBlock[] {
  const blocks: DescriptionBlock[] = [];
  let points: string[] | undefined;

  for (const line of description.split(/\r?\n/)) {
    const text = line.trim();
    const bullet = text.match(/^-\s+(.+)$/);
    if (bullet) {
      if (!points) {
        points = [];
        blocks.push({ points });
      }
      points.push(bullet[1]);
    } else {
      points = undefined;
      if (text) blocks.push({ paragraph: text });
    }
  }

  return blocks;
}

export function LongText({ texts, highlights, surface, plainBullets = false }: {
  texts: (string | undefined)[];
  highlights?: string[];
  surface: 'frontend' | 'cv';
  /** Website only: compact text with ordinary round bullets instead of arrow icons. */
  plainBullets?: boolean;
}) {
  const blocks = texts.flatMap(text => text ? parseDescription(text) : []);
  if (highlights?.length) blocks.push({ points: highlights });

  if (!blocks.length) return null;

  const content = (
    <div className={surface === 'cv' ? 'mt-0.5 space-y-0.5' : `space-y-2 ${plainBullets ? 'text-[13px]' : 'text-sm'} text-slate-600 dark:text-slate-300 leading-relaxed`}>
      {blocks.map((block, index) => {
        if ('paragraph' in block) return <p key={index}>{block.paragraph}</p>;

        if (surface === 'cv') {
          return (
            <ul key={index} className="list-disc list-outside ml-5 space-y-0.5 leading-[1.6] text-left">
              {block.points.map((point, pointIndex) => <li key={pointIndex}>{point}</li>)}
            </ul>
          );
        }

        if (plainBullets) {
          return (
            <ul key={index} className="list-disc pl-5 space-y-1.5">
              {block.points.map((point, pointIndex) => <li key={pointIndex}><span>{point}</span></li>)}
            </ul>
          );
        }

        return (
          <ul key={index} className="space-y-1.5">
            {block.points.map((point, pointIndex) => (
              <li key={pointIndex} className="flex items-start space-x-2 text-xs sm:text-[13px] text-slate-600 dark:text-slate-300 font-light">
                <ChevronRight aria-hidden="true" className="w-3.5 h-3.5 text-brand-600 dark:text-brand-400 shrink-0 mt-0.5" />
                <span>{point}</span>
              </li>
            ))}
          </ul>
        );
      })}
    </div>
  );

  return surface === 'cv' ? content : <CollapsibleLongText compact={plainBullets}>{content}</CollapsibleLongText>;
}
