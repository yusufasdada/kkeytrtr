// genel.js — centralized JavaScript for the dashboard
// NOTE: This file assumes that Firebase libraries are already loaded in the HTML head

(async function() {
    'use strict';

    const loader = document.getElementById('loader');
    const userMenuButton = document.getElementById('user-menu-button');
    const userDropdown = document.getElementById('user-dropdown');
    const db = firebase.firestore();

    // Toggle dropdown
    userMenuButton.addEventListener('click', () => {
        userDropdown.classList.toggle('hidden');
    });

    // Close dropdown when clicking outside
    document.addEventListener('click', (e) => {
        if (!userMenuButton.contains(e.target) && !userDropdown.contains(e.target)) {
            userDropdown.classList.add('hidden');
        }
    });

    // Page Navigation
    const pageLinks = document.querySelectorAll('.page-link');
    pageLinks.forEach(link => {
        link.addEventListener('click', function(e) {
            e.preventDefault();
            const page = this.getAttribute('data-page');

            // Hide all pages
            document.querySelectorAll('[id^="page-"]').forEach(p => {
                p.classList.add('page-hidden');
                p.classList.remove('page-visible');
            });

            // Show selected page
            document.getElementById(`page-${page}`).classList.remove('page-hidden');
            document.getElementById(`page-${page}`).classList.add('page-visible');

            // Update active link
            pageLinks.forEach(l => {
                l.classList.remove('nav-active', 'text-white');
                l.classList.add('text-gray-400');
            });
            this.classList.add('nav-active', 'text-white');
            this.classList.remove('text-gray-400');
        });
    });

    // Load Users from Firestore
    async function loadUsers() {
        try {
            const querySnapshot = await db.collection('users').get();
            const usersTableBody = document.getElementById('usersTableBody');

            if (querySnapshot.empty) {
                usersTableBody.innerHTML = `
                    <tr class="table-row">
                        <td colspan="9" class="px-6 py-12 text-center text-gray-400">
                            <i class="ri-inbox-line text-4xl mb-2 block opacity-50"></i>
                            No users registered yet
                        </td>
                    </tr>
                `;
                document.getElementById('totalUsers').textContent = '0';
                return;
            }

            let html = '';
            querySnapshot.forEach((doc) => {
                const user = doc.data();
                const createdDate = user.createdAt ? new Date(user.createdAt.toDate()).toLocaleString() : 'N/A';
                const lastLogin = user.lastLogin ? new Date(user.lastLogin).toLocaleString() : 'Never';
                const expiresDate = user.expiresAt ? new Date(user.expiresAt.toDate()).toLocaleString() : 'N/A';

                html += `
                    <tr class="table-row">
                        <td class="px-6 py-3"><input type="checkbox" class="rounded"></td>
                        <td class="px-6 py-3 text-white font-medium">${user.displayName || 'Unknown'}</td>
                        <td class="px-6 py-3 text-gray-400 text-xs">N/A</td>
                        <td class="px-6 py-3 text-gray-400">${expiresDate}</td>
                        <td class="px-6 py-3 text-gray-400">N/A</td>
                        <td class="px-6 py-3 text-gray-400">${createdDate}</td>
                        <td class="px-6 py-3 text-gray-400">${lastLogin}</td>
                        <td class="px-6 py-3">
                            <span class="badge badge-success">Active</span>
                        </td>
                        <td class="px-6 py-3">
                            <button class="action-pill text-blue-400 hover:text-white transition px-3 py-1">Edit</button>
                        </td>
                    </tr>
                `;
            });

            usersTableBody.innerHTML = html;
            document.getElementById('totalUsers').textContent = querySnapshot.size;
        } catch (error) {
            console.error('Error loading users:', error);
        }
    }

    // Modal controls
    const openCreateUserModal = document.getElementById('openCreateUserModal');
    const createUserModal = document.getElementById('createUserModal');
    const createUserClose = document.getElementById('createUserClose');
    const createUserSubmit = document.getElementById('createUserSubmit');

    function openModal(modal) {
        modal.classList.remove('hidden');
        modal.classList.add('flex');
    }
    function closeModal(modal) {
        modal.classList.add('hidden');
        modal.classList.remove('flex');
    }

    openCreateUserModal.addEventListener('click', function(e) {
        e.preventDefault();
        openModal(createUserModal);
        setTimeout(() => {
            document.getElementById('createUsername').focus();
        }, 50);
    });

    createUserClose.addEventListener('click', function(e) {
        e.preventDefault();
        closeModal(createUserModal);
    });

    // Close modal with escape
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            closeModal(createUserModal);
        }
    });

    // Submit create user
    createUserSubmit.addEventListener('click', async function(e) {
        e.preventDefault();
        const username = document.getElementById('createUsername').value.trim();
        const password = document.getElementById('createPassword').value.trim();
        const email = document.getElementById('createEmail').value.trim();
        const subscription = document.getElementById('createSubscription').value;
        const expirationValue = document.getElementById('createExpiration').value; // format: yyyy-mm-ddThh:mm

        if (!username) {
            alert('Please enter a username');
            return;
        }

        const data = {
            displayName: username,
            email: email || '',
            password: password || '',
            subscription: subscription || 'default',
            createdAt: firebase.firestore.FieldValue.serverTimestamp(),
            lastLogin: null,
            status: 'Active'
        };

        if (expirationValue) {
            const expirationDate = new Date(expirationValue);
            data.expiresAt = firebase.firestore.Timestamp.fromDate(expirationDate);
        }

        try {
            await db.collection('users').add(data);
            closeModal(createUserModal);
            document.getElementById('createUsername').value = '';
            document.getElementById('createPassword').value = '';
            document.getElementById('createEmail').value = '';
            document.getElementById('createExpiration').value = '';
            // Reload users table
            await loadUsers();
            alert('User added successfully');
        } catch (err) {
            console.error('Create user error:', err);
            alert('Failed to create user');
        }
    });

    firebase.auth().onAuthStateChanged(async function(user) {
        setTimeout(() => {
            loader.classList.add('hidden');
        }, 500);

        if (user) {
            document.getElementById('user-name').textContent = user.displayName || user.email.split('@')[0];
            document.getElementById('user-email').textContent = user.email || 'user@example.com';

            const avatar = document.getElementById('user-avatar');
            const firstLetter = user.displayName ? user.displayName.charAt(0).toUpperCase() : user.email.charAt(0).toUpperCase();
            avatar.innerHTML = `<span class="font-bold text-white">${firstLetter}</span>`;
            // Sidebar avatar + name
            const sidebarAvatar = document.getElementById('sidebar-avatar');
            const sidebarName = document.getElementById('sidebar-user-name');
            if (sidebarAvatar) sidebarAvatar.innerHTML = `<span class="font-bold text-white">${firstLetter}</span>`;
            if (sidebarName) sidebarName.textContent = user.displayName || user.email.split('@')[0];

            document.getElementById('unauthenticated-message').classList.add('hidden');

            // Load users data
            loadUsers();
            // Initialize DataTables with Firebase ID token for API auth
            try {
                const idToken = await user.getIdToken();
                if (window.initDataTables) {
                    window.initDataTables(idToken);
                }
            } catch (tokenError) {
                console.warn('Error fetching ID token for DataTables init', tokenError);
            }
        } else {
            document.getElementById('unauthenticated-message').classList.remove('hidden');
        }
    });

    document.getElementById('logout-button').addEventListener('click', function(e) {
        e.preventDefault();
        loader.classList.remove('hidden');
        firebase.auth().signOut().then(function() {
            setTimeout(() => {
                window.location.href = "./index.html";
            }, 500);
        }).catch(function(error) {
            console.error('Logout error:', error);
            loader.classList.add('hidden');
        });
    });

    document.getElementById('toggleSidebarMobile').addEventListener('click', function() {
        const sidebar = document.getElementById('sidebar');
        const hamburger = document.getElementById('toggleSidebarMobileHamburger');
        const close = document.getElementById('toggleSidebarMobileClose');

        sidebar.classList.toggle('hidden');
        hamburger.classList.toggle('hidden');
        close.classList.toggle('hidden');
    });

    // close modal when clicking backdrop
    document.getElementById('createUserBackdrop')?.addEventListener('click', function() {
        closeModal(createUserModal);
    });
    
})();
