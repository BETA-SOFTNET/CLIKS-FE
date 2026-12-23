import React from 'react';
import { FileText, ArrowLeft } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

export default function TermsAndConditions() {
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
                    <FileText size={28} color="#1B6B3A" />
                    <h1 style={{ fontSize: '1.85rem', fontWeight: '850', color: '#0F172A', margin: 0 }}>Terms &amp; Conditions</h1>
                </div>
                <p style={{ fontSize: '0.85rem', color: '#64748B', marginBottom: '2rem' }}>
                    Last Updated: December 2026 &bull; <strong>Cliks Personal</strong> by <strong>BETA Softnet Pvt. Ltd.</strong> (Tiruvallur &amp; Vellore)
                </p>

                <section style={{ marginBottom: '1.5rem' }}>
                    <h2 style={{ fontSize: '1.1rem', fontWeight: '800', color: '#0F172A', marginBottom: '0.5rem' }}>1. Acceptance of Terms</h2>
                    <p style={{ fontSize: '0.92rem', lineHeight: 1.7, color: '#334155' }}>
                        By accessing or using <strong>Cliks Personal</strong>, operated by <strong>BETA Softnet Pvt. Ltd.</strong> (Tiruvallur &amp; Vellore), you agree to be bound by these Terms &amp; Conditions.
                    </p>
                </section>

                <section style={{ marginBottom: '1.5rem' }}>
                    <h2 style={{ fontSize: '1.1rem', fontWeight: '800', color: '#0F172A', marginBottom: '0.5rem' }}>2. Account Responsibility</h2>
                    <p style={{ fontSize: '0.92rem', lineHeight: 1.7, color: '#334155' }}>
                        You are responsible for safeguarding your BNXMail / B2Auth login credentials and all personal finance, vault, and group split activities under your account.
                    </p>
                </section>

                <section style={{ marginBottom: '1.5rem' }}>
                    <h2 style={{ fontSize: '1.1rem', fontWeight: '800', color: '#0F172A', marginBottom: '0.5rem' }}>3. Subscriptions, Payment Gateway &amp; No-Refund Policy</h2>
                    <p style={{ fontSize: '0.92rem', lineHeight: 1.7, color: '#334155', marginBottom: '0.5rem' }}>
                        Personal plans (Essential Free, Book Plus, Fin-Pro Growth, Fin-Pro Elite) are subject to 18% GST and include the storage, group, and feature quotas listed on the Subscription page.
                    </p>
                    <ul style={{ paddingLeft: '1.25rem', fontSize: '0.92rem', lineHeight: 1.7, color: '#334155' }}>
                        <li><strong>Payment Gateway Processing:</strong> All online payments are processed securely through our authorized third-party payment gateway (<strong>Cashfree Payments</strong>) via UPI, cards, net banking, or supported wallets. By initiating a payment, you also agree to the payment gateway&apos;s applicable terms and security checks.</li>
                        <li><strong>Strictly Non-Refundable:</strong> All subscription and plan amounts paid through the payment gateway are <strong>final and non-refundable</strong>. Once a payment is successfully processed, the amount <strong>will not be refunded</strong> under any circumstances, including mid-cycle cancellations, plan downgrades, or unused subscription periods.</li>
                    </ul>
                </section>

                <section style={{ marginBottom: '1.5rem' }}>
                    <h2 style={{ fontSize: '1.1rem', fontWeight: '800', color: '#0F172A', marginBottom: '0.5rem' }}>4. Acceptable Use</h2>
                    <p style={{ fontSize: '0.92rem', lineHeight: 1.7, color: '#334155' }}>
                        You agree to use Cliks Personal lawfully for personal expense tracking, bill/warranty storage, split-and-collect, and financial planning, and not to misuse or attempt unauthorized access to the service.
                    </p>
                </section>

                <section style={{ marginBottom: '1.5rem' }}>
                    <h2 style={{ fontSize: '1.1rem', fontWeight: '800', color: '#0F172A', marginBottom: '0.5rem' }}>5. Intellectual Property &amp; Liability</h2>
                    <p style={{ fontSize: '0.92rem', lineHeight: 1.7, color: '#334155' }}>
                        All platform software and branding belong to <strong>BETA Softnet Pvt. Ltd.</strong> Your personal financial records remain yours. To the extent permitted by law, BETA Softnet Pvt. Ltd. is not liable for indirect or consequential damages.
                    </p>
                </section>

                <section style={{ marginBottom: '1.5rem' }}>
                    <h2 style={{ fontSize: '1.1rem', fontWeight: '800', color: '#0F172A', marginBottom: '0.5rem' }}>6. Governing Law</h2>
                    <p style={{ fontSize: '0.92rem', lineHeight: 1.7, color: '#334155' }}>
                        These Terms &amp; Conditions are governed by the laws of India, with jurisdiction in Tiruvallur / Vellore, Tamil Nadu.
                    </p>
                </section>

                <section>
                    <h2 style={{ fontSize: '1.1rem', fontWeight: '800', color: '#0F172A', marginBottom: '0.5rem' }}>7. Contact</h2>
                    <p style={{ fontSize: '0.92rem', lineHeight: 1.7, color: '#334155' }}>
                        For questions regarding these Terms, contact <strong>BETA Softnet Pvt. Ltd.</strong> (Tiruvallur &amp; Vellore) via Help &amp; Support in the app.
                    </p>
                </section>
            </div>
        </div>
    );
}
