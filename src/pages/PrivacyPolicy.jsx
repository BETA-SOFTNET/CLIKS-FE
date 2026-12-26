import React from 'react';
import { ShieldCheck, ArrowLeft } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

export default function PrivacyPolicy() {
    const navigate = useNavigate();

    return (
        <div style={{ minHeight: '100vh', background: '#F8FAFC', padding: '2.5rem 1.25rem', fontFamily: "'Inter', sans-serif", color: '#1E293B' }}>
            <div style={{ maxWidth: '880px', margin: '0 auto', background: 'white', borderRadius: '20px', border: '1px solid #E2E8F0', padding: '2.5rem', boxShadow: '0 10px 30px rgba(15, 23, 42, 0.05)' }}>
                <button
                    type="button"
                    onClick={() => navigate(-1)}
                    style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', background: '#F1F5F9', border: 'none', borderRadius: '8px', padding: '0.45rem 0.85rem', fontSize: '0.82rem', fontWeight: '700', color: '#475569', cursor: 'pointer', marginBottom: '1.5rem' }}
                >
                    <ArrowLeft size={15} /> Back
                </button>

                <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', marginBottom: '0.5rem' }}>
                    <ShieldCheck size={28} color="#1B6B3A" />
                    <h1 style={{ fontSize: '1.85rem', fontWeight: '850', color: '#0F172A', margin: 0 }}>Privacy Policy</h1>
                </div>
                <p style={{ fontSize: '0.85rem', color: '#64748B', marginBottom: '2rem' }}>
                    Last Updated: December 2026 &bull; <strong>Cliks Personal</strong> by <strong>BETA Softnet Pvt. Ltd.</strong> (Tiruvallur &amp; Vellore)
                </p>

                <section style={{ marginBottom: '1.5rem' }}>
                    <h2 style={{ fontSize: '1.1rem', fontWeight: '800', color: '#0F172A', marginBottom: '0.5rem' }}>1. Introduction</h2>
                    <p style={{ fontSize: '0.92rem', lineHeight: 1.7, color: '#334155' }}>
                        <strong>BETA Softnet Pvt. Ltd.</strong> (&ldquo;we&rdquo;, &ldquo;our&rdquo;, or &ldquo;us&rdquo;), operating from Tiruvallur and Vellore, respects your privacy and is committed to protecting the personal and financial information you store in <strong>Cliks Personal</strong>. This Privacy Policy explains how we collect, use, store, and protect your data.
                    </p>
                </section>

                <section style={{ marginBottom: '1.5rem' }}>
                    <h2 style={{ fontSize: '1.1rem', fontWeight: '800', color: '#0F172A', marginBottom: '0.5rem' }}>2. Information We Collect</h2>
                    <ul style={{ fontSize: '0.92rem', lineHeight: 1.75, color: '#334155', paddingLeft: '1.25rem' }}>
                        <li><strong>Account &amp; Profile Data</strong>: Name, email address, BNXMail ID, phone number, and authentication tokens.</li>
                        <li><strong>Personal Finance &amp; Vault Records</strong>: Income, expenses, digital purchase bills, warranty documents, split-and-collect records, financial groups, and goal wallets.</li>
                        <li><strong>Technical &amp; Usage Data</strong>: Device type, browser, IP address, and session information needed for secure access.</li>
                    </ul>
                </section>

                <section style={{ marginBottom: '1.5rem' }}>
                    <h2 style={{ fontSize: '1.1rem', fontWeight: '800', color: '#0F172A', marginBottom: '0.5rem' }}>3. How We Use Your Information</h2>
                    <ul style={{ fontSize: '0.92rem', lineHeight: 1.75, color: '#334155', paddingLeft: '1.25rem' }}>
                        <li>Provide personal expense tracking, bill/warranty storage, split-and-collect, financial planning, and loyalty wallet features.</li>
                        <li>Process subscription payments and plan upgrades.</li>
                        <li>Maintain account security and deliver customer support.</li>
                        <li>We <strong>never sell</strong> your personal or financial data to third parties.</li>
                    </ul>
                </section>

                <section style={{ marginBottom: '1.5rem' }}>
                    <h2 style={{ fontSize: '1.1rem', fontWeight: '800', color: '#0F172A', marginBottom: '0.5rem' }}>4. Third-Party Services, Payment Gateway &amp; Billing</h2>
                    <p style={{ fontSize: '0.92rem', lineHeight: 1.7, color: '#334155', marginBottom: '0.5rem' }}>
                        Cliks Personal integrates with <strong>BNXMail / B2Auth</strong> (for Single Sign-On), <strong>Cashfree Payments</strong> (for subscription billing), and encrypted cloud storage. These services only receive the minimum information required to perform their functions.
                    </p>
                    <ul style={{ paddingLeft: '1.25rem', fontSize: '0.92rem', lineHeight: 1.7, color: '#334155' }}>
                        <li><strong>Payment Gateway Security:</strong> All subscription payments are processed securely through Cashfree Payments under PCI-DSS compliant standards. Cliks Personal does <strong>not</strong> store your full card numbers, CVV, UPI PINs, or banking passwords on our servers; we only record transaction reference IDs, payment status, and billing details.</li>
                        <li><strong>Non-Refundable Payments:</strong> All subscription amounts processed through the payment gateway are final and <strong>strictly non-refundable</strong> once the transaction is completed.</li>
                    </ul>
                </section>

                <section style={{ marginBottom: '1.5rem' }}>
                    <h2 style={{ fontSize: '1.1rem', fontWeight: '800', color: '#0F172A', marginBottom: '0.5rem' }}>5. Cookies &amp; Local Storage</h2>
                    <p style={{ fontSize: '0.92rem', lineHeight: 1.7, color: '#334155' }}>
                        We use essential browser storage (`localStorage` and session tokens) to keep you signed in and preserve your app preferences.
                    </p>
                </section>

                <section style={{ marginBottom: '1.5rem' }}>
                    <h2 style={{ fontSize: '1.1rem', fontWeight: '800', color: '#0F172A', marginBottom: '0.5rem' }}>6. Data Retention &amp; Security</h2>
                    <p style={{ fontSize: '0.92rem', lineHeight: 1.7, color: '#334155' }}>
                        We retain your personal records for as long as your account remains active. All data is transmitted over encrypted HTTPS/TLS connections, and stored documents are protected in encrypted cloud storage.
                    </p>
                </section>

                <section style={{ marginBottom: '1.5rem' }}>
                    <h2 style={{ fontSize: '1.1rem', fontWeight: '800', color: '#0F172A', marginBottom: '0.5rem' }}>7. Your Rights</h2>
                    <p style={{ fontSize: '0.92rem', lineHeight: 1.7, color: '#334155' }}>
                        You may view, export, update, or request deletion of your personal data at any time through your account settings or by contacting our support team.
                    </p>
                </section>

                <section style={{ marginBottom: '1.5rem' }}>
                    <h2 style={{ fontSize: '1.1rem', fontWeight: '800', color: '#0F172A', marginBottom: '0.5rem' }}>8. Changes to This Policy</h2>
                    <p style={{ fontSize: '0.92rem', lineHeight: 1.7, color: '#334155' }}>
                        We may update this Privacy Policy from time to time. Updates will be posted on this page with a revised date.
                    </p>
                </section>

                <section>
                    <h2 style={{ fontSize: '1.1rem', fontWeight: '800', color: '#0F172A', marginBottom: '0.5rem' }}>9. Contact Us</h2>
                    <p style={{ fontSize: '0.92rem', lineHeight: 1.7, color: '#334155' }}>
                        For privacy inquiries or data requests, please contact <strong>BETA Softnet Pvt. Ltd.</strong> (Tiruvallur &amp; Vellore) via Help &amp; Support in the app.
                    </p>
                </section>
            </div>
        </div>
    );
}
