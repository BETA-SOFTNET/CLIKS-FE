import {
    LayoutDashboard,
    ArrowLeftRight,
    Users,
    Split,
    Layers,
    Target,
    Calculator,
    BarChart3,
    TrendingUp,
    ShoppingBag,
    ShieldCheck,
    Wallet,
    PieChart,
    Sparkles
} from 'lucide-react';

export const CLIKS_MODULES = [
    {
        id: 'dashboard',
        name: 'Cashflow & Books',
        tagline: 'Smart Personal Finance Dashboard',
        description:
            'See your complete financial picture at a glance — income, expenses, net balance, savings rate, and upcoming payments.',
        icon: LayoutDashboard,
        color: 'emerald',
        accentHex: '#059669',
        targetSection: 'sec-cashflow-suite',
        features: [
            'Real-time income vs. expense summary',
            'Net worth & savings rate tracking',
            'Multi-currency & Light/Dark themes',
            'Quick-add entry & dashboard shortcuts'
        ]
    },
    {
        id: 'transactions',
        name: 'Transactions',
        tagline: 'Income, Expenses & Accounts',
        description:
            'Log every rupee across bank accounts, cash, and wallets with category tagging, transfers, and debt tracking.',
        icon: ArrowLeftRight,
        color: 'teal',
        accentHex: '#0D9488',
        targetSection: 'sec-cashflow-suite',
        features: [
            'Income & expense categorization',
            'Bank, cash & wallet account tracking',
            'Account-to-account transfers',
            'Debt & EMI obligation tracking'
        ]
    },
    {
        id: 'people',
        name: 'People Ledger',
        tagline: 'Peer Give & Take Tracking',
        description:
            'Maintain crystal-clear personal ledgers for friends, family, and roommates with automated payment reminders.',
        icon: Users,
        color: 'blue',
        accentHex: '#2563EB',
        targetSection: 'sec-people-split',
        features: [
            'Contact-wise give & take balances',
            'Per-person transaction history',
            'WhatsApp & email payment reminders',
            'Contact classification & records'
        ]
    },
    {
        id: 'split-collect',
        name: 'Split & Collect',
        tagline: 'Effortless Group Expense Splitting',
        description:
            'Split group bills for trips, rent, dinners, and events with automatic settlement calculations.',
        icon: Split,
        color: 'indigo',
        accentHex: '#4F46E5',
        targetSection: 'sec-people-split',
        features: [
            'Equal, custom & itemized splits',
            'Group trip & roommate ledgers',
            'Auto-calculated net settlements',
            'Pending vs. settled status tracking'
        ]
    },
    {
        id: 'segregation',
        name: 'Segregation',
        tagline: 'Smart Salary & Fund Buckets',
        description:
            'Allocate every paycheck into dedicated buckets for Needs, Wants, Savings, Emergency, and Goals.',
        icon: Layers,
        color: 'amber',
        accentHex: '#D97706',
        targetSection: 'sec-segregation-planner',
        features: [
            'Custom income allocation buckets',
            'Monthly category budget limits',
            'Real-time bucket balance tracking',
            'Overspend alerts & visual ratios'
        ]
    },
    {
        id: 'planner',
        name: 'Planner',
        tagline: 'Life-Event & Education Goals',
        description:
            'Plan and fund major life milestones — home, wedding, education, vehicle, and retirement — with clear projections.',
        icon: Target,
        color: 'rose',
        accentHex: '#E11D48',
        targetSection: 'sec-segregation-planner',
        features: [
            'Goal-based Plan Builder & My Plans',
            'Life-Event milestone projections',
            'Dedicated Education Cost Planner',
            'Planned payments & renewal alerts'
        ]
    },
    {
        id: 'falc',
        name: 'Falc Calculators',
        tagline: 'Interactive Financial Calculators',
        description:
            'Make smarter money decisions with built-in calculators for loans, SIPs, Indian income tax, GST, and retirement.',
        icon: Calculator,
        color: 'violet',
        accentHex: '#7C3AED',
        targetSection: 'sec-falc-reports',
        features: [
            'EMI, Loan Eligibility & Prepayment',
            'SIP, FD, RD, PPF & Compounding',
            'Indian Income Tax & HRA (multi-FY)',
            'Year-by-year charts & breakdown tables'
        ]
    },
    {
        id: 'reports',
        name: 'Reports & Tax',
        tagline: 'Visual Statements & Tax Deductions',
        description:
            'Generate categorized financial reports with interactive Bar, Line, and Pie charts plus tax deduction tracking.',
        icon: BarChart3,
        color: 'cyan',
        accentHex: '#0891B2',
        targetSection: 'sec-falc-reports',
        features: [
            'Income & Expense Statements',
            'Category & Source-wise analysis',
            'Tax & Deductions summary',
            'Exportable visual reports'
        ]
    },
    {
        id: 'investments',
        name: 'Investments',
        tagline: 'Wealth & Portfolio Overview',
        description:
            'Track mutual funds, SIPs, crypto/Bitcoin holdings, and overall trading insights in one unified view.',
        icon: TrendingUp,
        color: 'emerald',
        accentHex: '#10B981',
        targetSection: 'sec-ecosystem-tools',
        features: [
            'Mutual Funds & SIP tracking',
            'Crypto & Bitcoin portfolio views',
            'Overall trading performance',
            'Trading docs & market insights'
        ]
    },
    {
        id: 'loyalty',
        name: 'Purchases & Loyalty',
        tagline: 'Connected Store Rewards & CA',
        description:
            'Track purchases at connected CLIKS Business stores, earn loyalty points, and collaborate with your personal CA.',
        icon: ShoppingBag,
        color: 'orange',
        accentHex: '#EA580C',
        targetSection: 'sec-ecosystem-tools',
        features: [
            'Connected merchant purchase history',
            'Loyalty points & tier rewards',
            'Personal CA & Audit collaboration',
            'Bit-Tool quick utility sidebar'
        ]
    }
];

export const ECOSYSTEM_STRIP_ITEMS = [
    {
        id: 'people',
        title: 'People',
        subtitle: 'Peer Give & Take Ledger',
        description:
            'Keep track of every rupee lent or borrowed with friends, family, and roommates. Send polite WhatsApp or email reminders and settle balances cleanly.',
        color: '#059669',
        bgTint: 'from-emerald-500/20 via-teal-500/10 to-transparent',
        highlights: ['Contact-wise net balance', 'WhatsApp & email reminders', 'Full person history']
    },
    {
        id: 'transaction',
        title: 'Transaction',
        subtitle: 'Unified Income & Expense Log',
        description:
            'Record daily income, expenses, and account transfers across cash, bank, and wallets in seconds with smart category tagging.',
        color: '#0D9488',
        bgTint: 'from-teal-500/20 via-emerald-500/10 to-transparent',
        highlights: ['Bank, cash & wallet sync', 'Category & source filters', 'Quick-add entry']
    },
    {
        id: 'segregation',
        title: 'Segregation',
        subtitle: 'Smart Salary & Fund Buckets',
        description:
            'Divide your income into purposeful buckets — Needs, Wants, Savings, and Emergency Funds — so you always know what is safe to spend.',
        color: '#D97706',
        bgTint: 'from-amber-500/20 via-orange-500/10 to-transparent',
        highlights: ['Custom allocation rules', 'Monthly budget caps', 'Visual bucket health']
    },
    {
        id: 'falc',
        title: 'Falc',
        subtitle: 'Financial Calculators Suite',
        description:
            'Run instant projections for Loan EMIs, Prepayments, SIPs, FDs, PPF, and Indian Income Tax with interactive charts and schedules.',
        color: '#7C3AED',
        bgTint: 'from-violet-500/20 via-indigo-500/10 to-transparent',
        highlights: ['5 calculator categories', 'Multi-FY tax engine', 'Amortization tables']
    },
    {
        id: 'planner',
        title: 'Planner',
        subtitle: 'Life-Event & Education Goals',
        description:
            'Turn big life milestones into structured savings plans. Track funding progress for education, home, wedding, or retirement.',
        color: '#E11D48',
        bgTint: 'from-rose-500/20 via-pink-500/10 to-transparent',
        highlights: ['Life-Event roadmap', 'Education cost planner', 'Renewal & bill alerts']
    },
    {
        id: 'split',
        title: 'Split & Collect',
        subtitle: 'Group Bills Without Awkwardness',
        description:
            'Split trip expenses, shared rent, and group dinners with equal or custom shares and see exactly who owes whom.',
        color: '#2563EB',
        bgTint: 'from-blue-500/20 via-sky-500/10 to-transparent',
        highlights: ['Equal & custom splits', 'Group balance sheet', 'One-tap settlement log']
    }
];

export const SUBSCRIPTION_TIERS = [
    {
        name: 'Trial',
        badge: 'Full Exploration',
        tagline: 'Explore all personal finance, planning, and calculator tools.',
        highlight: false
    },
    {
        name: 'Free',
        badge: 'Essential',
        tagline: 'Track daily income, expenses, and peer ledgers effortlessly.',
        highlight: false
    },
    {
        name: 'Plus',
        badge: 'Popular Choice',
        tagline: 'Unlock smart segregation buckets, split groups, and visual reports.',
        highlight: true
    },
    {
        name: 'Pro',
        badge: 'Complete Wealth',
        tagline: 'Full life-event planning, tax deductions, CA access, and cloud storage.',
        highlight: false
    }
];

export const WHY_CHOOSE_BENEFITS = [
    'Unified income, expense & account ledger',
    'Smart salary segregation buckets',
    'Effortless group Split & Collect',
    'Peer Give & Take ledger with reminders',
    'Life-event & education goal planner',
    'Complete Falc financial calculator suite',
    'Interactive Bar, Line & Pie reports',
    'Indian Income Tax & deduction tracking',
    'Connected CLIKS Business loyalty rewards',
    'Personal CA & Audit collaboration',
    'Bit-Tool docked productivity sidebar',
    'B2Auth single sign-on security'
];

export const CASHFLOW_CARDS_DATA = [
    {
        badge: '01 • DASHBOARD',
        title: 'Smart Cashflow',
        subtitle: 'Income, expenses & savings rate in real time',
        points: ['Net balance overview', 'Monthly cashflow trends', 'Multi-currency support']
    },
    {
        badge: '02 • LEDGER',
        title: 'Income & Expense',
        subtitle: 'Every rupee categorized & searchable',
        points: ['Source & category tags', 'Bank, cash & wallet modes', 'Quick-add entry modal']
    },
    {
        badge: '03 • ACCOUNTS',
        title: 'Wallets & Transfers',
        subtitle: 'Unified view of all accounts & debts',
        points: ['Self-transfer tracking', 'Debt & EMI overview', 'Account-wise balances']
    },
    {
        badge: '04 • ALERTS',
        title: 'Planned & Renewals',
        subtitle: 'Never miss a bill or subscription renewal',
        points: ['Upcoming bill reminders', 'Subscription renewal alerts', 'Recurring payment log']
    }
];
