import {
  BackgroundOption,
  ColorTheme,
  FontOption,
  SectionType,
  TemplateDefinition,
} from '../types/resume';

export interface SectionMeta {
  type: SectionType;
  label: string;
  core: boolean;
  kind: 'timeline' | 'skills' | 'languages' | 'tags' | 'simple' | 'references';
  defaultColumn: 'left' | 'right';
}

export const SECTION_CATALOG: SectionMeta[] = [
  // 7 Core Sections
  { type: 'experience', label: 'Work Experience', core: true, kind: 'timeline', defaultColumn: 'left' },
  { type: 'education', label: 'Education', core: true, kind: 'timeline', defaultColumn: 'left' },
  { type: 'skills', label: 'Skills', core: true, kind: 'skills', defaultColumn: 'right' },
  { type: 'projects', label: 'Projects', core: true, kind: 'timeline', defaultColumn: 'left' },
  { type: 'achievements', label: 'Achievements', core: true, kind: 'simple', defaultColumn: 'right' },
  { type: 'languages', label: 'Languages', core: true, kind: 'languages', defaultColumn: 'right' },
  { type: 'interests', label: 'Interests', core: true, kind: 'tags', defaultColumn: 'right' },
  // 14 Specialized Sections (All Free in Fresume)
  { type: 'awards', label: 'Awards', core: false, kind: 'simple', defaultColumn: 'right' },
  { type: 'causes', label: 'Causes', core: false, kind: 'tags', defaultColumn: 'right' },
  { type: 'certificates', label: 'Certificates', core: false, kind: 'simple', defaultColumn: 'right' },
  { type: 'cited-publications', label: 'Cited Publications', core: false, kind: 'simple', defaultColumn: 'left' },
  { type: 'conferences', label: 'Conferences & Courses', core: false, kind: 'simple', defaultColumn: 'right' },
  { type: 'freelance', label: 'Freelance Projects', core: false, kind: 'timeline', defaultColumn: 'left' },
  { type: 'organizations', label: 'Organizations', core: false, kind: 'timeline', defaultColumn: 'right' },
  { type: 'publications', label: 'Publications', core: false, kind: 'simple', defaultColumn: 'left' },
  { type: 'references', label: 'References', core: false, kind: 'references', defaultColumn: 'right' },
  { type: 'soft-skills', label: 'Soft Skills', core: false, kind: 'skills', defaultColumn: 'right' },
  { type: 'teaching', label: 'Teaching Experience', core: false, kind: 'timeline', defaultColumn: 'left' },
  { type: 'technical-skills', label: 'Technical Skills', core: false, kind: 'skills', defaultColumn: 'right' },
  { type: 'testimonials', label: 'Testimonials', core: false, kind: 'simple', defaultColumn: 'right' },
  { type: 'volunteer', label: 'Volunteer Experience', core: false, kind: 'timeline', defaultColumn: 'left' },
];

export const SECTION_MAP: Record<SectionType, SectionMeta> = Object.fromEntries(
  SECTION_CATALOG.map((s) => [s.type, s])
) as Record<SectionType, SectionMeta>;

export const TEMPLATES: TemplateDefinition[] = [
  {
    id: 'modern',
    name: 'Modern',
    category: 'Modern',
    description: 'Clean two-column layout with bold top accent banner and crisp hierarchy.',
    headerVariant: 'banner',
    sectionHeadingVariant: 'underline',
    defaultSingleColumn: false,
    defaultLeftRatio: 62,
    defaultThemeId: 'slate-teal',
    defaultFontId: 'ubuntu',
  },
  {
    id: 'professional',
    name: 'Professional',
    category: 'Classic',
    description: 'Structured corporate layout designed for clarity and recruiter scanability.',
    headerVariant: 'split',
    sectionHeadingVariant: 'left-bar',
    defaultSingleColumn: false,
    defaultLeftRatio: 64,
    defaultThemeId: 'navy-sky',
    defaultFontId: 'roboto',
  },
  {
    id: 'executive',
    name: 'Executive',
    category: 'Executive',
    description: 'Commanding dark header banner built for senior leadership and directors.',
    headerVariant: 'banner',
    sectionHeadingVariant: 'uppercase-clean',
    defaultSingleColumn: false,
    defaultLeftRatio: 65,
    defaultThemeId: 'charcoal-gold',
    defaultFontId: 'merriweather',
  },
  {
    id: 'creative',
    name: 'Creative',
    category: 'Creative',
    description: 'Expressive accent blocks and pill headings for designers and marketers.',
    headerVariant: 'boxed',
    sectionHeadingVariant: 'pill',
    defaultSingleColumn: false,
    defaultLeftRatio: 58,
    defaultThemeId: 'indigo-coral',
    defaultFontId: 'montserrat',
  },
  {
    id: 'simple',
    name: 'Simple',
    category: 'Classic',
    description: 'Streamlined single-column ATS powerhouse with zero visual clutter.',
    headerVariant: 'minimal',
    sectionHeadingVariant: 'underline',
    defaultSingleColumn: true,
    defaultLeftRatio: 100,
    defaultThemeId: 'obsidian-slate',
    defaultFontId: 'open-sans',
  },
  {
    id: 'functional',
    name: 'Functional',
    category: 'Modern',
    description: 'Highlights core skills and achievements right alongside experience.',
    headerVariant: 'split',
    sectionHeadingVariant: 'filled',
    defaultSingleColumn: false,
    defaultLeftRatio: 55,
    defaultThemeId: 'forest-mint',
    defaultFontId: 'raleway',
  },
  {
    id: 'college',
    name: 'College',
    category: 'Classic',
    description: 'Ideal for students and graduates showcasing projects and coursework.',
    headerVariant: 'centered',
    sectionHeadingVariant: 'underline',
    defaultSingleColumn: false,
    defaultLeftRatio: 60,
    defaultThemeId: 'royal-amber',
    defaultFontId: 'nunito',
  },
  {
    id: 'basic',
    name: 'Basic',
    category: 'Classic',
    description: 'Timeless straightforward layout suitable for any industry.',
    headerVariant: 'minimal',
    sectionHeadingVariant: 'uppercase-clean',
    defaultSingleColumn: true,
    defaultLeftRatio: 100,
    defaultThemeId: 'graphite-blue',
    defaultFontId: 'hind',
  },
  {
    id: 'tech',
    name: 'Tech',
    category: 'Technical',
    description: 'Engineered for software developers with clean skill badges and project focus.',
    headerVariant: 'sidebar-accent',
    sectionHeadingVariant: 'left-bar',
    defaultSingleColumn: false,
    defaultLeftRatio: 64,
    defaultThemeId: 'midnight-cyan',
    defaultFontId: 'overpass',
    originallyPro: true,
  },
  {
    id: 'skill-based',
    name: 'Skill-Based',
    category: 'Modern',
    description: 'Balanced split putting technical and soft competencies front and center.',
    headerVariant: 'boxed',
    sectionHeadingVariant: 'pill',
    defaultSingleColumn: false,
    defaultLeftRatio: 52,
    defaultThemeId: 'teal-amber',
    defaultFontId: 'quicksand',
    originallyPro: true,
  },
  {
    id: 'general',
    name: 'General',
    category: 'Classic',
    description: 'Versatile all-purpose structure with subtle dotted section dividers.',
    headerVariant: 'split',
    sectionHeadingVariant: 'dotted',
    defaultSingleColumn: false,
    defaultLeftRatio: 62,
    defaultThemeId: 'steel-crimson',
    defaultFontId: 'merriweather-sans',
    originallyPro: true,
  },
  {
    id: 'hybrid',
    name: 'Hybrid',
    category: 'Modern',
    description: 'Combines chronological work history with a rich competency sidebar.',
    headerVariant: 'banner',
    sectionHeadingVariant: 'left-bar',
    defaultSingleColumn: false,
    defaultLeftRatio: 60,
    defaultThemeId: 'plum-rose',
    defaultFontId: 'ubuntu',
    originallyPro: true,
  },
  {
    id: 'it',
    name: 'IT',
    category: 'Technical',
    description: 'High-density layout tailored for systems, cloud, and DevOps engineers.',
    headerVariant: 'sidebar-accent',
    sectionHeadingVariant: 'filled',
    defaultSingleColumn: false,
    defaultLeftRatio: 66,
    defaultThemeId: 'carbon-emerald',
    defaultFontId: 'roboto',
    originallyPro: true,
  },
  {
    id: 'minimalist',
    name: 'Minimalist',
    category: 'Modern',
    description: 'Editorial whitespace and refined serif typography for modern leaders.',
    headerVariant: 'minimal',
    sectionHeadingVariant: 'dotted',
    defaultSingleColumn: true,
    defaultLeftRatio: 100,
    defaultThemeId: 'ink-stone',
    defaultFontId: 'lora',
    originallyPro: true,
  },
  {
    id: 'traditional',
    name: 'Traditional',
    category: 'Executive',
    description: 'Classic centered serif resume favored in law, finance, and academia.',
    headerVariant: 'centered',
    sectionHeadingVariant: 'underline',
    defaultSingleColumn: true,
    defaultLeftRatio: 100,
    defaultThemeId: 'espresso-bronze',
    defaultFontId: 'libre-baskerville',
    originallyPro: true,
  },
  {
    id: 'combined',
    name: 'Combined',
    category: 'Executive',
    description: 'Rich multi-section layout pairing executive summary with dual columns.',
    headerVariant: 'boxed',
    sectionHeadingVariant: 'uppercase-clean',
    defaultSingleColumn: false,
    defaultLeftRatio: 60,
    defaultThemeId: 'deep-ocean-gold',
    defaultFontId: 'crimson-pro',
    originallyPro: true,
  },
];

// All 18 Fonts (3 standard + 15 formerly Pro, all unlocked)
export const FONTS: FontOption[] = [
  { id: 'ubuntu', name: 'Ubuntu', family: "'Ubuntu', sans-serif", category: 'Sans-Serif' },
  { id: 'raleway', name: 'Raleway', family: "'Raleway', sans-serif", category: 'Sans-Serif' },
  { id: 'roboto', name: 'Roboto', family: "'Roboto', sans-serif", category: 'Sans-Serif' },
  { id: 'quicksand', name: 'Quicksand', family: "'Quicksand', sans-serif", category: 'Sans-Serif' },
  { id: 'nunito', name: 'Nunito', family: "'Nunito', sans-serif", category: 'Sans-Serif' },
  { id: 'overpass', name: 'Overpass', family: "'Overpass', sans-serif", category: 'Sans-Serif' },
  { id: 'merriweather-sans', name: 'Merriweather Sans', family: "'Merriweather Sans', sans-serif", category: 'Sans-Serif' },
  { id: 'hind', name: 'Hind', family: "'Hind', sans-serif", category: 'Sans-Serif' },
  { id: 'open-sans', name: 'Open Sans', family: "'Open Sans', sans-serif", category: 'Sans-Serif' },
  { id: 'montserrat', name: 'Montserrat', family: "'Montserrat', sans-serif", category: 'Sans-Serif' },
  { id: 'cormorant-garamond', name: 'Cormorant Garamond', family: "'Cormorant Garamond', serif", category: 'Serif' },
  { id: 'lora', name: 'Lora', family: "'Lora', serif", category: 'Serif' },
  { id: 'rokkitt', name: 'Rokkitt', family: "'Rokkitt', serif", category: 'Serif' },
  { id: 'merriweather', name: 'Merriweather', family: "'Merriweather', serif", category: 'Serif' },
  { id: 'lusitana', name: 'Lusitana', family: "'Lusitana', serif", category: 'Serif' },
  { id: 'libre-baskerville', name: 'Libre Baskerville', family: "'Libre Baskerville', serif", category: 'Serif' },
  { id: 'crimson-pro', name: 'Crimson Pro', family: "'Crimson Pro', serif", category: 'Serif' },
  { id: 'cardo', name: 'Cardo', family: "'Cardo', serif", category: 'Serif' },
];

// All 74 Dual-Color Themes (all unlocked)
const RAW_THEMES: Array<[string, string, string, string, string]> = [
  // Neutrals & Slates (12)
  ['slate-teal', 'Slate & Teal', '#2B3A4A', '#14B8A6', 'Classic'],
  ['obsidian-slate', 'Obsidian & Slate', '#18181B', '#52525B', 'Classic'],
  ['charcoal-gold', 'Charcoal & Gold', '#1F2937', '#D97706', 'Classic'],
  ['graphite-blue', 'Graphite & Blue', '#334155', '#2563EB', 'Classic'],
  ['ink-stone', 'Ink & Stone', '#1C1917', '#78716C', 'Classic'],
  ['carbon-emerald', 'Carbon & Emerald', '#1E293B', '#10B981', 'Classic'],
  ['steel-crimson', 'Steel & Crimson', '#374151', '#DC2626', 'Classic'],
  ['onyx-cyan', 'Onyx & Cyan', '#111827', '#06B6D4', 'Classic'],
  ['ash-indigo', 'Ash & Indigo', '#3F3F46', '#4F46E5', 'Classic'],
  ['pewter-amber', 'Pewter & Amber', '#475569', '#F59E0B', 'Classic'],
  ['jet-rose', 'Jet & Rose', '#1F2937', '#E11D48', 'Classic'],
  ['gunmetal-violet', 'Gunmetal & Violet', '#27272A', '#7C3AED', 'Classic'],
  // Blues & Navies (14)
  ['navy-sky', 'Navy & Sky', '#1E3A5F', '#0284C7', 'Blue'],
  ['midnight-cyan', 'Midnight & Cyan', '#0F172A', '#0891B2', 'Blue'],
  ['deep-ocean-gold', 'Deep Ocean & Gold', '#172554', '#CA8A04', 'Blue'],
  ['royal-amber', 'Royal & Amber', '#1D4ED8', '#D97706', 'Blue'],
  ['cobalt-mint', 'Cobalt & Mint', '#1E40AF', '#10B981', 'Blue'],
  ['sapphire-coral', 'Sapphire & Coral', '#1E3A8A', '#F97316', 'Blue'],
  ['azure-slate', 'Azure & Slate', '#0369A1', '#475569', 'Blue'],
  ['cerulean-teal', 'Cerulean & Teal', '#0284C7', '#0D9488', 'Blue'],
  ['denim-rust', 'Denim & Rust', '#2C4A70', '#C2410C', 'Blue'],
  ['prussian-sage', 'Prussian & Sage', '#16324F', '#4D7C0F', 'Blue'],
  ['marine-peach', 'Marine & Peach', '#1B3B6F', '#EA580C', 'Blue'],
  ['pacific-gold', 'Pacific & Gold', '#0C4A6E', '#EAB308', 'Blue'],
  ['nordic-ice', 'Nordic & Ice', '#243B53', '#38BDF8', 'Blue'],
  ['oxford-crimson', 'Oxford & Crimson', '#14213D', '#B91C1C', 'Blue'],
  // Teals & Greens (14)
  ['forest-mint', 'Forest & Mint', '#14532D', '#10B981', 'Green'],
  ['teal-amber', 'Teal & Amber', '#115E59', '#D97706', 'Green'],
  ['emerald-slate', 'Emerald & Slate', '#065F46', '#475569', 'Green'],
  ['pine-gold', 'Pine & Gold', '#1B4332', '#CA8A04', 'Green'],
  ['jade-navy', 'Jade & Navy', '#0F766E', '#1E3A8A', 'Green'],
  ['sage-terracotta', 'Sage & Terracotta', '#3F6212', '#C2410C', 'Green'],
  ['olive-bronze', 'Olive & Bronze', '#365314', '#A16207', 'Green'],
  ['cypress-sky', 'Cypress & Sky', '#134E4A', '#0284C7', 'Green'],
  ['moss-ochre', 'Moss & Ochre', '#2D4A22', '#B45309', 'Green'],
  ['spruce-coral', 'Spruce & Coral', '#0D5C63', '#EA580C', 'Green'],
  ['evergreen-rose', 'Evergreen & Rose', '#064E3B', '#E11D48', 'Green'],
  ['lagoon-indigo', 'Lagoon & Indigo', '#0E7490', '#4338CA', 'Green'],
  ['eucalyptus-charcoal', 'Eucalyptus & Charcoal', '#155E75', '#334155', 'Green'],
  ['fern-plum', 'Fern & Plum', '#166534', '#7E22CE', 'Green'],
  // Purples & Indigos (12)
  ['indigo-coral', 'Indigo & Coral', '#312E81', '#F97316', 'Purple'],
  ['plum-rose', 'Plum & Rose', '#581C87', '#E11D48', 'Purple'],
  ['violet-teal', 'Violet & Teal', '#4C1D95', '#0D9488', 'Purple'],
  ['amethyst-gold', 'Amethyst & Gold', '#6B21A8', '#D97706', 'Purple'],
  ['mulberry-slate', 'Mulberry & Slate', '#701A75', '#475569', 'Purple'],
  ['aubergine-amber', 'Aubergine & Amber', '#4A1D4A', '#F59E0B', 'Purple'],
  ['lavender-navy', 'Lavender & Navy', '#5B21B6', '#1D4ED8', 'Purple'],
  ['iris-cyan', 'Iris & Cyan', '#3730A3', '#06B6D4', 'Purple'],
  ['grape-mint', 'Grape & Mint', '#581C87', '#10B981', 'Purple'],
  ['orchid-crimson', 'Orchid & Crimson', '#86198F', '#BE123C', 'Purple'],
  ['dusk-copper', 'Dusk & Copper', '#3B2F63', '#C2410C', 'Purple'],
  ['twilight-sky', 'Twilight & Sky', '#2E1065', '#0284C7', 'Purple'],
  // Reds, Burgundies & Corals (12)
  ['burgundy-gold', 'Burgundy & Gold', '#7F1D1D', '#CA8A04', 'Warm'],
  ['crimson-slate', 'Crimson & Slate', '#991B1B', '#475569', 'Warm'],
  ['wine-rose', 'Wine & Rose', '#881337', '#F43F5E', 'Warm'],
  ['ruby-navy', 'Ruby & Navy', '#9F1239', '#1E3A8A', 'Warm'],
  ['garnet-teal', 'Garnet & Teal', '#7C2D12', '#0D9488', 'Warm'],
  ['terracotta-olive', 'Terracotta & Olive', '#9A3412', '#4D7C0F', 'Warm'],
  ['rust-slate', 'Rust & Slate', '#B45309', '#334155', 'Warm'],
  ['sienna-cyan', 'Sienna & Cyan', '#92400E', '#0891B2', 'Warm'],
  ['coral-indigo', 'Coral & Indigo', '#C2410C', '#4338CA', 'Warm'],
  ['scarlet-charcoal', 'Scarlet & Charcoal', '#B91C1C', '#1F2937', 'Warm'],
  ['cherry-amber', 'Cherry & Amber', '#BE123C', '#D97706', 'Warm'],
  ['maroon-sage', 'Maroon & Sage', '#6D1D2A', '#4D7C0F', 'Warm'],
  // Earth, Espresso & Golds (10)
  ['espresso-bronze', 'Espresso & Bronze', '#3E2723', '#B45309', 'Earth'],
  ['walnut-teal', 'Walnut & Teal', '#4E342E', '#0F766E', 'Earth'],
  ['mahogany-gold', 'Mahogany & Gold', '#5D2A1A', '#D97706', 'Earth'],
  ['cocoa-sage', 'Cocoa & Sage', '#451A03', '#65A30D', 'Earth'],
  ['umber-blue', 'Umber & Blue', '#573B26', '#2563EB', 'Earth'],
  ['ochre-navy', 'Ochre & Navy', '#854D0E', '#1E3A8A', 'Earth'],
  ['bronze-slate', 'Bronze & Slate', '#78350F', '#475569', 'Earth'],
  ['chestnut-emerald', 'Chestnut & Emerald', '#6C3428', '#059669', 'Earth'],
  ['taupe-crimson', 'Taupe & Crimson', '#57534E', '#DC2626', 'Earth'],
  ['sandstone-indigo', 'Sandstone & Indigo', '#713F12', '#4F46E5', 'Earth'],
];

export const COLOR_THEMES: ColorTheme[] = RAW_THEMES.map(([id, name, main, accent, group]) => ({
  id,
  name,
  main,
  accent,
  muted: `${main}14`,
  textOnMain: '#FFFFFF',
  group,
}));

const svgUrl = (svg: string) => `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;

// All 20 Creative Backgrounds (1 Plain + 19 Patterns, all unlocked)
export const BACKGROUNDS: BackgroundOption[] = [
  { id: 'none', name: 'Plain', cssPattern: () => 'none' },
  {
    id: 'graph',
    name: 'Graph',
    cssPattern: (c) =>
      svgUrl(`<svg xmlns='http://www.w3.org/2000/svg' width='24' height='24'><path d='M24 0H0v24' fill='none' stroke='${c}' stroke-opacity='0.08' stroke-width='1'/></svg>`),
    backgroundSize: '24px 24px',
  },
  {
    id: 'dots',
    name: 'Micro Dots',
    cssPattern: (c) =>
      svgUrl(`<svg xmlns='http://www.w3.org/2000/svg' width='18' height='18'><circle cx='2' cy='2' r='1.2' fill='${c}' fill-opacity='0.11'/></svg>`),
    backgroundSize: '18px 18px',
  },
  {
    id: 'triangle',
    name: 'Triangles',
    cssPattern: (c) =>
      svgUrl(`<svg xmlns='http://www.w3.org/2000/svg' width='36' height='36'><path d='M18 4L32 30H4Z' fill='none' stroke='${c}' stroke-opacity='0.07' stroke-width='1'/></svg>`),
    backgroundSize: '36px 36px',
  },
  {
    id: 'zigzag',
    name: 'Zigzag',
    cssPattern: (c) =>
      svgUrl(`<svg xmlns='http://www.w3.org/2000/svg' width='32' height='16'><path d='M0 8L8 0L16 8L24 0L32 8' fill='none' stroke='${c}' stroke-opacity='0.08' stroke-width='1.2'/></svg>`),
    backgroundSize: '32px 16px',
  },
  {
    id: 'circuit',
    name: 'Circuit',
    cssPattern: (c) =>
      svgUrl(`<svg xmlns='http://www.w3.org/2000/svg' width='48' height='48'><path d='M0 12h16l6 6h14M24 0v14m12 10h12M12 48V32l8-8' fill='none' stroke='${c}' stroke-opacity='0.08' stroke-width='1'/><circle cx='36' cy='18' r='2' fill='${c}' fill-opacity='0.1'/><circle cx='20' cy='24' r='2' fill='${c}' fill-opacity='0.1'/></svg>`),
    backgroundSize: '48px 48px',
  },
  {
    id: 'diagonal',
    name: 'Diagonal Lines',
    cssPattern: (c) =>
      svgUrl(`<svg xmlns='http://www.w3.org/2000/svg' width='20' height='20'><path d='M-2 22L22 -2' stroke='${c}' stroke-opacity='0.07' stroke-width='1'/></svg>`),
    backgroundSize: '20px 20px',
  },
  {
    id: 'crosshatch',
    name: 'Crosshatch',
    cssPattern: (c) =>
      svgUrl(`<svg xmlns='http://www.w3.org/2000/svg' width='22' height='22'><path d='M0 22L22 0M0 0L22 22' stroke='${c}' stroke-opacity='0.055' stroke-width='1'/></svg>`),
    backgroundSize: '22px 22px',
  },
  {
    id: 'hexagon',
    name: 'Hexagon',
    cssPattern: (c) =>
      svgUrl(`<svg xmlns='http://www.w3.org/2000/svg' width='40' height='35'><polygon points='20,1 38,10 38,25 20,34 2,25 2,10' fill='none' stroke='${c}' stroke-opacity='0.07' stroke-width='1'/></svg>`),
    backgroundSize: '40px 35px',
  },
  {
    id: 'waves',
    name: 'Waves',
    cssPattern: (c) =>
      svgUrl(`<svg xmlns='http://www.w3.org/2000/svg' width='48' height='24'><path d='M0 12 Q12 2 24 12 T48 12' fill='none' stroke='${c}' stroke-opacity='0.08' stroke-width='1.2'/></svg>`),
    backgroundSize: '48px 24px',
  },
  {
    id: 'diamonds',
    name: 'Diamonds',
    cssPattern: (c) =>
      svgUrl(`<svg xmlns='http://www.w3.org/2000/svg' width='28' height='28'><path d='M14 2L26 14L14 26L2 14Z' fill='none' stroke='${c}' stroke-opacity='0.07' stroke-width='1'/></svg>`),
    backgroundSize: '28px 28px',
  },
  {
    id: 'plus',
    name: 'Plus Grid',
    cssPattern: (c) =>
      svgUrl(`<svg xmlns='http://www.w3.org/2000/svg' width='28' height='28'><path d='M14 10v8M10 14h8' stroke='${c}' stroke-opacity='0.09' stroke-width='1.2'/></svg>`),
    backgroundSize: '28px 28px',
  },
  {
    id: 'topographic',
    name: 'Contours',
    cssPattern: (c) =>
      svgUrl(`<svg xmlns='http://www.w3.org/2000/svg' width='80' height='80'><circle cx='40' cy='40' r='14' fill='none' stroke='${c}' stroke-opacity='0.06'/><circle cx='40' cy='40' r='28' fill='none' stroke='${c}' stroke-opacity='0.05'/><circle cx='40' cy='40' r='39' fill='none' stroke='${c}' stroke-opacity='0.04'/></svg>`),
    backgroundSize: '80px 80px',
  },
  {
    id: 'corner-glow',
    name: 'Top Glow',
    cssPattern: (c) => `radial-gradient(circle at 92% 4%, ${c}16 0%, transparent 42%)`,
  },
  {
    id: 'dual-glow',
    name: 'Dual Wash',
    cssPattern: (c) =>
      `radial-gradient(circle at 95% 5%, ${c}14 0%, transparent 38%), radial-gradient(circle at 5% 95%, ${c}12 0%, transparent 38%)`,
  },
  {
    id: 'side-stripe',
    name: 'Accent Ribbon',
    cssPattern: (c) => `linear-gradient(90deg, ${c}18 0px, ${c}18 10px, transparent 10px)`,
  },
  {
    id: 'top-ribbon',
    name: 'Header Tint',
    cssPattern: (c) => `linear-gradient(180deg, ${c}10 0px, ${c}05 160px, transparent 160px)`,
  },
  {
    id: 'blueprint',
    name: 'Blueprint',
    cssPattern: (c) =>
      svgUrl(`<svg xmlns='http://www.w3.org/2000/svg' width='40' height='40'><path d='M40 0H0v40' fill='none' stroke='${c}' stroke-opacity='0.09' stroke-width='1'/><path d='M20 0v40M0 20h40' fill='none' stroke='${c}' stroke-opacity='0.045' stroke-width='0.7'/></svg>`),
    backgroundSize: '40px 40px',
  },
  {
    id: 'chevron',
    name: 'Chevron',
    cssPattern: (c) =>
      svgUrl(`<svg xmlns='http://www.w3.org/2000/svg' width='36' height='24'><path d='M0 18L18 6L36 18' fill='none' stroke='${c}' stroke-opacity='0.07' stroke-width='1.1'/></svg>`),
    backgroundSize: '36px 24px',
  },
  {
    id: 'paper-grain',
    name: 'Soft Linen',
    cssPattern: (c) =>
      svgUrl(`<svg xmlns='http://www.w3.org/2000/svg' width='12' height='12'><path d='M0 6h12M6 0v12' stroke='${c}' stroke-opacity='0.035' stroke-width='0.8'/></svg>`),
    backgroundSize: '12px 12px',
  },
];

export const LANGUAGE_PROFICIENCIES = [
  'Native or Bilingual Proficiency',
  'Full Professional Proficiency',
  'Professional Working Proficiency',
  'Limited Working Proficiency',
  'Elementary Proficiency',
];

export const INTEREST_ICONS = [
  'Compass',
  'Camera',
  'BookOpen',
  'Music',
  'Code2',
  'Mountain',
  'Globe',
  'Heart',
  'Cpu',
  'Palette',
  'Bike',
  'Coffee',
  'Leaf',
  'Award',
  'Lightbulb',
  'Rocket',
];

export const PREDEFINED_LAYOUTS: Array<{
  id: string;
  name: string;
  description: string;
  singleColumn: boolean;
  columnBalance: number;
  leftSections: SectionType[];
  rightSections: SectionType[];
}> = [
  {
    id: 'balanced-classic',
    name: 'Classic Split',
    description: 'Experience & Education on the left; Skills, Languages & Achievements on the right.',
    singleColumn: false,
    columnBalance: 8,
    leftSections: ['experience', 'education', 'projects'],
    rightSections: ['skills', 'achievements', 'languages', 'interests'],
  },
  {
    id: 'skills-first',
    name: 'Skills & Projects Focus',
    description: 'Highlights Skills and Projects prominently in a balanced 50/50 split.',
    singleColumn: false,
    columnBalance: 0,
    leftSections: ['skills', 'projects', 'experience'],
    rightSections: ['education', 'certificates', 'achievements', 'languages'],
  },
  {
    id: 'ats-single',
    name: 'Single Column ATS',
    description: 'Linear top-to-bottom layout optimized for strict ATS parsers.',
    singleColumn: true,
    columnBalance: 0,
    leftSections: ['experience', 'projects', 'education', 'skills', 'achievements', 'languages'],
    rightSections: [],
  },
];
