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
} from 'react-native';
import { useAuth } from '../contexts/AuthContext';
import DatabaseService, { User, Team } from '../services/DatabaseService';

interface AdminTeamManagementProps {
  onBack: () => void;
}

const AdminTeamManagement: React.FC<AdminTeamManagementProps> = ({ onBack }) => {
  const { user } = useAuth();
  const [teams, setTeams] = useState<Team[]>([]);
  const [teamMembers, setTeamMembers] = useState<Record<number, Array<any>>>({});
  const [showCreateTeamModal, setShowCreateTeamModal] = useState(false);
  const [newTeamName, setNewTeamName] = useState('');
  const [newTeamDescription, setNewTeamDescription] = useState('');
  const [availableVolunteers, setAvailableVolunteers] = useState<User[]>([]);
  const [selectedTeamMembers, setSelectedTeamMembers] = useState<number[]>([]);
  const [editingTeam, setEditingTeam] = useState<Team | null>(null);

  useEffect(() => {
    loadTeams();
  }, []);

  const loadTeams = async () => {
    try {
      const volunteers = await DatabaseService.getUsersByRole('volunteer');
      const teamsData = await DatabaseService.getTeams();
      setTeams(teamsData);
      
      // Load team members for each team
      const teamMembersData: Record<number, Array<any>> = {};
      for (const team of teamsData) {
        const members = await DatabaseService.getTeamMembers(team.id);
        teamMembersData[team.id] = members;
      }
      setTeamMembers(teamMembersData);

      // Set available volunteers (approved volunteers not in any team)
      const approvedVolunteers = volunteers.filter(v => v.isApproved);
      
      // Get all volunteers who are already in teams
      const volunteersInTeams = new Set<number>();
      Object.values(teamMembersData).forEach(members => {
        members.forEach(member => {
          volunteersInTeams.add(member.userId);
        });
      });
      
      // Filter out volunteers who are already in teams
      const availableVolunteers = approvedVolunteers.filter(v => !volunteersInTeams.has(v.id));
      setAvailableVolunteers(availableVolunteers);
    } catch (error) {
      console.error('Error loading teams:', error);
    }
  };

  const handleCreateTeam = async () => {
    if (!newTeamName.trim() || !newTeamDescription.trim()) {
      Alert.alert('Error', 'Please fill in all fields');
      return;
    }

    if (!user || !user.id) {
      Alert.alert('Error', 'User not authenticated. Please log in again.');
      return;
    }

    try {
      const teamId = await DatabaseService.createTeam({
        name: newTeamName.trim(),
        description: newTeamDescription.trim(),
        leaderId: user.id,
        isActive: true
      });
      
      // Add selected members to the team
      if (selectedTeamMembers.length > 0) {
        for (const volunteerId of selectedTeamMembers) {
          await DatabaseService.addTeamMember(teamId, volunteerId, 'member');
        }
      }
      
      Alert.alert('Success', 'Team created successfully!');
      setShowCreateTeamModal(false);
      setSelectedTeamMembers([]);
      setEditingTeam(null);
      
      // Refresh teams data to update available volunteers list
      await loadTeams();
    } catch (error) {
      Alert.alert('Error', `Failed to create team: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  };

  const handleEditTeam = (team: Team) => {
    setEditingTeam(team);
    setNewTeamName(team.name);
    setNewTeamDescription(team.description);
    // Load existing team members
    const existingMembers = teamMembers[team.id] || [];
    setSelectedTeamMembers(existingMembers.map(m => m.userId));
    setShowCreateTeamModal(true);
  };

  const handleUpdateTeam = async () => {
    if (!editingTeam || !newTeamName.trim() || !newTeamDescription.trim()) {
      Alert.alert('Error', 'Please fill in all fields');
      return;
    }

    try {
      await DatabaseService.updateTeam(editingTeam.id, {
        name: newTeamName.trim(),
        description: newTeamDescription.trim(),
        isActive: true
      });
      
      // Update team members
      const existingMembers = teamMembers[editingTeam.id] || [];
      const existingMemberIds = existingMembers.map(m => m.userId);
      
      // Remove members that are no longer selected
      for (const memberId of existingMemberIds) {
        if (!selectedTeamMembers.includes(memberId)) {
          await DatabaseService.removeTeamMember(editingTeam.id, memberId);
        }
      }
      
      // Add new members
      for (const volunteerId of selectedTeamMembers) {
        if (!existingMemberIds.includes(volunteerId)) {
          await DatabaseService.addTeamMember(editingTeam.id, volunteerId, 'member');
        }
      }
      
      Alert.alert('Success', 'Team updated successfully!');
      setShowCreateTeamModal(false);
      setNewTeamName('');
      setNewTeamDescription('');
      setSelectedTeamMembers([]);
      setEditingTeam(null);
      
      // Refresh teams data to update available volunteers list
      await loadTeams();
    } catch (error) {
      Alert.alert('Error', `Failed to update team: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  };

  const handleDeleteTeam = async (team: Team) => {
    Alert.alert(
      'Delete Team',
      `Are you sure you want to delete ${team.name}? This will remove all team members.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await DatabaseService.deleteTeam(team.id);
              Alert.alert('Success', 'Team deleted successfully');
              await loadTeams();
            } catch (error) {
              console.error('Error deleting team:', error);
              Alert.alert('Error', 'Failed to delete team');
            }
          },
        },
      ]
    );
  };

  const resetTeamForm = () => {
    setNewTeamName('');
    setNewTeamDescription('');
    setSelectedTeamMembers([]);
    setEditingTeam(null);
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View style={styles.headerContent}>
          <Text style={styles.headerTitle}>Team Management</Text>
          <TouchableOpacity style={styles.backButton} onPress={onBack}>
            <Text style={styles.backButtonText}>Back</Text>
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView style={styles.content}>
        <TouchableOpacity
          style={styles.addButton}
          onPress={() => {
            resetTeamForm();
            setShowCreateTeamModal(true);
          }}
        >
          <Text style={styles.addButtonText}>➕ Create New Team</Text>
        </TouchableOpacity>

        {teams.length === 0 ? (
          <Text style={styles.noDataText}>No teams created yet. Create your first team.</Text>
        ) : (
          teams.map(team => (
            <View key={team.id} style={styles.teamCard}>
              <View style={styles.teamHeader}>
                <Text style={styles.teamName}>{team.name}</Text>
                <View style={[styles.teamStatus, {
                  backgroundColor: team.isActive ? '#E8F5E8' : '#FFEBEE'
                }]}>
                  <Text style={{
                    color: team.isActive ? '#4CAF50' : '#F44336',
                    fontSize: 12,
                    fontWeight: '600'
                  }}>
                    {team.isActive ? 'ACTIVE' : 'INACTIVE'}
                  </Text>
                </View>
              </View>
              
              <Text style={styles.teamDescription}>{team.description}</Text>
              
              <View style={styles.teamMembers}>
                <Text style={styles.membersTitle}>Team Members:</Text>
                <View style={styles.membersList}>
                  {teamMembers[team.id]?.length > 0 ? (
                    teamMembers[team.id].map(member => (
                      <View key={member.id} style={styles.memberItem}>
                        <Text style={styles.memberName}>• {member.name}</Text>
                        <Text style={styles.memberRole}>  Role: {member.role}</Text>
                      </View>
                    ))
                  ) : (
                    <Text style={styles.noMembersText}>No members assigned</Text>
                  )}
                </View>
              </View>
              
              <View style={styles.teamActions}>
                <TouchableOpacity
                  style={[styles.actionButton, { backgroundColor: '#FF9800' }]}
                  onPress={() => handleEditTeam(team)}
                >
                  <Text style={styles.actionButtonText}>✏️ Edit</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.actionButton, { backgroundColor: '#F44336' }]}
                  onPress={() => handleDeleteTeam(team)}
                >
                  <Text style={styles.actionButtonText}>🗑️ Delete</Text>
                </TouchableOpacity>
              </View>
            </View>
          ))
        )}
      </ScrollView>

      {/* Create Team Modal */}
      <Modal visible={showCreateTeamModal} animationType="slide" onRequestClose={() => setShowCreateTeamModal(false)}>
        <View style={styles.modalContainer}>
          <Text style={styles.modalTitle}>
            {editingTeam ? 'Edit Team' : 'Create New Team'}
          </Text>
          
          {/* Available Volunteers Info */}
          <View style={styles.volunteersInfo}>
            <Text style={styles.volunteersInfoTitle}>
              Available Volunteers: {availableVolunteers.length}
            </Text>
            <Text style={styles.volunteersInfoText}>
              Note: Each volunteer can only be part of one team at a time.
            </Text>
          </View>
          
          <TextInput
            style={styles.input}
            placeholder="Team Name"
            value={newTeamName}
            onChangeText={setNewTeamName}
          />
          
          <TextInput
            style={styles.input}
            placeholder="Team Description"
            value={newTeamDescription}
            onChangeText={setNewTeamDescription}
            multiline
            numberOfLines={3}
          />

          {/* Team Members Selection */}
          <Text style={styles.sectionLabel}>Team Members:</Text>
          {availableVolunteers.length === 0 ? (
            <View style={styles.noVolunteersWarning}>
              <Text style={styles.noVolunteersText}>
                No available volunteers. All approved volunteers are already assigned to teams.
              </Text>
            </View>
          ) : (
            <ScrollView style={styles.volunteersList}>
              {availableVolunteers.map(volunteer => {
                const isSelected = selectedTeamMembers.includes(volunteer.id);
                return (
                  <TouchableOpacity
                    key={volunteer.id}
                    style={[
                      styles.volunteerItem,
                      isSelected && styles.volunteerItemSelected
                    ]}
                    onPress={() => {
                      if (isSelected) {
                        setSelectedTeamMembers(prev => prev.filter(id => id !== volunteer.id));
                      } else {
                        setSelectedTeamMembers(prev => [...prev, volunteer.id]);
                      }
                    }}
                  >
                    <View style={[
                      styles.checkbox,
                      isSelected && styles.checkboxSelected
                    ]}>
                      {isSelected && <Text style={styles.checkmark}>✓</Text>}
                    </View>
                    <View style={styles.volunteerInfo}>
                      <Text style={styles.volunteerName}>{volunteer.name}</Text>
                      <Text style={styles.volunteerEmail}>{volunteer.email}</Text>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          )}
          
          <Text style={styles.selectedCount}>
            Selected Members: {selectedTeamMembers.length}
          </Text>
          
          <View style={styles.modalActions}>
            <TouchableOpacity 
              style={[styles.modalButton, { backgroundColor: '#4CAF50' }]}
              onPress={editingTeam ? handleUpdateTeam : handleCreateTeam}
            >
              <Text style={styles.modalButtonText}>
                {editingTeam ? 'Update Team' : 'Create Team'}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity 
              style={[styles.modalButton, { backgroundColor: '#F44336' }]}
              onPress={() => {
                setShowCreateTeamModal(false);
                resetTeamForm();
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
  teamCard: {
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
  teamHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  teamName: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
    flex: 1,
  },
  teamStatus: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  teamDescription: {
    fontSize: 14,
    color: '#333',
    marginBottom: 8,
  },
  teamMembers: {
    marginBottom: 12,
  },
  membersTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 8,
  },
  membersList: {
    marginTop: 8,
    paddingLeft: 10,
  },
  memberItem: {
    marginBottom: 4,
  },
  memberName: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
  },
  memberRole: {
    fontSize: 12,
    color: '#666',
  },
  noMembersText: {
    fontSize: 14,
    color: '#999',
    fontStyle: 'italic',
  },
  teamActions: {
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
  volunteersInfo: {
    backgroundColor: '#e3f2fd',
    padding: 15,
    borderRadius: 8,
    marginBottom: 20,
  },
  volunteersInfoTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1976d2',
    marginBottom: 5,
  },
  volunteersInfoText: {
    fontSize: 14,
    color: '#424242',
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
  sectionLabel: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 10,
    color: '#333',
  },
  noVolunteersWarning: {
    backgroundColor: '#ffebee',
    padding: 15,
    borderRadius: 8,
    marginBottom: 15,
  },
  noVolunteersText: {
    fontSize: 14,
    color: '#c62828',
    textAlign: 'center',
  },
  volunteersList: {
    maxHeight: 200,
    marginBottom: 15,
  },
  volunteerItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    backgroundColor: '#f5f5f5',
    borderRadius: 8,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#ddd',
  },
  volunteerItemSelected: {
    backgroundColor: '#e3f2fd',
    borderColor: '#2196F3',
  },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#ddd',
    marginRight: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxSelected: {
    backgroundColor: '#2196F3',
  },
  checkmark: {
    color: '#fff',
    fontSize: 14,
  },
  volunteerInfo: {
    flex: 1,
  },
  volunteerName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
  },
  volunteerEmail: {
    fontSize: 14,
    color: '#666',
  },
  selectedCount: {
    fontSize: 14,
    color: '#666',
    marginBottom: 15,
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

export default AdminTeamManagement; 