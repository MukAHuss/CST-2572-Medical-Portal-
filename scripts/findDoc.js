/*
 
 * Main JavaScript for the Find a Doctor page.
  - Handles session validation (for booking)
  - Loads all doctors from IndexedDB
  - Renders doctor cards dynamically
  - Populates search filters
  - Handles filtering logic
  - Handles opening the booking modal WITH the correct doctor pre-selected.
  - M01031088
 */

document.addEventListener('DOMContentLoaded', () => {

    // --- GLOBAL STATE ---
    let currentSession = null;
    let allDoctors = [];
    const doctorListEl = document.getElementById('doctor-list');
    const resultsCountEl = document.getElementById('results-count');
    const filterNameEl = document.getElementById('filter-name');
    const filterSpecialtyEl = document.getElementById('filter-specialty');
    const filterBtn = document.getElementById('filter-btn');

    // --- 1. VALIDATION & DATA LOADING ---

    /*
     Main function to load all necessary data
     */
    function loadPageData() {
        // Check for session first
        if (window.AppUtils) {
            currentSession = AppUtils.getEncryptedSession();
        }

        // Check for DB
        if (!window.MedicalDB || !window.MedicalDB.init) {
            console.warn('MedicalDB not ready, retrying...');
            setTimeout(loadPageData, 100);
            return;
        }

        // Init DB and load all doctors
        MedicalDB.init()
            .then(() => {
                return MedicalDB.getAll(MedicalDB.STORES.doctors);
            })
            .then(doctors => {
                allDoctors = doctors;
                // Once doctors are loaded, populate everything
                populateDoctorList(allDoctors);
                populateFilterDropdowns(allDoctors);
                populateBookingModalDropdown(allDoctors);
            })
            .catch(err => {
                console.error('Failed to load doctors:', err);
                if (doctorListEl) {
                    doctorListEl.innerHTML = '<p style="padding: 1rem; color: var(--color-alert);">Error loading doctors.</p>';
                }
            });
    }

    // --- 2. DYNAMIC RENDERING ---

    /*
      Renders the list of doctor cards
     */
    function populateDoctorList(doctors) {
        if (!doctorListEl) return;

        if (doctors.length === 0) {
            doctorListEl.innerHTML = '<p style="padding: 1rem;">No doctors found matching your criteria.</p>';
            resultsCountEl.textContent = 'Showing 0 of 0 doctors';
            return;
        }

        resultsCountEl.textContent = `Showing ${doctors.length} of ${allDoctors.length} doctors`;

        doctorListEl.innerHTML = doctors.map(doc => {
            const specialty = doc.Specialty || 'General Practice';
            // Create the book button logic
            let bookBtnHtml = `
                <button class="action-btn" onclick="alert('Please log in as a patient to book appointments.')">
                    Book Appointment
                </button>`;
            
            // If the user is a patient, make the button functional
            if (currentSession && currentSession.role === 'patient') {
                bookBtnHtml = `
                    <button class="action-btn" onclick="openBookingModalForDoctor(${doc.id})">
                        Book Appointment
                    </button>`;
            }

            return `
            <div class="doctor-card">
                <div class="doctor-avatar"><i class="fas fa-user-md"></i></div>
                <div class="doctor-info">
                    <h3 class="doctor-name">Dr. ${doc.FirstName} ${doc.LastName}</h3>
                    <p class="doctor-title">Consultant - ${specialty}</p>
                    <div class="doctor-details">
                        <div class="detail-group"><h4>Specialities</h4><p>${specialty}</p></div>
                        <div class="detail-group"><h4>Location</h4><p>${doc.Address || 'N/A'}</p></div>
                    </div>
                </div>
                <div class="doctor-actions">
                    <a href="#" class="action-btn" onclick="alert('Viewing profile for Dr. ${doc.LastName}...')">View Profile</a>
                    ${bookBtnHtml}
                </div>
            </div>`;
        }).join('');
    }

    /*
      Populates the specialty filter dropdown
     */
    function populateFilterDropdowns(doctors) {
        if (!filterSpecialtyEl) return;
        
        // Get unique specialties
        const specialties = [...new Set(doctors.map(doc => doc.Specialty).filter(s => s))];
        
        specialties.sort().forEach(spec => {
            const option = document.createElement('option');
            option.value = spec;
            option.textContent = spec;
            filterSpecialtyEl.appendChild(option);
        });
    }

    /*
      Populates the doctor dropdown in the booking modal
     */
    function populateBookingModalDropdown(doctors) {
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

    // --- 3. EVENT HANDLERS & MODALS ---

    /*
     Handles the filter button click
     */
    function handleFilter() {
        const nameTerm = filterNameEl.value.toLowerCase();
        const specialtyTerm = filterSpecialtyEl.value;

        const filteredDoctors = allDoctors.filter(doc => {
            const fullName = `dr. ${doc.FirstName} ${doc.LastName}`.toLowerCase();
            const spec = doc.Specialty || '';
            
            const nameMatch = !nameTerm || fullName.includes(nameTerm);
            const specialtyMatch = !specialtyTerm || spec === specialtyTerm;
            
            return nameMatch && specialtyMatch;
        });

        populateDoctorList(filteredDoctors);
    }

    // --- Modal Functions (Copied from patient-dashboard.js) ---
    window.openModal = function(id) {
        const modal = document.getElementById(id);
        if (modal) modal.classList.add('active');
    }

    window.closeModal = function(id) {
        const modal = document.getElementById(id);
        if (modal) modal.classList.remove('active');
    }
    
    /*
    Opens modal AND selects the doctor
     */
    window.openBookingModalForDoctor = function(doctorId) {
        const selectEl = document.getElementById('appt-doctor');
        if (selectEl) {
            selectEl.value = doctorId; // Auto-select the doctor
        }
        openModal('bookingModal');
    }

    /*
    Handles the new appointment booking
     */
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
                alert(`✅ Booking requested for ${new Date(dateTimeString).toLocaleString()}. Status set to PENDING.`);
                closeModal('bookingModal');
                // Clear inputs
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


    // --- 4. INITIALIZE ---
    
    // Attach listeners
    filterBtn.addEventListener('click', handleFilter);
    
    const bookBtn = document.getElementById('book-appt-btn');
    if (bookBtn) {
        bookBtn.addEventListener('click', handleBookingSubmission);
    }
    
    document.querySelectorAll('.modal-overlay').forEach(overlay => {
         overlay.addEventListener('click', (e) => {
            if (e.target === overlay) closeModal(overlay.id);
        });
    });

    // Load all data
    loadPageData();
});