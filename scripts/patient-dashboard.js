/*
 * scripts/patient-dashboard.js
 * Main JavaScript for the Patient Dashboard.
 * M01031088
 */

document.addEventListener('DOMContentLoaded', () => {

    // --- GLOBAL STATE ---
    let currentSession = null;
    let currentMonth = new Date();
    let allAppointments = [];
    let allDoctors = [];
    let allMedicines = [];
    let allPrescriptions = [];
    let allMedicalNotes = []; // ✅ NEW: Load medical notes

    // --- 1. AUTHENTICATION & DATA LOADING ---

    function updateUIForUser(user) {
        if (!user) return;
        
        const userName = user.name || 'Patient'; 
        const userInitial = (userName.charAt(0) || 'P').toUpperCase();

        const navUser = document.getElementById('nav-username');
        const navAvatar = document.getElementById('nav-avatar');
        if (navUser) navUser.textContent = userName;
        if (navAvatar) navAvatar.textContent = userInitial;

        document.getElementById('welcome-message').textContent = `Welcome back, ${userName}!`;
        document.getElementById('profile-modal-name').textContent = `Welcome, ${userName}. This is where you would manage your profile details.`;
    }

    function validateSessionAndLoadData() {
        if (!window.AppUtils || typeof window.AppUtils.getEncryptedSession !== 'function') {
            return redirectToLogin('Session utilities not found.');
        }
        
        currentSession = AppUtils.getEncryptedSession();

        if (!currentSession || currentSession.role !== 'patient' || !currentSession.id) {
            return redirectToLogin('No valid patient session found.');
        }

        if (!window.MedicalDB || typeof window.MedicalDB.init !== 'function') {
            return redirectToLogin('Database library not found.');
        }

        MedicalDB.init()
            .then(function() {
                const loadUser = MedicalDB.get(MedicalDB.STORES.patients, currentSession.id);
                const loadAppointments = MedicalDB.getAll(MedicalDB.STORES.appointments);
                const loadDoctors = MedicalDB.getAll(MedicalDB.STORES.doctors);
                const loadMedicines = MedicalDB.getAll(MedicalDB.STORES.medicines);
                const loadPrescriptions = MedicalDB.getAll(MedicalDB.STORES.prescriptions);
                const loadMedicalNotes = MedicalDB.getAll(MedicalDB.STORES.medical_notes); // ✅ NEW
                
                return Promise.all([loadUser, loadAppointments, loadDoctors, loadMedicines, loadPrescriptions, loadMedicalNotes]);
            })
            .then(function(results) {
                const user = results[0];
                const appointments = results[1];
                allDoctors = results[2]; 
                allMedicines = results[3];
                const prescriptions = results[4];
                const medicalNotes = results[5]; // ✅ NEW

                if (!user) {
                    return redirectToLogin('Session user (ID: ' + currentSession.id + ') not found in DB.');
                }
                
                console.log('Session validated:', currentSession);
                
                allAppointments = appointments.filter(appt => appt.patientID === currentSession.id);
                allPrescriptions = prescriptions.filter(pres => pres.patientID === currentSession.id);
                allMedicalNotes = medicalNotes.filter(note => note.patientID === currentSession.id); // ✅ NEW
                
                updateUIForUser(currentSession);
                populateDoctorDropdown(allDoctors);
                populateMedicineDropdown(allMedicines);
                refreshDashboardData();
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


    // --- 2. UI & FUNCTIONALITY ---

    function refreshDashboardData() {
        renderAppointmentList(allAppointments);
        renderPrescriptionList(allPrescriptions);
        renderCalendar();
        
        const upcomingCount = allAppointments.filter(a => 
            new Date(a.dateTime) > new Date() &&
            (a.status === 'pending' || a.status === 'confirmed')
        ).length;
        document.getElementById('count-upcoming').textContent = upcomingCount;
        
        const pendingPrescriptions = allPrescriptions.filter(r => r.status === 'pending').length;
        document.getElementById('count-prescriptions').textContent = pendingPrescriptions;
    }

    /**
     * ✅ ENHANCED: Now shows doctor notes for confirmed appointments
     */
    function renderAppointmentList(appointments) {
        const listEl = document.getElementById('appointment-list');
        if (!listEl) return;
        appointments.sort((a, b) => new Date(a.dateTime) - new Date(b.dateTime));
        
        const upcoming = appointments.filter(a => 
            new Date(a.dateTime) > new Date() &&
            (a.status === 'pending' || a.status === 'confirmed')
        );
        
        if (upcoming.length === 0) {
            listEl.innerHTML = `<p style="padding: 1rem; text-align: center; color: var(--color-secondary);">No upcoming appointments scheduled.</p>`;
            return;
        }
        
        listEl.innerHTML = upcoming.map(appt => {
            const doc = allDoctors.find(d => d.id === appt.doctorID) || { FirstName: 'Unknown', LastName: 'Doctor', Specialty: 'N/A' };
            const apptDate = new Date(appt.dateTime);
            const dateStr = apptDate.toLocaleDateString();
            const timeStr = apptDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
            
            // ✅ NEW: Find medical notes for this appointment
            const note = allMedicalNotes.find(n => n.appointmentID === appt.appointmentID);
            let notesHtml = '';
            
            if (note && appt.status === 'confirmed') {
                notesHtml = `
                    <div class="doctor-note" style="margin-top: 0.75rem; padding: 0.75rem; background-color: #f8f9fa; border-left: 3px solid var(--color-confirmed); border-radius: 4px;">
                        <strong style="color: var(--color-confirmed);">Doctor's Notes:</strong>
                        <p style="margin-top: 0.25rem; font-size: 0.85rem; color: var(--color-secondary);">${note.noteContent}</p>
                    </div>
                `;
            }
            
            return `
            <div class="appointment-item" style="flex-direction: column; align-items: stretch;">
                <div style="display: flex; justify-content: space-between; align-items: center;">
                    <div class="doctor-info">
                        <div class="doc-icon">🧑‍⚕️</div>
                        <div>
                            <p class="doc-name">Dr. ${doc.FirstName} ${doc.LastName}</p>
                            <p class="doc-specialty"><small>${doc.Specialty || 'General Practice'}</small></p>
                        </div>
                    </div>
                    <div class="time-and-status">
                        <div class="time-details">
                            <p>📅 ${dateStr}</p>
                            <p>🕐 ${timeStr}</p>
                        </div>
                        <span class="status ${appt.status}">${appt.status}</span>
                    </div>
                </div>
                ${notesHtml}
            </div>`;
        }).join('');
    }

    function renderPrescriptionList(prescriptions) {
        const listEl = document.getElementById('prescription-list');
        if (!listEl) return;
        
        const pending = prescriptions.filter(p => p.status === 'pending');
        pending.sort((a, b) => new Date(b.requestDate) - new Date(a.requestDate));

        if (pending.length === 0) {
            listEl.innerHTML = `<p style="padding: 1rem; text-align: center; color: var(--color-secondary);">No pending prescription requests.</p>`;
            return;
        }

        listEl.innerHTML = pending.map(pres => {
            const reqDate = new Date(pres.requestDate).toLocaleDateString();
            return `
            <div class="prescription-item">
                <div class="medicine-info">
                    <div class="med-icon">💊</div>
                    <div>
                        <p class="med-name">${pres.medicineName}</p>
                        <p class="med-notes"><small>Requested: ${reqDate}</small></p>
                    </div>
                </div>
                <div class="time-and-status">
                    <span class="status ${pres.status}">${pres.status}</span>
                </div>
            </div>`;
        }).join('');
    }

    function populateDoctorDropdown(doctors) {
        const selectEl = document.getElementById('appt-doctor');
        if (!selectEl) return;
        
        selectEl.innerHTML = '<option value="">-- Select a Doctor --</option>';
        doctors.forEach(doc => {
            const option = document.createElement('option');
            option.value = doc.id;
            option.textContent = `Dr. ${doc.FirstName} ${doc.LastName} (${doc.Specialty || 'General Practice'})`;
            selectEl.appendChild(option);
        });
    }
    
    function populateMedicineDropdown(medicines) {
        const selectEl = document.getElementById('pres-medicine');
        if (!selectEl) return;
        
        selectEl.innerHTML = '<option value="">-- Select a Medicine --</option>';
        medicines.forEach(med => {
            const option = document.createElement('option');
            option.value = med.id;
            option.textContent = med.Drug;
            selectEl.appendChild(option);
        });
    }

    window.openModal = function(id) {
        const modal = document.getElementById(id);
        if (modal) {
            modal.classList.add('active');
            if (id === 'calendarDetailModal') {
                currentMonth = new Date();
                renderCalendar();
            }
        }
    }

    window.closeModal = function(id) {
        const modal = document.getElementById(id);
        if (modal) {
            modal.classList.remove('active');
        }
    }

    window.changeMonth = function(offset) {
        const newMonth = currentMonth.getMonth() + offset;
        const newYear = currentMonth.getFullYear() + Math.floor(newMonth / 12);
        currentMonth.setFullYear(newYear, newMonth % 12, 1);
        renderCalendar();
    }

    function renderCalendar() {
        const calendarGrid = document.getElementById('calendar-grid');
        const calendarHeader = document.getElementById('calendar-header');
        if (!calendarGrid || !calendarHeader) return;
        calendarGrid.innerHTML = '';
        const month = currentMonth.getMonth();
        const year = currentMonth.getFullYear();
        const monthName = currentMonth.toLocaleString('en-US', { month: 'long', year: 'numeric' });
        calendarHeader.innerHTML = `<button onclick="changeMonth(-1)">&#9664; Prev</button><h3>${monthName}</h3><button onclick="changeMonth(1)">Next &#9654;</button>`;
        const today = new Date();
        const todayString = today.toISOString().split('T')[0];
        const firstDayOfMonth = new Date(year, month, 1);
        const lastDayOfMonth = new Date(year, month + 1, 0);
        const startDayOfWeek = firstDayOfMonth.getDay(); 
        for (let i = 0; i < startDayOfWeek; i++) {
            calendarGrid.appendChild(document.createElement('div')).classList.add('calendar-day', 'empty-day');
        }
        for (let date = 1; date <= lastDayOfMonth.getDate(); date++) {
            const dayElement = document.createElement('div');
            dayElement.classList.add('calendar-day', 'current-month-day');
            dayElement.textContent = date;
            const dateObj = new Date(year, month, date);
            const fullDateString = dateObj.toISOString().split('T')[0];
            if (fullDateString === todayString) {
                dayElement.classList.add('today-day');
            }
            const apptsOnDay = allAppointments.filter(appt => new Date(appt.dateTime).toDateString() === dateObj.toDateString());
            if (apptsOnDay.length > 0) {
                const marker = document.createElement('div');
                marker.classList.add('appointment-marker');
                dayElement.appendChild(marker);
                dayElement.onclick = () => {
                    const details = apptsOnDay.map(appt => {
                        const doc = allDoctors.find(d => d.id === appt.doctorID) || { FirstName: 'Unknown', LastName: 'Doctor' };
                        const time = new Date(appt.dateTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
                        return `• ${time} with Dr. ${doc.LastName} (${appt.status})`;
                    }).join('\n');
                    alert(`Appointments on ${dateObj.toLocaleDateString()}:\n\n${details}`);
                };
            }
            calendarGrid.appendChild(dayElement);
        }
    }

    function handleBookingSubmission() {
        const dateInput = document.getElementById('appt-date').value;
        const timeInput = document.getElementById('appt-time').value;
        const doctorID = parseInt(document.getElementById('appt-doctor').value, 10);
        const reason = AppUtils.sanitizeInput(document.getElementById('appt-reason').value);
        if (!dateInput || !timeInput || !doctorID || !reason) {
            alert("Please fill out all fields.");
            return;
        }
        const dateTimeString = `${dateInput}T${timeInput}`;
        const newAppointment = {
            patientID: currentSession.id,
            doctorID: doctorID,
            dateTime: dateTimeString,
            reason: reason,
            status: "pending"
        };
        MedicalDB.add(MedicalDB.STORES.appointments, newAppointment)
            .then(function(newId) {
                console.log("Appointment booked with ID:", newId);
                alert(`✅ Booking requested for ${new Date(dateTimeString).toLocaleString()}. Status set to PENDING.`);
                newAppointment.appointmentID = newId;
                allAppointments.push(newAppointment);
                refreshDashboardData();
                closeModal('bookingModal');
                document.getElementById('appt-date').value = '';
                document.getElementById('appt-time').value = '09:00';
                document.getElementById('appt-doctor').value = '';
                document.getElementById('appt-reason').value = '';
            })
            .catch(function(err) {
                console.error("Booking failed:", err);
                alert("There was an error booking your appointment.");
            });
    }

    function handlePrescriptionRequest() {
        const medicineID = parseInt(document.getElementById('pres-medicine').value, 10);
        const notes = AppUtils.sanitizeInput(document.getElementById('pres-notes').value);
        
        if (!medicineID) {
            alert("Please select a medicine.");
            return;
        }
        
        const medicine = allMedicines.find(m => m.id === medicineID);
        if (!medicine) {
            alert("Invalid medicine selected.");
            return;
        }
        
        const newRequest = {
            patientID: currentSession.id,
            medicineID: medicine.id,
            medicineName: medicine.Drug,
            requestDate: new Date().toISOString(),
            notes: notes,
            status: "pending"
        };
        
        MedicalDB.add(MedicalDB.STORES.prescriptions, newRequest)
            .then(function(newId) {
                console.log("Prescription requested with ID:", newId);
                alert(`✅ Request for ${medicine.Drug} has been submitted.`);
                
                newRequest.requestID = newId;
                allPrescriptions.push(newRequest);
                refreshDashboardData(); 
                
                closeModal('prescriptionModal');
                document.getElementById('pres-medicine').value = '';
                document.getElementById('pres-notes').value = '';
            })
            .catch(function(err) {
                console.error("Prescription request failed:", err);
                alert("There was an error submitting your request.");
            });
    }

    // --- 3. INITIALIZE EVENT LISTENERS ---

    document.querySelectorAll('.modal-overlay').forEach(overlay => {
         overlay.addEventListener('click', (e) => {
            if (e.target === overlay) closeModal(overlay.id);
        });
    });
    
    const bookBtn = document.getElementById('book-appt-btn');
    if (bookBtn) {
        bookBtn.addEventListener('click', handleBookingSubmission);
    }
    
    const presBtn = document.getElementById('book-pres-btn');
    if (presBtn) {
        presBtn.addEventListener('click', handlePrescriptionRequest);
    }
    
    const calendarPlaceholder = document.querySelector('.calendar-placeholder');
    if (calendarPlaceholder) {
        calendarPlaceholder.textContent = "Click for Detailed Calendar View";
    }

    validateSessionAndLoadData();

});