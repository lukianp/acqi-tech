/**
 * Single source of truth for acqi.tech identity, navigation, and desk contacts.
 * Enforced by scripts/content-checks.mjs: British English, zero em dashes,
 * zero hype adjectives, honest legal and certification status.
 */

export const SITE = {
  name: 'ACQI Technologies',
  legalName: 'ACQI Technologies (in formation)',
  domain: 'acqi.tech',
  origin: 'https://acqi.tech',
  tagline: 'Acquisition intelligence, installed in your environment.',
  description:
    'ACQI is installed enterprise software that discovers, consolidates and analyses an acquired company IT estate inside your own infrastructure, giving deal and IT teams clear evidence before Day 1.',
  operationsEmail: 'operations@acqi.ai',
  generalEmail: 'hello@acqi.tech',
  securityEmail: 'security@acqi.tech',
  privacyEmail: 'privacy@acqi.tech',
  supportEmail: 'support@acqi.tech',
  post: 'Registered office to be confirmed on incorporation.',
} as const;

export const DESKS = [
  {
    name: 'ACQI Front Desk',
    email: 'operations@acqi.ai',
    alias: 'hello@acqi.tech',
    summary: 'Scoping calls, product walkthroughs, licensing quotes and preview invitations. Straight to Lukian and the team.',
  },
  {
    name: 'Customer Support Desk',
    email: 'support@acqi.tech',
    alias: 'operations@acqi.ai',
    summary: 'Deployment guidance and engineering help for teams running an installed evaluation or pilot.',
  },
  {
    name: 'Security & Privacy Desk',
    email: 'security@acqi.tech',
    alias: 'privacy@acqi.tech',
    summary: 'Security questionnaires, vulnerability disclosures, data-handling reviews and privacy requests.',
  },
] as const;

export const PRIMARY_NAV = [
  { href: '/platform/', label: 'Platform' },
  { href: '/services/', label: 'Services' },
  { href: '/security/', label: 'Security' },
  { href: '/support/', label: 'Field notes' },
  { href: '/company/', label: 'Company' },
  { href: '/contact/', label: 'Contact' },
] as const;

export const FOOTER_COLUMNS = [
  {
    title: 'Platform',
    links: [
      { href: '/platform/', label: 'Overview & modules' },
      { href: '/security/', label: 'Security & trust' },
      { href: '/status/', label: 'Current status' },
      { href: '/billing/', label: 'Licensing & billing' },
    ],
  },
  {
    title: 'Working with us',
    links: [
      { href: '/services/', label: 'Deployment services' },
      { href: '/support/', label: 'Field notes' },
      { href: '/company/', label: 'About ACQI' },
      { href: '/contact/', label: 'Contact the team' },
    ],
  },
  {
    title: 'Legal & policies',
    links: [
      { href: '/legal/privacy/', label: 'Privacy notice' },
      { href: '/legal/terms/', label: 'Terms of use' },
      { href: '/legal/acceptable-use/', label: 'Acceptable use' },
      { href: '/.well-known/security.txt', label: 'security.txt' },
    ],
  },
] as const;
