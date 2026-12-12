import { useAuth } from '../context';
import { reconcileFinancialActivity } from '../lib/financialActivity';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { expensesService, incomeService, transactionsService } from '../services';
import { extractBookEntries, findMatchingTransaction, normalizeBookEntry, refreshBookEntryViews } from '../lib/bookEntry';

export function bookEntriesQuery(type) {
    const isIncome = type === 'income';
    return {
        queryKey: [isIncome ? 'income' : 'expenses'],
        queryFn: isIncome ? incomeService.getIncome : expensesService.getExpenses,
        select: response => extractBookEntries(response, type).map(record => normalizeBookEntry(record, type)),
    };
}

export default function useBookEntries(type) {
    const queryClient = useQueryClient();
    const isIncome = type === 'income';
    const { isSwitchingAccount } = useAuth();
    const query = useQuery({ ...bookEntriesQuery(type), enabled: !isSwitchingAccount });
    const transactions = useQuery({
        queryKey: ['transactions'],
        queryFn: transactionsService.getTransactions,
        enabled: !isSwitchingAccount,
    });
    const data = isSwitchingAccount ? undefined : reconcileFinancialActivity(type, query.data, transactions.data, { includeUnposted: true });

    const deleteMutation = useMutation({
        retry: false,
        mutationFn: async (entry) => {
            if (entry.transactionOnly) {
                await transactionsService.deleteTransaction(entry.transactionId);
                return;
            }
            const deleteEntry = isIncome ? incomeService.deleteIncome : expensesService.deleteExpense;
            await deleteEntry(entry.id);
            try {
                const transactions = await queryClient.fetchQuery({
                    queryKey: ['transactions'],
                    queryFn: () => transactionsService.getTransactions(),
                    staleTime: 0,
                });
                const match = findMatchingTransaction(transactions, { ...entry, type, recordId: entry.id, requireUnique: true });
                if (match?.id != null) await transactionsService.deleteTransaction(match.id);
            } catch (error) {
                window.alert(`The entry was deleted, but transaction history could not be synchronized. ${error?.message || ''}`);
            }
        },
        onSuccess: () => refreshBookEntryViews(queryClient, { type, action: 'delete' }),
        onError: error => window.alert(error?.message || `Failed to delete ${type} record.`),
    });

    const deleteEntry = entry => {
        const name = isIncome ? 'income record' : 'expense';
        if (window.confirm(`Are you sure you want to delete this ${name}?`)) deleteMutation.mutate(entry);
    };

    return { ...query, data, isError: query.isError || transactions.isError, error: query.error || transactions.error, isLoading: Boolean(isSwitchingAccount) || query.isLoading, deleteEntry, isDeleting: deleteMutation.isPending };
}
