import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  Modal,
  TextInput,
  Image,
} from 'react-native';
import DatabaseService, { NSSContact } from '../services/DatabaseService';
import { launchImageLibrary } from 'react-native-image-picker';

interface AdminNSSContactManagementProps {
  onBack: () => void;
}

const AdminNSSContactManagement: React.FC<AdminNSSContactManagementProps> = ({ onBack }) => {
  const [contacts, setContacts] = useState<NSSContact[]>([]);
  const [showModal, setShowModal] = useState(false);
  const [editingContact, setEditingContact] = useState<NSSContact | null>(null);
  const [contactForm, setContactForm] = useState({
    name: '',
    position: 'nss_incharge' as NSSContact['position'],
    phone: '',
    email: '',
    image: '',
  });

  useEffect(() => {
    loadContacts();
  }, []);

  const loadContacts = async () => {
    try {
      const contactsData = await DatabaseService.getAllNSSContacts();
      setContacts(contactsData);
    } catch (error) {
      console.error('Error loading contacts:', error);
      Alert.alert('Error', 'Failed to load contacts');
    }
  };

  const resetForm = () => {
    setContactForm({
      name: '',
      position: 'nss_incharge',
      phone: '',
      email: '',
      image: '',
    });
    setEditingContact(null);
  };

  const handleSaveContact = async () => {
    if (!contactForm.name.trim()) {
      Alert.alert('Error', 'Please enter a name');
      return;
    }

    try {
      if (editingContact) {
        // Update existing contact
        await DatabaseService.updateNSSContact(editingContact.id, {
          name: contactForm.name.trim(),
          position: contactForm.position,
          phone: contactForm.phone.trim() || undefined,
          email: contactForm.email.trim() || undefined,
          image: contactForm.image || undefined,
        });
        Alert.alert('Success', 'Contact updated successfully');
      } else {
        // Create new contact
        await DatabaseService.createNSSContact({
          name: contactForm.name.trim(),
          position: contactForm.position,
          phone: contactForm.phone.trim() || '',
          email: contactForm.email.trim() || '',
          image: contactForm.image || '',
          isActive: true,
        });
        Alert.alert('Success', 'Contact created successfully');
      }
      
      setShowModal(false);
      resetForm();
      await loadContacts();
    } catch (error) {
      console.error('Error saving contact:', error);
      Alert.alert('Error', 'Failed to save contact');
    }
  };

  const handleEditContact = (contact: NSSContact) => {
    setEditingContact(contact);
    setContactForm({
      name: contact.name,
      position: contact.position,
      phone: contact.phone || '',
      email: contact.email || '',
      image: contact.image || '',
    });
    setShowModal(true);
  };

  const handleDeleteContact = async (contact: NSSContact) => {
    Alert.alert(
      'Delete Contact',
      `Are you sure you want to delete ${contact.name}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await DatabaseService.deleteNSSContact(contact.id);
              Alert.alert('Success', 'Contact deleted successfully');
              await loadContacts();
            } catch (error) {
              console.error('Error deleting contact:', error);
              Alert.alert('Error', 'Failed to delete contact');
            }
          },
        },
      ]
    );
  };

  const pickImage = async () => {
    try {
      const result = await launchImageLibrary({
        mediaType: 'photo',
        quality: 0.8,
        maxWidth: 300,
        maxHeight: 300,
      });

      if (result.assets && result.assets[0]) {
        const asset = result.assets[0];
        if (asset.base64) {
          setContactForm({ ...contactForm, image: asset.base64 });
        }
      }
    } catch (error) {
      console.error('Error picking image:', error);
      Alert.alert('Error', 'Failed to pick image');
    }
  };

  const getPositionLabel = (position: NSSContact['position']) => {
    switch (position) {
      case 'nss_incharge': return 'NSS Incharge';
      case 'president': return 'President';
      case 'vice_president': return 'Vice President';
      default: return position;
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View style={styles.headerContent}>
          <Text style={styles.headerTitle}>NSS Contact Management</Text>
          <TouchableOpacity style={styles.backButton} onPress={onBack}>
            <Text style={styles.backButtonText}>Back</Text>
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView style={styles.content}>
        <TouchableOpacity
          style={styles.addButton}
          onPress={() => {
            resetForm();
            setShowModal(true);
          }}
        >
          <Text style={styles.addButtonText}>➕ Add New Contact</Text>
        </TouchableOpacity>

        {contacts.length === 0 ? (
          <Text style={styles.noDataText}>No contacts found. Add your first contact.</Text>
        ) : (
          contacts.map(contact => (
            <View key={contact.id} style={styles.contactCard}>
              <View style={styles.contactHeader}>
                <Text style={styles.contactName}>{contact.name}</Text>
                <Text style={styles.contactPosition}>{getPositionLabel(contact.position)}</Text>
              </View>
              
              {contact.image && (
                <Image source={{ uri: `data:image/jpeg;base64,${contact.image}` }} style={styles.contactImage} />
              )}
              
              <View style={styles.contactDetails}>
                {contact.phone && (
                  <Text style={styles.contactDetail}>📞 {contact.phone}</Text>
                )}
                {contact.email && (
                  <Text style={styles.contactDetail}>📧 {contact.email}</Text>
                )}
              </View>
              
              <View style={styles.contactActions}>
                <TouchableOpacity
                  style={[styles.actionButton, { backgroundColor: '#FF9800' }]}
                  onPress={() => handleEditContact(contact)}
                >
                  <Text style={styles.actionButtonText}>✏️ Edit</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.actionButton, { backgroundColor: '#F44336' }]}
                  onPress={() => handleDeleteContact(contact)}
                >
                  <Text style={styles.actionButtonText}>🗑️ Delete</Text>
                </TouchableOpacity>
              </View>
            </View>
          ))
        )}
      </ScrollView>

      {/* Contact Modal */}
      <Modal visible={showModal} animationType="slide" onRequestClose={() => setShowModal(false)}>
        <View style={styles.modalContainer}>
          <Text style={styles.modalTitle}>
            {editingContact ? 'Edit Contact' : 'Add New Contact'}
          </Text>
          
          <TextInput
            style={styles.input}
            placeholder="Name *"
            value={contactForm.name}
            onChangeText={(text) => setContactForm({ ...contactForm, name: text })}
          />
          
          <View style={styles.pickerContainer}>
            <Text style={styles.pickerLabel}>Position:</Text>
            <View style={styles.positionButtons}>
              {(['nss_incharge', 'president', 'vice_president'] as const).map(position => (
                <TouchableOpacity
                  key={position}
                  style={[
                    styles.positionButton,
                    contactForm.position === position && styles.positionButtonSelected
                  ]}
                  onPress={() => setContactForm({ ...contactForm, position })}
                >
                  <Text style={[
                    styles.positionButtonText,
                    contactForm.position === position && styles.positionButtonTextSelected
                  ]}>
                    {getPositionLabel(position)}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
          
          <TextInput
            style={styles.input}
            placeholder="Phone (optional)"
            value={contactForm.phone}
            onChangeText={(text) => setContactForm({ ...contactForm, phone: text })}
            keyboardType="phone-pad"
          />
          
          <TextInput
            style={styles.input}
            placeholder="Email (optional)"
            value={contactForm.email}
            onChangeText={(text) => setContactForm({ ...contactForm, email: text })}
            keyboardType="email-address"
            autoCapitalize="none"
          />
          
          <TouchableOpacity style={styles.imageButton} onPress={pickImage}>
            <Text style={styles.imageButtonText}>
              {contactForm.image ? '🖼️ Change Image' : '📷 Add Image'}
            </Text>
          </TouchableOpacity>
          
          {contactForm.image && (
            <Image source={{ uri: `data:image/jpeg;base64,${contactForm.image}` }} style={styles.previewImage} />
          )}
          
          <View style={styles.modalActions}>
            <TouchableOpacity style={[styles.modalButton, { backgroundColor: '#4CAF50' }]} onPress={handleSaveContact}>
              <Text style={styles.modalButtonText}>
                {editingContact ? 'Update' : 'Save'}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.modalButton, { backgroundColor: '#F44336' }]}
              onPress={() => {
                setShowModal(false);
                resetForm();
              }}
            >
              <Text style={styles.modalButtonText}>Cancel</Text>
            </TouchableOpacity>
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
  },
  headerContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#ffffff',
  },
  backButton: {
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 6,
  },
  backButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '600',
  },
  content: {
    flex: 1,
    padding: 20,
  },
  addButton: {
    backgroundColor: '#4CAF50',
    paddingVertical: 16,
    paddingHorizontal: 20,
    borderRadius: 8,
    marginBottom: 20,
    alignItems: 'center',
  },
  addButtonText: {
    color: '#ffffff',
    fontSize: 18,
    fontWeight: 'bold',
  },
  noDataText: {
    fontSize: 16,
    color: '#666',
    textAlign: 'center',
    marginTop: 50,
  },
  contactCard: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  contactHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  contactName: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
    flex: 1,
  },
  contactPosition: {
    fontSize: 14,
    color: '#666',
    backgroundColor: '#f0f0f0',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  contactImage: {
    width: 80,
    height: 80,
    borderRadius: 40,
    alignSelf: 'center',
    marginBottom: 12,
  },
  contactDetails: {
    marginBottom: 12,
  },
  contactDetail: {
    fontSize: 14,
    color: '#666',
    marginBottom: 4,
  },
  contactActions: {
    flexDirection: 'row',
    gap: 8,
  },
  actionButton: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 6,
    alignItems: 'center',
  },
  actionButtonText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '600',
  },
  modalContainer: {
    flex: 1,
    backgroundColor: '#ffffff',
    padding: 20,
  },
  modalTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#333',
    textAlign: 'center',
    marginBottom: 20,
  },
  input: {
    backgroundColor: '#f5f5f5',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: '#e0e0e0',
    fontSize: 16,
    color: '#333',
    marginBottom: 12,
  },
  pickerContainer: {
    marginBottom: 12,
  },
  pickerLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 8,
  },
  positionButtons: {
    flexDirection: 'row',
    gap: 8,
  },
  positionButton: {
    flex: 1,
    backgroundColor: '#f0f0f0',
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 6,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  positionButtonSelected: {
    backgroundColor: '#1e3c72',
    borderColor: '#1e3c72',
  },
  positionButtonText: {
    fontSize: 14,
    color: '#333',
    fontWeight: '500',
  },
  positionButtonTextSelected: {
    color: '#ffffff',
    fontWeight: '600',
  },
  imageButton: {
    backgroundColor: '#2196F3',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 8,
    alignItems: 'center',
    marginBottom: 12,
  },
  imageButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '600',
  },
  previewImage: {
    width: 100,
    height: 100,
    borderRadius: 50,
    alignSelf: 'center',
    marginBottom: 20,
  },
  modalActions: {
    flexDirection: 'row',
    gap: 12,
  },
  modalButton: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 8,
    alignItems: 'center',
  },
  modalButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '600',
  },
});

export default AdminNSSContactManagement; 