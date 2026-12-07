import React from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter } from 'react-router-dom';
import { AuthProvider } from '../../src/context/AuthContext';
import { CurrencyProvider } from '../../src/context/CurrencyContext';
import BusinessCA from '../../src/pages/BusinessCA';
import '../../src/styles/tokens.css';
import '../../src/index.css';
import '../../src/App.css';

createRoot(document.getElementById('root')).render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <AuthProvider>
            <CurrencyProvider>
                <BrowserRouter><BusinessCA mode="business" /></BrowserRouter>
            </CurrencyProvider>
        </AuthProvider>
    </QueryClientProvider>
);
