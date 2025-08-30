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
import DatabaseService, { User } from '../services/DatabaseService';
import DatePickerField from '../components/DatePickerField';
import { ensureYMD } from '../utils/helpers';

interface AdminUserManagementProps {
  onBack: () => void;
}

const AdminUserManagement: React.FC<AdminUserManagementProps> = ({ onBack }) => {
  const [users, setUsers] = useState<User[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [formData, setFormData] = useState({
    username: '',
    password: '',
    name: '',
    fatherName: '',
    category: '',
    collegeRollNumber: '',
    branch: '',
    graduationYear: '',
    dob: '',
    doj: '',
    address: '',
    email: '',
    phone: '',
    college: '',
    nssUnit: '',
    role: 'volunteer' as 'admin' | 'leader' | 'volunteer',
  });
  const [resetPwdUser, setResetPwdUser] = useState<User | null>(null);
  const [resetPwdModal, setResetPwdModal] = useState(false);
  const [newPassword, setNewPassword] = useState('');

  useEffect(() => {
    loadUsers();
  }, []);

  const loadUsers = async () => {
    try {
      const allUsers = await DatabaseService.getAllUsers();
      setUsers(allUsers);
    } catch (error) {
      console.error('Error loading users:', error);
      Alert.alert('Error', 'Failed to load users');
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadUsers();
    setRefreshing(false);
  };

  const resetForm = () => {
    setFormData({
      username: '',
      password: '',
      name: '',
      fatherName: '',
      category: '',
      collegeRollNumber: '',
      branch: '',
      graduationYear: '',
      dob: '',
      doj: '',
      address: '',
      email: '',
      phone: '',
      college: '',
      nssUnit: '',
      role: 'volunteer',
    });
    setEditingUser(null);
  };

  const openAddUserModal = () => {
    resetForm();
    setModalVisible(true);
  };

  const openEditUserModal = (user: User) => {
    setEditingUser(user);
    setFormData({
      username: user.username,
      password: '', // Don't show password
      name: user.name,
      email: user.email,
      phone: user.phone,
      college: user.college,
      nssUnit: user.nssUnit,
      role: user.role,
      fatherName: user.fatherName || '',
      category: user.category || '',
      collegeRollNumber: user.collegeRollNumber || '',
      branch: user.branch || '',
      graduationYear: user.graduationYear || '',
      dob: user.dob || '',
      doj: user.doj || '',
      address: user.address || '',
    });
    setModalVisible(true);
  };

  const handleSaveUser = async () => {
    try {
      if (!formData.username || !formData.name || !formData.email) {
        Alert.alert('Error', 'Please fill in all required fields');
        return;
      }

      if (editingUser) {
        // Update existing user
        await DatabaseService.updateUser(editingUser.id, {
          name: formData.name,
          email: formData.email,
          phone: formData.phone,
          college: formData.college,
          nssUnit: formData.nssUnit,
          role: formData.role,
          fatherName: formData.fatherName,
          category: formData.category,
          collegeRollNumber: formData.collegeRollNumber,
          branch: formData.branch,
          graduationYear: formData.graduationYear,
          dob: formData.dob,
          doj: formData.doj,
          address: formData.address,
        });
        Alert.alert('Success', 'User updated successfully');
      } else {
        // Create new user
        if (!formData.password) {
          Alert.alert('Error', 'Password is required for new users');
          return;
        }
        await DatabaseService.createUser({
          username: formData.username,
          password: formData.password,
          name: formData.name,
          email: formData.email,
          phone: formData.phone,
          college: formData.college,
          nssUnit: formData.nssUnit,
          role: formData.role,
          isApproved: true,
          fatherName: formData.fatherName,
          category: formData.category,
          collegeRollNumber: formData.collegeRollNumber,
          branch: formData.branch,
          graduationYear: formData.graduationYear,
          dob: formData.dob,
          doj: formData.doj,
          address: formData.address,
        });
        Alert.alert('Success', 'User created successfully');
      }

      setModalVisible(false);
      resetForm();
      loadUsers();
    } catch (error) {
      console.error('Error saving user:', error);
      Alert.alert('Error', 'Failed to save user');
    }
  };

  const handleDeleteUser = (user: User) => {
    if (user.role === 'admin') {
      Alert.alert('Error', 'Cannot delete admin users');
      return;
    }

    Alert.alert(
      'Delete User',
      `Are you sure you want to delete ${user.name}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await DatabaseService.deleteUser(user.id);
              Alert.alert('Success', 'User deleted successfully');
              loadUsers();
            } catch (error) {
              console.error('Error deleting user:', error);
              Alert.alert('Error', 'Failed to delete user');
            }
          },
        },
      ]
    );
  };

  const handleToggleApproval = async (user: User) => {
    try {
      await DatabaseService.updateUserApproval(user.id, !user.isApproved);
      Alert.alert('Success', `User ${user.isApproved ? 'disapproved' : 'approved'} successfully`);
      loadUsers();
    } catch (error) {
      console.error('Error updating user approval:', error);
      Alert.alert('Error', 'Failed to update user approval');
    }
  };

  const handleResetPassword = async () => {
    if (!resetPwdUser || !newPassword) return;
    try {
      await DatabaseService.resetUserPassword(resetPwdUser.id, newPassword);
      Alert.alert('Success', 'Password reset successfully!');
      setResetPwdModal(false);
      setNewPassword('');
      setResetPwdUser(null);
    } catch (error) {
      Alert.alert('Error', 'Failed to reset password.');
    }
  };

  const getRoleColor = (role: string) => {
    switch (role) {
      case 'admin': return '#dc3545';
      case 'leader': return '#ffc107';
      case 'volunteer': return '#28a745';
      default: return '#6c757d';
    }
  };

  const getStatusColor = (isApproved: boolean) => {
    return isApproved ? '#28a745' : '#dc3545';
  };

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backButton} onPress={onBack}>
          <Text style={styles.backButtonText}>← Back</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>User Management</Text>
        <TouchableOpacity style={styles.addButton} onPress={openAddUserModal}>
          <Text style={styles.addButtonText}>+ Add</Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.content}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      >
        {users.length === 0 ? (
          <View style={styles.emptyState}>
            <Text style={styles.emptyStateText}>No users found</Text>
            <Text style={styles.emptyStateSubtext}>Add your first user to get started</Text>
          </View>
        ) : (
          users.map((user) => (
            <View key={user.id} style={styles.userCard}>
              <View style={styles.userHeader}>
                <View style={styles.userInfo}>
                  <Text style={styles.userName}>{user.name}</Text>
                  <Text style={styles.userEmail}>{user.email}</Text>
                  <View style={styles.userMeta}>
                    <View style={[styles.roleBadge, { backgroundColor: getRoleColor(user.role) }]}> 
                      <Text style={styles.roleText}>{user.role.toUpperCase()}</Text>
                    </View>
                    <View style={[styles.statusBadge, { backgroundColor: getStatusColor(user.isApproved) }]}> 
                      <Text style={styles.statusText}>
                        {user.isApproved ? 'APPROVED' : 'PENDING'}
                      </Text>
                    </View>
                  </View>
                </View>
                <View style={styles.userActions}>
                  <TouchableOpacity
                    style={styles.actionButton}
                    onPress={() => openEditUserModal(user)}
                  >
                    <Text style={styles.actionButtonText}>Edit</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.actionButton, styles.toggleButton]}
                    onPress={() => handleToggleApproval(user)}
                  >
                    <Text style={styles.actionButtonText}>
                      {user.isApproved ? 'Disapprove' : 'Approve'}
                    </Text>
                  </TouchableOpacity>
                  {user.role !== 'admin' && (
                    <TouchableOpacity
                      style={[styles.actionButton, styles.deleteButton]}
                      onPress={() => handleDeleteUser(user)}
                    >
                      <Text style={styles.deleteButtonText}>Delete</Text>
                    </TouchableOpacity>
                  )}
                  {user.role === 'volunteer' && (
                    <TouchableOpacity
                      style={[styles.actionButton, { backgroundColor: '#607D8B' }]}
                      onPress={() => { setResetPwdUser(user); setResetPwdModal(true); }}
                    >
                      <Text style={styles.actionButtonText}>Reset Password</Text>
                    </TouchableOpacity>
                  )}
                </View>
              </View>
              <View style={styles.userDetails}>
                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Phone</Text>
                  <Text style={styles.detailValue}>{user.phone || '-'}</Text>
                </View>
                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>College</Text>
                  <Text style={styles.detailValue}>{user.college || '-'}</Text>
                </View>
                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>NSS Unit</Text>
                  <Text style={styles.detailValue}>{user.nssUnit || '-'}</Text>
                </View>
                {user.role === 'volunteer' && (
                  <>
                    {user.fatherName !== undefined && (
                      <View style={styles.detailRow}>
                        <Text style={styles.detailLabel}>Father's Name</Text>
                        <Text style={styles.detailValue}>{user.fatherName || '-'}</Text>
                      </View>
                    )}
                    {user.category !== undefined && (
                      <View style={styles.detailRow}>
                        <Text style={styles.detailLabel}>Category</Text>
                        <Text style={styles.detailValue}>{user.category || '-'}</Text>
                      </View>
                    )}
                    {user.collegeRollNumber !== undefined && (
                      <View style={styles.detailRow}>
                        <Text style={styles.detailLabel}>College Roll No.</Text>
                        <Text style={styles.detailValue}>{user.collegeRollNumber || '-'}</Text>
                      </View>
                    )}
                    {user.branch !== undefined && (
                      <View style={styles.detailRow}>
                        <Text style={styles.detailLabel}>Branch</Text>
                        <Text style={styles.detailValue}>{user.branch || '-'}</Text>
                      </View>
                    )}
                    {user.graduationYear !== undefined && (
                      <View style={styles.detailRow}>
                        <Text style={styles.detailLabel}>Graduation Year</Text>
                        <Text style={styles.detailValue}>{user.graduationYear || '-'}</Text>
                      </View>
                    )}
                    {user.dob !== undefined && (
                      <View style={styles.detailRow}>
                        <Text style={styles.detailLabel}>Date of Birth</Text>
                        <Text style={styles.detailValue}>{user.dob || '-'}</Text>
                      </View>
                    )}
                    {user.doj !== undefined && (
                      <View style={styles.detailRow}>
                        <Text style={styles.detailLabel}>Date of Joining</Text>
                        <Text style={styles.detailValue}>{user.doj || '-'}</Text>
                      </View>
                    )}
                    {user.address !== undefined && (
                      <View style={styles.detailRow}>
                        <Text style={styles.detailLabel}>Address</Text>
                        <Text style={styles.detailValue}>{user.address || '-'}</Text>
                      </View>
                    )}
                  </>
                )}
              </View>
            </View>
          ))
        )}
      </ScrollView>

      {/* Add/Edit User Modal */}
      <Modal
        animationType="slide"
        transparent={true}
        visible={modalVisible}
        onRequestClose={() => setModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>
              {editingUser ? 'Edit User' : 'Add New User'}
            </Text>
            
            <ScrollView style={styles.formContainer}>
              <TextInput
                style={styles.input}
                placeholder="Username"
                value={formData.username}
                onChangeText={(text) => setFormData({ ...formData, username: text })}
                editable={!editingUser} // Username cannot be changed for existing users
              />
              
              {!editingUser && (
                <TextInput
                  style={styles.input}
                  placeholder="Password"
                  value={formData.password}
                  onChangeText={(text) => setFormData({ ...formData, password: text })}
                  secureTextEntry
                />
              )}
              
              <TextInput
                style={styles.input}
                placeholder="Full Name *"
                value={formData.name}
                onChangeText={(text) => setFormData({ ...formData, name: text })}
              />
              
              <TextInput
                style={styles.input}
                placeholder="Email *"
                value={formData.email}
                onChangeText={(text) => setFormData({ ...formData, email: text })}
                keyboardType="email-address"
              />
              
              <TextInput
                style={styles.input}
                placeholder="Phone"
                value={formData.phone}
                onChangeText={(text) => setFormData({ ...formData, phone: text })}
                keyboardType="phone-pad"
              />
              
              <TextInput
                style={styles.input}
                placeholder="College"
                value={formData.college}
                onChangeText={(text) => setFormData({ ...formData, college: text })}
              />
              
              <TextInput
                style={styles.input}
                placeholder="NSS Unit"
                value={formData.nssUnit}
                onChangeText={(text) => setFormData({ ...formData, nssUnit: text })}
              />
              
              <View style={styles.roleSelector}>
                <Text style={styles.roleLabel}>Role:</Text>
                {(['volunteer', 'leader', 'admin'] as const).map((role) => (
                  <TouchableOpacity
                    key={role}
                    style={[
                      styles.roleOption,
                      formData.role === role && styles.roleOptionSelected
                    ]}
                    onPress={() => setFormData({ ...formData, role })}
                  >
                    <Text style={[
                      styles.roleOptionText,
                      formData.role === role && styles.roleOptionTextSelected
                    ]}>
                      {role.toUpperCase()}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              {formData.role === 'volunteer' && (
                <>
                  <TextInput
                    style={styles.input}
                    placeholder="Father's Name"
                    value={formData.fatherName}
                    onChangeText={(text) => setFormData({ ...formData, fatherName: text })}
                  />
                  <TextInput
                    style={styles.input}
                    placeholder="Category"
                    value={formData.category}
                    onChangeText={(text) => setFormData({ ...formData, category: text })}
                  />
                  <TextInput
                    style={styles.input}
                    placeholder="College Roll Number"
                    value={formData.collegeRollNumber}
                    onChangeText={(text) => setFormData({ ...formData, collegeRollNumber: text })}
                  />
                  <TextInput
                    style={styles.input}
                    placeholder="Branch"
                    value={formData.branch}
                    onChangeText={(text) => setFormData({ ...formData, branch: text })}
                  />
                  <TextInput
                    style={styles.input}
                    placeholder="Graduation Year"
                    value={formData.graduationYear}
                    onChangeText={(text) => setFormData({ ...formData, graduationYear: text })}
                  />
                  <DatePickerField
                    label="Date of Birth (YYYY-MM-DD)"
                    value={formData.dob}
                    onChange={(t) => setFormData({ ...formData, dob: ensureYMD(t) })}
                  />
                  <DatePickerField
                    label="Date of Joining (YYYY-MM-DD)"
                    value={formData.doj}
                    onChange={(t) => setFormData({ ...formData, doj: ensureYMD(t) })}
                  />
                  <TextInput
                    style={styles.input}
                    placeholder="Address"
                    value={formData.address}
                    onChangeText={(text) => setFormData({ ...formData, address: text })}
                  />
                </>
              )}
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
                onPress={handleSaveUser}
              >
                <Text style={styles.saveButtonText}>
                  {editingUser ? 'Update' : 'Create'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Reset Password Modal */}
      <Modal
        animationType="slide"
        transparent={true}
        visible={resetPwdModal}
        onRequestClose={() => setResetPwdModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Reset Password for {resetPwdUser?.name}</Text>
            <TextInput
              style={styles.input}
              placeholder="New Password"
              value={newPassword}
              onChangeText={setNewPassword}
              secureTextEntry
            />
            <View style={styles.modalActions}>
              <TouchableOpacity
                style={styles.modalButton}
                onPress={() => setResetPwdModal(false)}
              >
                <Text style={styles.modalButtonText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalButton, styles.saveButton]}
                onPress={handleResetPassword}
              >
                <Text style={styles.saveButtonText}>Reset</Text>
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
  userCard: {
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
  userHeader: {
    flexDirection: 'column',
    alignItems: 'flex-start',
    gap: 8,
    marginBottom: 12,
  },
  userInfo: {
    flex: 1,
  },
  userName: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 4,
  },
  userEmail: {
    fontSize: 14,
    color: '#666',
    marginBottom: 8,
  },
  userMeta: {
    flexDirection: 'row',
    gap: 8,
  },
  roleBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  roleText: {
    fontSize: 10,
    fontWeight: 'bold',
    color: '#ffffff',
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
  userActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 8,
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
  toggleButton: {
    backgroundColor: '#28a745',
  },
  deleteButton: {
    backgroundColor: '#dc3545',
  },
  deleteButtonText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '600',
  },
  userDetails: {
    borderTopWidth: 1,
    borderTopColor: '#f0f0f0',
    paddingTop: 12,
    gap: 6,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
  },
  detailLabel: {
    fontSize: 13,
    color: '#555',
    fontWeight: '600',
  },
  detailValue: {
    fontSize: 13,
    color: '#333',
    flexShrink: 1,
    textAlign: 'right',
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
    maxHeight: 400,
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
  roleSelector: {
    marginBottom: 20,
  },
  roleLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 12,
  },
  roleOption: {
    backgroundColor: '#f8f9fa',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 8,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#e9ecef',
  },
  roleOptionSelected: {
    backgroundColor: '#1e3c72',
    borderColor: '#1e3c72',
  },
  roleOptionText: {
    fontSize: 16,
    color: '#333',
    textAlign: 'center',
  },
  roleOptionTextSelected: {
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

export default AdminUserManagement; 