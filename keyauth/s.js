function initDataTables(idToken = '') {
    console.log('🔄 Initializing DataTables...');
    
    if (typeof $ === 'undefined' || typeof firebase === 'undefined' || !firebase.firestore) {
        console.error('❌ Required libraries not loaded');
        setTimeout(() => initDataTables(idToken), 1000);
        return;
    }
    
    const db = firebase.firestore();
    
    // Licenses sayfası gösteriliyorsa
    const licensesPage = document.getElementById('page-licenses');
    if ($('#kt_datatable_licenses').length && licensesPage && licensesPage.style.display !== 'none') {
        console.log('📋 Initializing Licenses DataTable...');
        
        if ($.fn.dataTable.isDataTable('#kt_datatable_licenses')) {
            $('#kt_datatable_licenses').DataTable().destroy();
        }
        
        const licensesTable = $('#kt_datatable_licenses').DataTable({
            "order": [[1, 'desc']],
            'processing': true,
            'serverSide': false,
            'data': [],
            'columns': [
                { data: 'checkbox' },
                { data: 'key' },
                { data: 'gendate' },
                { data: 'genby' },
                { data: 'expires' },
                { data: 'note' },
                { data: 'usedon' },
                { data: 'usedby' },
                { data: 'status' },
                { data: 'actions' },
            ],
            "language": {
                "lengthMenu": "Show _MENU_",
                "processing": "Loading licenses...",
                "emptyTable": "No licenses found"
            },
            "dom": "<'row'" +
                "<'col-sm-6 d-flex align-items-center justify-conten-start'l>" +
                "<'col-sm-6 d-flex align-items-center justify-content-end'f>" +
                ">" +
                "<'table-responsive'tr>" +
                "<'row'" +
                "<'col-sm-12 col-md-5 d-flex align-items-center justify-content-center justify-content-md-start'i>" +
                "<'col-sm-12 col-md-7 d-flex align-items-center justify-content-center justify-content-md-end'p>" +
                ">"
        });
        
        db.collection('licenses').get().then((snapshot) => {
            const licensesData = [];
            
            snapshot.forEach((doc) => {
                const data = doc.data();
                const licenseData = {
                    checkbox: '<input type="checkbox" class="form-check-input">',
                    key: doc.id,
                    gendate: data.createdAt && data.createdAt.toDate ? data.createdAt.toDate().toLocaleString() : (data.createdAt || 'N/A'),
                    genby: data.createdBy || 'N/A',
                    expires: data.expiresAt && data.expiresAt.toDate ? data.expiresAt.toDate().toLocaleDateString() : (data.expiresAt || 'Never'),
                    note: data.note || '',
                    usedon: data.lastUsedAt && data.lastUsedAt.toDate ? data.lastUsedAt.toDate().toLocaleString() : (data.lastUsedAt || 'N/A'),
                    usedby: data.usedBy || 'N/A',
                    status: data.revoked ? 'Revoked' : 'Active',
                    actions: '<button class="btn btn-sm btn-primary">View</button>'
                };
                licensesData.push(licenseData);
            });
            
            licensesTable.clear();
            licensesTable.rows.add(licensesData);
            licensesTable.draw(false);
            
            console.log('✅ Licenses loaded from Firebase:', licensesData.length);
        }).catch((error) => {
            console.error('❌ Error loading licenses:', error);
        });
    }

    // Users sayfası gösteriliyorsa
    const usersPage = document.getElementById('page-users');
    if ($('#kt_datatable_users').length && usersPage && usersPage.style.display !== 'none') {
        console.log('👥 Initializing Users DataTable...');
        
        if ($.fn.dataTable.isDataTable('#kt_datatable_users')) {
            $('#kt_datatable_users').DataTable().destroy();
        }
        
        const usersTable = $('#kt_datatable_users').DataTable({
            "order": [[1, 'desc']],
            'processing': true,
            'serverSide': false,
            'data': [],
            'columns': [
                { data: 'checkbox' },
                { data: 'username' },
                { data: 'hwid' },
                { data: 'ip' },
                { data: 'createdate' },
                { data: 'lastlogin' },
                { data: 'banned' },
                { data: 'actions' },
            ],
            "language": {
                "lengthMenu": "Show _MENU_",
                "processing": "Loading users...",
                "emptyTable": "No users found"
            },
            "dom": "<'row'" +
                "<'col-sm-6 d-flex align-items-center justify-conten-start'l>" +
                "<'col-sm-6 d-flex align-items-center justify-content-end'f>" +
                ">" +
                "<'table-responsive'tr>" +
                "<'row'" +
                "<'col-sm-12 col-md-5 d-flex align-items-center justify-content-center justify-content-md-start'i>" +
                "<'col-sm-12 col-md-7 d-flex align-items-center justify-content-center justify-content-md-end'p>" +
                ">"
        });
        
        db.collection('users').get().then((snapshot) => {
            const usersData = [];
            
            snapshot.forEach((doc) => {
                const data = doc.data();
                const userData = {
                    checkbox: '<input type="checkbox" class="form-check-input">',
                    username: data.displayName || data.email || doc.id,
                    hwid: data.lastHwid || data.hwid || 'N/A',
                    ip: data.lastIp || data.ip || 'N/A',
                    createdate: data.createdAt && data.createdAt.toDate ? data.createdAt.toDate().toLocaleString() : (data.createdAt || 'N/A'),
                    lastlogin: data.lastLogin && data.lastLogin.toDate ? data.lastLogin.toDate().toLocaleString() : (data.lastLoginTimestamp && data.lastLoginTimestamp.toDate ? data.lastLoginTimestamp.toDate().toLocaleString() : (data.lastLogin || 'Never')),
                    banned: data.banned ? 'Yes' : 'No',
                    actions: '<button class="btn btn-sm btn-primary">View</button>'
                };
                usersData.push(userData);
            });
            
            usersTable.clear();
            usersTable.rows.add(usersData);
            usersTable.draw(false);
            
            console.log('✅ Users loaded from Firebase:', usersData.length);
        }).catch((error) => {
            console.error('❌ Error loading users:', error);
        });
    }
}