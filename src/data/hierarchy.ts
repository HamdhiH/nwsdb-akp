import { OrgCategory, OrgNode, OrgNodeRecord } from '../types/org';

export const CATEGORY_META: Record<
  OrgCategory,
  {
    label: string;
    shortLabel: string;
    accentBg: string;
    accentText: string;
    accentBorder: string;
    badgeBg: string;
    dotColor: string;
  }
> = {
  executive: {
    label: 'Regional Management',
    shortLabel: 'Regional HQ',
    accentBg: 'bg-sky-600',
    accentText: 'text-sky-700 dark:text-sky-300',
    accentBorder: 'border-sky-300 dark:border-sky-700',
    badgeBg: 'bg-sky-50 dark:bg-sky-950/60',
    dotColor: 'bg-sky-500',
  },
  commercial: {
    label: '1. Commercial Division',
    shortLabel: 'Commercial',
    accentBg: 'bg-teal-600',
    accentText: 'text-teal-700 dark:text-teal-300',
    accentBorder: 'border-teal-300 dark:border-teal-700',
    badgeBg: 'bg-teal-50 dark:bg-teal-950/60',
    dotColor: 'bg-teal-500',
  },
  laboratory: {
    label: '2. Water Quality Lab',
    shortLabel: 'Laboratory',
    accentBg: 'bg-emerald-600',
    accentText: 'text-emerald-700 dark:text-emerald-300',
    accentBorder: 'border-emerald-300 dark:border-emerald-700',
    badgeBg: 'bg-emerald-50 dark:bg-emerald-950/60',
    dotColor: 'bg-emerald-500',
  },
  it: {
    label: '3. Information Technology',
    shortLabel: 'IT & Systems',
    accentBg: 'bg-indigo-600',
    accentText: 'text-indigo-700 dark:text-indigo-300',
    accentBorder: 'border-indigo-300 dark:border-indigo-700',
    badgeBg: 'bg-indigo-50 dark:bg-indigo-950/60',
    dotColor: 'bg-indigo-500',
  },
  engineering: {
    label: '4. Engineering (O&M)',
    shortLabel: 'O&M Eng.',
    accentBg: 'bg-blue-600',
    accentText: 'text-blue-700 dark:text-blue-300',
    accentBorder: 'border-blue-300 dark:border-blue-700',
    badgeBg: 'bg-blue-50 dark:bg-blue-950/60',
    dotColor: 'bg-blue-500',
  },
  social: {
    label: '5. Sociology & Community',
    shortLabel: 'Sociologist',
    accentBg: 'bg-violet-600',
    accentText: 'text-violet-700 dark:text-violet-300',
    accentBorder: 'border-violet-300 dark:border-violet-700',
    badgeBg: 'bg-violet-50 dark:bg-violet-950/60',
    dotColor: 'bg-violet-500',
  },
  mechanical: {
    label: '6. Mechanical & Transport',
    shortLabel: 'Mechanical',
    accentBg: 'bg-amber-600',
    accentText: 'text-amber-700 dark:text-amber-300',
    accentBorder: 'border-amber-300 dark:border-amber-700',
    badgeBg: 'bg-amber-50 dark:bg-amber-950/60',
    dotColor: 'bg-amber-500',
  },
  finance: {
    label: '7. Accounts & Finance',
    shortLabel: 'Accounts',
    accentBg: 'bg-rose-600',
    accentText: 'text-rose-700 dark:text-rose-300',
    accentBorder: 'border-rose-300 dark:border-rose-700',
    badgeBg: 'bg-rose-50 dark:bg-rose-950/60',
    dotColor: 'bg-rose-500',
  },
  area_akkaraipattu: {
    label: '8. Akkaraipattu Area',
    shortLabel: 'Akkaraipattu Area',
    accentBg: 'bg-cyan-600',
    accentText: 'text-cyan-700 dark:text-cyan-300',
    accentBorder: 'border-cyan-300 dark:border-cyan-700',
    badgeBg: 'bg-cyan-50 dark:bg-cyan-950/60',
    dotColor: 'bg-cyan-500',
  },
  area_kalmunai: {
    label: '9. Kalmunai Area',
    shortLabel: 'Kalmunai Area',
    accentBg: 'bg-slate-600',
    accentText: 'text-slate-700 dark:text-slate-300',
    accentBorder: 'border-slate-300 dark:border-slate-600',
    badgeBg: 'bg-slate-100 dark:bg-slate-800/80',
    dotColor: 'bg-slate-500',
  },
};

function makeWssBranch(
  idPrefix: string,
  codePrefix: string,
  wssTitle: string,
  category: OrgCategory,
  location: string,
  opsCadre: number
): OrgNode {
  return {
    id: idPrefix,
    code: codePrefix,
    title: wssTitle,
    subtitle: 'Water Supply Scheme',
    category,
    kind: 'wss',
    approvedCadre: 0,
    location,
    responsibilities: [
      '24/7 potable water distribution & pressure management',
      'Consumer service connections & leak rectification',
      'Daily pumping, chlorination & reservoir monitoring',
    ],
    children: [
      {
        id: `${idPrefix}-oic`,
        code: `${codePrefix}-OIC`,
        title: 'OIC',
        subtitle: `Officer In Charge — ${wssTitle}`,
        category,
        kind: 'supervisory',
        approvedCadre: 1,
        location,
        responsibilities: [
          'Supervise scheme operations, shift rosters & maintenance',
          'Coordinate emergency burst repairs & water quality checks',
          'Report daily production & NRW metrics to Area Engineer',
        ],
        children: [
          {
            id: `${idPrefix}-ops`,
            code: `${codePrefix}-OPS`,
            title: 'OPERATIONAL STAFF',
            subtitle: `Pump Operators, Pipe Fitters, Valve & Treatment Staff`,
            category,
            kind: 'field_group',
            approvedCadre: opsCadre,
            location,
            responsibilities: [
              'Pump house shift operation & intake monitoring',
              'Valve regulation, pipeline maintenance & line repairs',
              'New connection plumbing & meter installation support',
            ],
            children: [],
          },
        ],
      },
    ],
  };
}

export const ORG_HIERARCHY: OrgNode = {
  id: 'rm-om',
  code: 'RM-AKP',
  title: 'REGIONAL MANAGER (O&M)',
  subtitle: 'NWSDB Akkaraipattu Region Head',
  category: 'executive',
  kind: 'executive',
  approvedCadre: 1,
  location: 'Regional Support Centre — Akkaraipattu',
  responsibilities: [
    'Overall Operations & Maintenance leadership for Akkaraipattu Region',
    'Regional budget oversight, NRW reduction & service continuity',
    'Coordination across 9 functional divisions and 13+ WSS units',
  ],
  children: [
    // 1. COMMERCIAL OFFICER
    {
      id: 'div-1-commercial',
      code: 'DIV-01',
      title: '1. COMMERCIAL OFFICER',
      subtitle: 'Revenue, Billing & Customer Relations',
      category: 'commercial',
      kind: 'division_head',
      approvedCadre: 1,
      location: 'Regional Office — Akkaraipattu',
      responsibilities: [
        'Regional revenue collection, billing accuracy & arrears control',
        'Customer grievance resolution & commercial policy compliance',
      ],
      children: [
        {
          id: 'comm-assistant',
          code: 'COM-ASST',
          title: 'COMMERCIAL ASSISTANT',
          subtitle: 'Billing & Field Commercial Coordination',
          category: 'commercial',
          kind: 'supervisory',
          approvedCadre: 1,
          location: 'Regional Office — Akkaraipattu',
          responsibilities: [
            'Supervise meter reading cycles & commercial clerical units',
            'Verify new connection estimates & disconnection orders',
          ],
          children: [
            {
              id: 'comm-mri',
              code: 'COM-MRI',
              title: 'MRI',
              subtitle: 'Meter Reading Inspector',
              category: 'commercial',
              kind: 'supervisory',
              approvedCadre: 2,
              location: 'Akkaraipattu & Kalmunai Zones',
              responsibilities: [
                'Inspect abnormal meter readings & defective consumer meters',
                'Audit meter reader route coverage & spot billing',
              ],
              children: [
                {
                  id: 'comm-meter-readers',
                  code: 'COM-MR',
                  title: 'METER READERS',
                  subtitle: 'Field Meter Reading & Spot Billing Team',
                  category: 'commercial',
                  kind: 'field_group',
                  approvedCadre: 10,
                  location: 'All Regional Billing Routes',
                  responsibilities: [
                    'Monthly consumer meter reading & spot bill delivery',
                    'Report tampered, stuck, or leaking consumer meters',
                  ],
                  children: [],
                },
              ],
            },
            {
              id: 'comm-admin-staff',
              code: 'COM-ADM',
              title: 'ADMINISTRATIVE STAFF',
              subtitle: 'Commercial Clerical & Support Section',
              category: 'commercial',
              kind: 'administrative',
              approvedCadre: 1,
              location: 'Regional Office — Akkaraipattu',
              responsibilities: [
                'Manage commercial correspondence, HR records & customer files',
              ],
              children: [
                {
                  id: 'comm-ma-cr',
                  code: 'COM-MACR',
                  title: 'MA (CR)',
                  subtitle: 'Management Assistant — Customer Relations',
                  category: 'commercial',
                  kind: 'administrative',
                  approvedCadre: 2,
                  location: 'Regional Office — Akkaraipattu',
                  responsibilities: [
                    'Handle new water connection applications & customer inquiries',
                    'Maintain consumer complaint register & SLA tracking',
                  ],
                  children: [],
                },
                {
                  id: 'comm-ma-hr',
                  code: 'COM-MAHR',
                  title: 'MA (HR)',
                  subtitle: 'Management Assistant — Human Resources',
                  category: 'commercial',
                  kind: 'administrative',
                  approvedCadre: 1,
                  location: 'Regional Office — Akkaraipattu',
                  responsibilities: [
                    'Attendance, leave & personnel file administration for Commercial',
                  ],
                  children: [],
                },
                {
                  id: 'comm-ma-rk',
                  code: 'COM-MARK',
                  title: 'MA (RK)',
                  subtitle: 'Management Assistant — Record Keeping',
                  category: 'commercial',
                  kind: 'administrative',
                  approvedCadre: 2,
                  location: 'Regional Office — Akkaraipattu',
                  responsibilities: [
                    'Billing ledgers, disconnection records & archival filing',
                  ],
                  children: [],
                },
                {
                  id: 'comm-office-aid',
                  code: 'COM-OA',
                  title: 'OFFICE AID',
                  subtitle: 'Commercial Section Support Staff',
                  category: 'commercial',
                  kind: 'field_group',
                  approvedCadre: 2,
                  location: 'Regional Office — Akkaraipattu',
                  responsibilities: [
                    'Internal document dispatch, counter support & office upkeep',
                  ],
                  children: [],
                },
              ],
            },
          ],
        },
      ],
    },

    // 2. CHEMIST
    {
      id: 'div-2-chemist',
      code: 'DIV-02',
      title: '2. CHEMIST',
      subtitle: 'Regional Water Quality Control',
      category: 'laboratory',
      kind: 'division_head',
      approvedCadre: 1,
      location: 'Regional Water Quality Lab — Akkaraipattu',
      responsibilities: [
        'Ensure SLS 614 drinking water quality compliance across all WSS & WTP',
        'Supervise chemical dosing optimization & bacteriological testing',
      ],
      children: [
        {
          id: 'lab-assistant',
          code: 'LAB-ASST',
          title: 'LABORATORY ASSISTANT',
          subtitle: 'Analytical Testing & Sampling Lead',
          category: 'laboratory',
          kind: 'technical',
          approvedCadre: 2,
          location: 'Regional Water Quality Lab',
          responsibilities: [
            'Conduct physical, chemical & microbiological water tests',
            'Prepare daily lab test reports & chlorine residual logs',
          ],
          children: [
            {
              id: 'lab-attendant',
              code: 'LAB-ATT',
              title: 'LAB ATTENDANT',
              subtitle: 'Field Sample Collection & Lab Prep',
              category: 'laboratory',
              kind: 'field_group',
              approvedCadre: 3,
              location: 'Regional Lab & WSS Sampling Points',
              responsibilities: [
                'Collect daily water samples from WTPs, reservoirs & distribution taps',
                'Sterilize glassware & maintain lab reagents',
              ],
              children: [
                {
                  id: 'lab-office-aid',
                  code: 'LAB-OA',
                  title: 'OFFICE AID',
                  subtitle: 'Laboratory Support Staff',
                  category: 'laboratory',
                  kind: 'field_group',
                  approvedCadre: 1,
                  location: 'Regional Water Quality Lab',
                  responsibilities: [
                    'Sample log dispatch, lab cleanliness & utility support',
                  ],
                  children: [],
                },
              ],
            },
          ],
        },
      ],
    },

    // 3. SYSTEM ADMINISTRATOR - IT
    {
      id: 'div-3-it',
      code: 'DIV-03',
      title: '3. SYSTEM ADMINISTRATOR - IT',
      subtitle: 'Regional IT Infrastructure & Billing Systems',
      category: 'it',
      kind: 'division_head',
      approvedCadre: 1,
      location: 'IT Unit — Regional Office',
      responsibilities: [
        'Administer regional servers, billing databases & WAN connectivity',
        'Cybersecurity, backups & digital workflow rollouts',
      ],
      children: [
        {
          id: 'it-sys-operator',
          code: 'IT-SOP',
          title: 'SYSTEM OPERATOR',
          subtitle: 'Billing Batch Processing & System Ops',
          category: 'it',
          kind: 'technical',
          approvedCadre: 2,
          location: 'IT Unit — Regional Office',
          responsibilities: [
            'Run billing cycles, upload handheld meter reader data & generate MIS',
          ],
          children: [
            {
              id: 'it-ma-co',
              code: 'IT-MACO',
              title: 'MA (C/O)',
              subtitle: 'Management Assistant — Computer Operator',
              category: 'it',
              kind: 'administrative',
              approvedCadre: 2,
              location: 'IT Unit — Regional Office',
              responsibilities: [
                'Data entry, digital record digitization & helpdesk logging',
              ],
              children: [
                {
                  id: 'it-hw-tech',
                  code: 'IT-HWT',
                  title: 'HARDWARE TECHNICIAN',
                  subtitle: 'PC, Printer & Network Maintenance',
                  category: 'it',
                  kind: 'technical',
                  approvedCadre: 2,
                  location: 'Regional & Area Offices',
                  responsibilities: [
                    'Maintain workstations, printers, spot-billing handhelds & LANs',
                  ],
                  children: [
                    {
                      id: 'it-office-aid',
                      code: 'IT-OA',
                      title: 'OFFICE AID',
                      subtitle: 'IT Unit Support Staff',
                      category: 'it',
                      kind: 'field_group',
                      approvedCadre: 1,
                      location: 'IT Unit — Regional Office',
                      responsibilities: [
                        'Equipment handling, stationery & IT office upkeep',
                      ],
                      children: [],
                    },
                  ],
                },
              ],
            },
          ],
        },
      ],
    },

    // 4. ENGINEER (O&M)
    {
      id: 'div-4-eng-om',
      code: 'DIV-04',
      title: '4. ENGINEER (O&M)',
      subtitle: 'Regional Operations & Maintenance Planning',
      category: 'engineering',
      kind: 'division_head',
      approvedCadre: 1,
      location: 'Regional Engineering Office — Akkaraipattu',
      responsibilities: [
        'Coordinate regional O&M capital works, NRW programs & technical approvals',
        'Supervise engineering assistants, draughting & regional administration',
      ],
      children: [
        {
          id: 'eng-chief-clerk',
          code: 'ENG-CC',
          title: 'CHIEF CLERK',
          subtitle: 'Regional Administration & Establishment Lead',
          category: 'engineering',
          kind: 'supervisory',
          approvedCadre: 1,
          location: 'Regional Office — Akkaraipattu',
          responsibilities: [
            'Lead regional clerical administration, establishment & correspondence',
          ],
          children: [
            {
              id: 'eng-cc-ma-wp',
              code: 'ENG-MAWP',
              title: 'MA (W/P)',
              subtitle: 'Management Assistant — Works & Projects',
              category: 'engineering',
              kind: 'administrative',
              approvedCadre: 2,
              location: 'Regional Office — Akkaraipattu',
              responsibilities: [
                'Tender files, contractor measurement bills & O&M work registers',
              ],
              children: [],
            },
            {
              id: 'eng-cc-ma-hr',
              code: 'ENG-MAHR',
              title: 'MA (HR)',
              subtitle: 'Management Assistant — Establishment & HR',
              category: 'engineering',
              kind: 'administrative',
              approvedCadre: 2,
              location: 'Regional Office — Akkaraipattu',
              responsibilities: [
                'Regional staff transfers, promotions, leave & personal files',
              ],
              children: [],
            },
            {
              id: 'eng-cc-messenger',
              code: 'ENG-MSG',
              title: 'MESSENGER',
              subtitle: 'Regional Dispatch & Mail Courier',
              category: 'engineering',
              kind: 'field_group',
              approvedCadre: 2,
              location: 'Regional Office — Akkaraipattu',
              responsibilities: [
                'Inter-office official mail delivery & bank/postal runs',
              ],
              children: [],
            },
            {
              id: 'eng-cc-office-aid',
              code: 'ENG-CC-OA',
              title: 'OFFICE AID',
              subtitle: 'General Administration Support Staff',
              category: 'engineering',
              kind: 'field_group',
              approvedCadre: 3,
              location: 'Regional Office — Akkaraipattu',
              responsibilities: [
                'Office hospitality, file movement & premises maintenance',
              ],
              children: [],
            },
          ],
        },
        {
          id: 'eng-ea-om',
          code: 'ENG-EAOM',
          title: 'EA - O&M',
          subtitle: 'Engineering Assistant — Operations & Maintenance',
          category: 'engineering',
          kind: 'technical',
          approvedCadre: 2,
          location: 'Regional Engineering Office',
          responsibilities: [
            'Field supervision of O&M rehabilitations, pipe extensions & estimates',
          ],
          children: [
            {
              id: 'eng-ma-stores',
              code: 'ENG-MAST',
              title: 'MA - STORES',
              subtitle: 'Management Assistant — Materials & Inventory',
              category: 'engineering',
              kind: 'administrative',
              approvedCadre: 2,
              location: 'Regional Engineering / Stores',
              responsibilities: [
                'Material requisitions, stock ledgers & pipe/fitting issue tracking',
              ],
              children: [
                {
                  id: 'eng-stores-oa',
                  code: 'ENG-ST-OA',
                  title: 'OFFICE AID',
                  subtitle: 'Stores & Engineering Support Staff',
                  category: 'engineering',
                  kind: 'field_group',
                  approvedCadre: 2,
                  location: 'Regional Stores',
                  responsibilities: [
                    'Stores documentation support & material bin upkeep',
                  ],
                  children: [],
                },
              ],
            },
            {
              id: 'eng-draughtsman',
              code: 'ENG-DRT',
              title: 'DRAUGHTSMAN',
              subtitle: 'CAD Mapping & Network As-Built Drawings',
              category: 'engineering',
              kind: 'technical',
              approvedCadre: 2,
              location: 'Drawing Office — Akkaraipattu',
              responsibilities: [
                'Prepare GIS/CAD pipeline layouts, BOQ drawings & scheme schematics',
              ],
              children: [],
            },
          ],
        },
        {
          id: 'eng-ea-supply',
          code: 'ENG-EASUP',
          title: 'EA - SUPPLY',
          subtitle: 'Engineering Assistant — Water Supply & Distribution',
          category: 'engineering',
          kind: 'technical',
          approvedCadre: 1,
          location: 'Regional Engineering Office',
          responsibilities: [
            'Monitor bulk water supply scheduling, pressure zones & WTP outputs',
          ],
          children: [
            {
              id: 'eng-supply-ma-hr',
              code: 'ENG-SUP-HR',
              title: 'MA (HR)',
              subtitle: 'Management Assistant — Supply Section',
              category: 'engineering',
              kind: 'administrative',
              approvedCadre: 1,
              location: 'Regional Engineering Office',
              responsibilities: [
                'Shift roster coordination & supply unit administrative records',
              ],
              children: [],
            },
          ],
        },
      ],
    },

    // 5. SOCIOLOGIST
    {
      id: 'div-5-sociologist',
      code: 'DIV-05',
      title: '5. SOCIOLOGIST',
      subtitle: 'Community Mobilization & Stakeholder Engagement',
      category: 'social',
      kind: 'division_head',
      approvedCadre: 1,
      location: 'Regional Office — Akkaraipattu',
      responsibilities: [
        'Community awareness on water conservation & hygiene',
        'CBO coordination, school outreach & social impact assessments',
      ],
      children: [],
    },

    // 6. MECHANICAL ENGINEER
    {
      id: 'div-6-mech',
      code: 'DIV-06',
      title: '6. MECHANICAL ENGINEER',
      subtitle: 'Electromechanical Plants, Pumps & Fleet',
      category: 'mechanical',
      kind: 'division_head',
      approvedCadre: 1,
      location: 'Regional Mechanical Unit — Akkaraipattu',
      responsibilities: [
        'Maintenance of high-lift pumps, generators, dosing units & vehicles',
        'Preventive mechanical maintenance across WTPs & WSS pump houses',
      ],
      children: [
        {
          id: 'mech-ea-vehicles',
          code: 'MEC-EA',
          title: 'EA - (MEC) (VEHICLES)',
          subtitle: 'Engineering Assistant — Mechanical & Fleet',
          category: 'mechanical',
          kind: 'technical',
          approvedCadre: 1,
          location: 'Regional Mechanical & Transport Yard',
          responsibilities: [
            'Fleet scheduling, vehicle servicing, fuel audits & breakdown recovery',
          ],
          children: [
            {
              id: 'mech-ma-hr',
              code: 'MEC-MAHR',
              title: 'MA (HR)',
              subtitle: 'Management Assistant — Transport & Fleet Log',
              category: 'mechanical',
              kind: 'administrative',
              approvedCadre: 1,
              location: 'Transport Office — Akkaraipattu',
              responsibilities: [
                'Driver duty rosters, running charts & vehicle insurance renewals',
              ],
              children: [
                {
                  id: 'mech-drivers',
                  code: 'MEC-DRV',
                  title: 'DRIVERS',
                  subtitle: 'Regional Fleet, Bowser & Crew Transport Drivers',
                  category: 'mechanical',
                  kind: 'field_group',
                  approvedCadre: 9,
                  location: 'Regional & Area Transport Pool',
                  responsibilities: [
                    'Operate water bowsers, double cabs, lorries & inspection vehicles',
                    'Maintain daily logbooks & basic vehicle safety checks',
                  ],
                  children: [],
                },
              ],
            },
          ],
        },
      ],
    },

    // 7. ACCOUNTANT
    {
      id: 'div-7-accountant',
      code: 'DIV-07',
      title: '7. ACCOUNTANT',
      subtitle: 'Regional Financial Management & Audit',
      category: 'finance',
      kind: 'division_head',
      approvedCadre: 1,
      location: 'Accounts Division — Regional Office',
      responsibilities: [
        'Regional accounting, payroll, supplier payments & budgetary control',
        'Internal audit compliance & monthly financial reporting to HQ',
      ],
      children: [
        {
          id: 'acc-assistant',
          code: 'ACC-ASST',
          title: 'ACCOUNTS ASSISTANT',
          subtitle: 'Vouchers, Payroll & Ledger Supervision',
          category: 'finance',
          kind: 'supervisory',
          approvedCadre: 2,
          location: 'Accounts Division — Regional Office',
          responsibilities: [
            'Verify payment vouchers, overtime claims & monthly bank reconciliations',
          ],
          children: [
            {
              id: 'acc-cashier',
              code: 'ACC-CSH',
              title: 'CASHIER',
              subtitle: 'Regional Cash Counter & Daily Banking',
              category: 'finance',
              kind: 'administrative',
              approvedCadre: 2,
              location: 'Regional & Collection Counters',
              responsibilities: [
                'Collect consumer water bill payments & new connection deposits',
                'Daily cash balancing & treasury bank deposits',
              ],
              children: [],
            },
            {
              id: 'acc-ma-accounts',
              code: 'ACC-MA',
              title: 'MA (ACCOUNTS)',
              subtitle: 'Management Assistant — Accounts & Payroll',
              category: 'finance',
              kind: 'administrative',
              approvedCadre: 4,
              location: 'Accounts Division — Regional Office',
              responsibilities: [
                'Process salaries, contractor bills, petty cash & utility settlements',
              ],
              children: [],
            },
            {
              id: 'acc-office-aid',
              code: 'ACC-OA',
              title: 'OFFICE AID',
              subtitle: 'Accounts Division Support Staff',
              category: 'finance',
              kind: 'field_group',
              approvedCadre: 2,
              location: 'Accounts Division — Regional Office',
              responsibilities: [
                'Voucher movement, ledger archiving & counter assistance',
              ],
              children: [],
            },
          ],
        },
      ],
    },

    // 8. AREA ENGINEER - AKKARAIPATTU
    {
      id: 'div-8-ae-akp',
      code: 'DIV-08',
      title: '8. AREA ENGINEER - AKKARAIPATTU',
      subtitle: 'Akkaraipattu Operational Area (8 WSS + WTP + Workshop/Store)',
      category: 'area_akkaraipattu',
      kind: 'division_head',
      approvedCadre: 1,
      location: 'Area Engineer Office — Akkaraipattu',
      responsibilities: [
        'Manage all WSS operations, Sagamam WTP, Regional Workshop & Store',
        'Oversee OICs, emergency repairs, NRW & customer service delivery',
      ],
      children: [
        {
          id: 'akp-ea',
          code: 'AKP-EA',
          title: 'EA',
          subtitle: 'Engineering Assistant — Akkaraipattu Area',
          category: 'area_akkaraipattu',
          kind: 'technical',
          approvedCadre: 2,
          location: 'Area Engineer Office — Akkaraipattu',
          responsibilities: [
            'Field inspections, pipeline estimates & technical supervision of WSSs',
          ],
          children: [
            {
              id: 'akp-ma',
              code: 'AKP-MA',
              title: 'MA',
              subtitle: 'Management Assistant — Akkaraipattu Area',
              category: 'area_akkaraipattu',
              kind: 'administrative',
              approvedCadre: 2,
              location: 'Area Engineer Office — Akkaraipattu',
              responsibilities: [
                'Area correspondence, job cards, attendance & consumer logs',
              ],
              children: [
                {
                  id: 'akp-oa',
                  code: 'AKP-OA',
                  title: 'OFFICE AID',
                  subtitle: 'Akkaraipattu Area Office Support',
                  category: 'area_akkaraipattu',
                  kind: 'field_group',
                  approvedCadre: 2,
                  location: 'Area Engineer Office — Akkaraipattu',
                  responsibilities: [
                    'Area office dispatch, filing support & visitor coordination',
                  ],
                  children: [],
                },
              ],
            },
          ],
        },
        makeWssBranch(
          'akp-wss-akkaraipattu',
          'WSS-AKP',
          'AKKARAIPATTU WSS',
          'area_akkaraipattu',
          'Akkaraipattu Town & Suburbs',
          8
        ),
        makeWssBranch(
          'akp-wss-addalaichenai',
          'WSS-ADD',
          'ADDALAICHENAI WSS',
          'area_akkaraipattu',
          'Addalaichenai DS Division',
          6
        ),
        makeWssBranch(
          'akp-wss-oluvil',
          'WSS-OLV',
          'OLUVIL WSS',
          'area_akkaraipattu',
          'Oluvil & University Zone',
          5
        ),
        {
          id: 'akp-regional-workshop',
          code: 'AKP-RWK',
          title: 'REGIONAL WORKSHOP',
          subtitle: 'Pump Overhaul, Welding & Fabrication Yard',
          category: 'area_akkaraipattu',
          kind: 'facility',
          approvedCadre: 6,
          location: 'Akkaraipattu Industrial Yard',
          responsibilities: [
            'Pump motor rewinding, valve fabrication & emergency mechanical repairs',
            'Meter testing bench & heavy pipe welding support',
          ],
          children: [],
        },
        {
          id: 'akp-regional-store',
          code: 'AKP-RST',
          title: 'REGIONAL STORE',
          subtitle: 'Pipes, Fittings, Chemicals & Spare Parts Depot',
          category: 'area_akkaraipattu',
          kind: 'facility',
          approvedCadre: 5,
          location: 'Akkaraipattu Central Store',
          responsibilities: [
            'Receive, store & issue uPVC/DI pipes, valves, meters & alum/chlorine',
            'Maintain stock cards, bin audits & emergency repair kits',
          ],
          children: [],
        },
        makeWssBranch(
          'akp-wss-nintavur',
          'WSS-NTV',
          'NINTAVUR WSS',
          'area_akkaraipattu',
          'Nintavur DS Division',
          5
        ),
        makeWssBranch(
          'akp-wss-irakkamam',
          'WSS-IRK',
          'IRAKKAMAM WSS',
          'area_akkaraipattu',
          'Irakkamam DS Division',
          5
        ),
        {
          id: 'akp-sagamam-wtp',
          code: 'WTP-SGM',
          title: 'SAGAMAM WTP',
          subtitle: 'Sagamam Water Treatment Plant',
          category: 'area_akkaraipattu',
          kind: 'facility',
          approvedCadre: 1,
          location: 'Sagamam Tank / Treatment Complex',
          responsibilities: [
            'Raw water intake, coagulation, sedimentation, filtration & chlorination',
            'Bulk treated water transmission to regional distribution networks',
          ],
          children: [
            {
              id: 'akp-sagamam-wtp-ops',
              code: 'WTP-SGM-OPS',
              title: 'OPERATIONAL STAFF',
              subtitle: 'Treatment Plant Operators, Chemical Dosers & Shift Crew',
              category: 'area_akkaraipattu',
              kind: 'field_group',
              approvedCadre: 9,
              location: 'Sagamam Water Treatment Plant',
              responsibilities: [
                '24/7 treatment plant shift operations & filter backwashing',
                'Alum/lime/chlorine dosing & hourly turbidity/residual monitoring',
              ],
              children: [],
            },
          ],
        },
        makeWssBranch(
          'akp-wss-thirukkovil',
          'WSS-THK',
          'THIRUKKOVIL WSS',
          'area_akkaraipattu',
          'Thirukkovil DS Division',
          5
        ),
        makeWssBranch(
          'akp-wss-pottuvil',
          'WSS-PTV',
          'POTTUVIL WSS',
          'area_akkaraipattu',
          'Pottuvil & Arugam Bay Zone',
          6
        ),
      ],
    },

    // 9. AREA ENGINEER - KALMUNAI
    {
      id: 'div-9-ae-klm',
      code: 'DIV-09',
      title: '9. AREA ENGINEER - KALMUNAI',
      subtitle: 'Kalmunai Operational Area (5 WSS Units)',
      category: 'area_kalmunai',
      kind: 'division_head',
      approvedCadre: 1,
      location: 'Area Engineer Office — Kalmunai',
      responsibilities: [
        'Manage all Kalmunai Area Water Supply Schemes & distribution networks',
        'Oversee OICs, leak repairs, service connections & consumer supply',
      ],
      children: [
        {
          id: 'klm-ea',
          code: 'KLM-EA',
          title: 'EA',
          subtitle: 'Engineering Assistant — Kalmunai Area',
          category: 'area_kalmunai',
          kind: 'technical',
          approvedCadre: 2,
          location: 'Area Engineer Office — Kalmunai',
          responsibilities: [
            'Technical inspections, new main extensions & contractor supervision',
          ],
          children: [
            {
              id: 'klm-ma',
              code: 'KLM-MA',
              title: 'MA',
              subtitle: 'Management Assistant — Kalmunai Area',
              category: 'area_kalmunai',
              kind: 'administrative',
              approvedCadre: 2,
              location: 'Area Engineer Office — Kalmunai',
              responsibilities: [
                'Area correspondence, work orders & staff attendance tracking',
              ],
              children: [
                {
                  id: 'klm-oa',
                  code: 'KLM-OA',
                  title: 'OFFICE AID',
                  subtitle: 'Kalmunai Area Office Support',
                  category: 'area_kalmunai',
                  kind: 'field_group',
                  approvedCadre: 2,
                  location: 'Area Engineer Office — Kalmunai',
                  responsibilities: [
                    'Document dispatch, filing support & area office upkeep',
                  ],
                  children: [],
                },
              ],
            },
          ],
        },
        makeWssBranch(
          'klm-wss-kalmunai',
          'WSS-KLM',
          'KALMUNAI WSS',
          'area_kalmunai',
          'Kalmunai Municipal Zone',
          8
        ),
        makeWssBranch(
          'klm-wss-karaithivu',
          'WSS-KRT',
          'KARAITHIVU WSS',
          'area_kalmunai',
          'Karaithivu DS Division',
          5
        ),
        makeWssBranch(
          'klm-wss-sainthamaruthu',
          'WSS-STM',
          'SAINTHAMARUTHU WSS',
          'area_kalmunai',
          'Sainthamaruthu DS Division',
          5
        ),
        makeWssBranch(
          'klm-wss-maruthamunai',
          'WSS-MRM',
          'MARUTHAMUNAI WSS',
          'area_kalmunai',
          'Maruthamunai Coastal Zone',
          5
        ),
        makeWssBranch(
          'klm-wss-central-camp',
          'WSS-CCP',
          'CENTRAL CAMP WSS',
          'area_kalmunai',
          'Central Camp / Navithanveli Zone',
          5
        ),
      ],
    },
  ],
};

export interface FlatOrgNode {
  node: OrgNode;
  parentId: string | null;
  depth: number;
  pathIds: string[];
  pathTitles: string[];
}

export function flattenHierarchy(root: OrgNode = ORG_HIERARCHY): FlatOrgNode[] {
  const result: FlatOrgNode[] = [];

  function walk(
    node: OrgNode,
    parentId: string | null,
    depth: number,
    pathIds: string[],
    pathTitles: string[]
  ) {
    const nextIds = [...pathIds, node.id];
    const nextTitles = [...pathTitles, node.title];
    result.push({
      node,
      parentId,
      depth,
      pathIds: nextIds,
      pathTitles: nextTitles,
    });
    for (const child of node.children) {
      walk(child, node.id, depth + 1, nextIds, nextTitles);
    }
  }

  walk(root, null, 0, [], []);
  return result;
}

export const FLAT_NODES = flattenHierarchy(ORG_HIERARCHY);

export const NODE_MAP: Record<string, FlatOrgNode> = Object.fromEntries(
  FLAT_NODES.map((entry) => [entry.node.id, entry])
);

export function getSubtreeNodeIds(
  nodeId: string,
  nodeMap: Record<string, FlatOrgNode> = NODE_MAP
): string[] {
  const entry = nodeMap[nodeId];
  if (!entry) return [];
  const ids: string[] = [];
  function collect(n: OrgNode) {
    ids.push(n.id);
    for (const c of n.children) collect(c);
  }
  collect(entry.node);
  return ids;
}

export function getSubtreeApprovedCadre(
  nodeId: string,
  nodeMap: Record<string, FlatOrgNode> = NODE_MAP
): number {
  const ids = getSubtreeNodeIds(nodeId, nodeMap);
  return ids.reduce((sum, id) => sum + (nodeMap[id]?.node.approvedCadre ?? 0), 0);
}

/** Converts a nested `OrgNode` tree into flat adjacency-list rows with deterministic `sortOrder`. */
export function exportDefaultOrgNodeRows(
  root: OrgNode = ORG_HIERARCHY
): OrgNodeRecord[] {
  const rows: OrgNodeRecord[] = [];
  function walk(node: OrgNode, parentId: string | null, sortOrder: number) {
    rows.push({
      id: node.id,
      parentId,
      sortOrder,
      code: node.code,
      title: node.title,
      subtitle: node.subtitle,
      category: node.category,
      kind: node.kind,
      approvedCadre: node.approvedCadre,
      location: node.location,
      responsibilities: [...node.responsibilities],
    });
    node.children.forEach((child, idx) => walk(child, node.id, idx));
  }
  walk(root, null, 0);
  return rows;
}

/** Rebuilds a nested `OrgNode` tree from flat DB rows, guarding against missing/cyclic parent pointers. */
export function buildTreeFromFlatRows(rows: OrgNodeRecord[]): OrgNode {
  if (rows.length === 0) return ORG_HIERARCHY;

  const sorted = [...rows].sort((a, b) => {
    if (a.sortOrder !== b.sortOrder) return a.sortOrder - b.sortOrder;
    return a.title.localeCompare(b.title);
  });

  const byId = new Map<string, OrgNode>();
  for (const r of sorted) {
    byId.set(r.id, {
      id: r.id,
      code: r.code,
      title: r.title,
      subtitle: r.subtitle,
      category: r.category,
      kind: r.kind,
      approvedCadre: r.approvedCadre,
      location: r.location,
      responsibilities: [...r.responsibilities],
      children: [],
    });
  }

  const rootRow =
    sorted.find((r) => r.id === 'rm-om') ??
    sorted.find((r) => r.parentId === null) ??
    sorted[0];
  const rootNode = byId.get(rootRow.id)!;

  for (const r of sorted) {
    if (r.id === rootNode.id) continue;
    const node = byId.get(r.id)!;
    const parent =
      r.parentId && r.parentId !== r.id ? byId.get(r.parentId) : undefined;
    (parent ?? rootNode).children.push(node);
  }

  return rootNode;
}

export interface HierarchyIndex {
  root: OrgNode;
  flatNodes: FlatOrgNode[];
  nodeMap: Record<string, FlatOrgNode>;
}

/** Builds flat list and O(1) lookup map for a live `OrgNode` tree. */
export function buildHierarchyIndex(root: OrgNode): HierarchyIndex {
  const flatNodes = flattenHierarchy(root);
  const nodeMap: Record<string, FlatOrgNode> = Object.fromEntries(
    flatNodes.map((entry) => [entry.node.id, entry])
  );
  return { root, flatNodes, nodeMap };
}
