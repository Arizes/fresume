import { ResumeDocument } from '../types/resume';
import { estimateResumeExperienceYears, extractResumePlainText } from './jobMatcher';

export type SalaryMarketId =
  | 'us-tier1'
  | 'us-national'
  | 'us-remote'
  | 'uk-london'
  | 'eu-west'
  | 'canada'
  | 'australia'
  | 'india';

export interface SalaryMarketOption {
  id: SalaryMarketId;
  label: string;
  currency: string;
  multiplier: number;
}

export const SALARY_MARKETS: SalaryMarketOption[] = [
  { id: 'us-tier1', label: 'US — SF / NYC / Seattle', currency: '$', multiplier: 1.24 },
  { id: 'us-national', label: 'US — National Average', currency: '$', multiplier: 1.0 },
  { id: 'us-remote', label: 'US — Remote', currency: '$', multiplier: 1.08 },
  { id: 'uk-london', label: 'UK — London', currency: '£', multiplier: 0.72 },
  { id: 'eu-west', label: 'Western Europe (DE/NL/DK)', currency: '€', multiplier: 0.78 },
  { id: 'canada', label: 'Canada (Toronto/Vancouver)', currency: 'CA$', multiplier: 1.05 },
  { id: 'australia', label: 'Australia (Sydney/Melbourne)', currency: 'A$', multiplier: 1.15 },
  { id: 'india', label: 'India (Bengaluru/Mumbai)', currency: '₹', multiplier: 24.0 },
];

export interface SalaryEstimate {
  currency: string;
  roleBand: string;
  p25: number;
  median: number;
  p75: number;
  p90: number;
  estimatedTotalCompMedian: number;
  skillPremiumPct: number;
  matchedPremiumSkills: string[];
  negotiationPoints: string[];
}

const ROLE_BASELINES: Array<{ label: string; pattern: RegExp; baseUsd: number }> = [
  { label: 'Executive / VP / C-Suite', pattern: /\b(vp|vice president|cto|ceo|cpo|cfo|chief|director|head of)\b/i, baseUsd: 215000 },
  { label: 'Machine Learning / AI Engineer', pattern: /\b(ai|ml|machine learning|llm|deep learning)\b/i, baseUsd: 162000 },
  { label: 'Staff / Principal Engineer', pattern: /\b(staff|principal|architect)\b/i, baseUsd: 175000 },
  { label: 'Software / Full-Stack Engineer', pattern: /\b(software|full[\s-]?stack|frontend|backend|developer|engineer|devops|sre)\b/i, baseUsd: 132000 },
  { label: 'Product Manager', pattern: /\b(product manager|product lead|product owner)\b/i, baseUsd: 138000 },
  { label: 'Data Scientist / Analytics', pattern: /\b(data scientist|data engineer|data analyst|analytics|bi)\b/i, baseUsd: 122000 },
  { label: 'UX / Product Designer', pattern: /\b(designer|ux|ui|product design)\b/i, baseUsd: 118000 },
  { label: 'Finance / Consulting / Strategy', pattern: /\b(finance|financial|investment|consultant|strategy|operations)\b/i, baseUsd: 116000 },
  { label: 'Marketing / Growth / Sales', pattern: /\b(marketing|growth|seo|account executive|sales|brand)\b/i, baseUsd: 102000 },
  { label: 'Student / Entry / Intern', pattern: /\b(intern|internship|student|graduate|entry|junior)\b/i, baseUsd: 72000 },
];

const PREMIUM_SKILLS: Array<[string, RegExp, number]> = [
  ['AI / LLMs', /\b(llm|genai|anthropic|openai|pytorch|machine learning)\b/i, 9],
  ['System Design / Distributed Systems', /\b(system design|distributed|microservices|architecture)\b/i, 6],
  ['Cloud / Kubernetes', /\b(aws|gcp|azure|kubernetes|terraform)\b/i, 5],
  ['TypeScript / React', /\b(typescript|react|next\.js)\b/i, 4],
  ['SQL / Data Modeling', /\b(sql|snowflake|dbt|postgresql)\b/i, 4],
  ['Leadership / P&L', /\b(p&l|mentored|led a team|director|stakeholder)\b/i, 6],
];

function roundMoney(val: number, currency: string): number {
  if (currency === '₹') {
    return Math.round(val / 50000) * 50000;
  }
  return Math.round(val / 1000) * 1000;
}

export function formatSalary(amount: number, currency: string): string {
  if (currency === '₹') {
    const lakhs = (amount / 100000).toFixed(1);
    return `₹${lakhs}L`;
  }
  return `${currency}${Math.round(amount / 1000)}k`;
}

export function estimateMarketSalary(params: {
  doc: ResumeDocument;
  roleTitle: string;
  yearsExperience: number;
  marketId: SalaryMarketId;
}): SalaryEstimate {
  const market = SALARY_MARKETS.find((m) => m.id === params.marketId) || SALARY_MARKETS[1];
  const roleStr = params.roleTitle.trim() || params.doc.header.title || 'Software Engineer';
  const matchedBaseline =
    ROLE_BASELINES.find((r) => r.pattern.test(roleStr)) || {
      label: 'General Professional',
      baseUsd: 95000,
    };

  const resumeText = extractResumePlainText(params.doc);
  const matchedPremiumSkills: string[] = [];
  let skillPremiumPct = 0;
  for (const [label, re, pct] of PREMIUM_SKILLS) {
    if (re.test(resumeText)) {
      matchedPremiumSkills.push(label);
      skillPremiumPct += pct;
    }
  }
  skillPremiumPct = Math.min(22, skillPremiumPct);

  // Experience multiplier curve (caps cleanly around 15 yrs)
  const yrs = Math.max(0, Math.min(20, params.yearsExperience));
  const expFactor = 0.72 + Math.min(yrs, 14) * 0.052;
  const skillFactor = 1 + skillPremiumPct / 100;

  const rawMedian = matchedBaseline.baseUsd * expFactor * skillFactor * market.multiplier;
  const p25 = roundMoney(rawMedian * 0.84, market.currency);
  const median = roundMoney(rawMedian, market.currency);
  const p75 = roundMoney(rawMedian * 1.18, market.currency);
  const p90 = roundMoney(rawMedian * 1.36, market.currency);
  const estimatedTotalCompMedian = roundMoney(rawMedian * 1.14, market.currency);

  const estYrs = estimateResumeExperienceYears(params.doc);
  const negotiationPoints: string[] = [
    `Anchor in the ${formatSalary(median, market.currency)}–${formatSalary(p75, market.currency)} base range (P50–P75 for ${matchedBaseline.label} with ${yrs} yrs experience in ${market.label}).`,
  ];
  if (matchedPremiumSkills.length > 0) {
    negotiationPoints.push(
      `Highlight high-demand skill premium (+${skillPremiumPct}%): ${matchedPremiumSkills.slice(0, 3).join(', ')}.`
    );
  }
  if (estYrs >= 5) {
    negotiationPoints.push(
      'Negotiate total compensation holistically — ask about equity/RSUs, performance bonus targets, and sign-on bonus if base is band-capped.'
    );
  } else {
    negotiationPoints.push(
      'Lead with quantified outcomes from your top resume bullets and ask for a 6-month compensation review tied to clear KPIs.'
    );
  }

  return {
    currency: market.currency,
    roleBand: matchedBaseline.label,
    p25,
    median,
    p75,
    p90,
    estimatedTotalCompMedian,
    skillPremiumPct,
    matchedPremiumSkills,
    negotiationPoints,
  };
}
