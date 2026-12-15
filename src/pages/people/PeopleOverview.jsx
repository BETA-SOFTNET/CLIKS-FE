import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { peopleService } from '../../services';
import { 
    Plus, 
    Search, 
    Filter, 
    User, 
    ChevronRight, 
    X, 
    Trash2, 
    Users, 
    TrendingUp, 
    TrendingDown,
    Building2,
    Phone,
    Mail
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useState } from 'react';
import { motion as Motion, AnimatePresence } from 'framer-motion';
import '../../App.css';
import { formatCurrency } from '../../lib/formatCurrency';

const PeopleOverview = () => {
    const navigate = useNavigate();
    const queryClient = useQueryClient();
    const [searchTerm, setSearchTerm] = useState('');
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [newPerson, setNewPerson] = useState({ name: '', role_type: 'friend', phone: '', email: '', company: '', relationship: '' });

    // ── Queries ─────────────────────────────────────────────────────────────
    const { data: response, isLoading, isError } = useQuery({
        queryKey: ['people-list', searchTerm],
        queryFn: () => peopleService.getPeople({ search: searchTerm }),
    });

    const people = response?.data || response || [];
    const summary = response?.meta?.summary || { total_contacts: 0, total_receivables: 0, total_payables: 0 };

    // ── Mutations ───────────────────────────────────────────────────────────
    const createMutation = useMutation({
        mutationFn: (data) => peopleService.createPerson(data),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['people-list'] });
            queryClient.invalidateQueries({ queryKey: ['books-dashboard-data'] });
            setIsModalOpen(false);
            setNewPerson({ name: '', role_type: 'friend', phone: '', email: '', company: '', relationship: '' });
        }
    });

    const deleteMutation = useMutation({
        mutationFn: (id) => peopleService.deletePerson(id),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['people-list'] });
            queryClient.invalidateQueries({ queryKey: ['books-dashboard-data'] });
        }
    });

    // ── Handlers ────────────────────────────────────────────────────────────
    const [formError, setFormError] = useState('');
    const handleSubmit = (e) => {
        e.preventDefault();
        setFormError('');

        const cleanEmail = newPerson.email ? newPerson.email.trim().toLowerCase() : '';
        if (!cleanEmail) {
            setFormError('Email is required. Only official @bnxmail.com domain emails are accepted.');
            return;
        }

        const bnxmailRegex = /^[a-zA-Z0-9._%+-]+@bnxmail\.com$/i;
        if (!bnxmailRegex.test(cleanEmail)) {
            setFormError('Only official @bnxmail.com domain emails are permitted.');
            return;
        }

        createMutation.mutate({
            ...newPerson,
            email: cleanEmail
        });
    };

    const handleDelete = (e, id) => {
        e.stopPropagation();
        if (window.confirm('Are you sure you want to delete this contact and all their records?')) {
            deleteMutation.mutate(id);
        }
    };

    return (
        <div className="cliks-page people-overview-page">
            <style>{premiumStyles}</style>

            <div className="cliks-responsive-header p-header-v2">
                <div>
                    <div className="cliks-page-title-row">
                        <h1 className="cliks-page-title p-title">People Network</h1>
                    </div>
                    <p className="cliks-page-subtitle p-subtitle">Track relationships, debts, and documents in one place.</p>
                </div>
                <div style={{ display: 'flex', gap: '0.68rem' }}>
                    <button className="cliks-btn-primary btn-primary-v2" onClick={() => setIsModalOpen(true)}>
                        <Plus size={18} strokeWidth={2.5} /> Add Contact
                    </button>
                </div>
            </div>

            {isLoading && <p role="status" className="cliks-alert-banner cliks-alert-status">Loading contacts...</p>}
            {isError && <p role="alert" className="cliks-alert-banner cliks-alert-error">Could not refresh contacts. Displayed zeros without loaded data are unconfirmed.</p>}

            <div className="p-stats-grid">
                <div className="p-stat-card blue">
                    <div className="card-icon"><Users size={24} /></div>
                    <div className="card-content">
                        <span className="label">Total Contacts</span>
                        <span className="val">{summary.total_contacts}</span>
                    </div>
                </div>
                <div className="p-stat-card green">
                    <div className="card-icon"><TrendingUp size={24} /></div>
                    <div className="card-content">
                        <span className="label">Net Receivables</span>
                        <span className="val">{formatCurrency(summary.total_receivables)}</span>
                    </div>
                </div>
                <div className="p-stat-card red">
                    <div className="card-icon"><TrendingDown size={24} /></div>
                    <div className="card-content">
                        <span className="label">Net Payables</span>
                        <span className="val">{formatCurrency(summary.total_payables)}</span>
                    </div>
                </div>
            </div>

            <div className="p-content-container">
                <div className="p-toolbar">
                    <div className="p-search-box">
                        <Search size={18} />
                        <input 
                            type="text" 
                            placeholder="Search by name, company, or contact info..." 
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                        />
                    </div>
                    <div className="p-filter-group">
                        <button className="btn-icon-filter"><Filter size={18} /></button>
                    </div>
                </div>

                <div className="people-list-v2">
                    <div className="list-header-v2">
                        <div className="col-name">Contact Information</div>
                        <div className="col-cat">Category</div>
                        <div className="col-balance text-right">Net Balance</div>
                        <div className="col-actions"></div>
                    </div>

                    <AnimatePresence>
                        {people.length === 0 ? (
                            <div className="empty-state-p">
                                <Users size={48} className="empty-icon" />
                                <p>No contacts found in your network.</p>
                                <button className="btn-link" onClick={() => setIsModalOpen(true)}>Create your first contact</button>
                            </div>
                        ) : people.map((person, idx) => (
                            <Motion.div 
                                key={person.id}
                                initial={{ opacity: 0, y: 10 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ delay: idx * 0.05 }}
                                className="person-row-v2"
                                onClick={() => navigate(`/books/people/${person.id}`)}
                            >
                                <div className="col-name person-info-cell">
                                    <div className="avatar-p">
                                        <img src={`https://api.dicebear.com/7.x/notionists/svg?seed=${person.name}`} alt="" />
                                    </div>
                                    <div className="person-text">
                                        <h4>{person.name}</h4>
                                        <span>{person.company || 'Personal'}</span>
                                    </div>
                                </div>
                                <div className="col-cat">
                                    <span className={`badge-p ${person.role_type}`}>{person.role_type}</span>
                                </div>
                                <div className="col-balance text-right">
                                    <div className={`balance-val ${parseFloat(person.net_balance) >= 0 ? 'positive' : 'negative'}`}>
                                        {formatCurrency(person.net_balance)}
                                    </div>
                                    <span className="balance-label">{parseFloat(person.net_balance) >= 0 ? 'Receivable' : 'Payable'}</span>
                                </div>
                                <div className="col-actions">
                                    <div className="action-btns">
                                        <button className="row-action-btn" onClick={(e) => handleDelete(e, person.id)}>
                                            <Trash2 size={16} />
                                        </button>
                                        <ChevronRight size={18} className="chevron" />
                                    </div>
                                </div>
                            </Motion.div>
                        ))}
                    </AnimatePresence>
                </div>
            </div>

            {/* Add Person Modal */}
            <AnimatePresence>
                {isModalOpen && (
                    <div className="modal-overlay">
                        <Motion.div 
                            initial={{ opacity: 0, scale: 0.95 }}
                            animate={{ opacity: 1, scale: 1 }}
                            exit={{ opacity: 0, scale: 0.95 }}
                            className="modal-content-premium"
                        >
                            <div className="modal-header-premium">
                                <div className="modal-title-group">
                                    <div className="modal-icon-bg">
                                        <User size={20} />
                                    </div>
                                    <div>
                                        <h3 className="modal-title">New Network Contact</h3>
                                        <p className="modal-subtitle">Add a friend, colleague, or business partner</p>
                                    </div>
                                </div>
                                <button className="close-btn-premium" onClick={() => setIsModalOpen(false)}>
                                    <X size={20} />
                                </button>
                            </div>
                            
                            <form onSubmit={handleSubmit} className="modal-form-premium">
                                <div className="form-section">
                                    <div className="form-group-premium">
                                        <label>Full Name</label>
                                        <input 
                                            type="text" 
                                            required 
                                            placeholder="e.g. Michael Scott"
                                            className="premium-input"
                                            value={newPerson.name}
                                            onChange={(e) => setNewPerson({...newPerson, name: e.target.value})}
                                        />
                                    </div>

                                    <div className="form-row-premium">
                                        <div className="form-group-premium">
                                            <label>Category</label>
                                            <select 
                                                className="premium-input"
                                                value={newPerson.role_type}
                                                onChange={(e) => setNewPerson({...newPerson, role_type: e.target.value})}
                                            >
                                                <option value="friend">Friend</option>
                                                <option value="family">Family</option>
                                                <option value="colleague">Colleague</option>
                                                <option value="business">Business</option>
                                                <option value="other">Other</option>
                                            </select>
                                        </div>
                                        <div className="form-group-premium">
                                            <label>Relationship</label>
                                            <input 
                                                type="text" 
                                                placeholder="e.g. Tenant, Investor"
                                                className="premium-input"
                                                value={newPerson.relationship}
                                                onChange={(e) => setNewPerson({...newPerson, relationship: e.target.value})}
                                            />
                                        </div>
                                    </div>

                                    <div className="form-group-premium">
                                        <label>Company</label>
                                        <div className="input-with-icon">
                                            <Building2 size={16} />
                                            <input 
                                                type="text" 
                                                placeholder="Dunder Mifflin"
                                                className="premium-input"
                                                value={newPerson.company}
                                                onChange={(e) => setNewPerson({...newPerson, company: e.target.value})}
                                            />
                                        </div>
                                    </div>

                                    <div className="form-row-premium">
                                        <div className="form-group-premium">
                                            <label>Phone</label>
                                            <div className="input-with-icon">
                                                <Phone size={16} />
                                                <input 
                                                    type="tel" 
                                                    placeholder="+91 ..."
                                                    className="premium-input"
                                                    value={newPerson.phone}
                                                    onChange={(e) => setNewPerson({...newPerson, phone: e.target.value})}
                                                />
                                            </div>
                                        </div>
                                        <div className="form-group-premium">
                                            <label>Email (bnxmail) <span style={{ color: '#EF4444' }}>*</span></label>
                                            <div className="input-with-icon">
                                                <Mail size={16} />
                                                <input 
                                                    required
                                                    type="email" 
                                                    placeholder="username@bnxmail.com"
                                                    className="premium-input"
                                                    value={newPerson.email}
                                                    onChange={(e) => setNewPerson({...newPerson, email: e.target.value})}
                                                />
                                            </div>
                                            {formError && (
                                                <span style={{ fontSize: '0.68rem', color: '#EF4444', fontWeight: '700', marginTop: '4px', display: 'block' }}>
                                                    {formError}
                                                </span>
                                            )}
                                        </div>
                                    </div>
                                </div>

                                <div className="modal-footer-premium">
                                    <button type="button" className="btn-cancel-premium" onClick={() => setIsModalOpen(false)}>Discard</button>
                                    <button type="submit" className="btn-submit-premium" disabled={createMutation.isLoading}>
                                        {createMutation.isLoading ? 'Saving...' : 'Create Contact'}
                                    </button>
                                </div>
                            </form>
                        </Motion.div>
                    </div>
                )}
            </AnimatePresence>
        </div>
    );
};

const premiumStyles = `
    .people-overview-page { padding: 20px; max-width: 1300px; margin: 0 auto; background: #F8FAFC; min-height: 100vh; }
    
    .p-header-v2 { margin-bottom: 20px; }
    .header-top { display: flex; justify-content: space-between; align-items: center; }
    .p-title { font-size: 1.087rem; font-weight: 800; color: #0F172A; margin: 0 0 8px 0; }
    .p-subtitle { color: #64748B; font-size: 0.816rem; margin: 0; font-weight: 500; }
    
    .btn-primary-v2 { padding: 9px 18px; border-radius: 14px; background: #1B6B3A; color: white; border: none; font-weight: 700; display: flex; align-items: center; gap: 10px; cursor: pointer; transition: all 0.2s; box-shadow: 0 4px 12px rgba(27, 107, 58, 0.2); }
    .btn-primary-v2:hover { transform: translateY(-2px); background: #1e40af; box-shadow: 0 12px 20px -5px rgba(27, 107, 58, 0.3); }

    .p-stats-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 14px; margin-bottom: 20px; }
    .p-stat-card { background: white; border-radius: 14px; padding: 16px; display: flex; gap: 12px; align-items: center; border: 1px solid #E2E8F0; box-shadow: 0 4px 6px -1px rgba(0,0,0,0.05); }
    .card-icon { width: 42px; height: 42px; border-radius: 12px; display: flex; align-items: center; justify-content: center; }
    
    .p-stat-card.blue .card-icon { background: #F0FDF4; color: #1B6B3A; }
    .p-stat-card.green .card-icon { background: #DCFCE7; color: #16A34A; }
    .p-stat-card.red .card-icon { background: #FEE2E2; color: #DC2626; }
    
    .card-content .label { display: block; font-size: 0.77rem; font-weight: 700; color: #64748B; text-transform: uppercase; letter-spacing: 0.05em; margin-bottom: 4px; }
    .card-content .val { font-size: 1.133rem; font-weight: 900; color: #0F172A; }

    .p-content-container { background: white; border-radius: 16px; border: 1px solid #E2E8F0; box-shadow: 0 10px 25px -5px rgba(0,0,0,0.05); overflow: hidden; }
    .p-toolbar { padding: 14px 20px; display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid #F0FDF4; background: #F8FAFC; }
    
    .p-search-box { position: relative; flex: 1; max-width: 450px; }
    .p-search-box svg { position: absolute; left: 16px; top: 50%; transform: translateY(-50%); color: #94A3B8; }
    .p-search-box input { width: 100%; padding: 12px 16px 12px 48px; border-radius: 14px; border: 1.5px solid #E2E8F0; font-size: 0.861rem; background: white; transition: all 0.2s; }
    .p-search-box input:focus { outline: none; border-color: #1B6B3A; box-shadow: 0 0 0 4px rgba(27, 107, 58, 0.1); }
    .btn-icon-filter { width: 44px; height: 44px; border-radius: 12px; border: 1.5px solid #E2E8F0; background: white; color: #64748B; display: flex; align-items: center; justify-content: center; cursor: pointer; }

    .people-list-v2 { padding: 12px 0; overflow-x: auto; -webkit-overflow-scrolling: touch; }
    .list-header-v2 { display: grid; grid-template-columns: minmax(180px, 2.5fr) minmax(100px, 1fr) minmax(130px, 1.4fr) 72px; min-width: 560px; padding: 10px 16px; font-size: 0.7rem; font-weight: 800; color: #94A3B8; text-transform: uppercase; letter-spacing: 0.05em; align-items: center; gap: 8px; }
    
    .person-row-v2 { display: grid; grid-template-columns: minmax(180px, 2.5fr) minmax(100px, 1fr) minmax(130px, 1.4fr) 72px; min-width: 560px; padding: 10px 16px; align-items: center; gap: 8px; cursor: pointer; transition: all 0.2s; border-bottom: 1px solid #F0FDF4; }
    .list-header-v2 > *, .person-row-v2 > * { min-width: 0; }
    .person-row-v2:last-child { border-bottom: none; }
    .person-row-v2:hover { background: #F8FAFC; }
    
    .person-info-cell { display: flex; gap: 12px; align-items: center; min-width: 0; }
    .avatar-p { width: 36px; height: 36px; border-radius: 12px; background: #F0FDF4; overflow: hidden; border: 1px solid #E2E8F0; flex-shrink: 0; }
    .person-text { min-width: 0; }
    .person-text h4 { font-size: 0.875rem; font-weight: 700; color: #0F172A; margin: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .person-text span { font-size: 0.725rem; color: #64748B; font-weight: 500; white-space: nowrap; }
    
    .badge-p { padding: 4px 10px; border-radius: 8px; font-size: 0.68rem; font-weight: 800; text-transform: uppercase; display: inline-flex; align-items: center; white-space: nowrap; }
    .badge-p.friend { background: #E0F2FE; color: #0369A1; }
    .badge-p.family { background: #F0FDF4; color: #166534; }
    .badge-p.business { background: #F5F3FF; color: #5B21B6; }
    .badge-p.colleague { background: #FFF7ED; color: #9A3412; }

    .balance-val { font-size: 0.816rem; font-weight: 800; margin-bottom: 2px; }
    .balance-val.positive { color: #16A34A; }
    .balance-val.negative { color: #DC2626; }
    .balance-label { font-size: 0.634rem; color: #94A3B8; font-weight: 700; text-transform: uppercase; }

    .action-btns { display: flex; align-items: center; gap: 12px; justify-content: flex-end; }
    .row-action-btn { width: 36px; height: 36px; border-radius: 10px; border: none; background: transparent; color: #94A3B8; display: flex; align-items: center; justify-content: center; cursor: pointer; transition: all 0.2s; }
    .row-action-btn:hover { background: #FEE2E2; color: #DC2626; }
    .chevron { color: #CBD5E1; }

    .modal-overlay { position: fixed; inset: 0; background: rgba(15, 23, 42, 0.4); backdrop-filter: blur(8px); display: flex; align-items: center; justify-content: center; z-index: 2000; padding: 20px; }
    .modal-content-premium { background: white; width: 100%; max-width: 550px; border-radius: 16px; box-shadow: 0 30px 60px -12px rgba(0,0,0,0.3); overflow: hidden; }
    .modal-header-premium { padding: 14px 20px; border-bottom: 1px solid #F0FDF4; display: flex; justify-content: space-between; align-items: center; }
    .modal-icon-bg { width: 40px; height: 40px; border-radius: 14px; background: #F0FDF4; color: #1B6B3A; display: flex; align-items: center; justify-content: center; }
    .modal-title { font-size: 1.133rem; font-weight: 800; color: #0F172A; margin: 0; }
    .modal-subtitle { font-size: 0.77rem; color: #64748B; margin: 4px 0 0 0; }
    .close-btn-premium { background: #F8FAFC; border: none; color: #64748B; padding: 8px; border-radius: 12px; cursor: pointer; transition: all 0.2s; }
    
    .modal-form-premium { padding: 20px; }
    .form-section { display: flex; flex-direction: column; gap: 12px; }
    .form-group-premium { display: flex; flex-direction: column; gap: 8px; }
    .form-group-premium label { font-size: 0.77rem; font-weight: 700; color: #334155; }
    .form-row-premium { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
    .premium-input { padding: 12px 16px; border-radius: 12px; border: 1.5px solid #E2E8F0; font-size: 0.906rem; color: #0F172A; background: #F8FAFC; transition: all 0.2s; width: 100%; }
    .premium-input:focus { outline: none; border-color: #1B6B3A; background: white; box-shadow: 0 0 0 4px rgba(27, 107, 58, 0.1); }
    
    .input-with-icon { position: relative; }
    .input-with-icon svg { position: absolute; left: 14px; top: 50%; transform: translateY(-50%); color: #94A3B8; }
    .input-with-icon .premium-input { padding-left: 44px; }

    .modal-footer-premium { display: flex; gap: 12px; margin-top: 18px; }
    .btn-cancel-premium { flex: 1; padding: 12px; border-radius: 12px; border: 1.5px solid #E2E8F0; background: white; color: #64748B; font-weight: 700; cursor: pointer; }
    .btn-submit-premium { flex: 2; padding: 12px; border-radius: 12px; border: none; background: #1B6B3A; color: white; font-weight: 700; cursor: pointer; box-shadow: 0 4px 10px rgba(27, 107, 58, 0.2); }

    .loading-state-v2 { height: 400px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 16px; color: #64748B; font-weight: 600; }
    .premium-loader { width: 40px; height: 40px; border: 4px solid #E2E8F0; border-top-color: #1B6B3A; border-radius: 50%; animation: spin 1s linear infinite; }
    @keyframes spin { to { transform: rotate(360deg); } }

    .empty-state-p { padding: 40px; text-align: center; color: #94A3B8; grid-column: 1 / -1; }
    .empty-icon { margin-bottom: 16px; opacity: 0.5; }
    .btn-link { background: none; border: none; color: #1B6B3A; font-weight: 700; cursor: pointer; text-decoration: underline; margin-top: 12px; }
`;

export default PeopleOverview;
