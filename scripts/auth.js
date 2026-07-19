/* - M00851824
 * Handles login logic for login.html
 */
(function () {
    const sanitize = (str) => (window.AppUtils ? AppUtils.sanitizeInput(str) : str.replace(/[<>\/'"`;]/g, '').trim());
    const isValidEmail = (email) => (window.AppUtils ? AppUtils.isValidEmail(email) : /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email));

    function setMessage(msg, ok) {
        var el = document.getElementById('loginMsg');
        if (el) {
            el.textContent = msg || '';
            el.style.color = ok ? 'green' : '#c0392b';
        }
    }

    const ROLE_MAP = {
        patient: { store: MedicalDB.STORES.patients, redirect: 'patient-dashboard.html' }, 
        doctor:  { store: MedicalDB.STORES.doctors,  redirect: 'dashboard_doctor.html' },
        admin:   { store: MedicalDB.STORES.admins,   redirect: 'admin.html' }
    };

    function init() {
        const form = document.getElementById('loginForm');
        if (!form) return;
        
        form.addEventListener('submit', function (ev) {
            ev.preventDefault();
            setMessage('', false);

            const role = sanitize(document.getElementById('role').value);
            const email = sanitize(document.getElementById('email').value);
            const password = document.getElementById('password').value;

            if (!role || !ROLE_MAP[role]) {
                setMessage('Please select a valid role', false);
                return;
            }
            if (!email || !isValidEmail(email)) {
                setMessage('Enter a valid email', false);
                return;
            }
            if (!password) {
                setMessage('Enter your password', false);
                return;
            }

            const roleInfo = ROLE_MAP[role];

            // Ensure DB is initialized before attempting login
            setMessage('Authenticating...', true);
            
            MedicalDB.init()
                .then(function() {
                    return MedicalDB.findUserByEmail(roleInfo.store, email);
                })
                .then(user => {
                    if (!user) {
                        return setMessage('Invalid credentials.', false);
                    }

                    if (MedicalDB.checkPassword(user.Password, password)) {
                        const sessionUser = {
                            id: user.id,
                            role: role,
                            name: user.FirstName || user.name || 'Admin'
                        };
                        
                        setMessage(`Welcome ${sessionUser.name} – redirecting...`, true);
                        AppUtils.setEncryptedSession(sessionUser);

                        setTimeout(() => {
                            window.location.href = roleInfo.redirect;
                        }, 500);

                    } else {
                        return setMessage('Invalid credentials.', false);
                    }
                })
                .catch(err => {
                    console.error('Login error:', err);
                    setMessage('Login failed. Please try again.', false);
                });
        });
    }

    document.addEventListener('DOMContentLoaded', init);

})();