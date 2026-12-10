/**
 * Structured product, discovery-coverage, lifecycle and topology data
 * derived directly from the ACQI module catalogue and product architecture.
 */

export interface ProductSlide {
  id: string;
  tab: string;
  eyebrow: string;
  title: string;
  summary: string;
  image: string;
  alt: string;
  caption: string;
  highlights: string[];
}

export const PRODUCT_SLIDES: ProductSlide[] = [
  {
    id: 'overview',
    tab: 'Workspace overview',
    eyebrow: 'Executive snapshot',
    title: 'See both estates and the deal in a single workspace.',
    summary:
      'Switch cleanly between Buyer, Seller and Deal perspectives. Every headline count for identities, mailboxes, SharePoint sites, devices and enterprise applications links straight back to the underlying discovery run.',
    image: '/images/products/workspace-overview.webp',
    alt: 'ACQI desktop workspace showing Project Halcyon with Northstar Aerospace Ltd as the source estate and Meridian Industrial Holdings as the destination estate, displaying 2,094 consolidated objects across people, computers, mailboxes, SharePoint sites and enterprise applications.',
    caption: 'Sample deal workspace (Project Halcyon): Northstar Aerospace Ltd into Meridian Industrial Holdings.',
    highlights: [
      'Source estate and destination baseline held side by side',
      'Buyer, Seller and Deal perspectives over the same record',
      'Honest coverage status that flags unconfigured or unread areas',
    ],
  },
  {
    id: 'discovery',
    tab: 'Discovery Hub',
    eyebrow: '240 read-only modules',
    title: 'Run scoped, read-only discovery across cloud and on-premises systems.',
    summary:
      'Select only the workloads your security review has approved. Each module connects from inside your infrastructure using read-only credentials and writes timestamped, inspectable evidence.',
    image: '/images/products/discovery.webp',
    alt: 'ACQI Discovery Hub displaying Azure and Microsoft 365 discovery modules including Azure Resources, Entra Sign-In Analytics, Administrative Units, Named Locations, Function Apps, Key Vault Access and Managed Identities.',
    caption: 'ACQI Discovery Hub: scoped Azure and Microsoft 365 module catalogue with run timestamps and record counts.',
    highlights: [
      '240 runnable modules spanning 13 technology families',
      'Read-only credentials enforced before collection begins',
      'Per-module completion status, run age and record counts',
    ],
  },
  {
    id: 'diligence',
    tab: 'Deal & due diligence',
    eyebrow: 'Commercial meets technical',
    title: 'Tie technical findings directly to the deal diligence tracks.',
    summary:
      'Keep IT discovery connected to financial, legal, HR and commercial due diligence. When an IT scan surfaces overlapping licences, unowned applications or security exposure, the deal team sees the evidence immediately.',
    image: '/images/products/governance.webp',
    alt: 'ACQI Due Diligence tracker showing completion progress across Financial, Legal, Operational and IT, Human Resources and Commercial tracks alongside direct Import from Discovery controls.',
    caption: 'ACQI Deal workspace: multi-track due diligence seeded directly from IT discovery evidence.',
    highlights: [
      'Financial, legal, IT, HR and commercial tracks in one place',
      'One-click import from discovery findings into the IT track',
      'Clear ownership, red-flag registers and stage-gate sign-off',
    ],
  },
  {
    id: 'health',
    tab: 'Discovery health',
    eyebrow: 'Provenance & quality',
    title: 'Know what was read, what was missed and how reliable each source is.',
    summary:
      'No quiet fallbacks to zero. ACQI scores module run health and data completeness openly so teams can tell the difference between an empty system and a scan that lacked permissions.',
    image: '/images/products/health.webp',
    alt: 'ACQI Discovery Health Dashboard displaying module success rates, quality scores and per-module health cards for AzureDevice, AzureSQL, CitrixXenApp, DockerDiscovery, HyperVDiscovery and ActiveDirectory.',
    caption: 'ACQI Discovery Health Dashboard: per-module success rates, run counts and accuracy visibility.',
    highlights: [
      'Per-module success rate, run count and quality visibility',
      'Distinguishes verified empty estates from permission gaps',
      'Full run audit trail showing which credential read each source',
    ],
  },
];

export interface ProofMetric {
  value: string;
  count?: number;
  suffix?: string;
  label: string;
  detail: string;
}

export const PROOF_METRICS: ProofMetric[] = [
  {
    value: '240',
    count: 240,
    label: 'Discovery modules',
    detail: 'Read-only collectors covering cloud, identity, infrastructure and SaaS.',
  },
  {
    value: '13',
    count: 13,
    label: 'Technology families',
    detail: 'From Microsoft 365, Azure and Active Directory to AWS, VMware and enterprise apps.',
  },
  {
    value: 'Read-only',
    label: 'Collection posture',
    detail: 'Discovery reads authorised endpoints and never writes changes to the source estate.',
  },
  {
    value: '100% Local',
    label: 'Data boundary',
    detail: 'Installed inside your own infrastructure. No source estate data leaves your environment.',
  },
];

export interface LifecycleStage {
  id: string;
  num: string;
  title: string;
  short: string;
  owner: string;
  headline: string;
  summary: string;
  outputs: string[];
  question: string;
}

export const LIFECYCLE_STAGES: LifecycleStage[] = [
  {
    id: 'discover',
    num: '01',
    title: 'Discover',
    short: 'See the estate clearly',
    owner: 'IT Architecture & Security',
    headline: 'Read the source estate where it already runs.',
    summary:
      'Connect read-only modules to Microsoft 365, Entra ID, Azure, Active Directory, AWS, Google Cloud, VMware, endpoints, networks and SaaS applications. Every run writes raw, timestamped evidence inside your own boundary.',
    outputs: [
      'Scoped source register showing every endpoint and credential used',
      'Immutable per-run evidence files with collection timestamps',
      'Explicit gap register listing anything unreachable or excluded',
    ],
    question: 'What is actually running across identities, cloud, apps and sites?',
  },
  {
    id: 'consolidate',
    num: '02',
    title: 'Consolidate',
    short: 'Build one canonical record',
    owner: 'Data & Enterprise Architecture',
    headline: 'Bring people, apps, licences and sites into one attributed view.',
    summary:
      'Match records across directories, HR exports, cloud tenants and endpoint tools using transparent rules. When two systems disagree, ACQI keeps both readings visible with their timestamps so a person can make an audited call.',
    outputs: [
      'Unified views of people, applications, workspaces, sites and licences',
      'Reversible matching rules with full source attribution per field',
      'Open conflict register flagging disagreements before planning starts',
    ],
    question: 'Where do our inventories disagree, and which source is right?',
  },
  {
    id: 'assess',
    num: '03',
    title: 'Assess',
    short: 'Connect technology to the deal',
    owner: 'Deal Team, Finance & Security',
    headline: 'Price risk, licensing overlap and security gaps from live facts.',
    summary:
      'Feed the consolidated estate directly into due diligence tracks, licensing analysis, security posture checks and deal economics. Because finance and IT read the same record, the diligence pack and the integration plan stay aligned.',
    outputs: [
      'Duplicate licence and renewal exposure mapped to active assignments',
      'Identity, privilege and application exposure findings with evidence links',
      'Board-ready diligence appendices tied back to real estate data',
    ],
    question: 'Which risks or hidden IT costs change our valuation or Day-1 scope?',
  },
  {
    id: 'plan',
    num: '04',
    title: 'Plan for Day 1',
    short: 'Sequence by dependency',
    owner: 'Integration Management Office',
    headline: 'Organise waves, dependencies and readiness gates before change begins.',
    summary:
      'Map application couplings, shared services, identity prerequisites and contract lead times so your delivery team and specialist migration tools work from a proven dependency graph rather than guesswork.',
    outputs: [
      'Dependency-led wave plans and readiness checklists',
      'Identity, domain and application mapping registers for review',
      'Formal go/no-go gates with named owners and sign-off history',
    ],
    question: 'What must be true before each workload or business unit can move?',
  },
  {
    id: 'operate',
    num: '05',
    title: 'Operate & hand over',
    short: 'Preserve institutional memory',
    owner: 'IT Operations & CFO Office',
    headline: 'Keep decisions, transition services and savings legible after close.',
    summary:
      'Track hypercare issues, Transition Services Agreements (TSAs), contract renewals and deferred decommissions in one estate journal so the operational team inherits full context long after advisers leave.',
    outputs: [
      '100-day estate decision journal attached to the workloads it covers',
      'TSA exit milestones, renewal calendar and supplier harmonisation log',
      'Modelled versus observed savings tracked with named owners',
    ],
    question: 'Why was a system deferred, when does the TSA end, and did the saving land?',
  },
];

export interface ModuleFamily {
  id: string;
  name: string;
  count: number;
  category: 'cloud' | 'identity' | 'infrastructure' | 'apps';
  summary: string;
  examples: string[];
}

export const MODULE_FAMILIES: ModuleFamily[] = [
  {
    id: 'azure',
    name: 'Microsoft Azure',
    count: 44,
    category: 'cloud',
    summary: 'Subscriptions, management groups, VMs, Key Vault access, RBAC, App Services, Functions, Log Analytics, Azure SQL, Hybrid Benefit and cost consumption.',
    examples: ['AzureInfra', 'AzureKeyVaultAccess', 'AzureConditionalAccess', 'AzureRBAC', 'AzureHybridBenefit', 'AzureConsumption'],
  },
  {
    id: 'm365',
    name: 'Microsoft 365 & Entra ID',
    count: 29,
    category: 'identity',
    summary: 'Users, groups, Exchange Online, SharePoint, OneDrive, Teams, Intune, DLP policies, Access Reviews, Conditional Access and enterprise app consents.',
    examples: ['Exchange', 'EntraIDSecurity', 'ConditionalAccess', 'DLP', 'AccessReview', 'EntraTenantReadiness'],
  },
  {
    id: 'saas',
    name: 'Enterprise SaaS',
    count: 28,
    category: 'apps',
    summary: 'Workspace and collaboration estates including Google Workspace, Confluence, GitHub Enterprise, Asana, BambooHR, Coupa, JFrog and identity brokers.',
    examples: ['GoogleWorkspace', 'GitHubEnterprise', 'Confluence', 'BambooHR', 'Coupa', 'IdentityNow'],
  },
  {
    id: 'security',
    name: 'Security & Compliance',
    count: 24,
    category: 'identity',
    summary: 'AD attack paths, certificate authorities, endpoint protection, cloud security posture, compliance signals and privileged access exposure.',
    examples: ['AttackPathAnalysis', 'CloudSecurityPosture', 'CertificateAuthority', 'EndpointProtection', 'Compliance', 'HardwareInventory'],
  },
  {
    id: 'network',
    name: 'Network & Edge',
    count: 14,
    category: 'infrastructure',
    summary: 'DNS and DHCP, Cisco switches, Meraki, Citrix NetScaler, network topology, device inventories and configuration baselines.',
    examples: ['NetworkTopology', 'DNSDHCP', 'CiscoSwitchConfig', 'Meraki', 'NetScalerConfig', 'NetworkDeviceInventory'],
  },
  {
    id: 'virtualisation',
    name: 'Virtualisation & Containers',
    count: 11,
    category: 'infrastructure',
    summary: 'VMware vSphere hosts and contention, Hyper-V, XenServer, Docker and Kubernetes clusters.',
    examples: ['VMware', 'VMwareHostContention', 'HyperV', 'Kubernetes', 'Docker', 'XenServer'],
  },
  {
    id: 'storage',
    name: 'Storage & Backup',
    count: 9,
    category: 'infrastructure',
    summary: 'File servers, enterprise storage arrays, NetApp ONTAP, Veeam and backup recovery posture.',
    examples: ['FileServer', 'NetAppOntap', 'Veeam', 'BackupRecovery', 'EnterpriseStorage', 'StorageArray'],
  },
  {
    id: 'database',
    name: 'Databases & Data Platforms',
    count: 6,
    category: 'apps',
    summary: 'SQL Server, Oracle, Databricks and schema inventories for dependency and licensing analysis.',
    examples: ['SQLServer', 'Oracle', 'Databricks', 'DatabaseSchema', 'SQLServerConfig', 'OracleConfig'],
  },
  {
    id: 'ai',
    name: 'AI Agents & Telemetry',
    count: 6,
    category: 'apps',
    summary: 'Non-human AI agent principal inventories (Copilot, Power Platform, Teams), application performance telemetry and stakeholder mapping.',
    examples: ['AIAgent', 'AppPerformance', 'Stakeholder', 'DecisionMaker', 'UserPersona', 'PatentLandscape'],
  },
  {
    id: 'ad',
    name: 'Active Directory',
    count: 2,
    category: 'identity',
    summary: 'On-premises forest topology, domains, OUs, trusts, GPOs, stale accounts and privileged group hygiene.',
    examples: ['ActiveDirectory', 'ActiveDirectorySecurity'],
  },
  {
    id: 'web-legacy',
    name: 'Host Services & Legacy',
    count: 5,
    category: 'infrastructure',
    summary: 'Windows services, scheduled tasks, cross-platform SSH hosts, firewall rules and batch workloads.',
    examples: ['WindowsServices', 'ScheduledTask', 'SSHCrossPlatform', 'PerAppFirewallRule', 'MultiJobDetection'],
  },
  {
    id: 'multi-cloud',
    name: 'Multi-Cloud & Core Estate',
    count: 62,
    category: 'cloud',
    summary: 'AWS EC2/S3/RDS/IAM, Google Cloud, Citrix XenApp, application dependency mapping, right-sizing and TCO estimators.',
    examples: ['AWSCloudInfrastructure', 'ApplicationDependencyMapping', 'CitrixXenApp', 'CloudRightSizingAdvisor', 'CloudTcoEstimator', 'AppRegistration'],
  },
];

export interface TopologyNodeInfo {
  id: string;
  label: string;
  group: 'deal' | 'estate' | 'governance' | 'outcome';
  metric: string;
  detail: string;
  provenance: string;
}

export const TOPOLOGY_NODES: TopologyNodeInfo[] = [
  {
    id: 'thesis',
    label: 'Deal thesis',
    group: 'deal',
    metric: '£2.1m modelled saving',
    detail: 'Commercial assumption for consolidating overlapping productivity, collaboration and security licences across the combined business.',
    provenance: 'Linked directly to deal economics and IC sign-off notes.',
  },
  {
    id: 'source-estate',
    label: 'Source estate',
    group: 'estate',
    metric: '2,094 consolidated objects',
    detail: 'Read-only inventory gathered inside your environment across Entra ID, Active Directory, Microsoft 365, endpoints and cloud subscriptions.',
    provenance: 'Collected via scoped read-only credentials with run timestamps.',
  },
  {
    id: 'identities',
    label: 'Identities & access',
    group: 'estate',
    metric: '486 people · 38 disabled',
    detail: 'Directory users reconciled against payroll and active sign-in logs so leavers, shared accounts and unowned service principals stand out immediately.',
    provenance: 'Cross-checked across ActiveDirectory, EntraID and AzureADSignIn modules.',
  },
  {
    id: 'apps-licences',
    label: 'Apps & licences',
    group: 'estate',
    metric: '52 apps · 17 vendors',
    detail: 'Entitlements compared against actual assignment and sign-in usage, highlighting duplicate vendors and renewal notice deadlines.',
    provenance: 'Attributed to licensing contracts and live tenant assignment reads.',
  },
  {
    id: 'day1-gate',
    label: 'Day-1 readiness gate',
    group: 'governance',
    metric: 'Dependencies & risks',
    detail: 'Open conflicts, security exposures and blocking prerequisites assigned to named owners before any Day-1 cut-over decision is approved.',
    provenance: 'Every sign-off records who approved it and which evidence set they saw.',
  },
  {
    id: 'realised',
    label: 'Verified outcome',
    group: 'outcome',
    metric: 'Modelled vs observed',
    detail: 'Post-close tracking compares expected savings and TSA exit dates against observed run-rate reality, keeping institutional memory intact.',
    provenance: 'Tracked in the 100-day estate journal with revisit dates.',
  },
];
