/*
 * scripts/profile.js
 * ✅ ENHANCED: Now supports both PATIENT and DOCTOR roles
 * - Patients: View medical info and past appointments
 * - Doctors: View professional info and past patients with file access
 */

document.addEventListener('DOMContentLoaded', () => {

    let currentSession = null;
    let currentUserData = null;
    let allAppointments = []; // For doctor's past patients
    let allPatients = []; // For doctor's patient list
    let allMedicalNotes = []; // For patient file viewing

    // Display Elements
    const avatar = document.getElementById('profile-avatar');
    const cardName = document.getElementById('profile-card-name');
    const cardEmail = document.getElementById('profile-card-email');
    const cardRole = document.getElementById('profile-card-role');

    // Input Elements
    const inputName = document.getElementById('profile-name');
    const inputEmail = document.getElementById('profile-email');
    const inputPhone = document.getElementById('profile-phone');
    const inputAddress = document.getElementById('profile-address');

    // Containers
    const viewMedicalFileBtn = document.getElementById('view-medical-file-btn');
    const medicalFileContainer = document.getElementById('medical-file-container');
    const viewPastVisitsBtn = document.getElementById('view-past-visits-btn');
    const pastPatientsContainer = document.getElementById('past-patients-container');

    /**
     * ✅ NEW: Populates profile based on user role
     */
    function populateProfile(user, role) {
        if (!user) return;
        currentUserData = user;
        
        const userName = user.FirstName || 'User';
        const userInitial = (userName.charAt(0) || 'U').toUpperCase();
        
        // Card
        avatar.textContent = userInitial;
        cardName.textContent = `${user.FirstName} ${user.LastName}`;
        cardEmail.textContent = user.Email;
        
        // Form (read-only)
        inputName.value = `${user.FirstName} ${user.LastName}`;
        inputEmail.value = user.Email;
        inputPhone.value = user.Telephone || '';
        inputAddress.value = user.Address || '';
        
        // ✅ NEW: Role-specific setup
        if (role === 'doctor') {
            setupDoctorProfile(user);
        } else {
            setupPatientProfile(user);
        }
    }
    
    /**
     * ✅ NEW: Sets up patient-specific profile elements
     */
    function setupPatientProfile(user) {
        // Show patient-specific elements
        if (cardRole) cardRole.textContent = 'Patient';
        if (viewMedicalFileBtn) viewMedicalFileBtn.style.display = 'block';
        if (viewPastVisitsBtn) viewPastVisitsBtn.style.display = 'block';
        if (pastPatientsContainer) pastPatientsContainer.style.display = 'none';
        
        // Medical Info (Mock data - would be real in production)
        const medAge = document.getElementById('med-age');
        const medBlood = document.getElementById('med-blood');
        const medAllergies = document.getElementById('med-allergies');
        const medContact = document.getElementById('med-contact');
        
        if (medAge) medAge.textContent = '45 years';
        if (medBlood) medBlood.textContent = 'A+';
        if (medAllergies) medAllergies.textContent = 'Penicillin';
        if (medContact) medContact.textContent = user.Telephone || '(555) 987-6543';
    }
    
    /**
     * ✅ NEW: Sets up doctor-specific profile elements
     */
    function setupDoctorProfile(user) {
        // Show doctor-specific elements
        if (cardRole) cardRole.textContent = 'Doctor';
        if (viewMedicalFileBtn) viewMedicalFileBtn.style.display = 'none';
        if (viewPastVisitsBtn) viewPastVisitsBtn.style.display = 'none';
        if (medicalFileContainer) medicalFileContainer.style.display = 'none';
        
        // Show specialty instead of medical info
        const medAge = document.getElementById('med-age');
        const medBlood = document.getElementById('med-blood');
        const medAllergies = document.getElementById('med-allergies');
        const medContact = document.getElementById('med-contact');
        
        if (medAge) {
            medAge.parentElement.querySelector('h4').textContent = 'Specialty';
            medAge.textContent = user.Specialty || 'General Practice';
        }
        if (medBlood) {
            medBlood.parentElement.querySelector('h4').textContent = 'Department';
            medBlood.textContent = 'Primary Care';
        }
        if (medAllergies) medAllergies.parentElement.style.display = 'none';
        if (medContact) {
            medContact.parentElement.querySelector('h4').textContent = 'Contact';
            medContact.textContent = user.Telephone || 'N/A';
        }
        
        // ✅ NEW: Show past patients container
        if (pastPatientsContainer) {
            pastPatientsContainer.style.display = 'block';
            renderPastPatients();
        }
    }
    
    /**
     * ✅ NEW: Renders list of doctor's past patients
     */
    function renderPastPatients() {
        const listEl = document.getElementById('past-patients-list');
        if (!listEl) return;
        
        // Get unique patients from completed/confirmed appointments
        const uniquePatientIds = [...new Set(
            allAppointments
                .filter(a => a.status === 'confirmed' || a.status === 'completed')
                .map(a => a.patientID)
        )];
        
        const pastPatients = uniquePatientIds
            .map(id => allPatients.find(p => p.id === id))
            .filter(p => p); // Remove null values
        
        if (pastPatients.length === 0) {
            listEl.innerHTML = '<p style="padding: 1rem; text-align: center; color: var(--color-secondary);">No past patients yet.</p>';
            return;
        }
        
        listEl.innerHTML = pastPatients.map(patient => {
            const patientAppts = allAppointments.filter(a => a.patientID === patient.id);
            const lastAppt = patientAppts.sort((a, b) => new Date(b.dateTime) - new Date(a.dateTime))[0];
            const lastVisit = lastAppt ? new Date(lastAppt.dateTime).toLocaleDateString() : 'N/A';
            
            return `
            <div class="patient-item" style="display: flex; justify-content: space-between; align-items: center; padding: 0.75rem 0; border-bottom: 1px solid var(--color-border);">
                <div>
                    <p style="font-weight: 600; color: var(--color-secondary);">${patient.FirstName} ${patient.LastName}</p>
                    <p style="font-size: 0.85rem; color: #6C757D;">Last visit: ${lastVisit}</p>
                </div>
                <button class="action-btn" onclick="viewPatientFileFromProfile(${patient.id})" style="padding: 0.5rem 1rem; font-size: 0.85rem;">
                    <i class="fas fa-folder-open"></i> View File
                </button>
            </div>`;
        }).join('');
    }
    
    /**
     * ✅ NEW: Views a specific patient's medical file
     */
    window.viewPatientFileFromProfile = function(patientID) {
        const patient = allPatients.find(p => p.id === patientID);
        if (!patient) return;
        
        // Get all notes for this patient
        const patientNotes = allMedicalNotes
            .filter(n => n.patientID === patientID)
            .sort((a, b) => new Date(b.noteDate) - new Date(a.noteDate));
        
        let fileContent = `PATIENT FILE: ${patient.FirstName} ${patient.LastName}\n`;
        fileContent += `Email: ${patient.Email}\n`;
        fileContent += `Phone: ${patient.Telephone || 'N/A'}\n`;
        fileContent += `Address: ${patient.Address || 'N/A'}\n\n`;
        fileContent += `MEDICAL HISTORY (${patientNotes.length} notes):\n\n`;
        
        if (patientNotes.length === 0) {
            fileContent += 'No medical notes on file.';
        } else {
            patientNotes.forEach((note, i) => {
                const noteDate = new Date(note.noteDate).toLocaleDateString();
                fileContent += `${i + 1}. ${noteDate}:\n${note.noteContent}\n\n`;
            });
        }
        
        alert(fileContent);
    }
    
    /**
     * Toggles the medical file visibility (patient only)
     */
    function toggleMedicalFile() {
        if (!medicalFileContainer) return;
        
        if (medicalFileContainer.style.display === 'none') {
            medicalFileContainer.style.display = 'block';
            if (viewMedicalFileBtn) viewMedicalFileBtn.textContent = 'Hide Medical File';
        } else {
            medicalFileContainer.style.display = 'none';
            if (viewMedicalFileBtn) viewMedicalFileBtn.textContent = 'View Medical File';
        }
    }

    /**
     * ✅ ENHANCED: Now works for both patients and doctors
     */
    function validateSessionAndLoadData() {
        if (!window.AppUtils) return redirectToLogin('Session utilities not found.');
        
        currentSession = AppUtils.getEncryptedSession();

        if (!currentSession || !currentSession.id) {
            return redirectToLogin('No valid session found.');
        }
        
        const userRole = currentSession.role;
        
        if (userRole !== 'patient' && userRole !== 'doctor') {
             return redirectToLogin('Access denied.');
        }

        if (!window.MedicalDB) return redirectToLogin('Database library not found.');

        // ✅ NEW: Load different data based on role
        MedicalDB.init()
            .then(function() {
                if (userRole === 'doctor') {
                    // Load doctor data
                    const loadDoctor = MedicalDB.get(MedicalDB.STORES.doctors, currentSession.id);
                    const loadAppointments = MedicalDB.getAll(MedicalDB.STORES.appointments);
                    const loadPatients = MedicalDB.getAll(MedicalDB.STORES.patients);
                    const loadNotes = MedicalDB.getAll(MedicalDB.STORES.medical_notes);
                    
                    return Promise.all([loadDoctor, loadAppointments, loadPatients, loadNotes]);
                } else {
                    // Load patient data
                    const loadPatient = MedicalDB.get(MedicalDB.STORES.patients, currentSession.id);
                    return Promise.all([loadPatient, Promise.resolve([]), Promise.resolve([]), Promise.resolve([])]);
                }
            })
            .then(function(results) {
                const user = results[0];
                
                if (!user) {
                    return redirectToLogin('Session user not found in DB.');
                }
                
                // Store data for doctors
                if (currentSession.role === 'doctor') {
                    const appointments = results[1];
                    allPatients = results[2];
                    allMedicalNotes = results[3];
                    
                    // Filter for this doctor's appointments
                    allAppointments = appointments.filter(a => a.doctorID === currentSession.id);
                }
                
                // Populate the profile
                populateProfile(user, currentSession.role);
            })
            .catch(function(err) {
                redirectToLogin('Database validation failed.', err);
            });
    }
    
    function redirectToLogin(message, error) {
        console.warn(message, error || '');
        if (window.AppUtils) AppUtils.clearSession();
        window.location.href = 'login.html';
    }
    
    // --- Event Listeners ---
    
    if (viewMedicalFileBtn) {
        viewMedicalFileBtn.addEventListener('click', toggleMedicalFile);
    }

    // --- Run Validation ---
    validateSessionAndLoadData();
});