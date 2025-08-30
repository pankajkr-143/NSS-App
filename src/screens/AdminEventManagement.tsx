import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  TextInput,
  Modal,
  RefreshControl,
} from 'react-native';
import DatabaseService, { Event, User } from '../services/DatabaseService';
import DatePickerField from '../components/DatePickerField';
import { ensureYMD } from '../utils/helpers';

interface AdminEventManagementProps {
  onBack: () => void;
}

const AdminEventManagement: React.FC<AdminEventManagementProps> = ({ onBack }) => {
  const [events, setEvents] = useState<Event[]>([]);
  const [leaders, setLeaders] = useState<User[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [editingEvent, setEditingEvent] = useState<Event | null>(null);
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    date: '',
    time: '',
    location: '',
    leaderId: 0,
    maxParticipants: 50,
    status: 'upcoming' as 'upcoming' | 'ongoing' | 'completed',
  });

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const [allEvents, allLeaders] = await Promise.all([
        DatabaseService.getEvents(),
        DatabaseService.getUsersByRole('leader')
      ]);
      setEvents(allEvents);
      setLeaders(allLeaders);
    } catch (error) {
      console.error('Error loading data:', error);
      Alert.alert('Error', 'Failed to load data');
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  };

  const resetForm = () => {
    setFormData({
      title: '',
      description: '',
      date: '',
      time: '',
      location: '',
      leaderId: 0,
      maxParticipants: 50,
      status: 'upcoming',
    });
    setEditingEvent(null);
  };

  const openAddEventModal = () => {
    resetForm();
    setModalVisible(true);
  };

  const openEditEventModal = (event: Event) => {
    setEditingEvent(event);
    setFormData({
      title: event.title,
      description: event.description,
      date: event.date,
      time: event.time,
      location: event.location,
      leaderId: event.leaderId,
      maxParticipants: event.maxParticipants,
      status: event.status,
    });
    setModalVisible(true);
  };

  const handleSaveEvent = async () => {
    try {
      if (!formData.title || !formData.description || !formData.date || !formData.time || !formData.location) {
        Alert.alert('Error', 'Please fill in all required fields');
        return;
      }

      if (formData.leaderId === 0) {
        Alert.alert('Error', 'Please select a leader');
        return;
      }

      if (editingEvent) {
        // Update existing event
        await DatabaseService.updateEvent(editingEvent.id, {
          title: formData.title,
          description: formData.description,
          date: formData.date,
          time: formData.time,
          location: formData.location,
          leaderId: formData.leaderId,
          maxParticipants: formData.maxParticipants,
          status: formData.status,
        });
        Alert.alert('Success', 'Event updated successfully');
      } else {
        // Create new event
        await DatabaseService.createEvent({
          title: formData.title,
          description: formData.description,
          date: formData.date,
          time: formData.time,
          location: formData.location,
          leaderId: formData.leaderId,
          maxParticipants: formData.maxParticipants,
          currentParticipants: 0,
          status: formData.status,
        });
        Alert.alert('Success', 'Event created successfully');
      }

      setModalVisible(false);
      resetForm();
      loadData();
    } catch (error) {
      console.error('Error saving event:', error);
      Alert.alert('Error', 'Failed to save event');
    }
  };

  const handleDeleteEvent = (event: Event) => {
    Alert.alert(
      'Delete Event',
      `Are you sure you want to delete "${event.title}"?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await DatabaseService.deleteEvent(event.id);
              Alert.alert('Success', 'Event deleted successfully');
              loadData();
            } catch (error) {
              console.error('Error deleting event:', error);
              Alert.alert('Error', 'Failed to delete event');
            }
          },
        },
      ]
    );
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'upcoming': return '#007bff';
      case 'ongoing': return '#ffc107';
      case 'completed': return '#28a745';
      default: return '#6c757d';
    }
  };

  const getLeaderName = (leaderId: number) => {
    const leader = leaders.find(l => l.id === leaderId);
    return leader ? leader.name : 'Unknown Leader';
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  };

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backButton} onPress={onBack}>
          <Text style={styles.backButtonText}>← Back</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Event Management</Text>
        <TouchableOpacity style={styles.addButton} onPress={openAddEventModal}>
          <Text style={styles.addButtonText}>+ Add</Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.content}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      >
        {events.length === 0 ? (
          <View style={styles.emptyState}>
            <Text style={styles.emptyStateText}>No events found</Text>
            <Text style={styles.emptyStateSubtext}>Add your first event to get started</Text>
          </View>
        ) : (
          events.map((event) => (
            <View key={event.id} style={styles.eventCard}>
              <View style={styles.eventHeader}>
                <View style={styles.eventInfo}>
                  <Text style={styles.eventTitle}>{event.title}</Text>
                  <Text style={styles.eventDescription} numberOfLines={2}>
                    {event.description}
                  </Text>
                  <View style={styles.eventMeta}>
                    <View style={[styles.statusBadge, { backgroundColor: getStatusColor(event.status) }]}>
                      <Text style={styles.statusText}>{event.status.toUpperCase()}</Text>
                    </View>
                    <Text style={styles.eventDate}>📅 {formatDate(event.date)}</Text>
                  </View>
                </View>
                <View style={styles.eventActions}>
                  <TouchableOpacity
                    style={styles.actionButton}
                    onPress={() => openEditEventModal(event)}
                  >
                    <Text style={styles.actionButtonText}>Edit</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.actionButton, styles.deleteButton]}
                    onPress={() => handleDeleteEvent(event)}
                  >
                    <Text style={styles.deleteButtonText}>Delete</Text>
                  </TouchableOpacity>
                </View>
              </View>
              <View style={styles.eventDetails}>
                <Text style={styles.detailText}>⏰ {event.time}</Text>
                <Text style={styles.detailText}>📍 {event.location}</Text>
                <Text style={styles.detailText}>👥 {event.currentParticipants}/{event.maxParticipants} participants</Text>
                <Text style={styles.detailText}>👨‍💼 {getLeaderName(event.leaderId)}</Text>
              </View>
            </View>
          ))
        )}
      </ScrollView>

      {/* Add/Edit Event Modal */}
      <Modal
        animationType="slide"
        transparent={true}
        visible={modalVisible}
        onRequestClose={() => setModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>
              {editingEvent ? 'Edit Event' : 'Add New Event'}
            </Text>
            
            <ScrollView style={styles.formContainer}>
              <TextInput
                style={styles.input}
                placeholder="Event Title *"
                value={formData.title}
                onChangeText={(text) => setFormData({ ...formData, title: text })}
              />
              
              <TextInput
                style={[styles.input, styles.textArea]}
                placeholder="Event Description *"
                value={formData.description}
                onChangeText={(text) => setFormData({ ...formData, description: text })}
                multiline
                numberOfLines={4}
              />
              
              <DatePickerField
                label="Date (YYYY-MM-DD) *"
                value={formData.date}
                onChange={(t) => setFormData({ ...formData, date: ensureYMD(t) })}
              />
              
              <TextInput
                style={styles.input}
                placeholder="Time (HH:MM) *"
                value={formData.time}
                onChangeText={(text) => setFormData({ ...formData, time: text })}
              />
              
              <TextInput
                style={styles.input}
                placeholder="Location *"
                value={formData.location}
                onChangeText={(text) => setFormData({ ...formData, location: text })}
              />
              
              <TextInput
                style={styles.input}
                placeholder="Max Participants"
                value={formData.maxParticipants.toString()}
                onChangeText={(text) => setFormData({ ...formData, maxParticipants: parseInt(text) || 50 })}
                keyboardType="numeric"
              />
              
              <View style={styles.leaderSelector}>
                <Text style={styles.leaderLabel}>Assign Leader:</Text>
                {leaders.map((leader) => (
                  <TouchableOpacity
                    key={leader.id}
                    style={[
                      styles.leaderOption,
                      formData.leaderId === leader.id && styles.leaderOptionSelected
                    ]}
                    onPress={() => setFormData({ ...formData, leaderId: leader.id })}
                  >
                    <Text style={[
                      styles.leaderOptionText,
                      formData.leaderId === leader.id && styles.leaderOptionTextSelected
                    ]}>
                      {leader.name}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
              
              <View style={styles.statusSelector}>
                <Text style={styles.statusLabel}>Status:</Text>
                {(['upcoming', 'ongoing', 'completed'] as const).map((status) => (
                  <TouchableOpacity
                    key={status}
                    style={[
                      styles.statusOption,
                      formData.status === status && styles.statusOptionSelected
                    ]}
                    onPress={() => setFormData({ ...formData, status })}
                  >
                    <Text style={[
                      styles.statusOptionText,
                      formData.status === status && styles.statusOptionTextSelected
                    ]}>
                      {status.toUpperCase()}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </ScrollView>
            
            <View style={styles.modalActions}>
              <TouchableOpacity
                style={styles.modalButton}
                onPress={() => setModalVisible(false)}
              >
                <Text style={styles.modalButtonText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalButton, styles.saveButton]}
                onPress={handleSaveEvent}
              >
                <Text style={styles.saveButtonText}>
                  {editingEvent ? 'Update' : 'Create'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  header: {
    backgroundColor: '#1e3c72',
    paddingTop: 50,
    paddingBottom: 20,
    paddingHorizontal: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  backButton: {
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  backButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '600',
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#ffffff',
  },
  addButton: {
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
  },
  addButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '600',
  },
  content: {
    flex: 1,
    padding: 20,
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
  },
  emptyStateText: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#666',
    marginBottom: 8,
  },
  emptyStateSubtext: {
    fontSize: 14,
    color: '#999',
  },
  eventCard: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 3.84,
    elevation: 5,
  },
  eventHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  eventInfo: {
    flex: 1,
  },
  eventTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 4,
  },
  eventDescription: {
    fontSize: 14,
    color: '#666',
    marginBottom: 8,
  },
  eventMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  statusText: {
    fontSize: 10,
    fontWeight: 'bold',
    color: '#ffffff',
  },
  eventDate: {
    fontSize: 12,
    color: '#666',
  },
  eventActions: {
    flexDirection: 'row',
    gap: 8,
  },
  actionButton: {
    backgroundColor: '#007bff',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
  },
  actionButtonText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '600',
  },
  deleteButton: {
    backgroundColor: '#dc3545',
  },
  deleteButtonText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '600',
  },
  eventDetails: {
    borderTopWidth: 1,
    borderTopColor: '#f0f0f0',
    paddingTop: 12,
  },
  detailText: {
    fontSize: 14,
    color: '#666',
    marginBottom: 4,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 20,
    width: '90%',
    maxHeight: '80%',
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 20,
    textAlign: 'center',
  },
  formContainer: {
    maxHeight: 500,
  },
  input: {
    backgroundColor: '#f8f9fa',
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#e9ecef',
  },
  textArea: {
    height: 100,
    textAlignVertical: 'top',
  },
  leaderSelector: {
    marginBottom: 20,
  },
  leaderLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 12,
  },
  leaderOption: {
    backgroundColor: '#f8f9fa',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 8,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#e9ecef',
  },
  leaderOptionSelected: {
    backgroundColor: '#1e3c72',
    borderColor: '#1e3c72',
  },
  leaderOptionText: {
    fontSize: 16,
    color: '#333',
    textAlign: 'center',
  },
  leaderOptionTextSelected: {
    color: '#ffffff',
    fontWeight: '600',
  },
  statusSelector: {
    marginBottom: 20,
  },
  statusLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 12,
  },
  statusOption: {
    backgroundColor: '#f8f9fa',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 8,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#e9ecef',
  },
  statusOptionSelected: {
    backgroundColor: '#1e3c72',
    borderColor: '#1e3c72',
  },
  statusOptionText: {
    fontSize: 16,
    color: '#333',
    textAlign: 'center',
  },
  statusOptionTextSelected: {
    color: '#ffffff',
    fontWeight: '600',
  },
  modalActions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 20,
  },
  modalButton: {
    flex: 1,
    backgroundColor: '#6c757d',
    paddingVertical: 12,
    borderRadius: 8,
    marginHorizontal: 8,
  },
  modalButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '600',
    textAlign: 'center',
  },
  saveButton: {
    backgroundColor: '#28a745',
  },
  saveButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '600',
    textAlign: 'center',
  },
});

export default AdminEventManagement; 