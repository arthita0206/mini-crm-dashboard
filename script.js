/**
 * LeadService handles data management and Local Storage persistence.
 */
class LeadService {
    constructor(storageKey = 'crm_leads') {
        this.storageKey = storageKey;
        this.leads = this._loadLeads();
        
        if (!this.leads) {
            this.leads = this._getDefaultLeads();
            this._saveLeads();
        }
    }

    _loadLeads() {
        try {
            const data = localStorage.getItem(this.storageKey);
            return data ? JSON.parse(data) : null;
        } catch (error) {
            console.error('Failed to parse leads from local storage', error);
            return null;
        }
    }

    _saveLeads() {
        try {
            localStorage.setItem(this.storageKey, JSON.stringify(this.leads));
        } catch (error) {
            console.error('Failed to save leads to local storage', error);
        }
    }

    getLeads() {
        return this.leads;
    }

    getLead(id) {
        return this.leads.find(l => l.id === id);
    }

    addLead(leadData) {
        const newLead = {
            id: this._generateId(),
            ...leadData
        };
        this.leads.push(newLead);
        this._saveLeads();
        return newLead;
    }

    updateLead(id, leadData) {
        const index = this.leads.findIndex(l => l.id === id);
        if (index !== -1) {
            this.leads[index] = { ...this.leads[index], ...leadData, id }; // preserve ID
            this._saveLeads();
            return this.leads[index];
        }
        return null;
    }

    deleteLead(id) {
        const initialLength = this.leads.length;
        this.leads = this.leads.filter(l => l.id !== id);
        if (this.leads.length !== initialLength) {
            this._saveLeads();
            return true;
        }
        return false;
    }

    _generateId() {
        return Date.now().toString(36) + Math.random().toString(36).substring(2);
    }

    _getDefaultLeads() {
        return [
            {
                id: '1',
                name: 'John Doe',
                company: 'TechCorp Inc.',
                email: 'john.doe@techcorp.com',
                phone: '+1 (555) 123-4567',
                status: 'contacted'
            },
            {
                id: '2',
                name: 'Jane Smith',
                company: 'DesignWorks LLC',
                email: 'jane.smith@designworks.com',
                phone: '+1 (555) 987-6543',
                status: 'new'
            },
            {
                id: '3',
                name: 'Michael Brown',
                company: 'Global Finance',
                email: 'mbrown@globalfinance.net',
                phone: '+1 (555) 456-7890',
                status: 'closed'
            }
        ];
    }
}

/**
 * UIManager handles DOM interactions and UI updates.
 */
class UIManager {
    constructor(leadService) {
        this.leadService = leadService;
        this.cacheDOM();
        this.bindEvents();
        this.render();
    }

    cacheDOM() {
        this.tbody = document.querySelector('.leads-table tbody');
        this.modal = document.getElementById('leadModal');
        this.form = document.getElementById('leadForm');
        this.addBtn = document.querySelector('.add-lead-btn') || document.querySelector('.management-bar .btn-primary');
        this.exportBtn = document.querySelector('.export-csv');
        this.closeBtn = document.querySelector('.close-modal');
        this.cancelBtn = document.querySelector('.cancel-modal');
        this.modalTitle = document.getElementById('modalTitle');

        this.statTotal = document.querySelector('.stat-icon.total + .stat-details .stat-value');
        this.statActive = document.querySelector('.stat-icon.active + .stat-details .stat-value');
        this.statClosed = document.querySelector('.stat-icon.closed + .stat-details .stat-value');

        // Form fields
        this.leadId = document.getElementById('leadId');
        this.leadName = document.getElementById('leadName');
        this.leadCompany = document.getElementById('leadCompany');
        this.leadEmail = document.getElementById('leadEmail');
        this.leadPhone = document.getElementById('leadPhone');
        this.leadStatus = document.getElementById('leadStatus');

        // Search and Filter
        this.searchInput = document.querySelector('.search-box input');
        this.filterSelect = document.querySelector('.filter-box select');
        
        // Chart Canvas
        this.chartCanvas = document.getElementById('leadsChart');
        this.chartInstance = null;
    }

    bindEvents() {
        if (this.addBtn) {
            this.addBtn.addEventListener('click', () => this.openModal());
        }
        
        if (this.exportBtn) {
            this.exportBtn.addEventListener('click', () => this.exportToCSV());
        }
        
        if (this.closeBtn) {
            this.closeBtn.addEventListener('click', () => this.closeModal());
        }
        
        if (this.cancelBtn) {
            this.cancelBtn.addEventListener('click', () => this.closeModal());
        }
        
        if (this.form) {
            this.form.addEventListener('submit', (e) => this.handleSave(e));
        }
        
        window.addEventListener('click', (e) => {
            if (e.target === this.modal) {
                this.closeModal();
            }
        });

        // Event delegation for table buttons (edit/delete)
        if (this.tbody) {
            this.tbody.addEventListener('click', (e) => {
                const editBtn = e.target.closest('.btn-action.edit');
                const deleteBtn = e.target.closest('.btn-action.delete');

                if (editBtn) {
                    const id = editBtn.dataset.id;
                    this.openModal(id);
                } else if (deleteBtn) {
                    const id = deleteBtn.dataset.id;
                    this.handleDelete(id);
                }
            });
        }

        // Search and Filter Events
        if (this.searchInput) {
            this.searchInput.addEventListener('input', () => this.render());
        }
        if (this.filterSelect) {
            this.filterSelect.addEventListener('change', () => this.render());
        }

        // Theme Change Event for Chart Update
        window.addEventListener('themeChanged', (e) => {
            if (this.chartInstance) {
                this.chartInstance.options.plugins.legend.labels.color = e.detail.isDark ? '#f8fafc' : '#0f172a';
                this.chartInstance.update();
            }
        });
    }

    openModal(id = null) {
        if (id) {
            this.modalTitle.textContent = 'Edit Lead';
            const lead = this.leadService.getLead(id);
            if (lead) {
                this.leadId.value = lead.id;
                this.leadName.value = lead.name;
                this.leadCompany.value = lead.company || '';
                this.leadEmail.value = lead.email;
                this.leadPhone.value = lead.phone || '';
                
                // Set correct status if available, fallback to new
                const validStatuses = Array.from(this.leadStatus.options).map(o => o.value);
                this.leadStatus.value = validStatuses.includes(lead.status) ? lead.status : 'new';
            }
        } else {
            this.modalTitle.textContent = 'Add New Lead';
            this.form.reset();
            this.leadId.value = '';
            this.leadStatus.value = 'new';
        }
        this.modal.classList.add('show');
    }

    closeModal() {
        this.modal.classList.remove('show');
        this.form.reset();
    }

    handleSave(e) {
        e.preventDefault();

        const id = this.leadId.value;
        const leadData = {
            name: this.leadName.value.trim(),
            company: this.leadCompany.value.trim(),
            email: this.leadEmail.value.trim(),
            phone: this.leadPhone.value.trim(),
            status: this.leadStatus.value
        };

        if (!leadData.name || !leadData.email || !leadData.status) return;

        if (id) {
            this.leadService.updateLead(id, leadData);
        } else {
            this.leadService.addLead(leadData);
        }

        this.render();
        this.closeModal();
    }

    handleDelete(id) {
        if (confirm('Are you sure you want to delete this lead?')) {
            this.leadService.deleteLead(id);
            this.render();
        }
    }

    getInitials(name) {
        if (!name) return '';
        return name.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase();
    }

    getAvatarColor(name) {
        if (!name) return '#3b82f6';
        const colors = ['#3b82f6', '#8b5cf6', '#f59e0b', '#10b981', '#ef4444', '#06b6d4'];
        let charCode = 0;
        for (let i = 0; i < name.length; i++) {
            charCode += name.charCodeAt(i);
        }
        return colors[charCode % colors.length];
    }

    updateStatistics(leads) {
        if (!this.statTotal || !this.statActive || !this.statClosed) return;

        const total = leads.length;
        const active = leads.filter(l => ['new', 'contacted', 'qualified', 'active'].includes(l.status)).length;
        const closed = leads.filter(l => l.status === 'closed').length;

        this.statTotal.textContent = total;
        this.statActive.textContent = active;
        this.statClosed.textContent = closed;
    }

    getFilteredLeads() {
        let leads = this.leadService.getLeads();
        
        const searchTerm = this.searchInput ? this.searchInput.value.toLowerCase().trim() : '';
        const filterValue = this.filterSelect ? this.filterSelect.value : 'all';

        if (filterValue !== 'all') {
            leads = leads.filter(lead => lead.status === filterValue);
        }

        if (searchTerm) {
            leads = leads.filter(lead => 
                (lead.name && lead.name.toLowerCase().includes(searchTerm)) ||
                (lead.company && lead.company.toLowerCase().includes(searchTerm)) ||
                (lead.email && lead.email.toLowerCase().includes(searchTerm))
            );
        }

        return leads;
    }

    render() {
        if (!this.tbody) return;

        const allLeads = this.leadService.getLeads();
        const displayLeads = this.getFilteredLeads();
        
        this.tbody.innerHTML = '';
        
        if (displayLeads.length === 0) {
            this.tbody.innerHTML = '<tr><td colspan="6" style="text-align:center; padding: 2rem; color: var(--text-secondary);">No leads found.</td></tr>';
            this.updateStatistics(allLeads);
            return;
        }

        const fragment = document.createDocumentFragment();

        displayLeads.forEach(lead => {
            const tr = document.createElement('tr');
            
            const badgeClass = lead.status;
            let statusText = '';
            switch(lead.status) {
                case 'new': statusText = 'New Lead'; break;
                case 'contacted': statusText = 'Contacted'; break;
                case 'qualified': statusText = 'Qualified'; break;
                case 'closed': statusText = 'Closed'; break;
                case 'active': statusText = 'Active'; break;
                default: statusText = lead.status.charAt(0).toUpperCase() + lead.status.slice(1);
            }
            
            const initials = this.getInitials(lead.name);
            const avatarColor = this.getAvatarColor(lead.name);

            tr.innerHTML = `
                <td>
                    <div class="user-info">
                        <div class="avatar" style="background-color: ${avatarColor};">${initials}</div>
                        <span>${this.escapeHTML(lead.name)}</span>
                    </div>
                </td>
                <td>${this.escapeHTML(lead.company) || '-'}</td>
                <td>${this.escapeHTML(lead.email)}</td>
                <td>${this.escapeHTML(lead.phone) || '-'}</td>
                <td><span class="badge ${badgeClass}">${statusText}</span></td>
                <td>
                    <div class="action-btns">
                        <button class="btn-action edit" data-id="${lead.id}" aria-label="Edit Lead">
                            <svg viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg>
                        </button>
                        <button class="btn-action delete" data-id="${lead.id}" aria-label="Delete Lead">
                            <svg viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
                        </button>
                    </div>
                </td>
            `;
            fragment.appendChild(tr);
        });

        this.tbody.appendChild(fragment);
        this.updateStatistics(allLeads);
        this.updateChart(allLeads);
    }

    escapeHTML(str) {
        if (!str) return '';
        const div = document.createElement('div');
        div.textContent = str;
        return div.innerHTML;
    }

    exportToCSV() {
        const leads = this.leadService.getLeads();
        if (!leads || leads.length === 0) {
            alert("No leads to export.");
            return;
        }

        const headers = ['Name', 'Company', 'Email', 'Phone', 'Status'];
        const csvRows = [headers.join(',')];

        leads.forEach(lead => {
            const row = [
                `"${(lead.name || '').replace(/"/g, '""')}"`,
                `"${(lead.company || '').replace(/"/g, '""')}"`,
                `"${(lead.email || '').replace(/"/g, '""')}"`,
                `"${(lead.phone || '').replace(/"/g, '""')}"`,
                `"${(lead.status || '').replace(/"/g, '""')}"`
            ];
            csvRows.push(row.join(','));
        });

        const csvString = csvRows.join('\n');
        const blob = new Blob([csvString], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        
        const link = document.createElement('a');
        link.href = url;
        link.setAttribute('download', 'leads_export.csv');
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    }

    updateChart(leads) {
        if (!this.chartCanvas) return;
        
        const counts = {
            new: 0,
            contacted: 0,
            qualified: 0,
            closed: 0
        };

        leads.forEach(lead => {
            if (counts.hasOwnProperty(lead.status)) {
                counts[lead.status]++;
            } else {
                // Map 'active' to one of the buckets if legacy data exists, or just create it
                if (!counts[lead.status]) counts[lead.status] = 0;
                counts[lead.status]++;
            }
        });

        const labels = Object.keys(counts).map(key => {
            if (key === 'new') return 'New Lead';
            return key.charAt(0).toUpperCase() + key.slice(1);
        });
        const data = Object.values(counts);

        const backgroundColors = [
            '#3b82f6', // blue (new)
            '#f59e0b', // amber (contacted)
            '#8b5cf6', // purple (qualified)
            '#64748b'  // slate (closed)
        ];

        // Ensure we have enough colors if there are unexpected statuses
        while(backgroundColors.length < labels.length) {
             backgroundColors.push('#10b981'); 
        }

        if (this.chartInstance) {
            this.chartInstance.data.labels = labels;
            this.chartInstance.data.datasets[0].data = data;
            this.chartInstance.update();
        } else {
            const ctx = this.chartCanvas.getContext('2d');
            // Chart is loaded from CDN globally
            if (typeof Chart !== 'undefined') {
                this.chartInstance = new Chart(ctx, {
                    type: 'doughnut',
                    data: {
                        labels: labels,
                        datasets: [{
                            label: 'Lead Status',
                            data: data,
                            backgroundColor: backgroundColors,
                            borderWidth: 1
                        }]
                    },
                    options: {
                        responsive: true,
                        maintainAspectRatio: false,
                        plugins: {
                            legend: {
                                position: 'bottom',
                                labels: {
                                    color: document.body.classList.contains('dark-mode') ? '#f8fafc' : '#0f172a'
                                }
                            }
                        }
                    }
                });
            } else {
                console.warn("Chart.js not loaded.");
            }
        }
    }
}

/**
 * ThemeManager handles Dark/Light theme toggling and Local Storage persistence.
 */
class ThemeManager {
    constructor(storageKey = 'crm_theme') {
        this.storageKey = storageKey;
        this.themeBtn = document.querySelector('.theme-toggle');
        this.body = document.body;
        
        // Icons
        this.moonIcon = `<svg viewBox="0 0 24 24" width="24" height="24" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"></path></svg>`;
        this.sunIcon = `<svg viewBox="0 0 24 24" width="24" height="24" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="5"></circle><line x1="12" y1="1" x2="12" y2="3"></line><line x1="12" y1="21" x2="12" y2="23"></line><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"></line><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"></line><line x1="1" y1="12" x2="3" y2="12"></line><line x1="21" y1="12" x2="23" y2="12"></line><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"></line><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"></line></svg>`;

        this.init();
    }

    init() {
        const savedTheme = localStorage.getItem(this.storageKey);
        if (savedTheme === 'dark') {
            this.body.classList.add('dark-mode');
            this.updateIcon(true);
        } else {
            this.updateIcon(false);
        }

        if (this.themeBtn) {
            this.themeBtn.addEventListener('click', () => this.toggleTheme());
        }
    }

    toggleTheme() {
        this.body.classList.toggle('dark-mode');
        const isDark = this.body.classList.contains('dark-mode');
        localStorage.setItem(this.storageKey, isDark ? 'dark' : 'light');
        this.updateIcon(isDark);
        window.dispatchEvent(new CustomEvent('themeChanged', { detail: { isDark } }));
    }

    updateIcon(isDark) {
        if (this.themeBtn) {
            this.themeBtn.innerHTML = isDark ? this.sunIcon : this.moonIcon;
        }
    }
}

// Initialize Application when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    const leadService = new LeadService();
    new UIManager(leadService);
    new ThemeManager();
});
