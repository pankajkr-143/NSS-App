import React, { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, ScrollView, StyleSheet, Alert } from 'react-native';
import DatabaseService, { Event, User, Attendance } from '../services/DatabaseService';

interface AdminAttendanceManagementProps {
  onBack: () => void;
}

const AdminAttendanceManagement: React.FC<AdminAttendanceManagementProps> = ({ onBack }) => {
  const [events, setEvents] = useState<Event[]>([]);
  const [selectedEvent, setSelectedEvent] = useState<Event | null>(null);
  const [volunteers, setVolunteers] = useState<User[]>([]);
  const [attendance, setAttendance] = useState<{ [userId: number]: 'present' | 'absent' | 'late' }>({});
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    loadEvents();
  }, []);

  const loadEvents = async () => {
    const allEvents = await DatabaseService.getEvents();
    setEvents(allEvents);
  };

  const loadVolunteersAndAttendance = async (event: Event) => {
    setSelectedEvent(event);
    const allVolunteers = await DatabaseService.getUsersByRole('volunteer');
    setVolunteers(allVolunteers.filter(v => v.isApproved));
    const eventAttendance = await DatabaseService.getAttendanceByEvent(event.id);
    const attMap: { [userId: number]: 'present' | 'absent' | 'late' } = {};
    eventAttendance.forEach(a => { attMap[a.userId] = a.status; });
    setAttendance(attMap);
  };

  const handleSetAttendance = (userId: number, status: 'present' | 'absent' | 'late') => {
    setAttendance(prev => ({ ...prev, [userId]: status }));
  };

  const handleSaveAttendance = async () => {
    if (!selectedEvent) return;
    setIsSaving(true);
    try {
      for (const user of volunteers) {
        const status = attendance[user.id] || 'absent';
        await DatabaseService.markAttendance({ eventId: selectedEvent.id, userId: user.id, status, markedBy: 1 });
      }
      Alert.alert('Success', 'Attendance updated!');
    } catch (error) {
      Alert.alert('Error', 'Failed to update attendance.');
    } finally {
      setIsSaving(false);
    }
  };

  if (!selectedEvent) {
    return (
      <View style={styles.container}>
        <Text style={styles.header}>Select Event/Camp</Text>
        <ScrollView>
          {events.map(event => (
            <TouchableOpacity key={event.id} style={styles.eventCard} onPress={() => loadVolunteersAndAttendance(event)}>
              <Text style={styles.eventTitle}>{event.title}</Text>
              <Text style={styles.eventDate}>{event.date} {event.time}</Text>
              <Text style={styles.eventLocation}>{event.location}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
        <TouchableOpacity style={styles.backButton} onPress={onBack}>
          <Text style={styles.backButtonText}>Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Text style={styles.header}>Attendance for {selectedEvent.title}</Text>
      <ScrollView>
        {volunteers.map(v => (
          <View key={v.id} style={styles.volunteerRow}>
            <Text style={styles.volunteerName}>{v.name} ({v.collegeRollNumber || v.username})</Text>
            <View style={styles.statusButtons}>
              {(['present', 'absent', 'late'] as const).map(status => (
                <TouchableOpacity
                  key={status}
                  style={[styles.statusButton, attendance[v.id] === status && styles.statusButtonSelected]}
                  onPress={() => handleSetAttendance(v.id, status)}
                >
                  <Text style={styles.statusButtonText}>{status.charAt(0).toUpperCase() + status.slice(1)}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        ))}
      </ScrollView>
      <TouchableOpacity style={styles.saveButton} onPress={handleSaveAttendance} disabled={isSaving}>
        <Text style={styles.saveButtonText}>{isSaving ? 'Saving...' : 'Save Attendance'}</Text>
      </TouchableOpacity>
      <TouchableOpacity style={styles.backButton} onPress={() => setSelectedEvent(null)}>
        <Text style={styles.backButtonText}>Back to Events</Text>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff', padding: 20 },
  header: { fontSize: 22, fontWeight: 'bold', marginBottom: 18, color: '#1e3c72', textAlign: 'center' },
  eventCard: { backgroundColor: '#f5f5f5', borderRadius: 10, padding: 16, marginBottom: 14 },
  eventTitle: { fontSize: 18, fontWeight: 'bold', color: '#333' },
  eventDate: { fontSize: 14, color: '#666' },
  eventLocation: { fontSize: 14, color: '#888' },
  volunteerRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 14, justifyContent: 'space-between' },
  volunteerName: { fontSize: 16, color: '#333', flex: 1 },
  statusButtons: { flexDirection: 'row', gap: 8 },
  statusButton: { backgroundColor: '#e0e0e0', borderRadius: 6, paddingVertical: 6, paddingHorizontal: 12, marginHorizontal: 2 },
  statusButtonSelected: { backgroundColor: '#2196F3' },
  statusButtonText: { color: '#fff', fontWeight: 'bold' },
  saveButton: { backgroundColor: '#4CAF50', borderRadius: 8, padding: 14, marginTop: 18 },
  saveButtonText: { color: '#fff', fontWeight: 'bold', textAlign: 'center', fontSize: 16 },
  backButton: { backgroundColor: '#F44336', borderRadius: 8, padding: 12, marginTop: 14 },
  backButtonText: { color: '#fff', fontWeight: 'bold', textAlign: 'center', fontSize: 16 },
});

export default AdminAttendanceManagement; 