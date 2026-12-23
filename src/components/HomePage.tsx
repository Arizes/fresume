import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, ChevronLeft, ChevronRight, Link2 } from 'lucide-react';
import { TEMPLATES } from '../data/presets';
import { createDefaultDocument, STARTER_TEMPLATE } from '../data/defaultDocument';
import { ResumeDocument, TemplateDefinition, TemplateId } from '../types/resume';
import { ResumeCanvas } from './ResumeCanvas';
import { BrandMark } from './BrandMark';
import './home.css';

export interface StartOptions {
  templateId?: TemplateId;
  fullName?: string;
  title?: string;
}

interface HomePageProps {
  hasWork: boolean;
  onStart: (opts?: StartOptions) => void;
  onContinue: () => void;
  onImport: () => void;
}

const NOOP = () => {};
const GITHUB_URL = 'https://github.com/Arizes/fresume';
const HERO_TEMPLATES: TemplateId[] = [STARTER_TEMPLATE, 'executive', 'minimalist', 'modern', 'creative'];
const CATEGORIES = ['All', 'Classic', 'Modern', 'Creative', 'Technical', 'Executive'] as const;

function docForTemplate(base: ResumeDocument, tpl: TemplateDefinition): ResumeDocument {
  return {
    ...base,
    type: 'resume',
    templateId: tpl.id,
    themeId: tpl.defaultThemeId,
    fontId: tpl.defaultFontId,
    backgroundId: 'none',
    layout: {
      ...base.layout,
      paperSize: 'letter',
      singleColumn: tpl.defaultSingleColumn,
      columnBalance: 0,
      showPhoto: tpl.defaultShowPhoto,
      pictureStyle: tpl.defaultPictureStyle,
      leftSections: tpl.defaultLeftSections ?? base.layout.leftSections,
      rightSections: tpl.defaultRightSections ?? base.layout.rightSections,
    },
  };
}

/** A real, read-only resume page scaled to the width of its frame. */
const LiveSheet: React.FC<{ doc: ResumeDocument; className?: string; label: string; lazy?: boolean }> = ({
  doc,
  className,
  label,
  lazy,
}) => {
  const ref = useRef<HTMLDivElement | null>(null);
  const [w, setW] = useState(0);
  const [visible, setVisible] = useState(!lazy);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => setW(el.clientWidth);
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    let io: IntersectionObserver | undefined;
    if (lazy && 'IntersectionObserver' in window) {
      io = new IntersectionObserver(
        (entries) => {
          if (entries.some((e) => e.isIntersecting)) {
            setVisible(true);
            io?.disconnect();
          }
        },
        { rootMargin: '0px 600px' }
      );
      io.observe(el);
    } else {
      setVisible(true);
    }
    return () => {
      ro.disconnect();
      io?.disconnect();
    };
  }, [lazy]);
  const scale = w && visible ? w / 816 : 0;
  return (
    <div ref={ref} className={className} data-ui role="img" aria-label={label}>
      {scale > 0 && (
        <div className="fh-sheet-inner" style={{ width: 816, transform: `scale(${scale})` }}>
          <ResumeCanvas doc={doc} onChangeDoc={NOOP} readOnly />
        </div>
      )}
    </div>
  );
};

/** Template previews in a slowly drifting row, with arrows and category filters. */
const TemplateCarousel: React.FC<{
  items: { tpl: TemplateDefinition; doc: ResumeDocument }[];
  onPick: (id: TemplateId) => void;
}> = ({ items, onPick }) => {
  const [category, setCategory] = useState<(typeof CATEGORIES)[number]>('All');
  const trackRef = useRef<HTMLDivElement | null>(null);
  const pausedUntil = useRef(0);
  const hovering = useRef(false);
  const pos = useRef(0);

  const shown = useMemo(
    () => (category === 'All' ? items : items.filter((i) => i.tpl.category === category)),
    [items, category]
  );
  // Only loop (duplicate the row) when there are enough templates to overflow.
  const looping = shown.length >= 6;
  const row = looping ? [...shown, ...shown] : shown;

  useEffect(() => {
    const el = trackRef.current;
    if (!el) return;
    el.scrollLeft = 0;
    pos.current = 0;
    if (!looping || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    let raf = 0;
    let onScreen = true;
    let last = performance.now();
    const io = new IntersectionObserver((e) => (onScreen = e[0]?.isIntersecting ?? true));
    io.observe(el);

    const tick = (now: number) => {
      const dt = Math.min(64, now - last);
      last = now;
      const idle = !hovering.current && now > pausedUntil.current && onScreen && !document.hidden;
      if (idle) {
        pos.current += dt * 0.028; // about 28px per second
        const half = el.scrollWidth / 2;
        if (pos.current >= half) pos.current -= half;
        el.scrollLeft = pos.current;
      } else {
        pos.current = el.scrollLeft;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
    };
  }, [looping, shown]);

  const step = (dir: 1 | -1) => {
    const el = trackRef.current;
    if (!el) return;
    pausedUntil.current = performance.now() + 5000;
    const tile = el.querySelector<HTMLElement>('.fh-tile');
    const amount = tile ? (tile.offsetWidth + 16) * 2 : 400;
    if (looping) {
      const half = el.scrollWidth / 2;
      if (dir === -1 && el.scrollLeft < amount) el.scrollLeft += half;
      if (dir === 1 && el.scrollLeft > half) el.scrollLeft -= half;
    }
    el.scrollBy({ left: dir * amount, behavior: 'smooth' });
  };

  const hold = () => (pausedUntil.current = performance.now() + 5000);

  return (
    <div className="fh-carousel fh-in">
      <div className="fh-carousel-bar">
        <div className="fh-templates" role="group" aria-label="Filter templates by style">
          {CATEGORIES.map((c) => (
            <button key={c} type="button" className="fh-chip" aria-pressed={category === c} onClick={() => setCategory(c)}>
              {c}
            </button>
          ))}
        </div>
        <div className="fh-arrows">
          <button type="button" className="fh-arrow" onClick={() => step(-1)} aria-label="Previous templates">
            <ChevronLeft size={22} />
          </button>
          <button type="button" className="fh-arrow" onClick={() => step(1)} aria-label="Next templates">
            <ChevronRight size={22} />
          </button>
        </div>
      </div>
      <div
        ref={trackRef}
        className="fh-track"
        onMouseEnter={() => (hovering.current = true)}
        onMouseLeave={() => (hovering.current = false)}
        onFocus={() => (hovering.current = true)}
        onBlur={() => (hovering.current = false)}
        onPointerDown={hold}
        onWheel={hold}
        onTouchStart={hold}
      >
        {row.map(({ tpl, doc }, i) => {
          const copy = i >= shown.length;
          return (
            <button
              key={`${tpl.id}-${copy ? 'b' : 'a'}`}
              type="button"
              className="fh-tile"
              onClick={() => onPick(tpl.id)}
              aria-hidden={copy || undefined}
              tabIndex={copy ? -1 : undefined}
            >
              <LiveSheet doc={doc} lazy className="fh-tile-sheet" label={`${tpl.name} resume template`} />
              <span className="fh-tile-name">{tpl.name}</span>
              <span className="fh-tile-cat">{tpl.category}</span>
            </button>
          );
        })}
      </div>
      <p className="fh-carousel-note">
        {shown.length} {category === 'All' ? 'templates' : `${category.toLowerCase()} templates`} · click one to start with it
      </p>
    </div>
  );
};

const STAGES = [
  {
    name: 'Import',
    clause: 'Start from the resume you have.',
    text: 'Drop in a PDF or Word file. Fresumey reads it inside your browser and fills every section: jobs, dates, schooling, skills, languages.',
  },
  {
    name: 'Edit',
    clause: 'Type right on the page.',
    text: 'There are no forms to fill. Click any line of the resume and change it, with bold, italics and links where you need them.',
  },
  {
    name: 'Style',
    clause: 'Try every look for free.',
    text: '24 templates, dozens of colour themes and fonts. Switching never loses your words, and none of them is locked.',
  },
  {
    name: 'Download',
    clause: 'Take the PDF and go.',
    text: 'A clean PDF with selectable text for applicant tracking systems. No watermark, no page limit, no checkout screen.',
  },
];

const StageFragment: React.FC<{ stage: number }> = ({ stage }) => {
  if (stage === 0)
    return (
      <div className="fh-ui fh-fade" data-ui key="s0">
        <h4>Import resume</h4>
        <div className="ui-drop">Drop a PDF, DOCX or TXT file here</div>
        <div className="ui-file">
          jordan-mills-resume.pdf <span>182 KB</span>
        </div>
        <div className="ui-bar"><i /></div>
        <table>
          <tbody>
            <tr><td>Work experience</td><td>3 jobs</td></tr>
            <tr><td>Education</td><td>1 entry</td></tr>
            <tr><td>Skills</td><td>11 skills</td></tr>
            <tr><td>Certifications</td><td>2 entries</td></tr>
            <tr><td>Languages</td><td>English, Spanish</td></tr>
          </tbody>
        </table>
      </div>
    );
  if (stage === 1)
    return (
      <div className="fh-ui fh-fade" data-ui key="s1">
        <div className="ui-toolbar" aria-hidden="true">
          <b className="on">B</b><b><i>I</i></b><b><u>U</u></b><b><Link2 size={14} /></b>
        </div>
        <div className="ui-entry-title">Operations Manager</div>
        <div className="ui-entry-sub">Distribution Center · Amarillo, TX</div>
        <div className="ui-entry-date">Jan 2021 – Present</div>
        <ul>
          <li>Managed 380 associates across four shifts and a $42M budget.</li>
          <li className="ui-editing">
            Raised on-time shipping from 91% to <strong>98.4%</strong> by redesigning pick paths
            <span className="ui-caret" />
          </li>
          <li>Cut overtime hours 22% with a new shift-bidding schedule.</li>
        </ul>
      </div>
    );
  if (stage === 2)
    return (
      <div className="fh-ui fh-fade" data-ui key="s2">
        <h4>Templates</h4>
        <div className="ui-list">
          <div className="ui-row">Modern <span>2 columns</span></div>
          <div className="ui-row sel">Executive <span>Selected</span></div>
          <div className="ui-row">Minimalist <span>1 column</span></div>
          <div className="ui-row">Creative <span>Sidebar</span></div>
        </div>
        <div className="ui-swatches" aria-hidden="true">
          <i style={{ background: '#1e3a5f' }} />
          <i className="sel" style={{ background: '#0f766e' }} />
          <i style={{ background: '#7f1d1d' }} />
          <i style={{ background: '#3f3f46' }} />
          <i style={{ background: '#a16207' }} />
          <i style={{ background: '#4c1d95' }} />
        </div>
      </div>
    );
  return (
    <div className="fh-ui fh-fade" data-ui key="s3">
      <div className="ui-dl">Download PDF</div>
      <div className="ui-meta">
        <div>jordan-mills-resume.pdf</div>
        <div>1 page · US Letter · selectable text</div>
        <div>Watermark: none</div>
        <div>Price: $0</div>
      </div>
    </div>
  );
};

const CLAIMS = [
  ['Every template is free.', '24 designs with every colour theme and font. Nothing is greyed out or marked Pro.'],
  ['The PDF download is free.', 'No watermark, no trial, no page limit. Download as often as you like.'],
  ['Bring the resume you already have.', 'PDF, Word or plain text, read inside your browser and sorted into sections.'],
  ['Check it against the job post.', 'Paste a job description to get an ATS score and the keywords you are missing.'],
  ['Write the cover letter here too.', 'A matching letter in the same template, plus a tracker for every application.'],
  ['Your data stays on your computer.', 'Saved in this browser. No account and no copy on our servers. Only the optional AI chat and spelling check send text out, to do their work.'],
];

const FAQ = [
  ['Is it really free?', 'Yes. Fresumey is open source under the MIT license. Every template, the PDF and Word downloads, the ATS checker and the cover letter tools cost nothing, and there is no paid tier to upgrade to.'],
  ['Do I need an account?', 'No. Open the editor and start typing. There is no sign-up, email or password anywhere in Fresumey.'],
  ['Where is my resume saved?', 'In your browser’s local storage on this device. It is only sent anywhere if you use the AI Assistant, which passes your messages and resume to an AI service to write its reply and does not store them. Clearing your browser data deletes it, so use Export → JSON now and then to keep a backup you can import later.'],
  ['Will it get past applicant tracking systems?', 'The PDF keeps real, selectable text, and the single-column templates are the safest choice for strict systems. The ATS score is an estimate to help you improve the resume, not a promise from any employer’s software.'],
  ['Can I import my old resume?', 'Yes: PDF, DOCX, TXT or Markdown. It is read in your browser and placed into a new resume, so the one you are working on is never overwritten. Scanned PDFs have no text to read; upload the Word file or paste the text instead.'],
  ['Can I see the code?', 'Yes. The whole project is on GitHub. You can read it, report a problem, or run your own copy.'],
];

function useReveal() {
  useEffect(() => {
    const els = Array.from(document.querySelectorAll<HTMLElement>('.fh-in'));
    if (!('IntersectionObserver' in window)) {
      els.forEach((el) => el.classList.add('is-in'));
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            e.target.classList.add('is-in');
            io.unobserve(e.target);
          }
        }
      },
      { rootMargin: '0px 0px -10% 0px' }
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);
}

export const HomePage: React.FC<HomePageProps> = ({ hasWork, onStart, onContinue, onImport }) => {
  const base = useMemo(() => createDefaultDocument('resume', 'Preview'), []);
  const [name, setName] = useState('');
  const [title, setTitle] = useState('');
  const [heroTpl, setHeroTpl] = useState<TemplateId>(STARTER_TEMPLATE);
  const [stage, setStage] = useState(0);
  const [closingName, setClosingName] = useState('');
  useReveal();

  const heroDoc = useMemo(() => {
    const tpl = TEMPLATES.find((t) => t.id === heroTpl) || TEMPLATES[0];
    const d = docForTemplate(base, tpl);
    return {
      ...d,
      header: {
        ...d.header,
        fullName: name.trim() || d.header.fullName,
        title: title.trim() || d.header.title,
      },
    };
  }, [base, heroTpl, name, title]);

  const gallery = useMemo(() => TEMPLATES.map((tpl) => ({ tpl, doc: docForTemplate(base, tpl) })), [base]);

  const startHero = () =>
    onStart({ templateId: heroTpl, fullName: name.trim() || undefined, title: title.trim() || undefined });

  return (
    <div className="fh">
      <nav className="fh-nav" aria-label="Main">
        <a className="fh-wordmark" href="/" aria-label="Fresumey home">
          <BrandMark size={30} />
          Fresumey
        </a>
        <ul>
          <li><a href="#templates">Templates</a></li>
          <li><a href="#how">How it works</a></li>
          <li><a href="#faq">Questions</a></li>
          <li><a href={GITHUB_URL} target="_blank" rel="noreferrer">GitHub</a></li>
        </ul>
        <button type="button" className="fh-btn" onClick={hasWork ? onContinue : () => onStart()}>
          {hasWork ? 'Open my resume' : 'Open the editor'}
        </button>
      </nav>

      <header className="fh-hero">
        <div className="fh-hero-copy">
          <h1><span>Build your resume.</span> <span>Pay nothing.</span></h1>
          <p className="fh-hero-sub">
            Every template, the PDF download and the ATS check are free. No account, no watermark, and your
            resume is saved in your own browser.
          </p>
          <div className="fh-hero-actions">
            <button type="button" className="fh-btn fh-btn--hero" onClick={startHero}>
              Create my resume
              <ArrowRight size={24} strokeWidth={2.5} aria-hidden="true" />
            </button>
            <button type="button" className="fh-link" onClick={onImport}>
              Import an existing resume
            </button>
          </div>
          <p className="fh-hero-note">Free forever · no sign-up · no credit card</p>

          <div className="fh-try" data-ui>
            <p>Try it: type here and watch the page.</p>
            <div className="fh-try-fields">
              <label>
                Your name
                <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Alex Rivera" maxLength={40} autoComplete="name" />
              </label>
              <label>
                Job title
                <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Operations Manager" maxLength={50} autoComplete="organization-title" />
              </label>
            </div>
            <div className="fh-templates" role="group" aria-label="Template">
              {HERO_TEMPLATES.map((id) => {
                const tpl = TEMPLATES.find((t) => t.id === id);
                if (!tpl) return null;
                return (
                  <button key={id} type="button" className="fh-chip" aria-pressed={heroTpl === id} onClick={() => setHeroTpl(id)}>
                    {tpl.name}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="fh-stage" aria-hidden="false">
          <LiveSheet
            doc={heroDoc}
            className="fh-sheet"
            label={`Live preview of a resume for ${heroDoc.header.fullName} in the ${heroTpl} template`}
          />
        </div>
      </header>

      <section className="fh-gallery" id="templates" aria-labelledby="tpl-h">
        <div className="fh-gallery-head fh-in">
          <h2 id="tpl-h">Pick a template. Change it later.</h2>
          <p>These are live pages drawn by the editor, not pictures. Choose one to start; you can switch any time without retyping.</p>
        </div>
        <TemplateCarousel items={gallery} onPick={(id) => onStart({ templateId: id })} />
      </section>

      <section className="fh-claims" aria-labelledby="claims-h">
        <div className="fh-claims-head fh-in">
          <h2 id="claims-h">Nothing is behind a paywall.</h2>
          <p>Most resume sites let you write for an hour, then charge you to download. Here, everything below is included for everyone.</p>
        </div>
        <ul className="fh-claim-list fh-in">
          {CLAIMS.map(([h, p]) => (
            <li key={h}>
              <h3>{h}</h3>
              <p>{p}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="fh-how" id="how" aria-labelledby="how-h">
        <div className="fh-how-left">
          <h2 id="how-h" className="fh-fade" key={`h${stage}`}>{STAGES[stage].clause}</h2>
          <p className="fh-fade" key={`p${stage}`}>{STAGES[stage].text}</p>
        </div>
        <div className="fh-how-right">
          <StageFragment stage={stage} />
        </div>
        <div className="fh-how-controls">
          <label htmlFor="fh-stage-range">Step</label>
          <input
            id="fh-stage-range"
            className="fh-range"
            type="range"
            min={0}
            max={3}
            step={1}
            value={stage}
            onChange={(e) => setStage(Number(e.target.value))}
            aria-valuetext={STAGES[stage].name}
          />
          <div className="fh-stops">
            {STAGES.map((s, i) => (
              <button key={s.name} type="button" aria-current={stage === i ? 'step' : undefined} onClick={() => setStage(i)}>
                {s.name}
              </button>
            ))}
          </div>
        </div>
      </section>


      <section className="fh-faq" id="faq" aria-labelledby="faq-h">
        <h2 id="faq-h" className="fh-in"><span>Fair questions</span></h2>
        <div className="fh-faq-list">
          {FAQ.map(([q, a], i) => (
            <details key={q} open={i === 0}>
              <summary>{q}</summary>
              <p>{a}</p>
            </details>
          ))}
        </div>
      </section>

      <section className="fh-close" aria-label="Start your resume">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onStart({ fullName: closingName.trim() || undefined });
          }}
        >
          <label htmlFor="fh-close-name">My name is </label>
          <input id="fh-close-name" value={closingName} onChange={(e) => setClosingName(e.target.value)} placeholder="your name" maxLength={40} autoComplete="name" />
          . Let’s <button type="submit">start</button>
        </form>
        <p className="fh-close-note">
          This opens the editor with your name on a new resume. Nothing is sent anywhere; it stays in this browser.
        </p>
      </section>

      <footer className="fh-foot">
        <div className="fh-blocks" aria-label="Fresumey">
          {'Fresumey'.split('').map((ch, i) => (
            <span key={i} aria-hidden="true">{ch}</span>
          ))}
        </div>
        <div className="fh-foot-cols">
          <div>
            <strong>Build</strong>
            <button type="button" onClick={() => onStart()}>Open the editor</button>
            <button type="button" onClick={onImport}>Import a resume</button>
          </div>
          <div>
            <strong>Learn</strong>
            <a href="#how">How it works</a>
            <a href="#templates">Templates</a>
            <a href="#faq">Questions</a>
          </div>
          <div>
            <strong>Code</strong>
            <a href={GITHUB_URL} target="_blank" rel="noreferrer">GitHub</a>
            <a href={`${GITHUB_URL}/issues`} target="_blank" rel="noreferrer">Report a problem</a>
          </div>
          <div>
            <strong>Privacy</strong>
            <p style={{ marginTop: 8 }}>No accounts, no tracking cookies. Your resumes live in your browser’s storage.</p>
          </div>
        </div>
        <div className="fh-foot-last">
          <span>© {new Date().getFullYear()} Fresumey contributors · MIT License</span>
          <button type="button" className="fh-btn fh-btn--accent" onClick={() => onStart()}>Start free</button>
        </div>
      </footer>
    </div>
  );
};
