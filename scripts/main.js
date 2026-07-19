// M00851824
/* ========================================
   NAVIGATION & SESSION MANAGEMENT
   ======================================== */

document.addEventListener('DOMContentLoaded', () => {
    const navLinksContainer = document.getElementById('nav-links');
    const navAuthContainer = document.getElementById('nav-auth');

    if (!navLinksContainer || !navAuthContainer) {
        console.error('Fatal: Could not find nav-links or nav-auth containers in header.');
        return;
    }

    let session = null;
    if (window.AppUtils && typeof window.AppUtils.getEncryptedSession === 'function') {
        session = AppUtils.getEncryptedSession();
    }

    buildNavigation(session);

    function buildNavigation(session) {
        let coreLinks = `
            <li><a href="index.html" class="nav-link">Home</a></li>
            <li><a href="medicine.html" class="nav-link">Medicine</a></li>
            <li><a href="findDoc.html" class="nav-link">Find Doctor</a></li>
        `;

        let dashboardLink = '';
        
        if (session && session.id) {
            let dashUrl = '#';
            let dashText = 'Dashboard';
            if (session.role === 'patient') {
                dashUrl = 'patient-dashboard.html';
                dashText = 'Patient Dashboard';
            } else if (session.role === 'doctor') {
                dashUrl = 'dashboard_doctor.html'; 
                dashText = 'Doctor Dashboard';
            } else if (session.role === 'admin') {
                dashUrl = 'admin.html';
                dashText = 'Admin Dashboard';
            }
            if (session.role === 'doctor') {
                dashboardLink = `
                    <li><a href="${dashUrl}" id="nav-dashboard" class="nav-link">${dashText}</a></li>
                    <li><a href="patient-records.html" class="nav-link">Patient Records</a></li>
                `;
            } else {
                dashboardLink = `
                    <li><a href="${dashUrl}" id="nav-dashboard" class="nav-link">${dashText}</a></li>
                    <li><a href="findDoc.html" class="nav-link">Find Doctor</a></li>
                `;
            }
            
            const userName = session.name || 'User';
            const userInitial = (userName.charAt(0) || 'U').toUpperCase();
            
            // Admin users only get logout, no profile link
            if (session.role === 'admin') {
                navAuthContainer.innerHTML = `
                    <div class="user-profile" tabindex="0">
                        <span id="nav-username">${userName}</span>
                        <div id="nav-avatar" class="avatar">${userInitial}</div>
                        <div class="profile-menu">
                            <button id="global-logout-btn">Logout</button>
                        </div>
                    </div>
                `;
            } else {
                navAuthContainer.innerHTML = `
                    <div class="user-profile" tabindex="0">
                        <span id="nav-username">${userName}</span>
                        <div id="nav-avatar" class="avatar">${userInitial}</div>
                        <div class="profile-menu">
                            <a href="profile.html">View Profile</a> 
                            <button id="global-logout-btn">Logout</button>
                        </div>
                    </div>
                `;
            }
            
            document.getElementById('global-logout-btn').addEventListener('click', () => {
                if (window.AppUtils) AppUtils.clearSession();
                alert('You have been logged out.');
                window.location.href = 'login.html';
            });
            
             coreLinks = `
                <li><a href="index.html" class="nav-link">Home</a></li>
                <li><a href="medicine.html" class="nav-link">Medicine</a></li>
                <li><a href="#contact" class="nav-link">Contact Us</a></li>
            `;

        } else {
            navAuthContainer.innerHTML = `
                <a href="login.html" class="btn btn-primary">Login</a>
            `;
        }
        
        navLinksContainer.innerHTML = coreLinks.replace('</li>', `</li>${dashboardLink}`);
        setActiveLink();
    }

    function setActiveLink() {
        const currentPage = window.location.pathname.split('/').pop();
        if (!currentPage || currentPage === 'index.html') {
            const link = document.querySelector('.nav-links a[href="index.html"]');
            if (link) link.classList.add('active');
        } else {
            const activeLink = document.querySelector(`.nav-links a[href="${currentPage}"]`);
            if (activeLink) {
                activeLink.classList.add('active');
            }
        }
    }
});