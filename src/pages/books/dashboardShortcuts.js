import { Calculator, Landmark, ShoppingCart, Banknote, TrendingDown, BarChart3, Gift, Award, Users, CreditCard, Target, Split, Calendar, Contact2 } from 'lucide-react';

export const MASTER_SHORTCUTS = [
    { id: 'accounts', label: 'Accounts', path: '/books/accounting', icon: Calculator, color: '#1B6B3A' },
    { id: 'loan_map', label: 'Loan Map', path: '/books/accounting#loan-map', icon: Landmark, color: '#1B6B3A' },
    { id: 'purchases', label: 'Purchases', path: '/books/purchase-details', icon: ShoppingCart, color: '#F59E0B' },
    { id: 'income', label: 'Income', path: '/books/income', icon: Banknote, color: '#10B981' },
    { id: 'expense', label: 'Expense', path: '/books/expenses', icon: TrendingDown, color: '#DC2626' },
    { id: 'report', label: 'Report', path: '/books', icon: BarChart3, color: '#4F46E5' },
    { id: 'refer_earn', label: 'Refer & Earn', path: '/refer-earn', action: 'referral_modal', icon: Gift, color: '#8B5CF6' },
    { id: 'loyalty_rewards', label: 'Loyalty Rewards', path: '/books/purchase-details', icon: Award, color: '#EC4899' },
    { id: 'people', label: 'People', path: '/payments/people', icon: Users, color: '#2563EB' },
    { id: 'transaction', label: 'Transaction', path: '/payments/transactions', icon: CreditCard, color: '#0D9488' },
    { id: 'segregation', label: 'Segregation', path: '/payments/segregation', icon: Target, color: '#7C3AED' },
    { id: 'split_collect', label: 'Split & Collect', path: '/payments/split-collect', icon: Split, color: '#059669' },
    { id: 'planner', label: 'Planner', path: '/payments/plan', icon: Calendar, color: '#0284C7' },
    { id: 'contacts', label: 'Contacts', path: '/payments/people?tab=contacts', icon: Contact2, color: '#0891B2' },
    { id: 'calculators', label: 'Financial Calculators', path: '/books/financial-calculators', icon: Calculator, color: '#1B6B3A' },
];
