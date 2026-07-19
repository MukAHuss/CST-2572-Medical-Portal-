// M01033352

document.addEventListener('DOMContentLoaded', () => {

    let currentSession = null;
    let currentDoctorData = null;
    let allAppointments = [];
    let allPatients = [];
    let allPrescriptions = [];
    let allMedicalNotes = [];
    let allMedicines = [];
    
    let selectedAppointment = null;
    let selectedPrescription = null;
    let existingNote = null;

    function updateUIForDoctor(doctor) {
        if (!doctor) return;
        const doctorName = doctor.name || `Dr. ${doctor.LastName}`;
        const welcomeEl = document.getElementById('welcome-message');
        if (welcomeEl) {
            welcomeEl.textContent = `Welcome, ${doctorName}`;
        }
    }

    function validateSessionAndLoadData() {
        if (!window.AppUtils || typeof window.AppUtils.getEncryptedSession !== 'function') {
            return redirectToLogin('Session utilities not found.');
        }
        
        currentSession = AppUtils.getEncryptedSession();

        if (!currentSession || currentSession.role !== 'doctor' || !currentSession.id) {
            return redirectToLogin('No valid doctor session found.');
        }

        if (!window.MedicalDB || typeof window.MedicalDB.init !== 'function') {
            return redirectToLogin('Database library not found.');
        }

        MedicalDB.init()
            .then(function() {
                const loadDoctor = MedicalDB.get(MedicalDB.STORES.doctors, currentSession.id);
                const loadAppointments = MedicalDB.getAll(MedicalDB.STORES.appointments);
                const loadPatients = MedicalDB.getAll(MedicalDB.STORES.patients);
                const loadPrescriptions = MedicalDB.getAll(MedicalDB.STORES.prescriptions);
                const loadMedicalNotes = MedicalDB.getAll(MedicalDB.STORES.medical_notes);
                const loadMedicines = MedicalDB.getAll(MedicalDB.STORES.medicines);
                
                return Promise.all([loadDoctor, loadAppointments, loadPatients, loadPrescriptions, loadMedicalNotes, loadMedicines]);
            })
            .then(function(results) {
                const doctor = results[0];
                const appointments = results[1];
                allPatients = results[2];
                const prescriptions = results[3];
                allMedicalNotes = results[4];
                allMedicines = results[5];

                if (!doctor) {
                    return redirectToLogin('Session user (ID: ' + currentSession.id + ') not found in DB.');
                }
                
                currentDoctorData = doctor;
                console.log('Doctor session validated:', currentSession);
                
                allAppointments = appointments.filter(appt => appt.doctorID === currentSession.id);
                allPrescriptions = prescriptions.filter(pres => pres.status === 'pending');
                
                updateUIForDoctor(doctor);
                populateMedicineDropdown();
                refreshDoctorDashboard();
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

    function refreshDoctorDashboard() {
        renderAppointmentList();
        renderPrescriptionList();
    }

    function renderAppointmentList() {
        const listEl = document.getElementById('doctor-appointment-list');
        if (!listEl) return;
        
        const now = new Date();
        const upcoming = allAppointments
            .filter(a => new Date(a.dateTime) >= now)
            .sort((a, b) => new Date(a.dateTime) - new Date(b.dateTime));

        if (upcoming.length === 0) {
            listEl.innerHTML = '<p style="padding: 1rem; text-align: center; color: var(--color-secondary);">No upcoming appointments.</p>';
            return;
        }

        listEl.innerHTML = upcoming.map(appt => {
            const patient = allPatients.find(p => Number(p.id) === Number(appt.patientID)) || { FirstName: 'Unknown', LastName: 'Patient' };
            const apptDate = new Date(appt.dateTime);
            const dateStr = apptDate.toLocaleDateString();
            const timeStr = apptDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
            
            return `
            <div class="appointment-item">
                <div class="doctor-info">
                    <div class="doc-icon">👤</div>
                    <div>
                        <p class="doc-name">${patient.FirstName} ${patient.LastName}</p>
                        <p class="doc-specialty"><small>Reason: ${appt.reason}</small></p>
                    </div>
                </div>
                <div class="time-and-status">
                    <div class="time-details">
                        <p>📅 ${dateStr}</p>
                        <p>🕐 ${timeStr}</p>
                    </div>
                    <span class="status ${appt.status}">${appt.status}</span>
                    <button class="action-btn manage-btn" onclick="openManageAppointmentModal(${appt.appointmentID})">
                        Manage
                    </button>
                </div>
            </div>`;
        }).join('');
    }

    function renderPrescriptionList() {
        const listEl = document.getElementById('doctor-prescription-list');
        if (!listEl) return;

        if (allPrescriptions.length === 0) {
            listEl.innerHTML = '<p style="padding: 1rem; text-align: center; color: var(--color-secondary);">No pending prescription requests.</p>';
            return;
        }

        listEl.innerHTML = allPrescriptions.map(pres => {
            const patient = allPatients.find(p => Number(p.id) === Number(pres.patientID)) || { FirstName: 'Unknown', LastName: 'Patient' };
            const reqDate = new Date(pres.requestDate).toLocaleDateString();
            
            return `
            <div class="prescription-item">
                <div class="medicine-info">
                    <div class="med-icon">💊</div>
                    <div>
                        <p class="med-name">${pres.medicineName}</p>
                        <p class="med-notes"><small>Patient: ${patient.FirstName} ${patient.LastName}</small></p>
                        <p class="med-notes"><small>Requested: ${reqDate}</small></p>
                    </div>
                </div>
                <div class="time-and-status">
                    <span class="status ${pres.status}">${pres.status}</span>
                    <button class="action-btn manage-btn" onclick="openManagePrescriptionModal(${pres.requestID})">
                        Review
                    </button>
                </div>
            </div>`;
        }).join('');
    }

    window.openManageAppointmentModal = function(appointmentID) {
        selectedAppointment = allAppointments.find(a => a.appointmentID === appointmentID);
        if (!selectedAppointment) return;
        
        const patient = allPatients.find(p => Number(p.id) === Number(selectedAppointment.patientID)) || { FirstName: 'Unknown', LastName: 'Patient' };
        const apptDate = new Date(selectedAppointment.dateTime);
        
        document.getElementById('appt-modal-patient-name').textContent = `${patient.FirstName} ${patient.LastName}`;
        document.getElementById('appt-modal-date').textContent = apptDate.toLocaleString();
        document.getElementById('appt-modal-reason').textContent = selectedAppointment.reason;
        
        existingNote = allMedicalNotes.find(n => n.appointmentID === appointmentID);
        
        const existingNotesDisplay = document.getElementById('existing-notes-display');
        const existingNotesText = document.getElementById('existing-notes-text');
        
        if (existingNote) {
            document.getElementById('appt-confirm-notes').value = existingNote.noteContent;
            existingNotesText.textContent = existingNote.noteContent;
            existingNotesDisplay.style.display = 'block';
        } else {
            document.getElementById('appt-confirm-notes').value = '';
            existingNotesDisplay.style.display = 'none';
        }
        
        showApptModalStage('appt-stage-initial');
        openModal('manageAppointmentModal');
    }

    window.viewPatientFile = function() {
        if (!selectedAppointment) return;
        
        const patient = allPatients.find(p => Number(p.id) === Number(selectedAppointment.patientID));
        if (!patient) return;
        
        const patientNotes = allMedicalNotes
            .filter(n => Number(n.patientID) === Number(patient.id))
            .sort((a, b) => new Date(b.noteDate) - new Date(a.noteDate));
        
        let fileContent = `PATIENT FILE: ${patient.FirstName} ${patient.LastName}\n`;
        fileContent += `Email: ${patient.Email}\n`;
        fileContent += `Phone: ${patient.Telephone || 'N/A'}\n\n`;
        fileContent += `MEDICAL HISTORY (${patientNotes.length} notes):\n\n`;
        
        if (patientNotes.length === 0) {
            fileContent += 'No previous medical notes on file.';
        } else {
            patientNotes.forEach((note, i) => {
                const noteDate = new Date(note.noteDate).toLocaleDateString();
                fileContent += `${i + 1}. ${noteDate}: ${note.noteContent}\n\n`;
            });
        }
        
        alert(fileContent);
    }

    window.showApptModalStage = function(stageId) {
        document.querySelectorAll('#manageAppointmentModal .modal-stage').forEach(stage => {
            stage.style.display = 'none';
        });
        document.getElementById('appt-stage-initial').style.display = 'none';
        document.getElementById(stageId).style.display = 'block';
    }

    function handleConfirmAppointment() {
        const notes = AppUtils.sanitizeInput(document.getElementById('appt-confirm-notes').value);
        
        if (!notes) {
            alert('Please enter medical notes for the patient.');
            return;
        }
        
        selectedAppointment.status = 'confirmed';
        
        MedicalDB.update(MedicalDB.STORES.appointments, selectedAppointment)
            .then(function() {
                if (existingNote) {
                    existingNote.noteContent = notes;
                    existingNote.noteDate = new Date().toISOString();
                    return MedicalDB.update(MedicalDB.STORES.medical_notes, existingNote);
                } else {
                    const medicalNote = {
                        patientID: selectedAppointment.patientID,
                        doctorID: currentSession.id,
                        appointmentID: selectedAppointment.appointmentID,
                        noteContent: notes,
                        noteDate: new Date().toISOString()
                    };
                    return MedicalDB.add(MedicalDB.STORES.medical_notes, medicalNote);
                }
            })
            .then(function(noteId) {
                if (!existingNote && noteId) {
                    allMedicalNotes.push({
                        noteID: noteId,
                        patientID: selectedAppointment.patientID,
                        doctorID: currentSession.id,
                        appointmentID: selectedAppointment.appointmentID,
                        noteContent: notes,
                        noteDate: new Date().toISOString()
                    });
                }
                
                const medicineId = parseInt(document.getElementById('appt-prescribe-medicine').value);
                if (medicineId) {
                    const medicine = allMedicines.find(m => (m.id || m.ID || m.medicine_id) == medicineId);
                    if (medicine) {
                        const prescription = {
                            patientID: selectedAppointment.patientID,
                            doctorID: currentSession.id,
                            medicineName: (medicine.Drug || medicine.name),
                            status: 'approved',
                            notes: 'Prescribed during appointment',
                            doctorNotes: notes,
                            requestDate: new Date().toISOString(),
                            reviewDate: new Date().toISOString()
                        };
                        return MedicalDB.add(MedicalDB.STORES.prescriptions, prescription);
                    }
                }
                return Promise.resolve();
            })
            .then(function() {
                alert('✅ Appointment confirmed and notes saved.');
                closeModal('manageAppointmentModal');
                refreshDoctorDashboard();
                existingNote = null;
            })
            .catch(function(err) {
                console.error('Confirmation failed:', err);
                alert('Error confirming appointment.');
            });
    }

    function handleRescheduleAppointment() {
        const newDate = document.getElementById('appt-reschedule-date').value;
        const newTime = document.getElementById('appt-reschedule-time').value;
        
        if (!newDate || !newTime) {
            alert('Please select a new date and time.');
            return;
        }
        
        selectedAppointment.dateTime = `${newDate}T${newTime}`;
        selectedAppointment.status = 'confirmed';
        
        MedicalDB.update(MedicalDB.STORES.appointments, selectedAppointment)
            .then(function() {
                alert('✅ Appointment rescheduled successfully.');
                closeModal('manageAppointmentModal');
                refreshDoctorDashboard();
                document.getElementById('appt-reschedule-date').value = '';
                document.getElementById('appt-reschedule-time').value = '';
                document.getElementById('appt-reschedule-notes').value = '';
            })
            .catch(function(err) {
                console.error('Rescheduling failed:', err);
                alert('Error rescheduling appointment.');
            });
    }

    function handleCancelAppointment() {
        const reason = AppUtils.sanitizeInput(document.getElementById('appt-cancel-reason').value);
        
        if (!reason) {
            alert('Please provide a reason for cancellation.');
            return;
        }
        
        selectedAppointment.status = 'cancelled';
        selectedAppointment.cancellationReason = reason;
        
        MedicalDB.update(MedicalDB.STORES.appointments, selectedAppointment)
            .then(function() {
                alert('❌ Appointment cancelled.');
                closeModal('manageAppointmentModal');
                refreshDoctorDashboard();
                document.getElementById('appt-cancel-reason').value = '';
            })
            .catch(function(err) {
                console.error('Cancellation failed:', err);
                alert('Error cancelling appointment.');
            });
    }

    window.openManagePrescriptionModal = function(requestID) {
        selectedPrescription = allPrescriptions.find(p => p.requestID === requestID);
        if (!selectedPrescription) return;
        
        const patient = allPatients.find(p => Number(p.id) === Number(selectedPrescription.patientID)) || { FirstName: 'Unknown', LastName: 'Patient' };
        
        document.getElementById('pres-modal-patient-name').textContent = `${patient.FirstName} ${patient.LastName}`;
        document.getElementById('pres-modal-medicine').textContent = selectedPrescription.medicineName;
        document.getElementById('pres-modal-notes').textContent = selectedPrescription.notes || 'No additional notes';
        
        showPresModalStage('pres-stage-initial');
        openModal('managePrescriptionModal');
    }

    window.showPresModalStage = function(stageId) {
        document.querySelectorAll('#managePrescriptionModal .modal-stage').forEach(stage => {
            stage.style.display = 'none';
        });
        document.getElementById('pres-stage-initial').style.display = 'none';
        document.getElementById(stageId).style.display = 'block';
    }

    function handleApprovePrescription() {
        const notes = AppUtils.sanitizeInput(document.getElementById('pres-approve-notes').value);
        
        selectedPrescription.status = 'approved';
        selectedPrescription.doctorID = currentSession.id;
        selectedPrescription.doctorNotes = notes;
        selectedPrescription.reviewDate = new Date().toISOString();
        
        MedicalDB.update(MedicalDB.STORES.prescriptions, selectedPrescription)
            .then(function() {
                alert('✅ Prescription approved.');
                closeModal('managePrescriptionModal');
                allPrescriptions = allPrescriptions.filter(p => p.requestID !== selectedPrescription.requestID);
                refreshDoctorDashboard();
                document.getElementById('pres-approve-notes').value = '';
            })
            .catch(function(err) {
                console.error('Approval failed:', err);
                alert('Error approving prescription.');
            });
    }

    function handleRejectPrescription() {
        const notes = AppUtils.sanitizeInput(document.getElementById('pres-reject-notes').value);
        
        if (!notes) {
            alert('Please provide a reason for rejection.');
            return;
        }
        
        selectedPrescription.status = 'rejected';
        selectedPrescription.doctorID = currentSession.id;
        selectedPrescription.doctorNotes = notes;
        selectedPrescription.reviewDate = new Date().toISOString();
        
        MedicalDB.update(MedicalDB.STORES.prescriptions, selectedPrescription)
            .then(function() {
                alert('❌ Prescription rejected.');
                closeModal('managePrescriptionModal');
                allPrescriptions = allPrescriptions.filter(p => p.requestID !== selectedPrescription.requestID);
                refreshDoctorDashboard();
                document.getElementById('pres-reject-notes').value = '';
            })
            .catch(function(err) {
                console.error('Rejection failed:', err);
                alert('Error rejecting prescription.');
            });
    }

    function populateMedicineDropdown() {
        const select = document.getElementById('appt-prescribe-medicine');
        if (!select) return;
        
        console.log('Loading medicines...', allMedicines.length, 'medicines found');
        if (allMedicines.length > 0) {
            console.log('Sample medicine:', allMedicines[0]);
        }
        
        select.innerHTML = '<option value="">-- No prescription --</option>' +
            allMedicines.map(med => {
                const medicineName = med.Drug || med.name || 'Unknown Medicine';
                const medicineId = med.id || med.ID || med.medicine_id;
                return `<option value="${medicineId}">${medicineName}</option>`;
            }).join('');
        
        console.log('Medicine dropdown populated with', allMedicines.length, 'medicines');
    }

    window.openModal = function(id) {
        const modal = document.getElementById(id);
        if (modal) modal.classList.add('active');
    }

    window.closeModal = function(id) {
        const modal = document.getElementById(id);
        if (modal) modal.classList.remove('active');
    }

    document.getElementById('show-confirm-stage-btn').addEventListener('click', function() {
        showApptModalStage('appt-stage-confirm');
    });
    
    document.getElementById('show-reschedule-stage-btn').addEventListener('click', function() {
        showApptModalStage('appt-stage-reschedule');
    });
    
    document.getElementById('show-cancel-stage-btn').addEventListener('click', function() {
        showApptModalStage('appt-stage-cancel');
    });

    document.getElementById('submit-confirm-btn').addEventListener('click', handleConfirmAppointment);
    document.getElementById('submit-reschedule-btn').addEventListener('click', handleRescheduleAppointment);
    document.getElementById('submit-cancel-btn').addEventListener('click', handleCancelAppointment);

    document.getElementById('show-approve-stage-btn').addEventListener('click', function() {
        showPresModalStage('pres-stage-approve');
    });
    
    document.getElementById('show-reject-stage-btn').addEventListener('click', function() {
        showPresModalStage('pres-stage-reject');
    });

    document.getElementById('submit-approve-btn').addEventListener('click', handleApprovePrescription);
    document.getElementById('submit-reject-btn').addEventListener('click', handleRejectPrescription);

    document.querySelectorAll('.modal-overlay').forEach(overlay => {
        overlay.addEventListener('click', (e) => {
            if (e.target === overlay) closeModal(overlay.id);
        });
    });

    validateSessionAndLoadData();

});