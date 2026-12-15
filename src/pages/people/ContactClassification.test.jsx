
import { beforeEach, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { CurrencyProvider } from '../../context/CurrencyContext';
import People from '../People';
import { peopleService } from '../../services/peopleService';

vi.mock('../../services/profileService', () => ({ profileService: { getProfile: async () => ({}) } }));
vi.mock('../../services/settingsService', () => ({ settingsService: { getSettings: async () => ({}) } }));
vi.mock('../../services/peopleService', () => ({
    peopleService: {
        getPeople: vi.fn(),
        getIncomingRequests: async () => [],
        getGroups: async () => [],
        getGroupIncomingRequests: async () => [],
        getAllTransactions: async () => [],
        getAllReminders: async () => [],
    },
}));

const contacts = ['Supplier', 'customer', 'family', 'friend', 'colleague', 'business', 'custom'].map((role_type, id) => ({
    id: id + 1, name: 'Person ' + id, role_type, company: 'Office',
}));
beforeEach(() => {
    peopleService.getPeople.mockImplementation(async ({ search }) => ({
        data: contacts.filter(p => p.name.includes(search)),
    }));
});

function openPage() {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
    render(<MemoryRouter><QueryClientProvider client={client}><CurrencyProvider><People /></CurrencyProvider></QueryClientProvider></MemoryRouter>);
    return client;
}
const select = () => screen.getByLabelText('Contact classification');
const choose = value => fireEvent.change(select(), { target: { value } });

it('counts the full directory and filters all six classifications', async () => {
    openPage();
    await screen.findByText('All Contacts (7)');
    expect(select()).toHaveValue('all');
    const options = within(select()).getAllByRole('option');
    expect(options.map(option => option.textContent)).toEqual(['All Contacts (7)', 'Suppliers (1)', 'Customers (1)', 'Relatives / Family (1)', 'Friends (1)', 'Colleagues (1)', 'Business Partners (1)']);
    options.slice(1).forEach((option, index) => {
        choose(option.value);
        expect(screen.getByTitle(contacts[index].name)).toBeInTheDocument();
        expect(screen.queryAllByTitle(/^Person /)).toHaveLength(1);
    });
    choose('all');
    expect(screen.getAllByTitle(/^Person /)).toHaveLength(7);
});

it('combines server search, classification and column filters without shrinking counts', async () => {
    openPage();
    await screen.findByText('Friends (1)');
    choose('friend');
    fireEvent.click(document.querySelector('.people-search svg'));
    fireEvent.change(screen.getByPlaceholderText('Lookup contacts...'), { target: { value: 'Person 3' } });
    await screen.findByTitle('Person 3');
    expect(screen.getByText('All Contacts (7)')).toBeInTheDocument();
    fireEvent.click(screen.getByLabelText('Filter by Company / Link'));
    fireEvent.change(screen.getByPlaceholderText('Company...'), { target: { value: 'Home' } });
    expect(screen.getByText('No matching contacts found.')).toBeInTheDocument();
    fireEvent.change(screen.getByPlaceholderText('Company...'), { target: { value: 'Office' } });
    expect(screen.getByTitle('Person 3')).toBeInTheDocument();
    choose('family');
    expect(screen.getByText('No matching contacts found.')).toBeInTheDocument();
});

it('updates after additions, role edits and deletions through the directory cache', async () => {
    const client = openPage();
    await screen.findByText('All Contacts (7)');
    const update = async rows => act(async () => {
        peopleService.getPeople.mockResolvedValue({ data: rows });
        await client.invalidateQueries({ queryKey: ['people-list'] });
    });
    const added = { id: 9, name: 'New', role_type: 'relative' };
    await update([...contacts, added]);
    await screen.findByText('Relatives / Family (2)');
    await update([...contacts, { ...added, role_type: 'business_partner' }]);
    await screen.findByText('Business Partners (2)');
    await update([]);
    await screen.findByText('All Contacts (0)');
    expect(screen.getByText('No matching contacts found.')).toBeInTheDocument();
});

it('shows the existing error without presenting unconfirmed counts', async () => {
    peopleService.getPeople.mockRejectedValue(new Error('Offline'));
    openPage();
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not refresh lending data');
    expect(select()).not.toHaveTextContent('(0)');
    expect(screen.getByText('Unable to load contacts.')).toBeInTheDocument();
});

it('only shows the classification on Contacts', async () => {
    openPage();
    await screen.findByText('All Contacts (7)');
    for (const id of ['groups', 'requests', 'transactions', 'reminders', 'contacts']) {
        fireEvent.click(document.querySelector('[data-tour="people-tab-' + id + '"]'));
        await waitFor(() => expect(Boolean(screen.queryByLabelText('Contact classification'))).toBe(id === 'contacts'));
    }
});
