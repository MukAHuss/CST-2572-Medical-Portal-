/*
 * scripts/past-appointments.js
 * M01031088
 */

document.addEventListener('DOMContentLoaded', () => {

    let currentSession = null;
    let allDoctors = [];
    let allMedicalNotes = [];
    let allPrescriptions = [];

    function renderAppointmentList(appointments, targetElementId, emptyMessage, isPastList) {
        const listEl = document.getElementById(targetElementId);
        if (!listEl) return;

        if (appointments.length === 0) {
            listEl.innerHTML = `<p style="padding: 1rem; text-align: center; color: var(--color-secondary);">${emptyMessage}</p>`;
            return;
        }

        listEl.innerHTML = appointments.map(appt => {
            const doc = allDoctors.find(d => Number(d.id) === Number(appt.doctorID)) || { FirstName: 'Unknown', LastName: 'Doctor', Specialty: 'N/A' };
            const apptDate = new Date(appt.dateTime);
            const dateStr = apptDate.toLocaleDateString();
            const timeStr = apptDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
            
            let notesHtml = `<p class="med-notes"><small>Reason: ${appt.reason}</small></p>`;
            
            if (isPastList) {
                const note = allMedicalNotes.find(n => Number(n.appointmentID) === Number(appt.appointmentID));
                if (note) {
                    notesHtml += `
                        <div class="doctor-note">
                            <strong>Dr. ${doc.LastName}'s Note:</strong>
                            <p>${note.noteContent}</p>
                        </div>
                    `;
                } else if (appt.status === 'completed' || appt.status === 'confirmed') {
                    notesHtml += `
                        <div class="doctor-note">
                            <p><i>Appointment completed. Notes are being processed.</i></p>
                        </div>
                    `;
                }
            }

            return `
            <div class="appointment-item">
                <div class="doctor-info">
                    <div class="doc-icon">🧑‍⚕️</div>
                    <div>
                        <p class="doc-name">Dr. ${doc.FirstName} ${doc.LastName}</p>
                        ${notesHtml}
                    </div>
                </div>
                <div class="time-and-status">
                    <div class="time-details">
                        <p>🗓️ ${dateStr}</p>
                        <p>🕒 ${timeStr}</p>
                    </div>
                    <span class="status ${appt.status === 'confirmed' && isPastList ? 'completed' : appt.status}">
                        ${appt.status === 'confirmed' && isPastList ? 'completed' : appt.status}
                    </span>
                </div>
            </div>`;
        }).join('');
    }

    function renderPrescriptionHistory(prescriptions) {
        const listEl = document.getElementById('prescription-history-list');
        if (!listEl) return;

        const history = prescriptions
            .filter(p => p.status !== 'pending')
            .sort((a, b) => new Date(b.requestDate) - new Date(a.requestDate));

        if (history.length === 0) {
            listEl.innerHTML = `<p style="padding: 1rem; text-align: center; color: var(--color-secondary);">No prescription history.</p>`;
            return;
        }

        listEl.innerHTML = history.map(pres => {
            const reqDate = new Date(pres.requestDate).toLocaleDateString();
            
            let notesHtml = `<p class="med-notes"><small>Requested: ${reqDate}</small></p>`;
            if (pres.doctorNotes) {
                notesHtml += `
                    <div class="doctor-note">
                        <strong>Doctor's Note:</strong>
                        <p>${pres.doctorNotes}</p>
                    </div>
                `;
            }

            return `
            <div class="prescription-item" style="padding: 1rem 0; border-bottom: 1px solid var(--color-border);">
                <div class="medicine-info" style="align-items: flex-start;">
                    <div class="med-icon">💊</div>
                    <div>
                        <p class="med-name">${pres.medicineName}</p>
                        ${notesHtml}
                    </div>
                </div>
                <div class="time-and-status">
                     <span class="status ${pres.status}">${pres.status}</span>
                </div>
            </div>
            `;
        }).join('');
    }

    // ✅ NEW: Auto-mark past appointments as completed
    function updatePastAppointments(appointments) {
        const now = new Date();
        const updates = [];
        
        appointments.forEach(appt => {
            const apptDate = new Date(appt.dateTime);
            // If appointment is in the past and status is confirmed/pending, mark as completed
            if (apptDate < now && (appt.status === 'confirmed' || appt.status === 'pending')) {
                appt.status = 'completed';
                updates.push(MedicalDB.update(MedicalDB.STORES.appointments, appt));
            }
        });
        
        return Promise.all(updates);
    }

    function validateSessionAndLoadData() {
        if (!window.AppUtils) return redirectToLogin('Session utilities not found.');
        
        currentSession = AppUtils.getEncryptedSession();

        if (!currentSession || !currentSession.id) {
            return redirectToLogin('No valid session found.');
        }

        if (currentSession.role !== 'patient') {
             return redirectToLogin('Access denied.');
        }

        if (!window.MedicalDB) return redirectToLogin('Database library not found.');

        MedicalDB.init()
            .then(function() {
                const loadDoctors = MedicalDB.getAll(MedicalDB.STORES.doctors);
                const loadAppointments = MedicalDB.getAll(MedicalDB.STORES.appointments);
                const loadMedicalNotes = MedicalDB.getAll(MedicalDB.STORES.medical_notes);
                const loadPrescriptions = MedicalDB.getAll(MedicalDB.STORES.prescriptions);
                
                return Promise.all([loadDoctors, loadAppointments, loadMedicalNotes, loadPrescriptions]);
            })
            .then(function(results) {
                allDoctors = results[0];
                const allAppts = results[1];
                const allNotes = results[2];
                const allPresc = results[3];
                
                const patientAppts = allAppts.filter(a => Number(a.patientID) === Number(currentSession.id));
                allMedicalNotes = allNotes.filter(n => Number(n.patientID) === Number(currentSession.id));
                allPrescriptions = allPresc.filter(p => Number(p.patientID) === Number(currentSession.id));

                // ✅ NEW: Auto-update past appointments to completed
                return updatePastAppointments(patientAppts).then(() => patientAppts);
            })
            .then(function(patientAppts) {
                const now = new Date();
                const upcoming = patientAppts
                    .filter(a => new Date(a.dateTime) >= now)
                    .sort((a, b) => new Date(a.dateTime) - new Date(b.dateTime));
                    
                const past = patientAppts
                    .filter(a => new Date(a.dateTime) < now)
                    .sort((a, b) => new Date(b.dateTime) - new Date(a.dateTime));

                renderAppointmentList(upcoming, 'upcoming-appointment-list', 'No upcoming appointments.', false);
                renderAppointmentList(past, 'past-appointment-list', 'No past appointment history.', true);
                renderPrescriptionHistory(allPrescriptions);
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

    validateSessionAndLoadData();
});