import React, { useState } from 'react';
import { Download, Mail, Github, Linkedin, GraduationCap, Code, Twitter, Globe, Facebook, Instagram, FileText, FlaskConical } from 'lucide-react';
import { Profile } from '../types';
import { TypewriterText } from './TypewriterText';
import './Hero.css';

interface HeroProps {
  profile: Profile;
  onViewCv?: () => void;
  onDownloadCv?: () => void;
  isDownloadingCv?: boolean;
}



const getBrandStyle = (platform: string) => {
  const p = platform.toLowerCase();
  if (p.includes('github')) return { bg: '#181717', color: '#fff' };
  if (p.includes('linkedin')) return { bg: '#0A66C2', color: '#fff' };
  if (p.includes('scholar')) return { bg: '#4285F4', color: '#fff' };
  if (p.includes('orcid')) return { bg: '#A6CE39', color: '#111' };
  if (p.includes('leetcode')) return { bg: '#1A1A1A', color: '#FFA116' };
  if (p.includes('research')) return { bg: '#00CCBB', color: '#113333' };
  if (p.includes('facebook')) return { bg: '#1877F2', color: '#fff' };
  if (p.includes('twitter') || p === 'x') return { bg: '#000000', color: '#fff' };
  if (p.includes('instagram')) return { bg: 'linear-gradient(45deg, #f09433, #e6683c, #dc2743, #cc2366, #bc1888)', color: '#fff' };
  return { bg: '#0B59B6', color: '#fff' };
};

function formatHeroTopics(value: string) {
  return value.split(/[,\u2022]/).map(topic => topic.trim()).filter(Boolean).join(' \u2022 ');
}

export const Hero: React.FC<HeroProps> = ({
  profile,
  onViewCv,
  onDownloadCv,
  isDownloadingCv = false
}) => {
  const [hoveredSocialId, setHoveredSocialId] = useState<string | null>(null);
  const displayName = profile.name.toUpperCase();
  const bio = profile.bio || profile.aboutText?.[0];

  return (
    <section className="hero-section relative isolate w-full overflow-hidden border-b border-[#d7dee7] dark:border-slate-800" id="hero">
      <div className="hero-layout">
        <div className="hero-copy relative z-10 min-w-0">
          <div className="space-y-3">
            {profile.title && (
              <div className="hero-eyebrow flex items-center gap-4 sm:gap-6">
                <span>{formatHeroTopics(profile.title)}</span>
              </div>
            )}
            <h1 className="hero-name relative font-serif font-semibold tracking-tight" aria-label={profile.name}>
              <span className="invisible" aria-hidden="true">{displayName}</span>
              <span className="absolute inset-0">
                <TypewriterText text={displayName} delay={500} className="!inline" replayOnClick />
              </span>
            </h1>
            {profile.headline && (
              <p className="hero-headline font-medium">{formatHeroTopics(profile.headline)}</p>
            )}
          </div>
          {bio && <p className="hero-bio">{bio}</p>}
          <div className="flex flex-wrap items-center gap-3 sm:gap-5">
            {onDownloadCv ? (
              <button
                onClick={onDownloadCv}
                disabled={isDownloadingCv}
                className="inline-flex items-center justify-center space-x-2 min-h-11 border border-[#101d34] bg-[#142641] dark:border-[#6688ad] dark:bg-[#294769] text-white px-5 sm:px-7 rounded-lg text-sm font-semibold hover:bg-[#223d61] dark:hover:bg-[#35597f] transition-colors cursor-pointer disabled:opacity-60"
                id="hero-download-cv-btn"
                title="Download Academic Curriculum Vitae (CV)"
              >
                {isDownloadingCv ? (
                  <>
                    <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    <span>Preparing CV...</span>
                  </>
                ) : (
                  <>
                    <Download className="w-4 h-4" />
                    <span>Download CV</span>
                  </>
                )}
              </button>
            ) : onViewCv ? (
              <button
                onClick={onViewCv}
                className="inline-flex items-center justify-center space-x-2 min-h-11 border border-[#101d34] bg-[#142641] dark:border-[#6688ad] dark:bg-[#294769] text-white px-5 sm:px-7 rounded-lg text-sm font-semibold hover:bg-[#223d61] dark:hover:bg-[#35597f] transition-colors cursor-pointer"
                id="hero-view-cv-btn"
                title="View Academic Curriculum Vitae (CV)"
              >
                <FileText className="w-4 h-4" />
                <span>View CV</span>
              </button>
            ) : (profile.cvSettings?.manualCvUrl || profile.cvUrl) && (
              <a
                href={profile.cvSettings?.manualCvUrl || profile.cvUrl}
                download={profile.cvSettings?.manualCvFileName || `${profile.name.replace(/\s+/g, '_')}_CV.pdf`}
                className="inline-flex items-center justify-center space-x-2 min-h-11 border border-[#101d34] bg-[#142641] dark:border-[#6688ad] dark:bg-[#294769] text-white px-5 sm:px-7 rounded-lg text-sm font-semibold hover:bg-[#223d61] dark:hover:bg-[#35597f] transition-colors cursor-pointer"
                id="hero-download-cv-link"
              >
                <Download className="w-4 h-4" />
                <span>Download CV</span>
              </a>
            )}

            <a
              href={`mailto:${profile.email}`}
              className="inline-flex items-center justify-center space-x-2 min-h-11 bg-white/30 dark:bg-transparent text-[#142641] dark:text-[#e0e9f5] px-5 sm:px-7 rounded-lg text-sm font-semibold hover:bg-white/80 dark:hover:bg-white/10 border border-[#758399] dark:border-[#7590ae] transition-colors"
            >
              <Mail className="w-4 h-4" />
              <span>Contact Me</span>
            </a>
          </div>
          <div className="flex flex-wrap items-center">
            <div
              className="flex flex-wrap items-center gap-2"
              onMouseLeave={() => setHoveredSocialId(null)}
            >
              {(profile.socialLinks || []).filter(s => s.showInFrontend !== false && s.url && s.url.trim() !== '').map(social => {
                let Icon = Globe;
                const p = social.platform.toLowerCase();
                if (p.includes('github')) Icon = Github;
                else if (p.includes('linkedin')) Icon = Linkedin;
                else if (p.includes('facebook')) Icon = Facebook;
                else if (p.includes('twitter') || p === 'x') Icon = Twitter;
                else if (p.includes('instagram')) Icon = Instagram;
                else if (p.includes('scholar')) Icon = GraduationCap;
                else if (p.includes('orcid')) Icon = FileText;
                else if (p.includes('leetcode')) Icon = Code;
                else if (p.includes('research')) Icon = FlaskConical;

                const brand = getBrandStyle(social.platform);
                const isHovered = hoveredSocialId === social.id;

                return (
                  <a
                    key={social.id}
                    href={social.url}
                    aria-label={social.platform}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`group/btn relative shrink-0 flex items-center h-[42px] rounded-[10px] border transition-all duration-300 ease-out overflow-hidden ${isHovered
                        ? 'border-transparent shadow-[0_4px_16px_rgba(0,0,0,0.15)]'
                        : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 hover:border-transparent hover:shadow-[0_4px_12px_rgba(0,0,0,0.08)]'
                      }`}
                    style={{
                      background: isHovered ? brand.bg : undefined,
                      borderColor: isHovered ? 'transparent' : undefined,
                      '--hover-bg': brand.bg,
                      '--hover-color': brand.color
                    } as React.CSSProperties}
                    onMouseEnter={() => setHoveredSocialId(social.id)}
                    onFocus={() => setHoveredSocialId(social.id)}
                    onBlur={() => setHoveredSocialId(null)}
                  >
                    <div
                      className="w-[42px] h-[42px] flex items-center justify-center shrink-0 z-10 transition-colors duration-300"
                      style={{ color: isHovered ? brand.color : undefined }}
                    >
                      <Icon className="w-5 h-5 text-slate-500 group-hover/btn:!text-[var(--hover-color)] transition-colors duration-300" />
                    </div>
                    <div
                      className={`overflow-hidden transition-all duration-300 ease-out flex items-center ${isHovered ? 'max-w-[220px] opacity-100' : 'max-w-0 opacity-0 group-hover/btn:max-w-[220px] group-hover/btn:opacity-100'
                        }`}
                    >
                      <span
                        className="whitespace-nowrap text-[14px] font-semibold pr-4"
                        style={{ color: brand.color }}
                      >
                        {social.platform}
                      </span>
                    </div>
                  </a>
                );
              })}
            </div>
          </div>
        </div>
        <div className="hero-portrait">
          <img
            src={profile.avatarUrl || "https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?q=80&w=600&auto=format&fit=crop"}
            alt={profile.name}
            fetchPriority="high"
            className="hero-portrait-image"
          />
        </div>
      </div>
    </section>
  );
};
