/*
 * scripts/patient-records.js
 * ✅ FIXED: Proper medicine field handling
 */

document.addEventListener('DOMContentLoaded', () => {
    let currentSession = null;
    let allPatients = [];
    let allMedicalNotes = [];
    let allMedicines = [];
    let selectedPatient = null;

    function validateDoctorSession() {
        if (!window.AppUtils || typeof window.AppUtils.getEncryptedSession !== 'function') {
            return redirectToLogin('Session utilities not found.');
        }
        
        currentSession = AppUtils.getEncryptedSession();
        if (!currentSession || currentSession.role !== 'doctor' || !currentSession.id) {
            return redirectToLogin('No valid doctor session found.');
        }

        loadData();
    }

    function redirectToLogin(message) {
        console.warn(message);
        if (window.AppUtils) AppUtils.clearSession();
        window.location.href = 'login.html';
    }

    function loadData() {
        MedicalDB.init()
            .then(() => Promise.all([
                MedicalDB.getAll(MedicalDB.STORES.patients),
                MedicalDB.getAll(MedicalDB.STORES.medical_notes),
                MedicalDB.getAll(MedicalDB.STORES.medicines)
            ]))
            .then(results => {
                allPatients = results[0];
                allMedicalNotes = results[1];
                allMedicines = results[2];
                
                console.log('Loaded medicines:', allMedicines.length);
                if (allMedicines.length > 0) {
                    console.log('Sample medicine:', allMedicines[0]);
                }
                
                renderPatients(allPatients);
                populateMedicineDropdown();
            })
            .catch(err => {
                console.error('Failed to load data:', err);
                alert('Error loading patient records.');
            });
    }

    function renderPatients(patients) {
        const container = document.getElementById('patient-results-container');
        const countEl = document.getElementById('results-count');
        
        if (patients.length === 0) {
            container.innerHTML = '<p style="padding: 2rem; text-align: center; color: #6C757D;">No patients found.</p>';
            countEl.textContent = '0 patients';
            return;
        }

        countEl.textContent = `${patients.length} patient${patients.length > 1 ? 's' : ''}`;
        
        container.innerHTML = patients.map(patient => {
            const notes = allMedicalNotes.filter(n => Number(n.patientID) === Number(patient.id));
            
            return `
            <div class="doctor-card">
                <div class="doctor-avatar">
                    <i class="fas fa-user"></i>
                </div>
                <div class="doctor-info">
                    <h3 class="doctor-name">${patient.FirstName} ${patient.LastName}</h3>
                    <p class="doctor-title">${patient.Email}</p>
                    <div class="doctor-details">
                        <div class="detail-group">
                            <h4>Phone</h4>
                            <p>${patient.Telephone || 'N/A'}</p>
                        </div>
                        <div class="detail-group">
                            <h4>DOB</h4>
                            <p>${patient.DOB || 'N/A'}</p>
                        </div>
                        <div class="detail-group">
                            <h4>Medical Notes</h4>
                            <p>${notes.length} record${notes.length !== 1 ? 's' : ''}</p>
                        </div>
                    </div>
                </div>
                <div class="doctor-actions">
                    <button class="action-btn" onclick="openPatientDetail(${patient.id})">
                        <i class="fas fa-folder-open"></i> View Profile
                    </button>
                </div>
            </div>`;
        }).join('');
    }

    window.openPatientDetail = function(patientId) {
        selectedPatient = allPatients.find(p => p.id === patientId);
        if (!selectedPatient) return;

        document.getElementById('modal-patient-name').textContent = `${selectedPatient.FirstName} ${selectedPatient.LastName}`;
        document.getElementById('modal-patient-email').textContent = selectedPatient.Email;
        document.getElementById('modal-patient-phone').textContent = selectedPatient.Telephone || 'N/A';
        document.getElementById('modal-patient-dob').textContent = selectedPatient.DOB || 'N/A';
        document.getElementById('modal-patient-nhs').textContent = selectedPatient.NHS || 'N/A';

        const patientNotes = allMedicalNotes
            .filter(n => Number(n.patientID) === Number(patientId))
            .sort((a, b) => new Date(b.noteDate) - new Date(a.noteDate));

        const historyContainer = document.getElementById('modal-medical-history');
        if (patientNotes.length === 0) {
            historyContainer.innerHTML = '<p style="color: #6C757D;">No medical history on file.</p>';
        } else {
            historyContainer.innerHTML = patientNotes.map(note => {
                const noteDate = new Date(note.noteDate).toLocaleDateString();
                return `
                <div class="patient-file-note">
                    <strong>${noteDate}</strong>
                    <p>${note.noteContent}</p>
                </div>`;
            }).join('');
        }

        document.getElementById('prescribe-notes').value = '';
        openModal('patientDetailModal');
    }

    function populateMedicineDropdown() {
        const select = document.getElementById('prescribe-medicine');
        
        console.log('Populating medicine dropdown...');
        
        // ✅ FIXED: Handle multiple possible field names
        select.innerHTML = '<option value="">-- Select Medicine --</option>' +
            allMedicines.map(med => {
                const medicineName = med.Drug || med.name || 'Unknown Medicine';
                const medicineId = med.id || med.ID || med.medicine_id;
                return `<option value="${medicineId}">${medicineName}</option>`;
            }).join('');
            
        console.log('Medicine dropdown populated with', allMedicines.length, 'medicines');
    }

    document.getElementById('submit-prescription-btn').addEventListener('click', () => {
        if (!selectedPatient) return;

        const medicineId = parseInt(document.getElementById('prescribe-medicine').value);
        const notes = AppUtils.sanitizeInput(document.getElementById('prescribe-notes').value);

        if (!medicineId) {
            alert('Please select a medicine.');
            return;
        }

        // ✅ FIXED: Find medicine with flexible ID matching
        const medicine = allMedicines.find(m => (m.id || m.ID || m.medicine_id) == medicineId);
        if (!medicine) {
            alert('Selected medicine not found.');
            return;
        }

        // ✅ FIXED: Get medicine name with fallbacks
        const medicineName = medicine.Drug || medicine.name;

        const prescription = {
            patientID: selectedPatient.id,
            doctorID: currentSession.id,
            medicineName: medicineName,
            status: 'approved',
            notes: notes,
            doctorNotes: notes,
            requestDate: new Date().toISOString(),
            reviewDate: new Date().toISOString()
        };

        MedicalDB.add(MedicalDB.STORES.prescriptions, prescription)
            .then(() => {
                alert('✅ Prescription created successfully.');
                document.getElementById('prescribe-medicine').value = '';
                document.getElementById('prescribe-notes').value = '';
            })
            .catch(err => {
                console.error('Failed to create prescription:', err);
                alert('Error creating prescription.');
            });
    });

    window.applyFilters = function() {
        const searchTerm = document.getElementById('patient-search').value.toLowerCase().trim();
        
        if (!searchTerm) {
            renderPatients(allPatients);
            return;
        }

        const filtered = allPatients.filter(p => 
            p.FirstName.toLowerCase().includes(searchTerm) ||
            p.LastName.toLowerCase().includes(searchTerm) ||
            p.Email.toLowerCase().includes(searchTerm)
        );

        renderPatients(filtered);
    }

    window.openModal = function(id) {
        const modal = document.getElementById(id);
        if (modal) modal.classList.add('active');
    }

    window.closeModal = function(id) {
        const modal = document.getElementById(id);
        if (modal) modal.classList.remove('active');
    }

    document.getElementById('patient-search').addEventListener('keyup', (e) => {
        if (e.key === 'Enter') applyFilters();
    });

    validateDoctorSession();
});