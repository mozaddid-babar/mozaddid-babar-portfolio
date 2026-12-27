import React, { useState, useRef, useEffect } from 'react';
import { LongText } from './LongText';
import { createPortal } from 'react-dom';
import { ScrollReveal } from './ScrollReveal';
import {
  Briefcase,
  GraduationCap,
  Columns2,
  ChevronLeft,
  ExternalLink,
  X
} from 'lucide-react';
import { Experience, Education, ExperienceAttachment, SectionConfig, EntryHeadings, Supervisor, DEFAULT_ENTRY_HEADINGS } from '../types';
import { labelResult } from '../utils/educationResult';
import { SectionHeader } from './SectionHeader';

const parseDateForSort = (dateStr: string): number => {
  if (!dateStr) return 0;
  if (dateStr.toLowerCase().includes('present')) return Infinity;
  const parsed = new Date(dateStr);
  return isNaN(parsed.getTime()) ? 0 : parsed.getTime();
};

const getRoleEndDate = (period: string): number => {
  if (!period) return 0;
  const parts = period.split('-');
  const endStr = parts.length > 1 ? parts[1].trim() : parts[0].trim();
  return parseDateForSort(endStr);
};

// Google Drive share links need their embeddable form to preview inside the page
const getDriveFileId = (url: string): string | null => {
  const m = url.match(/drive\.google\.com\/file\/d\/([^/?#]+)/) || url.match(/[?&]id=([^&#]+)/);
  return m ? m[1] : null;
};

const getPreviewSrc = (att: ExperienceAttachment): string => {
  const driveId = getDriveFileId(att.url);
  if (att.type === 'image') {
    return driveId ? `https://drive.google.com/thumbnail?id=${driveId}&sz=w1600` : att.url;
  }
  return driveId ? `https://drive.google.com/file/d/${driveId}/preview` : att.url;
};

const DocumentViewer: React.FC<{
  attachment: ExperienceAttachment;
  context: string;
  onClose: () => void;
}> = ({ attachment, context, onClose }) => {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6">
      <div className="absolute inset-0 bg-slate-900/80 backdrop-blur-sm" onClick={onClose} />
      <div
        className="relative w-full max-w-4xl h-[85vh] flex flex-col rounded-2xl overflow-hidden bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl"
        role="dialog"
        aria-modal="true"
        aria-label={attachment.label}
      >
        <div className="flex items-center justify-between gap-3 px-5 py-3 border-b border-slate-200 dark:border-slate-800">
          <div className="min-w-0">
            <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">{attachment.label}</div>
            <div className="text-xs text-slate-500 dark:text-slate-400 truncate">{context}</div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <a
              href={attachment.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              Open in new tab <ExternalLink className="w-3.5 h-3.5" />
            </a>
            <button
              onClick={onClose}
              className="w-8 h-8 flex items-center justify-center rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200"
              aria-label="Close"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
        <div className="flex-1 bg-slate-100 dark:bg-slate-950">
          {attachment.type === 'image' ? (
            <img src={getPreviewSrc(attachment)} alt={attachment.label} className="w-full h-full object-contain" />
          ) : (
            <iframe src={getPreviewSrc(attachment)} title={attachment.label} className="w-full h-full border-0" allow="autoplay" />
          )}
        </div>
      </div>
    </div>,
    document.body
  );
};

const CARD_CLASS = 'p-5 sm:p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-brand-300 dark:hover:border-brand-700 transition-colors duration-300';
const CARD_BODY_CLASS = 'mt-3.5 pt-3.5 border-t border-slate-200 dark:border-slate-800 space-y-3.5 empty:hidden';
const ENTRY_TITLE_CLASS = 'font-sans text-base sm:text-lg font-bold tracking-tight leading-snug text-brand-600 dark:text-brand-400';
const ORGANIZATION_CLASS = 'text-sm font-semibold leading-snug text-slate-900 dark:text-white';
const EMPHASIS_CLASS = 'text-[13px] font-semibold leading-normal text-slate-900 dark:text-white';
const PERSON_CLASS = 'font-semibold text-[#a84b08] dark:text-amber-400';
const MUTED_CLASS = 'text-[13px] text-slate-600 dark:text-slate-400';
const CHIP_CLASS = 'inline-block shrink-0 px-2.5 py-1 rounded-md border text-xs font-semibold';
const DATE_CHIP_CLASS = `${CHIP_CLASS} bg-brand-50 border-brand-200 text-brand-700 dark:bg-brand-950 dark:border-brand-800 dark:text-brand-300`;
const SOLID_CHIP_CLASS = `${CHIP_CLASS} bg-brand-600 border-brand-600 text-white`;
const PROOF_LINK_CLASS = 'py-0.5 text-left text-[13px] font-semibold text-brand-600 dark:text-brand-400 underline underline-offset-4 hover:text-brand-800 dark:hover:text-brand-300 cursor-pointer';
const COLUMN_TITLE_CLASS = 'pb-3 border-b-2 border-brand-200 dark:border-brand-800 font-sans text-sm sm:text-base font-bold tracking-wide uppercase text-slate-900 dark:text-white';

/**
 * Top of every card: title on the left, date on the right, then the organization.
 * The location sits across from the organization, or below it with `stackLocation`.
 */
const EntryHeader: React.FC<{
  title: string;
  titleNote?: string;
  date: string;
  isCurrent?: boolean;
  organization: string;
  location?: string;
  department?: string;
  logoUrl?: string;
  stackLocation?: boolean;
  children?: React.ReactNode;
}> = ({ title, titleNote, date, isCurrent, organization, location, department, logoUrl, stackLocation, children }) => (
  <div className="flex items-start gap-3.5">
    {logoUrl && (
      <div className="w-11 h-11 shrink-0 rounded-lg overflow-hidden border border-slate-200 bg-white flex items-center justify-center">
        <img src={logoUrl} alt={`${organization} logo`} className="w-full h-full object-contain p-1" />
      </div>
    )}
    <div className="flex-1 min-w-0 space-y-1.5">
      <div className="flex flex-wrap sm:flex-nowrap items-start justify-between gap-x-4 gap-y-2">
        <h4 className={ENTRY_TITLE_CLASS}>
          {title}
          {titleNote && (
            <span className="ml-1.5 text-[13px] font-normal tracking-normal text-slate-600 dark:text-slate-400">({titleNote})</span>
          )}
        </h4>
        <span className={isCurrent ? SOLID_CHIP_CLASS : DATE_CHIP_CLASS}>{date}</span>
      </div>
      <div className="flex flex-wrap sm:flex-nowrap items-baseline justify-between gap-x-4 gap-y-1">
        <span className={ORGANIZATION_CLASS}>{organization}</span>
        {location && !stackLocation && <span className={`shrink-0 ${MUTED_CLASS}`}>{location}</span>}
      </div>
      {department && <div className={MUTED_CLASS}>{department}</div>}
      {location && stackLocation && <div className={MUTED_CLASS}>{location}</div>}
      {children}
    </div>
  </div>
);

const EntryField: React.FC<{ heading: string; children: React.ReactNode }> = ({ heading, children }) => (
  <div className="space-y-1">
    <h5 className="font-sans text-xs font-bold uppercase tracking-[0.05em] text-brand-600 dark:text-brand-400">{heading}</h5>
    {children}
  </div>
);

const SupervisorList: React.FC<{ people: Supervisor[] }> = ({ people }) => (
  <ul className="space-y-1">
    {people.map((person, idx) => (
      <li key={idx} className={MUTED_CLASS}>
        <span className={PERSON_CLASS}>{person.name}</span>
        {person.designation && <>, {person.designation}</>}
      </li>
    ))}
  </ul>
);

const SkillTags: React.FC<{ skills: string[] }> = ({ skills }) => (
  <div className="flex flex-wrap gap-2 pt-1">
    {skills.map((skill, idx) => (
      <span key={idx} className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-300">
        {skill}
      </span>
    ))}
  </div>
);

interface ExperienceSectionProps {
  experience: Experience[];
  education: Education[];
  isAlt?: boolean;
  sectionConfig?: SectionConfig;
}

export const ExperienceSection: React.FC<ExperienceSectionProps> = ({
  experience,
  education,
  isAlt = false,
  sectionConfig
}) => {
  // Page Layout State: false = Split View (side-by-side), true = Full Width Experience (Education hidden)
  const [hideEducation, setHideEducation] = useState(false);

  // Proof document currently open in the viewer
  const [openDoc, setOpenDoc] = useState<{ attachment: ExperienceAttachment; context: string } | null>(null);

  // Show More / Collapse State for experiences (not more than 2 initially)
  const [expanded, setExpanded] = useState(false);
  const contentRef = useRef<HTMLDivElement>(null);
  const [contentHeight, setContentHeight] = useState(0);

  const headings = { ...DEFAULT_ENTRY_HEADINGS };
  for (const key of Object.keys(headings) as (keyof EntryHeadings)[]) {
    headings[key] = sectionConfig?.entryHeadings?.[key]?.trim() || headings[key];
  }

  const visibleExperiences = (experience || []).filter(e => e.showInFrontend !== false);
  const visibleEducation = (education || []).filter(e => e.showInFrontend !== false);

  const initialCount = 2;
  const hasMore = visibleExperiences.length > initialCount;
  const firstBatch = visibleExperiences.slice(0, initialCount);
  const secondBatch = visibleExperiences.slice(initialCount);

  // Keeps the "show more" area as tall as its content, also when "See more" opens inside a card
  useEffect(() => {
    const content = contentRef.current;
    if (!content) return;
    const observer = new ResizeObserver(() => setContentHeight(content.offsetHeight));
    observer.observe(content);
    return () => observer.disconnect();
  }, [hasMore]);

  const handleToggle = () => {
    if (expanded) {
      const section = document.getElementById('experience');
      if (section) {
        const rect = section.getBoundingClientRect();
        if (rect.top < 0) {
          section.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      }
    }
    setExpanded(!expanded);
  };

  if (visibleExperiences.length === 0 && visibleEducation.length === 0) {
    return null;
  }

  const renderExperienceCard = (exp: Experience, idx: number) => {
    const proofDocs = (exp.attachments || []).filter(a => a.showInFrontend !== false && a.url);
    const roles = [...(exp.roles || [])].sort((a, b) => getRoleEndDate(b.period) - getRoleEndDate(a.period));

    return (
      <ScrollReveal key={exp.id} direction="stack" bidirectional delay={idx * 0.08}>
        <article className={CARD_CLASS}>
          <EntryHeader
            title={exp.role}
            titleNote={exp.employmentType}
            date={exp.period}
            isCurrent={exp.current}
            organization={exp.organization}
            location={exp.location}
            department={exp.department}
            logoUrl={exp.logoUrl}
          />

          <div className={CARD_BODY_CLASS}>
            {exp.supervisors && exp.supervisors.length > 0 && (
              <EntryField heading={headings.supervisor}>
                <SupervisorList people={exp.supervisors} />
              </EntryField>
            )}

            {exp.project && (
              <EntryField heading={headings.project}>
                <p className={EMPHASIS_CLASS}>{exp.project}</p>
              </EntryField>
            )}

            {exp.description?.trim() && (
              <EntryField heading={headings.description}>
                <LongText texts={[exp.description]} surface="frontend" plainBullets />
              </EntryField>
            )}

            {exp.highlights?.length > 0 && (
              <EntryField heading={headings.contributions}>
                <LongText texts={[]} highlights={exp.highlights} surface="frontend" plainBullets />
              </EntryField>
            )}

            {exp.skills && exp.skills.length > 0 && (
              <EntryField heading={headings.skills}>
                <SkillTags skills={exp.skills} />
              </EntryField>
            )}

            {roles.length > 0 && (
              <EntryField heading={headings.roles}>
                <div className="space-y-3 pt-0.5">
                  {roles.map((role, rIdx) => (
                    <div key={role.id || rIdx} className="space-y-1.5">
                      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5">
                        <h6 className={`font-sans ${EMPHASIS_CLASS}`}>{role.title}</h6>
                        <span className={MUTED_CLASS}>{role.period}</span>
                      </div>
                      {role.location && role.location !== exp.location && <div className={MUTED_CLASS}>{role.location}</div>}
                      <LongText texts={[role.description]} highlights={role.highlights} surface="frontend" plainBullets />
                      {role.skills && role.skills.length > 0 && <SkillTags skills={role.skills} />}
                    </div>
                  ))}
                </div>
              </EntryField>
            )}

            {proofDocs.length > 0 && (
              <EntryField heading={headings.proof}>
                <ul className="space-y-1">
                  {proofDocs.map(doc => {
                    const label = `${doc.label}${doc.type === 'pdf' ? ' (PDF)' : ''}`;
                    return (
                      <li key={doc.id}>
                        {doc.type === 'link' ? (
                          <a href={doc.url} target="_blank" rel="noopener noreferrer" className={PROOF_LINK_CLASS}>{label}</a>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setOpenDoc({ attachment: doc, context: `${exp.role}, ${exp.organization}` })}
                            className={PROOF_LINK_CLASS}
                          >
                            {label}
                          </button>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </EntryField>
            )}
          </div>
        </article>
      </ScrollReveal>
    );
  };

  return (
    <section className={`py-8 sm:py-12 border-t border-slate-200 dark:border-slate-800 transition-colors duration-300 ${isAlt ? 'bg-slate-50/70 dark:bg-[#111827]' : 'bg-white dark:bg-[#0B0F17]'}`} id="experience">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">

        {/* Section Header with single Split View toggle icon in header row */}
        <SectionHeader
          sectionConfig={sectionConfig}
          defaultTitle="Experience & Education"
          defaultTopText="CAREER & ACADEMIA"
          defaultDescription="Research appointments, industry software engineering roles, and academic qualifications."
          icon={Briefcase}
          theme="brand"
          titleGradientNode={
            <>
              Experience &{' '}
              <span className="text-brand-600 dark:text-brand-400">Education</span>
            </>
          }
        >
          {/* Just this icon for splitting as requested */}
          <button
            onClick={() => setHideEducation(!hideEducation)}
            className={`p-2 rounded-xl border transition-all duration-200 cursor-pointer shadow-xs ${!hideEducation
                ? 'bg-brand-50 text-brand-600 border-brand-200 hover:bg-brand-100 dark:bg-brand-950 dark:text-brand-400 dark:border-brand-800'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-700 hover:text-slate-900 dark:hover:text-white hover:border-slate-300 dark:hover:border-slate-600'
              }`}
            title={hideEducation ? "Split View (Show Education)" : "Full Experience (Hide Education)"}
            aria-label="Toggle split view"
            id="exp-layout-split-btn"
          >
            <Columns2 className="w-4 h-4" />
          </button>
        </SectionHeader>

        {/* Dynamic Animated Content Container */}
        <div className="relative flex flex-col lg:flex-row items-start gap-6 lg:gap-8 w-full mt-2">

          {/* ========================================================================= */}
          {/* Left Column: Relevant Experiences                                         */}
          {/* Slides width to right & extends simultaneously when Education is hidden   */}
          {/* ========================================================================= */}
          <div
            className="flex-1 min-w-0 space-y-6 transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)]"
          >
            {/* Top Left Experience Header */}
            <h3 className={COLUMN_TITLE_CLASS}>{sectionConfig?.experienceColumnTitle || 'Relevant Experiences'}</h3>

            {/* Experience Cards Stack: Initial Batch (Up to 2) */}
            <div className="space-y-5">
              {firstBatch.map((exp, idx) => renderExperienceCard(exp, idx))}
            </div>

            {/* Expandable Remaining Experiences + Show More Button */}
            {hasMore && (
              <div className="relative mt-6 sm:mt-8">
                <div
                  className="overflow-hidden transition-[max-height] duration-500 ease-in-out"
                  style={{ maxHeight: expanded ? `${contentHeight}px` : '0px' }}
                >
                  <div ref={contentRef} className="space-y-5 pb-6">
                    {secondBatch.map((exp, idx) => renderExperienceCard(exp, initialCount + idx))}
                  </div>
                </div>

                {/* Centered Button on Divider Line */}
                <div className="relative flex items-center justify-center">
                  <div className="absolute inset-0 flex items-center" aria-hidden="true">
                    <div className="w-full border-t border-slate-200 dark:border-slate-800" />
                  </div>
                  <div className="relative z-10 flex justify-center">
                    <button
                      type="button"
                      onClick={handleToggle}
                      className="flex items-center space-x-2 px-5 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-full shadow-sm hover:shadow-md hover:bg-slate-50 dark:hover:bg-slate-700/80 transition-all text-slate-800 dark:text-slate-200 font-sans font-medium text-sm focus:outline-none cursor-pointer"
                      id="toggle-more-experiences-btn"
                    >
                      <span>
                        {expanded
                          ? 'Show less'
                          : `Show ${secondBatch.length} more experience${secondBatch.length === 1 ? '' : 's'}`}
                      </span>
                      <svg
                        className={`w-4 h-4 text-slate-500 dark:text-slate-400 transition-transform duration-300 ${expanded ? 'rotate-180' : ''}`}
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                      </svg>
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* ========================================================================= */}
          {/* Right Column: Academic Education & Vertical Hidden Strip                  */}
          {/* Continuously animates width so Experience expands to the right in real-time */}
          {/* ========================================================================= */}
          <div
            className={`shrink-0 overflow-hidden lg:sticky lg:top-24 self-start transition-[width] duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] ${hideEducation
                ? 'hidden lg:block lg:w-[60px]'
                : 'w-full lg:w-[410px] xl:w-[488px]'
              }`}
          >
            {/* Expanded Academic Education View */}
            <div
              className={`w-full lg:w-[410px] xl:w-[488px] space-y-6 transition-all duration-400 ease-out ${hideEducation
                  ? 'opacity-0 translate-x-12 pointer-events-none absolute top-0 right-0'
                  : 'opacity-100 translate-x-0 relative'
                }`}
            >
              <h3 className={COLUMN_TITLE_CLASS}>{sectionConfig?.educationColumnTitle || 'Academic Education'}</h3>

              <div className="space-y-5">
                {visibleEducation.map((edu, idx) => (
                  <ScrollReveal key={edu.id} direction="stack" bidirectional delay={idx * 0.1}>
                    <article className={CARD_CLASS}>
                      <EntryHeader
                        title={edu.degree}
                        date={edu.year}
                        organization={edu.institution}
                        location={edu.location}
                        department={edu.department}
                        stackLocation
                      >
                        {edu.result && <span className={DATE_CHIP_CLASS}>{labelResult(edu.result, 'CGPA:')}</span>}
                      </EntryHeader>

                      <div className={CARD_BODY_CLASS}>
                        {edu.thesis && (
                          <EntryField heading={headings.thesis}>
                            {/* A title is emphasised; older entries may hold a whole write-up here */}
                            {edu.thesis.includes('\n') || edu.thesis.length > 200
                              ? <LongText texts={[edu.thesis]} surface="frontend" plainBullets />
                              : <p className={EMPHASIS_CLASS}>{edu.thesis}</p>}
                          </EntryField>
                        )}
                        {edu.advisors && edu.advisors.length > 0 && (
                          <EntryField heading={headings.advisor}>
                            <SupervisorList people={edu.advisors} />
                          </EntryField>
                        )}
                        {edu.synopsis?.trim() && (
                          <EntryField heading={headings.synopsis}>
                            <LongText texts={[edu.synopsis]} surface="frontend" plainBullets />
                          </EntryField>
                        )}
                        {edu.coursework && (
                          <EntryField heading={headings.coursework}>
                            <SkillTags skills={edu.coursework.split(',').map(course => course.trim().replace(/\.$/, '')).filter(Boolean)} />
                          </EntryField>
                        )}
                      </div>
                    </article>
                  </ScrollReveal>
                ))}
              </div>
            </div>

            {/* Hidden State: Bordered Vertical Strip 'Education Hidden' */}
            <div
              className={`transition-all duration-300 ease-out ${hideEducation
                  ? 'opacity-100 translate-x-0 relative delay-150'
                  : 'opacity-0 translate-x-6 pointer-events-none absolute top-0 right-0'
                }`}
            >
              <button
                onClick={() => setHideEducation(false)}
                className="group relative flex flex-col items-center gap-3 py-5 px-2 rounded-2xl border-2 border-dashed border-brand-300 dark:border-brand-800/80 hover:border-brand-500 dark:hover:border-brand-400 bg-brand-50/40 dark:bg-brand-950/20 hover:bg-brand-50/80 dark:hover:bg-brand-950/50 text-brand-600 dark:text-brand-400 transition-all duration-300 cursor-pointer shadow-xs hover:shadow-md w-[56px]"
                title="Click to unhide Education and restore side-by-side view"
                id="unhide-education-strip-btn"
              >
                <div className="w-8 h-8 rounded-xl bg-white dark:bg-slate-800 border border-brand-200 dark:border-brand-700 flex items-center justify-center shadow-xs group-hover:scale-110 transition-transform">
                  <GraduationCap className="w-4 h-4 text-brand-600 dark:text-brand-400" />
                </div>

                {/* Distinct Bordered Text: Education Hidden */}
                <div className="px-1.5 py-3 rounded-lg border border-brand-200 dark:border-brand-700/80 bg-white/95 dark:bg-slate-900/90 shadow-xs group-hover:border-brand-400 dark:group-hover:border-brand-500 transition-colors">
                  <span className="text-[11px] font-mono font-bold tracking-widest uppercase [writing-mode:vertical-rl] rotate-180 block select-none text-slate-700 dark:text-slate-300 group-hover:text-brand-600 dark:group-hover:text-brand-400 transition-colors">
                    {sectionConfig?.educationHiddenText || 'Education Hidden'}
                  </span>
                </div>

                <div className="w-6 h-6 rounded-full bg-brand-100 dark:bg-brand-900/60 flex items-center justify-center group-hover:-translate-x-0.5 transition-transform text-brand-600 dark:text-brand-400">
                  <ChevronLeft className="w-3.5 h-3.5" />
                </div>
              </button>
            </div>
          </div>

          {/* Mobile / Small Screen Indicator when Education is hidden */}
          {hideEducation && (
            <div className="lg:hidden w-full flex justify-center pt-2">
              <button
                onClick={() => setHideEducation(false)}
                className="inline-flex items-center space-x-2 px-3.5 py-2 rounded-xl border border-dashed border-brand-300 dark:border-brand-700 bg-brand-50/60 dark:bg-brand-950/40 text-brand-700 dark:text-brand-300 text-xs font-mono shadow-xs cursor-pointer"
              >
                <GraduationCap className="w-3.5 h-3.5" />
                <span className="font-semibold">{sectionConfig?.educationHiddenText || 'Education Hidden'} — Tap to Unhide</span>
              </button>
            </div>
          )}

        </div>

      </div>

      {openDoc && (
        <DocumentViewer
          attachment={openDoc.attachment}
          context={openDoc.context}
          onClose={() => setOpenDoc(null)}
        />
      )}
    </section>
  );
};
