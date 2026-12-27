import React, { useRef, useState, useEffect } from 'react';
import { VolunteerDescriptions } from './VolunteerDescriptions';
import { LongText } from './LongText';
import { labelResult } from '../utils/educationResult';
import { formatSupervisors } from '../utils/supervisors';
import {
  X,
  Download,
  FileText,
  Loader2,
  ExternalLink,
  Github,
  Globe
} from 'lucide-react';
import { PortfolioData, DEFAULT_SECTIONS, DEFAULT_CV_TITLES, SectionConfig, Certification } from '../types';
import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';
import { replaceOklchInString, oklchToRgb } from '../utils/colorUtils';
import { sortExperienceByDateDesc, getProjectType, shortUrl, buildCertCvLayout } from '../utils/cvOrdering';

// ---------------------------------------------------------------------------
// PDF pagination helpers
// ---------------------------------------------------------------------------
const PAGE_H_MM = 297;
const TOP_MARGIN_MM = 18;     // top margin on every page
const BOTTOM_MARGIN_MM = 15;  // bottom margin on every page
const MAX_CV_PAGES = 2;       // the CV is tightened step by step until it fits in this many pages

// Gentle "fit" steps, tried in order. Step 0 leaves the CV exactly as designed; every next step
// only tightens a little more (spacing first, then line height, font size last) and the first
// step that fits in MAX_CV_PAGES is used.
interface FitTier {
  spacing: number;            // Tailwind spacing unit in rem (0.25 = default)
  lineHeight: number;         // 0 = leave as designed
  headTop: number;            // section heading margins (px)
  headBottom: number;
  fontShrink?: number;        // px taken off every CV font size
  fontMap?: Record<number, number>; // exact replacement sizes (px), used by the compact step
  headFont?: number;          // section heading font size (px)
  nameFont?: number;          // name font size (px)
  topMm?: number;             // page margins (mm); default 18 / 15 / 20
  bottomMm?: number;
  sideMm?: number;
  keepScale?: number;         // scales the keep-together rules (smaller text -> smaller blocks)
  onlyIfFits?: boolean;       // only used when it actually reaches MAX_CV_PAGES
}

const DEFAULT_SIDE_MM = 20;

// "Fit" steps, tried in order. Step 0 leaves the CV exactly as designed; every next step tightens a
// little more (gaps, then line height, then font size). The first step that reaches MAX_CV_PAGES wins.
const FIT_TIERS: FitTier[] = [
  { spacing: 0.25, lineHeight: 0,    headTop: 16, headBottom: 10 },                      // 0: original
  { spacing: 0.2,  lineHeight: 1.5,  headTop: 12, headBottom: 8 },                       // 1: tighter gaps
  { spacing: 0.17, lineHeight: 1.45, headTop: 10, headBottom: 7 },                       // 2: tighter gaps + lines
  { spacing: 0.15, lineHeight: 1.4,  headTop: 8,  headBottom: 6, fontShrink: 0.5 },      // 3: + font -0.5px
  { spacing: 0.13, lineHeight: 1.35, headTop: 7,  headBottom: 5, fontShrink: 1 },        // 4: + font -1px
  // 5: compact academic style (Times 9pt body ~ 12px, 8.5pt details ~ 11px, ~1.25 line height, 13mm margins),
  // like a dense two-page academic CV. Used whenever it saves pages compared with the lighter steps.
  {
    spacing: 0.09, lineHeight: 1.25, headTop: 9, headBottom: 5,
    fontMap: { 15: 13, 14.5: 12.5, 14: 12, 13.5: 12, 12.5: 11, 12: 11 },
    headFont: 14, nameFont: 24, topMm: 13, bottomMm: 13, sideMm: 13, keepScale: 0.7
  },
  // 6: densest step, same sizes as the reference CV (Times 9pt body) with its ~12mm margins
  {
    spacing: 0.06, lineHeight: 1.2, headTop: 7, headBottom: 4,
    fontMap: { 15: 13, 14.5: 12.5, 14: 12, 13.5: 12, 12.5: 11, 12: 11 },
    headFont: 13.5, nameFont: 23, topMm: 12, bottomMm: 12, sideMm: 12, keepScale: 0.7
  },
];

// The CV uses Times New Roman (a plain installed font) everywhere. The variable web font used by the rest of the
// site (Newsreader) is measured differently by the browser layout and by html2canvas, which squashes the spaces
// between words in the exported PDF. A normal font is laid out and drawn identically, so word gaps stay intact.
const CV_FONT_CSS = `
.cv-printable-document, .cv-printable-document * {
  font-family: "Times New Roman", Times, "Liberation Serif", "Nimbus Roman", serif;
  font-optical-sizing: none;
  font-kerning: none;
  letter-spacing: normal;
  word-spacing: normal;
}`;

const FIT_STYLE_ID = 'cv-fit-style';
const FONT_CLASS_SIZES = [15, 14.5, 14, 13.5, 12.5, 12];

function tierMargins(tier: number) {
  const t = FIT_TIERS[tier];
  return { topMm: t.topMm ?? TOP_MARGIN_MM, bottomMm: t.bottomMm ?? BOTTOM_MARGIN_MM, keep: t.keepScale ?? 1 };
}

function ensureFitStyles() {
  if (document.getElementById(FIT_STYLE_ID)) return;
  const css = FIT_TIERS.map((t, i) => {
    if (i === 0) return '';
    const fonts = FONT_CLASS_SIZES.map(sz => {
      const target = t.fontMap ? t.fontMap[sz] : t.fontShrink ? sz - t.fontShrink : 0;
      return target ? `.cv-fit-${i} [class~="text-[${sz}px]"] { font-size: ${target}px !important; }` : '';
    }).join('\n');
    const margins = (t.topMm || t.bottomMm || t.sideMm)
      ? `padding: ${t.topMm ?? TOP_MARGIN_MM}mm ${t.sideMm ?? DEFAULT_SIDE_MM}mm ${t.bottomMm ?? BOTTOM_MARGIN_MM}mm !important;`
      : '';
    return `
.cv-fit-${i} { --spacing: ${t.spacing}rem; ${t.lineHeight ? `line-height: ${t.lineHeight} !important;` : ''} ${margins} }
${t.lineHeight ? `.cv-fit-${i} [class*="leading-["] { line-height: ${t.lineHeight} !important; }` : ''}
.cv-fit-${i} .cv-section-heading { margin-top: ${t.headTop}px !important; margin-bottom: ${t.headBottom}px !important; ${t.headFont ? `font-size: ${t.headFont}px !important;` : ''} }
${t.nameFont ? `.cv-fit-${i} h1 { font-size: ${t.nameFont}px !important; }` : ''}
${fonts}`;
  }).join('\n');
  const style = document.createElement('style');
  style.id = FIT_STYLE_ID;
  style.textContent = css;
  document.head.appendChild(style);
}

function applyFitTier(el: HTMLElement, tier: number) {
  ensureFitStyles();
  FIT_TIERS.forEach((_, i) => el.classList.remove(`cv-fit-${i}`));
  if (tier > 0) el.classList.add(`cv-fit-${tier}`);
}

function clearFitTier(el: HTMLElement) {
  FIT_TIERS.forEach((_, i) => el.classList.remove(`cv-fit-${i}`));
  document.getElementById(FIT_STYLE_ID)?.remove();
}

interface CvLayout {
  contentEnd: number;                                   // bottom of the last piece of content
  lines: { top: number; bottom: number }[];             // merged text-line bands (a cut must never go through these)
  cuts: number[];                                       // every y position where a page may be cut
  blocks: { top: number; bottom: number; kind: 'heading' | 'item' | 'header' }[];
}

/** Measures the rendered CV (all values in CSS px, relative to the element top). */
function measureCvLayout(el: HTMLElement): CvLayout {
  const elTop = el.getBoundingClientRect().top;
  const raw: { top: number; bottom: number }[] = [];
  let contentEnd = 0;

  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  let node: Node | null;
  while ((node = walker.nextNode())) {
    if (!node.nodeValue || !node.nodeValue.trim()) continue;
    if (node.parentElement?.closest('[data-html2canvas-ignore]')) continue;
    range.selectNodeContents(node);
    for (const r of Array.from(range.getClientRects())) {
      if (r.width < 1 || r.height < 1) continue;
      const shrink = r.height * 0.2; // use the glyph core so neighbouring lines never overlap
      raw.push({ top: r.top - elTop + shrink, bottom: r.bottom - elTop - shrink });
      contentEnd = Math.max(contentEnd, r.bottom - elTop);
    }
  }
  el.querySelectorAll('img, svg').forEach(n => {
    const r = n.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) return;
    raw.push({ top: r.top - elTop, bottom: r.bottom - elTop });
    contentEnd = Math.max(contentEnd, r.bottom - elTop);
  });

  raw.sort((a, b) => a.top - b.top);
  const lines: { top: number; bottom: number }[] = [];
  for (const r of raw) {
    const last = lines[lines.length - 1];
    if (last && r.top < last.bottom) last.bottom = Math.max(last.bottom, r.bottom);
    else lines.push({ ...r });
  }

  const cuts: number[] = [];
  for (let i = 0; i < lines.length - 1; i++) {
    cuts.push((lines[i].bottom + lines[i + 1].top) / 2);
  }

  const blocks: CvLayout['blocks'] = [];
  el.querySelectorAll('.cv-section-heading, h3, .cv-item-block, .cv-header-block').forEach(n => {
    const r = (n as HTMLElement).getBoundingClientRect();
    if (r.height <= 0) return;
    const isHeading = n.classList.contains('cv-section-heading') || n.tagName === 'H3';
    const kind = isHeading ? 'heading' : n.classList.contains('cv-header-block') ? 'header' : 'item';
    blocks.push({ top: r.top - elTop, bottom: r.bottom - elTop, kind });
    // a section heading may also be pushed whole to the next page, including its top margin
    if (n.classList.contains('cv-section-heading')) cuts.push(r.top - elTop - 2);
  });

  cuts.sort((a, b) => a - b);
  return { contentEnd: contentEnd + 4, lines, cuts, blocks };
}

/** Picks the lowest-waste place to cut: as close to `target` as possible without splitting a line or orphaning a heading. */
function pickCut(m: CvLayout, target: number, minY: number, pxPerMm: number, strict: boolean, keep = 1): number | null {
  const KEEP_TOGETHER = 20 * keep * pxPerMm; // items up to ~3 lines stay on one page
  const EDGE = 11 * keep * pxPerMm;          // longer items keep at least ~2 lines on each page
  const HEAD_KEEP = 12 * keep * pxPerMm;     // a heading keeps at least ~2 lines of content under it

  for (let i = m.cuts.length - 1; i >= 0; i--) {
    const y = m.cuts[i];
    if (y > target || y <= minY) continue;
    if (m.lines.some(l => y > l.top && y < l.bottom)) continue; // never through text
    if (strict) {
      const bad = m.blocks.some(b => {
        const h = b.bottom - b.top;
        if (b.kind === 'heading') return y > b.top - 1 && y < b.bottom + HEAD_KEEP;
        if (b.kind === 'header' || h <= KEEP_TOGETHER) return y > b.top && y < b.bottom;
        return (y > b.top && y < b.top + EDGE) || (y > b.bottom - EDGE && y < b.bottom);
      });
      if (bad) continue;
    }
    return y;
  }
  return null;
}

function paginateCv(m: CvLayout, pxPerMm: number, totalHeight: number, topMm: number, bottomMm: number, keep = 1) {
  const slices: { startY: number; endY: number; isFirstPage: boolean }[] = [];
  let cur = 0;
  for (let page = 0; page < 30; page++) {
    const isFirst = page === 0;
    // Page 1 already contains its top padding; later pages get it added when drawn.
    const capacity = (isFirst ? PAGE_H_MM - bottomMm : PAGE_H_MM - topMm - bottomMm) * pxPerMm;
    const target = cur + capacity;
    if (m.contentEnd <= target) {
      slices.push({ startY: cur, endY: Math.min(totalHeight, m.contentEnd), isFirstPage: isFirst });
      return slices;
    }
    const minY = cur + 40 * pxPerMm;
    const cut = pickCut(m, target, minY, pxPerMm, true, keep) ?? pickCut(m, target, minY, pxPerMm, false, keep) ?? target;
    slices.push({ startY: cur, endY: cut, isFirstPage: isFirst });
    cur = cut;
  }
  return slices;
}

/**
 * Generates and downloads a pristine, professional PDF directly using jsPDF + html2canvas.
 * Guarantees:
 * 1. Zero browser headers, footers, timestamps, or file paths (unlike window.print()).
 * 2. 18mm top / 15mm bottom margins on every page, with pages filled right down to the bottom margin.
 * 3. Exact vertical alignment of section headings between two border lines.
 * 4. Interactive clickable PDF links for DOIs, emails, profiles, and urls.
 * 5. Lossless PNG slicing for crisp typography and authentic color fidelity.
 */
export async function generateCvPdfFromElement(
  element: HTMLElement,
  cleanDocTitle: string,
  onProgress?: (inProgress: boolean) => void
): Promise<void> {
  if (!element) return;
  onProgress?.(true);

  const prevShadow = element.style.boxShadow;
  const prevBorder = element.style.border;
  const prevRadius = element.style.borderRadius;
  const prevWidth = element.style.width;
  const prevMaxWidth = element.style.maxWidth;
  const prevPadding = element.style.padding;

  // Standardize to exact A4 dimensions during render so scaling is 1:1 with real 11pt/12pt fonts
  element.style.boxShadow = 'none';
  element.style.border = 'none';
  element.style.borderRadius = '0';
  element.style.width = '794px';
  element.style.maxWidth = '794px';
  element.style.padding = '18mm 20mm';

  try {
    // Ensure all web/system fonts are fully loaded before capturing to preserve spaces
    if ((document as any).fonts && (document as any).fonts.ready) {
      await (document as any).fonts.ready;
    }

    // Fit the CV into as few pages as possible (target: MAX_CV_PAGES) with the lightest tightening:
    // step 0 is the original look; later steps tighten gaps, then line height, then font size a little.
    // The first step that reaches the target wins; if the target can't be reached, the lightest step
    // that gives the fewest pages is used (so text is never squeezed without gaining a page).
    // The tightest step (onlyIfFits) is used only if it really reaches the target.
    const pxPerMmCss = element.getBoundingClientRect().width / 210;
    let best: { tier: number; layout: CvLayout; slices: ReturnType<typeof paginateCv> } | null = null;
    const pagesPerStep: number[] = [];
    for (let t = 0; t < FIT_TIERS.length; t++) {
      applyFitTier(element, t);
      const layout = measureCvLayout(element);
      const mg = tierMargins(t);
      const slices = paginateCv(layout, pxPerMmCss, element.getBoundingClientRect().height, mg.topMm, mg.bottomMm, mg.keep);
      pagesPerStep.push(slices.length);
      if (FIT_TIERS[t].onlyIfFits && slices.length > MAX_CV_PAGES) continue;
      if (!best || slices.length < best.slices.length) best = { tier: t, layout, slices };
      if (slices.length <= MAX_CV_PAGES) break;
    }
    const chosenTier = best!.tier;
    const cssSlices = best!.slices;
    applyFitTier(element, chosenTier);
    console.info(`[CV PDF] pages per fit step: [${pagesPerStep.join(', ')}] -> using step ${chosenTier} (${cssSlices.length} page(s))`);

    // Collect all interactive links and their client rects before rasterization
    const linkNodes = Array.from(element.querySelectorAll('a[href]')) as HTMLAnchorElement[];
    const preCaptureElemRect = element.getBoundingClientRect();
    const rawLinks = linkNodes.map(node => {
      const rect = node.getBoundingClientRect();
      return {
        href: node.href,
        relLeft: (rect.left - preCaptureElemRect.left) / preCaptureElemRect.width,
        relTop: (rect.top - preCaptureElemRect.top) / preCaptureElemRect.height,
        relWidth: rect.width / preCaptureElemRect.width,
        relHeight: rect.height / preCaptureElemRect.height
      };
    });

    const renderPromise = (html2canvas as any)(element, {
      scale: 2,
      useCORS: true,
      allowTaint: true,
      logging: false,
      backgroundColor: '#ffffff',
      imageTimeout: 5000,
      ignoreElements: (el: Element) => {
        if (el.id === 'main-sections-container' || el.tagName === 'HEADER' || el.tagName === 'FOOTER' || el.tagName === 'MAIN') {
          return true;
        }
        if (el.hasAttribute && el.hasAttribute('data-html2canvas-ignore')) {
          return true;
        }
        return false;
      },
      onclone: (clonedDoc: Document, clonedEl: HTMLElement) => {
        // 1. Sanitize all <style> tags in cloned document
        clonedDoc.querySelectorAll('style').forEach(style => {
          if (style.textContent && style.textContent.includes('oklch')) {
            style.textContent = replaceOklchInString(style.textContent);
          }
        });

        // 2. Convert <link rel="stylesheet"> with oklch into sanitized inline <style> tags
        const links = Array.from(clonedDoc.querySelectorAll('link[rel="stylesheet"]'));
        for (const link of links) {
          try {
            const href = (link as HTMLLinkElement).href;
            const sheet = Array.from(document.styleSheets).find(s => s.href === href);
            if (sheet) {
              try {
                const rules = Array.from(sheet.cssRules).map(r => r.cssText).join('\n');
                if (rules && rules.includes('oklch')) {
                  const style = clonedDoc.createElement('style');
                  style.textContent = replaceOklchInString(rules);
                  link.parentNode?.replaceChild(style, link);
                }
              } catch {
                // Cross-origin stylesheet security barrier, keep link
              }
            }
          } catch { }
        }

        // 3. Set clean base styles on cloned document
        if (clonedDoc.body) {
          clonedDoc.body.style.backgroundColor = '#ffffff';
          clonedDoc.body.style.color = '#000000';
        }
        if (clonedEl) {
          clonedEl.style.backgroundColor = '#ffffff';
          clonedEl.style.color = '#000000';
        }

        // 4. Sanitize all elements: inline styles and computed color properties
        const colorProps = [
          'color',
          'backgroundColor',
          'borderColor',
          'borderTopColor',
          'borderBottomColor',
          'borderLeftColor',
          'borderRightColor',
          'textDecorationColor',
          'outlineColor',
          'fill',
          'stroke'
        ];

        clonedDoc.querySelectorAll('*').forEach((el: Element) => {
          const htmlEl = el as HTMLElement;
          if (htmlEl.style) {
            for (let i = 0; i < htmlEl.style.length; i++) {
              const prop = htmlEl.style[i];
              const val = htmlEl.style.getPropertyValue(prop);
              if (val && val.includes('oklch')) {
                htmlEl.style.setProperty(prop, replaceOklchInString(val));
              }
            }
          }

          try {
            const computed = window.getComputedStyle(htmlEl);
            for (const prop of colorProps) {
              const val = (computed as any)[prop];
              if (val && typeof val === 'string' && val.includes('oklch')) {
                (htmlEl.style as any)[prop] = oklchToRgb(val);
              }
            }
          } catch { }
        });

        // 5. Fix html2canvas FontMetrics baseline calculation bug caused by Tailwind preflight (img { display: block })
        // When img is display: block, html2canvas's temporary measurement img breaks to a new line,
        // inflating the font baseline by ~6-8px and causing text in bordered containers to crash into bottom borders.
        const imgFixStyle = clonedDoc.createElement('style');
        imgFixStyle.textContent = `
          img {
            display: inline-block !important;
          }
        `;
        clonedDoc.head.appendChild(imgFixStyle);

        // 6. Enforce precise vertical centering for all section headings in cloned document
        clonedDoc.querySelectorAll('.cv-section-heading').forEach((heading: Element) => {
          const el = heading as HTMLElement;
          el.style.display = 'block';
          el.style.borderTop = '1px solid #000000';
          el.style.borderBottom = '1px solid #000000';
          el.style.borderLeft = 'none';
          el.style.borderRight = 'none';
          el.style.paddingTop = '2.5px';
          el.style.paddingBottom = '3.5px';
          el.style.marginTop = '16px';
          el.style.marginBottom = '10px';
          el.style.fontFamily = '"Times New Roman", Times, Georgia, serif';
          el.style.fontSize = '15px';
          el.style.fontWeight = '700';
          el.style.lineHeight = '1';
          el.style.letterSpacing = '0px';
          el.style.color = '#000000';
          el.style.boxSizing = 'border-box';
          el.style.textAlign = 'left';
        });
      }
    });

    const timeoutPromise = new Promise((_, reject) =>
      setTimeout(() => reject(new Error('PDF generation timed out waiting for external resources')), 15000)
    );

    const canvas = await Promise.race([renderPromise, timeoutPromise]) as HTMLCanvasElement;

    const pdf = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4'
    });

    const canvasWidth = canvas.width;
    const canvasHeight = canvas.height;

    // Exact pixel per millimeter ratio for A4 width (210mm)
    const pxPerMm = canvasWidth / 210;
    const pxToMm = 210 / canvasWidth;
    const fullPageCanvasHeight = Math.round(297 * pxPerMm);
    const topPadSubsequentPx = Math.round(tierMargins(chosenTier).topMm * pxPerMm);

    // Map links into absolute canvas pixel coordinates
    const elementRect = element.getBoundingClientRect();
    const scaleY = canvasHeight / elementRect.height;
    const mappedLinks = rawLinks.map(l => ({
      href: l.href,
      topPx: l.relTop * canvasHeight,
      bottomPx: (l.relTop + l.relHeight) * canvasHeight,
      leftPx: l.relLeft * canvasWidth,
      widthPx: l.relWidth * canvasWidth,
      heightPx: l.relHeight * canvasHeight
    }));

    // Page slices were computed on the live layout (CSS px); convert them to canvas px.
    // Cuts only fall between text lines, so pages are filled down to the bottom margin.
    const pageSlices = cssSlices.map(sl => ({
      startY: Math.round(sl.startY * scaleY),
      endY: Math.round(sl.endY * scaleY),
      isFirstPage: sl.isFirstPage
    }));

    // Render each slice onto a full A4 canvas and add to PDF (using lossless PNG for exact colors)
    for (let i = 0; i < pageSlices.length; i++) {
      const { startY, endY, isFirstPage } = pageSlices[i];
      const sliceHeight = endY - startY;

      const pageCanvas = document.createElement('canvas');
      pageCanvas.width = canvasWidth;
      pageCanvas.height = fullPageCanvasHeight;

      const ctx = pageCanvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, pageCanvas.width, pageCanvas.height);

        // Page 1 has top padding baked in; subsequent pages get topPadSubsequentPx 
        const destY = isFirstPage ? 0 : topPadSubsequentPx;

        ctx.drawImage(
          canvas,
          0,
          startY,
          canvasWidth,
          sliceHeight,
          0,
          destY,
          canvasWidth,
          sliceHeight
        );
      }

      const pageImgData = pageCanvas.toDataURL('image/png');

      if (i > 0) {
        pdf.addPage();
      }

      pdf.addImage(pageImgData, 'PNG', 0, 0, 210, 297, undefined, 'FAST');

      // Add real interactive clickable PDF hyperlinks for every link falling on this page slice
      const destY = isFirstPage ? 0 : topPadSubsequentPx;
      for (const link of mappedLinks) {
        if (link.topPx >= startY && link.topPx < endY) {
          const yInSlicePx = (link.topPx - startY) + destY;
          const xMm = link.leftPx * pxToMm;
          const yMm = yInSlicePx * pxToMm;
          const wMm = link.widthPx * pxToMm;
          const hMm = link.heightPx * pxToMm;

          pdf.setPage(i + 1);
          pdf.link(xMm, yMm, wMm, hMm, { url: link.href });
        }
      }
    }

    pdf.save(`${cleanDocTitle}.pdf`);
  } catch (err: any) {
    console.error('Direct PDF download error:', err);
    alert('Could not download PDF automatically: ' + (err.message || 'Unknown error') + '. Please try again.');
  } finally {
    element.style.boxShadow = prevShadow;
    element.style.border = prevBorder;
    element.style.borderRadius = prevRadius;
    element.style.width = prevWidth;
    element.style.maxWidth = prevMaxWidth;
    element.style.padding = prevPadding;
    clearFitTier(element);
    onProgress?.(false);
  }
}

/**
 * Printable Academic CV Document Content.
 * Reusable between modal preview and off-screen PDF export.
 */
export const CvDocumentContent: React.FC<{ data: PortfolioData }> = ({ data }) => {
  const { profile } = data;
  const sections = data.sections || DEFAULT_SECTIONS;
  const cvSections = sections.filter(s => s.showInCv !== false);

  // Helper to highlight candidate name in author list (e.g. Babar, Mozaddid)
  const renderFormattedAuthors = (authors: string) => {
    if (!authors) return null;
    const nameParts = profile.name.split(' ');
    const lastName = nameParts[nameParts.length - 1]; // e.g. Babar
    const regex = new RegExp(`(${lastName}|M\\.?\\s*U\\.?\\s*H\\.?\\s*Babar|MUH Babar|Babar,?\\s*M\\.?|${profile.name})`, 'gi');

    const parts = authors.split(regex);
    return (
      <span>
        {parts.map((part, i) => {
          if (regex.test(part)) {
            return (
              <span key={i} className="font-bold underline decoration-[#94a3b8] text-[#0f172a]">
                {part}
              </span>
            );
          }
          return <span key={i}>{part}</span>;
        })}
      </span>
    );
  };

  // Small clickable icons for item links (projects, certifications), optionally followed by the short address for printed copies
  const renderCvIconLinks = (
    entries: ({ label: string; href: string; Icon: typeof Github } | null | undefined | false | '')[],
    printUrls = false
  ) => {
    const links = entries.filter(Boolean) as { label: string; href: string; Icon: typeof Github }[];
    if (links.length === 0) return null;
    return (
      <span className="font-normal ml-2">
        {links.map(({ label, href, Icon }) => (
          // Explicit stroke color so the icon keeps its color in the html2canvas PDF capture
          <a
            key={label}
            href={href}
            target="_blank"
            rel="noreferrer"
            title={label}
            aria-label={label}
            className="inline-block whitespace-nowrap mr-1.5 text-[12.5px] text-[#1e40af] hover:opacity-70"
          >
            <Icon color="#1e40af" strokeWidth={2} className="inline-block w-[14px] h-[14px] align-[-2px]" />
            {printUrls && <span className="ml-0.5">{shortUrl(href)}</span>}
          </a>
        ))}
      </span>
    );
  };

  // One certification line: result first when set ("Honorable Mention — ICPC …, ICPC"), then ID, verify link and date
  const renderCertCvLine = (c: Certification) => {
    const showResult = !!c.result?.trim() && c.resultShowInCv !== false;
    return (
      <div key={c.id} className="cv-item-block flex justify-between items-baseline">
        <span>
          {showResult
            ? <><strong className="text-black">{c.result}</strong> — {c.title}, {c.issuer}</>
            : <><strong className="text-black">{c.title}</strong> — {c.issuer}</>}
          {c.credentialId && c.credentialIdShowInCv && (
            <span className="text-[12.5px] text-[#475569]"> · ID: {c.credentialId}</span>
          )}
          {/* Verify link appears in the CV unless switched off in Admin → Certifications */}
          {renderCvIconLinks([
            c.credentialUrl && c.credentialUrlShowInCv !== false ? { label: 'Verify credential', href: c.credentialUrl, Icon: ExternalLink } : null
          ], !!c.cvPrintLinkUrl)}
        </span>
        <span className="text-[13.5px] ml-4 shrink-0 whitespace-nowrap">{c.date}</span>
      </div>
    );
  };

  // Helper to render section headings perfectly centered vertically between two horizontal lines
  const renderSectionHeading = (title: string) => (
    <h2
      className="cv-section-heading font-bold text-black tracking-normal text-left"
      style={{
        display: 'block',
        borderTop: '1px solid #000000',
        borderBottom: '1px solid #000000',
        borderLeft: 'none',
        borderRight: 'none',
        paddingTop: '2.5px',
        paddingBottom: '3.5px',
        marginTop: '16px',
        marginBottom: '10px',
        fontFamily: '"Times New Roman", Times, Georgia, serif',
        fontSize: '15px',
        fontWeight: 700,
        lineHeight: 1,
        letterSpacing: '0px',
        color: '#000000',
        boxSizing: 'border-box',
        textAlign: 'left'
      }}
    >
      {title}
    </h2>
  );

  // Helper to resolve dynamic section title for CV
  const getSectionCvHeading = (sec: SectionConfig, fallbackKey: string): string => {
    if (sec.cvTitle && sec.cvTitle.trim()) {
      return sec.cvTitle.trim();
    }
    return DEFAULT_CV_TITLES[fallbackKey] || sec.title || fallbackKey;
  };

  // Calculate research impact metrics from active publications
  // Most cited first within each group (journal, conference, other); ties go to the newer paper
  const allCvPubs = (data.publications || [])
    .filter(p => p.showInCv !== false)
    .sort((a, b) => ((b.citations || 0) - (a.citations || 0)) || ((b.year || 0) - (a.year || 0)));
  const journalPubs = allCvPubs.filter(p => p.category === 'Journal');
  const conferencePubs = allCvPubs.filter(p => p.category === 'Conference');
  const preprintPubs = allCvPubs.filter(p => p.category !== 'Journal' && p.category !== 'Conference');

  // Structure links in two columns, and address in the last row
  const contactLinks: { label: string; value: React.ReactNode }[] = [];
  const seenTypes = new Set<string>();

  // 1. Dynamic Contact Channels
  const contactFields = profile.contactFields || [];

  const emailField = contactFields.find(c =>
    c.title.toLowerCase().trim() === 'email' ||
    (c.value && c.value.toLowerCase() === (profile.email || '').toLowerCase())
  );
  if (emailField) {
    if (emailField.showInCv !== false && emailField.value) {
      contactLinks.push({
        label: 'Email',
        value: <a href={`mailto:${emailField.value}`} className="text-[#1e40af] hover:underline">{emailField.value}</a>
      });
    }
    seenTypes.add('email');
  } else if (profile.email) {
    contactLinks.push({
      label: 'Email',
      value: <a href={`mailto:${profile.email}`} className="text-[#1e40af] hover:underline">{profile.email}</a>
    });
    seenTypes.add('email');
  }

  const phoneField = contactFields.find(c =>
    c.title.toLowerCase().includes('phone') ||
    c.title.toLowerCase().includes('mobile') ||
    (c.value && c.value === profile.phone)
  );
  if (phoneField) {
    if (phoneField.showInCv !== false && phoneField.value) {
      contactLinks.push({
        label: 'Phone',
        value: <span>{phoneField.value}</span>
      });
    }
    seenTypes.add('phone');
  } else if (profile.phone) {
    contactLinks.push({
      label: 'Phone',
      value: <span>{profile.phone}</span>
    });
    seenTypes.add('phone');
  }

  // 2. Academic Profiles & Social Handles: shown as short clickable names in one row
  const profileLinks: { label: string; href: string }[] = [];
  const profileLabel = (platform: string) => {
    const pLower = platform.toLowerCase().trim();
    if (pLower.includes('website') || pLower.includes('profile link') || pLower.includes('portfolio')) return 'Portfolio';
    if (pLower.includes('scholar')) return 'Google Scholar';
    if (pLower.includes('orcid')) return 'ORCID';
    if (pLower.includes('linkedin')) return 'LinkedIn';
    if (pLower.includes('github')) return 'GitHub';
    if (pLower.includes('researchgate')) return 'ResearchGate';
    return platform.trim();
  };
  const addProfileLink = (label: string, url: string) => {
    const href = label === 'ORCID' && !url.startsWith('http') ? `https://orcid.org/${url}` : url;
    if (!profileLinks.some(l => l.label === label)) profileLinks.push({ label, href });
  };

  if (profile.socialLinks && profile.socialLinks.length > 0) {
    profile.socialLinks.forEach(item => {
      if (!item.url || !item.url.trim() || item.showInCv === false) {
        return;
      }
      addProfileLink(profileLabel(item.platform), item.url.trim());
    });
  }

  // 3. Fallback contact accounts (only for platforms with no entry in Social Handles,
  // so an entry switched off for the CV stays hidden)
  const listedPlatforms = (profile.socialLinks || []).map(item => item.platform.toLowerCase());
  const isListed = (key: string) => listedPlatforms.some(p => p.includes(key));
  if (profile.social) {
    if (profile.social.linkedin && !isListed('linkedin')) addProfileLink('LinkedIn', profile.social.linkedin);
    if (profile.social.github && !isListed('github')) addProfileLink('GitHub', profile.social.github);
    if (profile.social.scholar && !isListed('scholar')) addProfileLink('Google Scholar', profile.social.scholar);
    if (profile.social.orcid && !isListed('orcid')) addProfileLink('ORCID', profile.social.orcid);
  }

  // 4. Custom Contact Channels
  contactFields
    .filter(c => {
      if (c.showInCv === false || !c.value) return false;
      const t = c.title.toLowerCase();
      if (t.includes('location') || t.includes('address')) return false;
      if (seenTypes.has('email') && (t === 'email' || (c.value && c.value.toLowerCase() === (profile.email || '').toLowerCase()))) return false;
      if (seenTypes.has('phone') && (t.includes('phone') || t.includes('mobile') || (c.value && c.value === profile.phone))) return false;
      return true;
    })
    .forEach(c => {
      contactLinks.push({
        label: c.title,
        value: <span>{c.value}</span>
      });
    });

  // 5. Address Extraction
  const locationField = contactFields.find(c =>
    c.title.toLowerCase().includes('location') ||
    c.title.toLowerCase().includes('address')
  );

  let addressText: string | null = null;
  if (locationField) {
    if (locationField.showInCv !== false && locationField.value) {
      addressText = locationField.value;
    }
  } else if (profile.location) {
    addressText = profile.location;
  }

  return (
    <>
      <style>{CV_FONT_CSS}</style>
      {/* Header: Left-aligned academic layout */}
      <div className="cv-header-block mb-4 text-left">
        <h1 className="text-2xl sm:text-[28px] font-bold font-serif text-black tracking-normal text-left">
          {profile.name}
        </h1>

        {/* Academic Target / Subtitle (Customizable via Hero CV Title in Admin) */}
        {(() => {
          const heroSec = sections.find(s => s.id === 'hero');
          const heroCvSubtitle = heroSec?.cvTitle?.trim();
          const subtitle = heroCvSubtitle || profile.headline || profile.title;
          return subtitle ? (
            <p className="text-[15px] font-serif font-bold text-black mt-1 text-left">
              {subtitle}
            </p>
          ) : null;
        })()}
        {(profile.department || profile.affiliation) && (
          <p className="text-[14px] font-serif text-black mt-0.5 text-left">
            {profile.department ? `${profile.department}, ` : ''}{profile.affiliation}
          </p>
        )}

        {/* Contact Links in Two Columns per row, Address in the Last Row */}
        <div className="mt-3 pt-2 text-[13.5px] font-serif text-black border-t border-[#cbd5e1] text-left">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-1.5 text-left">
            {contactLinks.map((item, idx) => (
              <div key={idx} className="flex items-baseline gap-1.5 min-w-0">
                <span className="font-bold text-black whitespace-nowrap">{item.label}:</span>
                <span className="text-black break-words">{item.value}</span>
              </div>
            ))}
          </div>
          {profileLinks.length > 0 && (
            <div className="mt-1.5 flex flex-wrap items-baseline text-left">
              {profileLinks.map((link, idx) => (
                <React.Fragment key={link.label}>
                  {idx > 0 && <span className="mx-2 text-[#64748b]">•</span>}
                  <a href={link.href} target="_blank" rel="noreferrer" className="text-[#1e40af] hover:underline whitespace-nowrap">{link.label}</a>
                </React.Fragment>
              ))}
            </div>
          )}
          {addressText && (
            <div className="mt-1.5 pt-1.5 border-t border-[#e2e8f0] text-left flex items-baseline gap-1.5">
              <span className="font-bold text-black whitespace-nowrap">Address:</span>
              <span className="text-black break-words">{addressText}</span>
            </div>
          )}
        </div>
      </div>

      {/* Dynamic Sections Container in Configured Order */}
      <div className="space-y-4">
        {cvSections.map(sec => {
          switch (sec.id) {

            // 1. RESEARCH PROFILE / INTERESTS
            case 'about': {
              return (
                <div key={sec.id} className="cv-section-block">
                  {renderSectionHeading(getSectionCvHeading(sec, 'about'))}
                  <div className="cv-item-block font-serif text-[14px] text-black leading-[1.6] space-y-2 text-left">
                    {profile.aboutText && profile.aboutText.length > 0 ? (
                      profile.aboutText.map((p, idx) => <p key={idx}>{p}</p>)
                    ) : (
                      <p>{profile.bio}</p>
                    )}
                  </div>
                </div>
              );
            }

            // 2. PUBLICATIONS
            case 'publications': {
              if (allCvPubs.length === 0) return null;
              return (
                <div key={sec.id} className="cv-section-block">
                  {renderSectionHeading(getSectionCvHeading(sec, 'publications'))}

                  {/* Refereed Journal Articles */}
                  {journalPubs.length > 0 && (
                    <div className="mb-3.5">
                      <h3 className="font-serif font-bold text-[14px] text-black mb-1.5">
                        Journal articles:
                      </h3>
                      <div className="space-y-3 font-serif text-[13.5px] text-black leading-[1.55] tracking-normal text-left">
                        {journalPubs.map((pub, idx) => (
                          <div key={pub.id} className="cv-item-block flex gap-2">
                            <span className="font-semibold text-black select-none flex-shrink-0">
                              {idx + 1}.
                            </span>
                            <div>
                              {renderFormattedAuthors(pub.authors)} ({pub.year}). {pub.title}. <span className="italic">{pub.venue}</span>.{' '}
                              {pub.doi && (
                                <a href={`https://doi.org/${pub.doi.replace(/^https?:\/\/doi\.org\//, '')}`} target="_blank" rel="noreferrer" className="text-[#1e40af] hover:underline">
                                  DOI: {pub.doi}
                                </a>
                              )}
                              {pub.citations !== undefined && pub.citations > 0 && (
                                <span className="ml-1 text-[12px] font-medium text-[#065f46]">
                                  [{pub.citations} Citations]
                                </span>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Peer-Reviewed Conference Proceedings */}
                  {conferencePubs.length > 0 && (
                    <div className="mb-3.5">
                      <h3 className="font-serif font-bold text-[14px] text-black mb-1.5">
                        Conference proceedings:
                      </h3>
                      <div className="space-y-3 font-serif text-[13.5px] text-black leading-[1.55] tracking-normal text-left">
                        {conferencePubs.map((pub, idx) => (
                          <div key={pub.id} className="cv-item-block flex gap-2">
                            <span className="font-semibold text-black select-none flex-shrink-0">
                              {idx + 1}.
                            </span>
                            <div>
                              {renderFormattedAuthors(pub.authors)} ({pub.year}). {pub.title}. <span className="italic">{pub.venue}</span>.{' '}
                              {pub.doi && (
                                <a href={`https://doi.org/${pub.doi.replace(/^https?:\/\/doi\.org\//, '')}`} target="_blank" rel="noreferrer" className="text-[#1e40af] hover:underline">
                                  DOI: {pub.doi}
                                </a>
                              )}
                              {pub.citations !== undefined && pub.citations > 0 && (
                                <span className="ml-1 text-[12px] font-medium text-[#065f46]">
                                  [{pub.citations} Citations]
                                </span>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Preprints / Manuscripts Under Review */}
                  {preprintPubs.length > 0 && (
                    <div className="mb-3.5">
                      <h3 className="font-serif font-bold text-[14px] text-black mb-1.5">
                        Manuscripts under review & preprints:
                      </h3>
                      <div className="space-y-3 font-serif text-[13.5px] text-black leading-[1.55] tracking-normal text-left">
                        {preprintPubs.map((pub, idx) => (
                          <div key={pub.id} className="cv-item-block flex gap-2">
                            <span className="font-semibold text-black select-none flex-shrink-0">
                              {idx + 1}.
                            </span>
                            <div>
                              {renderFormattedAuthors(pub.authors)} ({pub.year}). {pub.title}. <span className="italic">{pub.venue}</span>.{' '}
                              <span className="text-[12px] text-[#78350f] font-medium">[{pub.category}]</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            }

            // 3. EDUCATION (Dedicated section if standalone)
            case 'education': {
              const edus = (data.education || []).filter(e => e.showInCv !== false);
              if (edus.length === 0) return null;
              return (
                <div key={sec.id} className="cv-section-block">
                  {renderSectionHeading(getSectionCvHeading(sec, 'education'))}
                  <div className="space-y-3.5 font-serif text-[14px] text-black">
                    {edus.map(edu => (
                      <div key={edu.id} className="cv-item-block">
                        <div className="flex flex-col sm:flex-row sm:justify-between sm:items-baseline font-bold text-black">
                          <span>{edu.institution}{edu.location ? `, ${edu.location}` : ''}</span>
                          <span className="font-normal text-[13.5px] sm:ml-4 shrink-0 whitespace-nowrap">{edu.year}</span>
                        </div>
                        <div className="font-bold text-black">
                          {edu.degree}{edu.department ? ` in ${edu.department}` : ''}
                        </div>
                        {edu.result && (
                          <div>{labelResult(edu.result, 'Cumulative GPA')}</div>
                        )}
                        {edu.thesis && (
                          <div>
                            <span className="font-semibold">Thesis</span>
                            <LongText texts={[edu.thesis]} surface="cv" />
                          </div>
                        )}
                        {edu.advisors && edu.advisors.length > 0 && (
                          <div>{edu.advisors.length > 1 ? 'Advisors' : 'Advisor'}: {formatSupervisors(edu.advisors)}</div>
                        )}
                        {edu.synopsis && <LongText texts={[edu.synopsis]} surface="cv" />}
                        {edu.coursework && (
                          <div>Relevant Coursework: {edu.coursework}</div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              );
            }

            // 4. PROFESSIONAL EXPERIENCES & EDUCATION
            case 'experience': {
              const edus = (data.education || []).filter(e => e.showInCv !== false);
              // Latest work first, regardless of the order saved in Admin
              const exps = sortExperienceByDateDesc((data.experience || []).filter(e => e.showInCv !== false));
              const hasSeparateEduSection = cvSections.some(s => s.id === 'education');

              if (exps.length === 0 && (hasSeparateEduSection || edus.length === 0)) return null;

              return (
                <div key={sec.id} className="space-y-4">
                  {/* If education is grouped with experience and not a separate section, render degrees first */}
                  {!hasSeparateEduSection && edus.length > 0 && (
                    <div className="cv-section-block">
                      {renderSectionHeading(sec.cvEducationTitle?.trim() || DEFAULT_CV_TITLES['education'] || 'Education')}
                      <div className="space-y-3.5 font-serif text-[14px] text-black">
                        {edus.map(edu => (
                          <div key={edu.id} className="cv-item-block">
                            <div className="flex flex-col sm:flex-row sm:justify-between sm:items-baseline font-bold text-black">
                              <span>{edu.institution}{edu.location ? `, ${edu.location}` : ''}</span>
                              <span className="font-normal text-[13.5px] sm:ml-4 shrink-0 whitespace-nowrap">{edu.year}</span>
                            </div>
                            <div className="font-bold text-black">
                              {edu.degree}{edu.department ? ` in ${edu.department}` : ''}
                            </div>
                            {edu.result && <div>{labelResult(edu.result, 'Cumulative GPA')}</div>}
                            {edu.thesis && (
                              <div>
                                <span className="font-semibold">Thesis</span>
                                <LongText texts={[edu.thesis]} surface="cv" />
                              </div>
                            )}
                            {edu.advisors && edu.advisors.length > 0 && (
                              <div>{edu.advisors.length > 1 ? 'Advisors' : 'Advisor'}: {formatSupervisors(edu.advisors)}</div>
                            )}
                            {edu.synopsis && <LongText texts={[edu.synopsis]} surface="cv" />}
                            {edu.coursework && <div>Relevant Coursework: {edu.coursework}</div>}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Professional Experiences */}
                  {exps.length > 0 && (
                    <div className="cv-section-block">
                      {renderSectionHeading(getSectionCvHeading(sec, 'experience'))}
                      <div className="space-y-4 font-serif text-[14px] text-black">
                        {exps.map(exp => (
                          <div key={exp.id} className="cv-item-block">
                            <div className="flex flex-col sm:flex-row sm:justify-between sm:items-baseline font-bold text-black">
                              <span>{exp.role}{exp.employmentType ? ` (${exp.employmentType})` : ''}</span>
                              <span className="font-normal text-[13.5px] sm:ml-4 shrink-0 whitespace-nowrap">{exp.period}</span>
                            </div>
                            <div className="text-black">
                              {exp.organization}{exp.department ? `, ${exp.department}` : ''}{exp.location ? `, ${exp.location}` : ''}
                            </div>
                            {exp.supervisors && exp.supervisors.length > 0 && (
                              <div>Supervised by: {formatSupervisors(exp.supervisors)}</div>
                            )}
                            {exp.project && <div>Project: {exp.project}</div>}
                            <LongText texts={[exp.description]} highlights={exp.highlights} surface="cv" />
                            {exp.skills && exp.skills.length > 0 && (
                              <div className="mt-1 text-[12.5px] text-[#334155]">
                                <span className="font-semibold">Core Focus:</span> {exp.skills.join(', ')}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            }

            // 5. RESEARCH & TECHNICAL PROJECTS
            case 'projects': {
              const projs = (data.projects || []).filter(p => p.showInCv !== false);
              if (projs.length === 0) return null;
              // Research Projects come first, then Technical Projects, each under its own sub-heading
              const projectGroups = [
                { key: 'research', label: 'Research Projects:', items: projs.filter(p => getProjectType(p) === 'research') },
                { key: 'technical', label: 'Technical Projects:', items: projs.filter(p => getProjectType(p) === 'technical') }
              ].filter(g => g.items.length > 0);
              return (
                <div key={sec.id} className="cv-section-block">
                  {renderSectionHeading(getSectionCvHeading(sec, 'projects'))}
                  {projectGroups.map(group => (
                    <div key={group.key} className="mb-3.5">
                      <h3 className="font-serif font-bold text-[14px] text-black mb-1.5">
                        {group.label}
                      </h3>
                      <div className="space-y-3.5 font-serif text-[14px] text-black">
                        {group.items.map(p => (
                          <div key={p.id} className="cv-item-block">
                            <div className="flex flex-col sm:flex-row sm:justify-between sm:items-baseline font-bold text-black">
                              <span>
                                {p.title}
                                {/* Project links appear in the CV only when switched on in Admin → Projects */}
                                {renderCvIconLinks([
                                  p.githubUrl && p.githubShowInCv ? { label: 'GitHub', href: p.githubUrl, Icon: Github } : null,
                                  p.liveUrl && p.liveShowInCv ? { label: 'Live Demo', href: p.liveUrl, Icon: Globe } : null
                                ], !!p.cvPrintLinkUrls)}
                              </span>
                              {p.date && p.dateShowInCv !== false && <span className="font-normal text-[13.5px] sm:ml-4 shrink-0 whitespace-nowrap">{p.date}</span>}
                            </div>
                            {p.role && p.roleShowInCv !== false && (
                              <div className="text-[13.5px] text-[#334155]">{p.role}</div>
                            )}
                            <p className="mt-0.5 leading-[1.6] text-left">
                              {p.description}
                            </p>
                            {p.highlights && p.highlights.length > 0 && p.highlightsShowInCv !== false && (
                              <ul className="list-disc list-outside ml-5 mt-0.5 space-y-0.5 leading-[1.6] text-left">
                                {p.highlights.map((h, i) => <li key={i}>{h}</li>)}
                              </ul>
                            )}
                            {(() => {
                              const pub = p.publicationShowInCv !== false && p.relatedPublicationId
                                ? (data.publications || []).find(x => x.id === p.relatedPublicationId)
                                : undefined;
                              if (!pub) return null;
                              const pubHref = pub.doi ? (pub.doi.startsWith('http') ? pub.doi : `https://doi.org/${pub.doi}`) : pub.link;
                              const isPublished = pub.category === 'Journal' || pub.category === 'Conference' || pub.category === 'Book Chapter' || pub.category === 'Workshop';
                              return (
                                <div className="mt-0.5 text-[13.5px] leading-[1.6] text-left">
                                  → {isPublished ? 'Published in' : `${pub.category}:`}{' '}
                                  {pubHref
                                    ? <a href={pubHref} target="_blank" rel="noreferrer" className="text-[#1e40af] hover:underline">{pub.venue}</a>
                                    : <span>{pub.venue}</span>}
                                  {' '}({pub.year})
                                </div>
                              );
                            })()}
                            {p.technologies && p.technologies.length > 0 && p.technologiesShowInCv !== false && (
                              <div className="mt-0.5 text-[12.5px] text-[#475569]">
                                <span className="font-semibold">Technologies:</span> {p.technologies.join(', ')}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              );
            }

            // 6. TECHNICAL SKILLS & COMPETENCIES
            case 'capabilities': {
              const groups = (data.skillGroups || []).filter(g => g.showInCv !== false);
              if (groups.length === 0) return null;
              return (
                <div key={sec.id} className="cv-section-block">
                  {renderSectionHeading(getSectionCvHeading(sec, 'capabilities'))}
                  <div className="space-y-1.5 font-serif text-[14px] text-black">
                    {groups.map(g => {
                      const activeSkills = (g.skills || []).filter(s => s.showInCv !== false);
                      if (activeSkills.length === 0) return null;
                      return (
                        <div key={g.id} className="cv-item-block leading-[1.6] text-left">
                          <span className="font-bold">{g.category}:</span>{' '}
                          <span>{activeSkills.map(s => s.name).join(', ')}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            }

            // 7. HONORS, AWARDS & SCHOLARSHIPS
            case 'awards': {
              const awds = (data.awards || []).filter(a => a.showInCv !== false);
              if (awds.length === 0) return null;
              return (
                <div key={sec.id} className="cv-section-block">
                  {renderSectionHeading(getSectionCvHeading(sec, 'awards'))}
                  <div className="space-y-2.5 font-serif text-[14px] text-black">
                    {awds.map(a => (
                      <div key={a.id} className="cv-item-block">
                        <div className="flex justify-between items-baseline">
                          <span><span className="font-bold">{a.title}</span>{a.issuer ? `, ${a.issuer}` : ''}</span>
                          {a.date && <span className="text-[13.5px] ml-4 shrink-0 whitespace-nowrap">{a.date}</span>}
                        </div>
                        {a.description && <p className="mt-0.5 leading-[1.5] text-[#1e293b] text-left">{a.description}</p>}
                      </div>
                    ))}
                  </div>
                </div>
              );
            }

            // 8. KEY ACHIEVEMENTS
            case 'achievements': {
              const achs = (data.achievements || []).filter(a => a.showInCv !== false);
              // Certification categories moved here in Admin → Certifications → CV Layout (e.g. Competitions)
              const certSec = sections.find(s => s.id === 'certifications');
              const { achievementCerts } = buildCertCvLayout((data.certifications || []).filter(c => c.showInCv !== false), certSec);
              if (achs.length === 0 && achievementCerts.length === 0) return null;
              return (
                <div key={sec.id} className="cv-section-block">
                  {renderSectionHeading(getSectionCvHeading(sec, 'achievements'))}
                  <div className="space-y-2.5 font-serif text-[14px] text-black">
                    {achs.map(a => (
                      <div key={a.id} className="cv-item-block">
                        <div className="flex justify-between items-baseline">
                          <span><span className="font-bold">{a.title}</span>{a.organization ? `, ${a.organization}` : ''}</span>
                          <span className="text-[13.5px] ml-4 shrink-0 whitespace-nowrap">{a.year || a.date}</span>
                        </div>
                        {a.description && <p className="mt-0.5 leading-[1.5] text-[#1e293b] text-left">{a.description}</p>}
                      </div>
                    ))}
                    {achievementCerts.length > 0 && (
                      <div className="space-y-1.5">
                        {achievementCerts.map(renderCertCvLine)}
                      </div>
                    )}
                  </div>
                </div>
              );
            }

            // 9. CERTIFICATIONS & SPECIALIZED TRAINING
            case 'certifications': {
              // Sorting, sub-headings and category placement come from Admin → Certifications → CV Layout
              const { certGroups } = buildCertCvLayout((data.certifications || []).filter(c => c.showInCv !== false), sec);
              if (certGroups.length === 0) return null;
              return (
                <div key={sec.id} className="cv-section-block">
                  {renderSectionHeading(getSectionCvHeading(sec, 'certifications'))}
                  {certGroups.map(group => (
                    <div key={group.heading || 'all'} className="mb-3">
                      {group.heading && (
                        <h3 className="font-serif font-bold text-[14px] text-black mb-1">
                          {group.heading}:
                        </h3>
                      )}
                      <div className="space-y-1.5 font-serif text-[14px] text-black">
                        {group.items.map(renderCertCvLine)}
                      </div>
                    </div>
                  ))}
                </div>
              );
            }

            // 10. TRAINING & WORKSHOPS
            case 'training': {
              const trs = (data.trainings || []).filter(t => t.showInCv !== false);
              if (trs.length === 0) return null;
              return (
                <div key={sec.id} className="cv-section-block">
                  {renderSectionHeading(getSectionCvHeading(sec, 'training'))}
                  <div className="space-y-1.5 font-serif text-[14px] text-black">
                    {trs.map(t => (
                      <div key={t.id} className="cv-item-block flex justify-between items-baseline">
                        <span><strong className="text-black">{t.title}</strong> — {t.issuer}</span>
                        <span className="text-[13.5px] ml-4 shrink-0 whitespace-nowrap">{t.year}</span>
                      </div>
                    ))}
                  </div>
                </div>
              );
            }

            // 11. PROFESSIONAL AFFILIATIONS
            case 'affiliations': {
              const affs = (data.affiliations || []).filter(a => a.showInCv !== false);
              if (affs.length === 0) return null;
              return (
                <div key={sec.id} className="cv-section-block">
                  {renderSectionHeading(getSectionCvHeading(sec, 'affiliations'))}
                  <div className="space-y-1.5 font-serif text-[14px] text-black">
                    {affs.map(a => (
                      <div key={a.id} className="cv-item-block flex justify-between items-baseline">
                        <span><strong className="text-black">{a.role}</strong> — {a.organization}</span>
                        <span className="text-[13.5px] ml-4 shrink-0 whitespace-nowrap">{a.period}</span>
                      </div>
                    ))}
                  </div>
                </div>
              );
            }

            // 12. VOLUNTEER EXPERIENCE
            case 'volunteer': {
              const vols = (data.volunteerWork || []).filter(v => v.showInCv !== false);
              if (vols.length === 0) return null;
              return (
                <div key={sec.id} className="cv-section-block">
                  {renderSectionHeading(getSectionCvHeading(sec, 'volunteer'))}
                  <div className="space-y-1.5 font-serif text-[14px] text-black">
                    {vols.map(v => (
                      <div key={v.id} className="cv-item-block">
                        <div className="flex justify-between items-baseline">
                          <span><strong className="text-black">{v.role || v.title}</strong>{v.organization ? ` — ${v.organization}` : ''}</span>
                          <span className="text-[13.5px] ml-4 shrink-0 whitespace-nowrap">{v.period}</span>
                        </div>
                        <VolunteerDescriptions item={v} surface="cv" />
                      </div>
                    ))}
                  </div>
                </div>
              );
            }

            // 13. REFERENCES
            case 'references': {
              const refs = (data.references || []).filter(r => r.showInCv !== false);
              if (refs.length === 0) return null;
              return (
                <div key={sec.id} className="cv-section-block">
                  {renderSectionHeading(getSectionCvHeading(sec, 'references'))}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-4 font-serif text-[14px] text-black">
                    {refs.map(r => (
                      <div key={r.id} className="cv-item-block space-y-0.5 leading-snug text-left">
                        <p className="font-bold text-black text-[14.5px]">{r.name}</p>
                        <p className="font-medium text-black">
                          {r.designation || r.role}{r.department ? `, ${r.department}` : ''}
                        </p>
                        <p className="text-black">{r.institution || r.organization}</p>
                        {r.email && (
                          <p className="text-black">
                            <span className="font-bold">Email: </span>
                            <a href={`mailto:${r.email}`} className="text-[#1e40af] hover:underline">{r.email}</a>
                          </p>
                        )}
                        {r.phone && (
                          <p className="text-black">
                            <span className="font-bold">Phone: </span>
                            <span>{r.phone}</span>
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              );
            }

            default:
              return null;
          }
        })}
      </div>
    </>
  );
};

interface CvPreviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  data: PortfolioData;
}

export const CvPreviewModal: React.FC<CvPreviewModalProps> = ({
  isOpen,
  onClose,
  data
}) => {
  const printRef = useRef<HTMLDivElement>(null);
  const [isDownloading, setIsDownloading] = useState(false);

  const { profile } = data;
  const candidateName = profile.name || 'Candidate';
  const cleanDocTitle = `${candidateName.replace(/\s+/g, '_')}_Curriculum_Vitae`;

  // Check if custom uploaded CV is selected in Admin
  const isCustomMode = profile.cvSettings?.downloadMode === 'manual' && Boolean(profile.cvSettings?.manualCvUrl);
  const customCvUrl = profile.cvSettings?.manualCvUrl || (profile.cvUrl && profile.cvUrl !== '#' ? profile.cvUrl : '');
  const customCvFileName = profile.cvSettings?.manualCvFileName || `${candidateName.replace(/\s+/g, '_')}_Curriculum_Vitae.pdf`;

  // Handle PDF Download:
  // If Custom CV is configured in Admin, downloads that exact uploaded PDF file directly!
  // If Auto-Generated CV, generates and saves the dynamic PDF.
  const handleDownloadPdf = async () => {
    if (isCustomMode && customCvUrl) {
      const a = document.createElement('a');
      a.href = customCvUrl;
      a.download = customCvFileName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      return;
    }

    const element = printRef.current;
    if (!element || isDownloading) return;
    await generateCvPdfFromElement(element, cleanDocTitle, setIsDownloading);
  };

  // Keyboard shortcuts:
  // - Escape closes the modal
  // - Ctrl+P / Cmd+P triggers PDF download
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'p') {
        e.preventDefault();
        handleDownloadPdf();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose, isCustomMode, customCvUrl, customCvFileName, cleanDocTitle, isDownloading]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[200] flex items-center justify-center p-3 sm:p-6 bg-slate-950/85 backdrop-blur-md overflow-y-auto cursor-pointer"
      id="cv-modal-root"
      onClick={(e) => {
        // Closes when clicking anywhere outside the modal window
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      {/* Modal Container: Identical dimensions and height (92vh) in both Custom and Auto-Generated modes */}
      <div
        className="relative w-full max-w-5xl h-[90vh] sm:h-[92vh] max-h-[92vh] bg-slate-900 border border-slate-700/80 rounded-3xl shadow-2xl overflow-hidden flex flex-col cursor-default"
        onClick={(e) => e.stopPropagation()}
      >

        {/* Top Header Bar */}
        <div className="no-print flex items-center justify-between p-4 sm:p-5 bg-slate-800/95 border-b border-slate-700 sticky top-0 z-20 shrink-0">
          <div className="flex items-center space-x-3">
            <div className={`w-9 h-9 rounded-xl flex items-center justify-center border ${isCustomMode
              ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30'
              : 'bg-blue-500/20 text-blue-400 border-blue-500/30'
              }`}>
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-bold text-white">Curriculum Vitae</h3>
                {isCustomMode && (
                  <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                    Custom PDF
                  </span>
                )}
              </div>
              <p className="text-[11px] text-slate-400 font-mono">
                {isCustomMode ? `File: ${customCvFileName}` : 'Auto-generated dynamic academic CV'}
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-2.5">
            <button
              onClick={handleDownloadPdf}
              disabled={isDownloading}
              className={`inline-flex items-center space-x-2 px-4 py-2 rounded-xl text-xs font-bold text-white shadow-md transition-all cursor-pointer disabled:opacity-50 ${isCustomMode
                ? 'bg-emerald-600 hover:bg-emerald-500 shadow-emerald-950/40'
                : 'bg-blue-600 hover:bg-blue-500 shadow-blue-950/40'
                }`}
              title={isCustomMode ? `Download ${customCvFileName}` : 'Download CV as PDF file with active hyperlinks'}
              id="cv-modal-download-btn"
            >
              {isDownloading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin text-white" />
                  <span>Generating PDF...</span>
                </>
              ) : (
                <>
                  <Download className="w-4 h-4" />
                  <span>Download PDF</span>
                </>
              )}
            </button>

            <button
              onClick={onClose}
              className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-700/60 transition-colors cursor-pointer"
              aria-label="Close CV Preview"
              id="cv-modal-close-btn"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Viewport Content - Both Custom and Auto-Generated have identical layout height and container */}
        {isCustomMode ? (
          <div className="flex-1 min-h-0 flex flex-col bg-slate-950/90 p-3 sm:p-5 overflow-hidden">
            {/* Custom PDF Toolbar */}
            <div className="flex items-center justify-between gap-3 px-4 py-2.5 mb-3 rounded-xl bg-slate-800/90 border border-slate-700/80 text-xs shrink-0">
              <div className="flex items-center space-x-2 text-slate-200 font-mono min-w-0">
                <FileText className="w-4 h-4 text-emerald-400 shrink-0" />
                <span className="font-semibold truncate">{customCvFileName}</span>
                {profile.cvSettings?.manualCvFileSize && (
                  <span className="text-[11px] text-slate-400 shrink-0">
                    ({(profile.cvSettings.manualCvFileSize / 1024).toFixed(1)} KB)
                  </span>
                )}
              </div>

              <a
                href={customCvUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-lg text-[11px] font-semibold text-slate-300 hover:text-white bg-slate-700/70 hover:bg-slate-700 border border-slate-600 transition-colors cursor-pointer shrink-0"
                title="Open PDF in new browser tab"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Open in New Tab</span>
              </a>
            </div>

            {/* Embedded Custom PDF Iframe filling entire remaining height */}
            <div className="flex-1 min-h-0 w-full rounded-2xl overflow-hidden bg-slate-900 border border-slate-800 shadow-2xl relative">
              <iframe
                src={customCvUrl}
                title="Custom Uploaded Curriculum Vitae Preview"
                className="w-full h-full border-0 bg-white"
              />
            </div>
          </div>
        ) : (
          /* Printable Academic Paper Viewport (Auto-Generated) */
          <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-8 bg-slate-950/60">
            <div
              ref={printRef}
              className="cv-printable-document w-full max-w-[794px] mx-auto bg-white text-black p-8 sm:p-[18mm] rounded-xl shadow-2xl border border-slate-200"
              id="cv-paper-preview"
              style={{
                fontFamily: '"Times New Roman", Times, Georgia, serif',
                color: '#000000',
                fontSize: '14px',
                lineHeight: '1.5',
                letterSpacing: 'normal',
                wordSpacing: 'normal'
              }}
            >
              <CvDocumentContent data={data} />
            </div>
          </div>
        )}

      </div>
    </div>
  );
};
