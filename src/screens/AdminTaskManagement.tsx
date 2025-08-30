import React, { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, ScrollView, StyleSheet, TextInput, Alert, Modal } from 'react-native';
import DatabaseService, { User, Task, Event, Team } from '../services/DatabaseService';
import { useAuth } from '../contexts/AuthContext';
import { Picker } from '@react-native-picker/picker';
import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';

interface AdminTaskManagementProps {
  onBack: () => void;
}

const AdminTaskManagement: React.FC<AdminTaskManagementProps> = ({ onBack }) => {
  const { user } = useAuth();
  const [volunteers, setVolunteers] = useState<User[]>([]);
  const [events, setEvents] = useState<Event[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [selectedVolunteer, setSelectedVolunteer] = useState<User | null>(null);
  const [selectedEvent, setSelectedEvent] = useState<Event | null>(null);
  const [teams, setTeams] = useState<Team[]>([]);
  const [selectedTeam, setSelectedTeam] = useState<Team | null>(null);
  const [assignmentType, setAssignmentType] = useState<'individual' | 'team'>('individual');
  const [taskTitle, setTaskTitle] = useState('');
  const [taskDesc, setTaskDesc] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [isAssigning, setIsAssigning] = useState(false);
  const [showAddTaskModal, setShowAddTaskModal] = useState(false);
  const [showEditTaskModal, setShowEditTaskModal] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [newTask, setNewTask] = useState({
    title: '',
    description: '',
    assignedTo: '',
    dueDate: new Date(),
    priority: 'medium' as 'low' | 'medium' | 'high',
    status: 'pending' as 'pending' | 'in_progress' | 'completed' | 'cancelled'
  });

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const vols = await DatabaseService.getUsersByRole('volunteer');
      setVolunteers(vols.filter(v => v.isApproved));
      setEvents(await DatabaseService.getEvents());
      setTeams(await DatabaseService.getTeams());
      
      const tasksData = await DatabaseService.getAllTasks(); // Show all tasks including team tasks
      // Filter out any invalid task objects
      const validTasks = tasksData.filter(task => task && typeof task === 'object' && task.id);
      setTasks(validTasks);
      
      // Test database connection and team functionality
      console.log('Database connection test:');
      console.log('Teams loaded:', (await DatabaseService.getTeams()).length);
      console.log('Tasks loaded:', validTasks.length);
      console.log('Valid tasks:', validTasks.map(t => ({ id: t.id, title: t.title, priority: t.priority, status: t.status })));
    } catch (error) {
      console.error('Error loading data:', error);
      Alert.alert('Error', 'Failed to load data. Please try again.');
    }
  };

  const handleAssignTask = async () => {
    if (assignmentType === 'individual' && !selectedVolunteer) {
      Alert.alert('Error', 'Select a volunteer for individual assignment.');
      return;
    }
    if (assignmentType === 'team' && !selectedTeam) {
      Alert.alert('Error', 'Select a team for team assignment.');
      return;
    }
    
    // Additional validation for team assignment
    if (assignmentType === 'team' && selectedTeam) {
      if (!selectedTeam.isActive) {
        Alert.alert('Error', 'Selected team is not active. Please select an active team.');
        return;
      }
      
      // Verify team exists in database
      try {
        const teamExists = await DatabaseService.getTeamById(selectedTeam.id);
        if (!teamExists) {
          Alert.alert('Error', 'Selected team not found in database. Please refresh and try again.');
          return;
        }
      } catch (error) {
        console.error('Error verifying team:', error);
        Alert.alert('Error', 'Failed to verify team. Please try again.');
        return;
      }
      
      console.log('Selected team details:', {
        id: selectedTeam.id,
        name: selectedTeam.name,
        isActive: selectedTeam.isActive
      });
    }
    
    if (!taskTitle.trim()) {
      Alert.alert('Error', 'Enter a task title.');
      return;
    }

    setIsAssigning(true);
    try {
      if (assignmentType === 'individual') {
        // Individual assignment
        await DatabaseService.createTask({
          title: taskTitle,
          description: taskDesc,
          assignedTo: selectedVolunteer!.id,
          assignedBy: 1, // admin
          createdBy: 1, // admin
          eventId: selectedEvent ? selectedEvent.id : undefined,
          status: 'pending',
          priority: 'medium',
          dueDate,
        });
      } else {
        // Team assignment - create task with null assignedTo, then assign to team
        console.log('Creating task for team assignment:', {
          title: taskTitle,
          description: taskDesc,
          assignedTo: null,
          assignedBy: 1,
          createdBy: 1,
          eventId: selectedEvent ? selectedEvent.id : undefined,
          status: 'pending',
          priority: 'medium',
          dueDate,
        });
        
        const taskId = await DatabaseService.createTask({
          title: taskTitle,
          description: taskDesc,
          assignedTo: null, // Set to null for team tasks
          assignedBy: 1, // admin
          createdBy: 1, // admin
          eventId: selectedEvent ? selectedEvent.id : undefined,
          status: 'pending',
          priority: 'medium',
          dueDate,
        });
        
        console.log('Task created successfully with ID:', taskId);
        console.log('Now assigning task to team:', selectedTeam!.id);
        
        // Now assign the task to the team
        try {
          await DatabaseService.assignTaskToTeam(taskId, selectedTeam!.id);
          console.log('Task successfully assigned to team');
        } catch (teamError) {
          console.error('Team assignment failed:', teamError);
          
          // If team assignment fails due to NOT NULL constraint, try with dummy user ID
          if (teamError instanceof Error && teamError.message.includes('NOT NULL constraint')) {
            console.log('NOT NULL constraint detected, trying with dummy user ID...');
            try {
              // Delete the failed task
              await DatabaseService.deleteTask(taskId);
              
              // Create task with dummy assignedTo value
              const newTaskId = await DatabaseService.createTask({
                title: taskTitle,
                description: taskDesc,
                assignedTo: 0, // Use dummy value for old database schema
                assignedBy: 1, // admin
                createdBy: 1, // admin
                eventId: selectedEvent ? selectedEvent.id : undefined,
                status: 'pending',
                priority: 'medium',
                dueDate,
              });
              
              // Try team assignment again
              await DatabaseService.assignTaskToTeam(newTaskId, selectedTeam!.id);
              console.log('Task successfully assigned to team with workaround');
            } catch (workaroundError) {
              console.error('Workaround also failed:', workaroundError);
              throw new Error(`Failed to assign task to team: ${workaroundError instanceof Error ? workaroundError.message : 'Unknown error'}`);
            }
          } else {
            // If team assignment fails, delete the created task
            try {
              await DatabaseService.deleteTask(taskId);
              console.log('Cleaned up created task after team assignment failure');
            } catch (cleanupError) {
              console.error('Failed to cleanup task after team assignment failure:', cleanupError);
            }
            throw new Error(`Failed to assign task to team: ${teamError instanceof Error ? teamError.message : 'Unknown error'}`);
          }
        }
      }
      
      // Reset form
      setTaskTitle('');
      setTaskDesc('');
      setDueDate('');
      setSelectedVolunteer(null);
      setSelectedTeam(null);
      setSelectedEvent(null);
      setAssignmentType('individual');
      
      await loadData();
      Alert.alert('Success', `Task assigned to ${assignmentType === 'individual' ? 'volunteer' : 'team'}!`);
    } catch (error) {
      console.error('Task assignment error:', error);
      Alert.alert('Error', `Failed to assign task: ${error instanceof Error ? error.message : 'Unknown error'}`);
    } finally {
      setIsAssigning(false);
    }
  };

  const handleUpdateStatus = async (taskId: number, status: Task['status']) => {
    await DatabaseService.updateTaskStatus(taskId, status);
    await loadData();
  };

  const handleDeleteTask = async (taskId: number) => {
    if (!taskId || isNaN(taskId)) {
      console.warn('Invalid task ID passed to handleDeleteTask:', taskId);
      Alert.alert('Error', 'Invalid task ID. Please try again.');
      return;
    }
    
    Alert.alert(
      'Delete Task',
      'Are you sure you want to delete this task?',
      [
        { text: 'Cancel', style: 'cancel' },
        { 
          text: 'Delete', 
          style: 'destructive',
          onPress: async () => {
            try {
              await DatabaseService.deleteTask(taskId);
              await loadData();
              Alert.alert('Success', 'Task deleted successfully!');
            } catch (error) {
              Alert.alert('Error', `Failed to delete task: ${error instanceof Error ? error.message : 'Unknown error'}`);
            }
          }
        }
      ]
    );
  };

  const resetForm = () => {
    setTaskTitle('');
    setTaskDesc('');
    setDueDate('');
    setSelectedVolunteer(null);
    setSelectedTeam(null);
    setSelectedEvent(null);
    setAssignmentType('individual');
  };

  const handleAddTask = async () => {
    if (!newTask.title.trim() || !newTask.description.trim()) {
      Alert.alert('Error', 'Please fill in all required fields');
      return;
    }

    try {
      await DatabaseService.createTask({
        title: newTask.title.trim(),
        description: newTask.description.trim(),
        assignedTo: newTask.assignedTo ? parseInt(newTask.assignedTo) : null,
        assignedBy: user?.id || 1,
        createdBy: user?.id || 1,
        dueDate: newTask.dueDate.toISOString(),
        priority: newTask.priority,
        status: newTask.status
      });

      Alert.alert('Success', 'Task created successfully!');
      setShowAddTaskModal(false);
      resetNewTask();
      await loadData();
    } catch (error) {
      Alert.alert('Error', `Failed to create task: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  };

  const handleEditTask = async () => {
    if (!editingTask || !editingTask.title.trim() || !editingTask.description.trim()) {
      Alert.alert('Error', 'Please fill in all required fields');
      return;
    }

    try {
      await DatabaseService.updateTask(editingTask.id, {
        title: editingTask.title.trim(),
        description: editingTask.description.trim(),
        assignedTo: editingTask.assignedTo ? parseInt(editingTask.assignedTo.toString()) : null,
        dueDate: editingTask.dueDate ? new Date(editingTask.dueDate).toISOString() : undefined,
        priority: editingTask.priority,
        status: editingTask.status
      });

      Alert.alert('Success', 'Task updated successfully!');
      setShowEditTaskModal(false);
      setEditingTask(null);
      await loadData();
    } catch (error) {
      Alert.alert('Error', `Failed to update task: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  };

  const resetNewTask = () => {
    setNewTask({
      title: '',
      description: '',
      assignedTo: '',
      dueDate: new Date(),
      priority: 'medium',
      status: 'pending'
    });
  };

  const openEditModal = (task?: Task) => {
    if (!task || typeof task !== 'object') {
      console.warn('Invalid task object passed to openEditModal:', task);
      Alert.alert('Error', 'Invalid task data. Please try again.');
      return;
    }
    
    setEditingTask({
      ...task,
      dueDate: task.dueDate ? task.dueDate : new Date().toISOString()
    });
    setShowEditTaskModal(true);
  };

  return (
    <View style={styles.container}>
      <Text style={styles.header}>Assign Task</Text>
      <ScrollView>
        {/* Assignment Type Selection */}
        <Text style={styles.label}>Assignment Type:</Text>
        <View style={styles.assignmentTypeContainer}>
          <TouchableOpacity
            style={[
              styles.assignmentTypeButton,
              assignmentType === 'individual' && styles.assignmentTypeButtonSelected
            ]}
            onPress={() => {
              setAssignmentType('individual');
              setSelectedTeam(null);
            }}
          >
            <Text style={[
              styles.assignmentTypeButtonText,
              assignmentType === 'individual' && styles.assignmentTypeButtonTextSelected
            ]}>Individual</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[
              styles.assignmentTypeButton,
              assignmentType === 'team' && styles.assignmentTypeButtonSelected
            ]}
            onPress={() => {
              setAssignmentType('team');
              setSelectedVolunteer(null);
            }}
          >
            <Text style={[
              styles.assignmentTypeButtonText,
              assignmentType === 'team' && styles.assignmentTypeButtonTextSelected
            ]}>Team</Text>
          </TouchableOpacity>
        </View>

        {/* Volunteer Selection (Individual Assignment) */}
        {assignmentType === 'individual' && (
          <>
            <Text style={styles.label}>Select Volunteer:</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 10 }}>
              {volunteers.map(v => (
                <TouchableOpacity
                  key={v.id}
                  style={[styles.volunteerChip, selectedVolunteer?.id === v.id && styles.volunteerChipSelected]}
                  onPress={() => setSelectedVolunteer(v)}
                >
                  <Text style={styles.volunteerChipText}>{v.name}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </>
        )}

        {/* Team Selection (Team Assignment) */}
        {assignmentType === 'team' && (
          <>
            <Text style={styles.label}>Select Team:</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 10 }}>
              {teams.map(team => (
                <TouchableOpacity
                  key={team.id}
                  style={[styles.teamChip, selectedTeam?.id === team.id && styles.teamChipSelected]}
                  onPress={() => setSelectedTeam(team)}
                >
                  <Text style={styles.teamChipText}>{team.name}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </>
        )}

        <Text style={styles.label}>Task Title:</Text>
        <TextInput style={styles.input} value={taskTitle} onChangeText={setTaskTitle} placeholder="Task Title" />
        <Text style={styles.label}>Description:</Text>
        <TextInput style={styles.input} value={taskDesc} onChangeText={setTaskDesc} placeholder="Task Description" multiline />
        <Text style={styles.label}>Related Event (optional):</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 10 }}>
          {events.map(e => (
            <TouchableOpacity
              key={e.id}
              style={[styles.eventChip, selectedEvent?.id === e.id && styles.eventChipSelected]}
              onPress={() => setSelectedEvent(e)}
            >
              <Text style={styles.eventChipText}>{e.title}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
        <Text style={styles.label}>Due Date (YYYY-MM-DD):</Text>
        <TextInput style={styles.input} value={dueDate} onChangeText={setDueDate} placeholder="Due Date" />
        
        <View style={styles.buttonContainer}>
          <TouchableOpacity style={styles.assignButton} onPress={handleAssignTask} disabled={isAssigning}>
            <Text style={styles.assignButtonText}>{isAssigning ? 'Assigning...' : 'Assign Task'}</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.resetButton} onPress={resetForm}>
            <Text style={styles.resetButtonText}>Reset Form</Text>
          </TouchableOpacity>
        </View>
        
        {/* Debug: Test Team Assignment */}
        {assignmentType === 'team' && selectedTeam && (
          <TouchableOpacity 
            style={[styles.testButton, { backgroundColor: '#FF9800', marginTop: 10 }]} 
            onPress={async () => {
              try {
                console.log('Testing team assignment for team:', selectedTeam.id);
                const testTaskId = await DatabaseService.createTask({
                  title: 'TEST TASK',
                  description: 'This is a test task for debugging',
                  assignedTo: null,
                  assignedBy: 1,
                  createdBy: 1,
                  status: 'pending',
                  priority: 'medium'
                });
                console.log('Test task created with ID:', testTaskId);
                
                await DatabaseService.assignTaskToTeam(testTaskId, selectedTeam.id);
                console.log('Test task successfully assigned to team');
                
                // Clean up test task
                await DatabaseService.deleteTask(testTaskId);
                console.log('Test task cleaned up');
                
                Alert.alert('Test Success', 'Team assignment is working correctly!');
              } catch (error) {
                console.error('Test failed:', error);
                Alert.alert('Test Failed', `Team assignment test failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
              }
            }}
          >
            <Text style={styles.testButtonText}>🧪 Test Team Assignment</Text>
          </TouchableOpacity>
        )}

        <Text style={[styles.header, { marginTop: 30 }]}>All Assigned Tasks</Text>
        <ScrollView style={{ flex: 1, padding: 16 }}>
          <TouchableOpacity 
            style={[styles.actionButton, { backgroundColor: '#4CAF50', marginBottom: 20, alignSelf: 'flex-start' }]}
            onPress={() => setShowAddTaskModal(true)}
          >
            <Text style={styles.actionButtonText}>➕ Add New Task</Text>
          </TouchableOpacity>

          {tasks.length === 0 ? (
            <Text style={styles.noDataText}>No tasks available.</Text>
          ) : (
            tasks.map(task => {
              // Safety check to ensure task object is valid
              if (!task || typeof task !== 'object') {
                console.warn('Invalid task object:', task);
                return null;
              }
              
              return (
                <View key={task.id} style={styles.taskCard}>
                  <View style={styles.taskHeader}>
                    <Text style={styles.taskTitle}>{task.title || 'Untitled Task'}</Text>
                    <View style={[styles.priorityBadge, {
                      backgroundColor: (task.priority || 'medium') === 'high' ? '#FFEBEE' : 
                                    (task.priority || 'medium') === 'medium' ? '#FFF3E0' : '#E8F5E8'
                    }]}>
                      <Text style={{
                        color: (task.priority || 'medium') === 'high' ? '#D32F2F' : 
                               (task.priority || 'medium') === 'medium' ? '#F57C00' : '#388E3C',
                        fontSize: 12,
                        fontWeight: '600'
                      }}>
                        {(task.priority || 'medium').toUpperCase()}
                      </Text>
                    </View>
                  </View>
                  
                  <Text style={styles.taskDescription}>{task.description || 'No description'}</Text>
                  
                  <View style={styles.taskDetails}>
                    <Text style={styles.taskDetail}>📅 Due: {task.dueDate ? new Date(task.dueDate).toLocaleDateString() : 'No due date'}</Text>
                    <Text style={styles.taskDetail}>
                      👤 Assigned: {task.assignedTo ? `User ${task.assignedTo}` : (task.teamId ? 'Team Task' : 'Unassigned')}
                    </Text>
                    {task.teamId && (
                      <Text style={[styles.taskDetail, { color: '#FF9800', fontWeight: '600' }]}>
                        👥 Team ID: {task.teamId}
                      </Text>
                    )}
                    <Text style={styles.taskDetail}>📊 Status: {(task.status || 'pending').replace('_', ' ')}</Text>
                  </View>
                  
                  <View style={styles.taskActions}>
                    <TouchableOpacity 
                      style={[styles.actionButton, { backgroundColor: '#2196F3', flex: 1, marginRight: 8 }]}
                      onPress={() => openEditModal(task)}
                    >
                      <Text style={styles.actionButtonText}>✏️ Edit</Text>
                    </TouchableOpacity>
                    <TouchableOpacity 
                      style={[styles.actionButton, { backgroundColor: '#F44336', flex: 1 }]}
                      onPress={() => handleDeleteTask(task.id)}
                    >
                      <Text style={styles.actionButtonText}>🗑️ Delete</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              );
            }).filter(Boolean) // Remove any null entries
          )}
        </ScrollView>
      </ScrollView>
      <TouchableOpacity style={styles.backButton} onPress={onBack}>
        <Text style={styles.backButtonText}>Back</Text>
      </TouchableOpacity>

      {/* Add Task Modal */}
      <Modal visible={showAddTaskModal} animationType="slide" onRequestClose={() => setShowAddTaskModal(false)}>
        <View style={{ flex: 1, backgroundColor: '#fff', padding: 20 }}>
          <Text style={{ fontSize: 24, fontWeight: 'bold', marginBottom: 20 }}>Add New Task</Text>
          
          <TextInput
            style={styles.modalInput}
            placeholder="Task Title *"
            value={newTask.title}
            onChangeText={(text) => setNewTask({ ...newTask, title: text })}
          />
          
          <TextInput
            style={[styles.modalInput, { height: 100, textAlignVertical: 'top' }]}
            placeholder="Task Description *"
            value={newTask.description}
            onChangeText={(text) => setNewTask({ ...newTask, description: text })}
            multiline
            numberOfLines={4}
          />
          
          <TextInput
            style={styles.modalInput}
            placeholder="Assigned To (optional)"
            value={newTask.assignedTo}
            onChangeText={(text) => setNewTask({ ...newTask, assignedTo: text })}
          />
          
          <View style={styles.pickerContainer}>
            <Text style={styles.pickerLabel}>Priority:</Text>
            <Picker
              selectedValue={newTask.priority}
              style={styles.picker}
                                onValueChange={(value: 'low' | 'medium' | 'high') => setNewTask({ ...newTask, priority: value })}
            >
              <Picker.Item label="Low" value="low" />
              <Picker.Item label="Medium" value="medium" />
              <Picker.Item label="High" value="high" />
            </Picker>
          </View>
          
          <View style={styles.pickerContainer}>
            <Text style={styles.pickerLabel}>Status:</Text>
            <Picker
              selectedValue={newTask.status}
              style={styles.picker}
              onValueChange={(value) => setNewTask({ ...newTask, status: value })}
            >
              <Picker.Item label="Pending" value="pending" />
              <Picker.Item label="In Progress" value="in_progress" />
              <Picker.Item label="Completed" value="completed" />
              <Picker.Item label="Cancelled" value="cancelled" />
            </Picker>
          </View>
          
          <View style={styles.pickerContainer}>
            <Text style={styles.pickerLabel}>Due Date:</Text>
            <TouchableOpacity 
              style={styles.datePickerButton}
              onPress={() => {
                DateTimePickerAndroid.open({
                  value: newTask.dueDate,
                  onChange: (event, date) => {
                    if (date) setNewTask({ ...newTask, dueDate: date });
                  },
                  mode: 'date',
                  is24Hour: true,
                });
              }}
            >
              <Text style={styles.datePickerButtonText}>
                {newTask.dueDate.toLocaleDateString()}
              </Text>
            </TouchableOpacity>
          </View>
          
          <View style={styles.modalActions}>
            <TouchableOpacity style={[styles.modalButton, { backgroundColor: '#4CAF50' }]} onPress={handleAddTask}>
              <Text style={styles.modalButtonText}>Create Task</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[styles.modalButton, { backgroundColor: '#F44336' }]} onPress={() => {
              setShowAddTaskModal(false);
              resetNewTask();
            }}>
              <Text style={styles.modalButtonText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Edit Task Modal */}
      <Modal visible={showEditTaskModal} animationType="slide" onRequestClose={() => setShowEditTaskModal(false)}>
        <View style={{ flex: 1, backgroundColor: '#fff', padding: 20 }}>
          <Text style={{ fontSize: 24, fontWeight: 'bold', marginBottom: 20 }}>Edit Task</Text>
          
          {editingTask && (
            <>
              <TextInput
                style={styles.modalInput}
                placeholder="Task Title *"
                value={editingTask.title}
                onChangeText={(text) => setEditingTask({ ...editingTask, title: text })}
              />
              
              <TextInput
                style={[styles.modalInput, { height: 100, textAlignVertical: 'top' }]}
                placeholder="Task Description *"
                value={editingTask.description}
                onChangeText={(text) => setEditingTask({ ...editingTask, description: text })}
                multiline
                numberOfLines={4}
              />
              
              <TextInput
                style={styles.modalInput}
                placeholder="Assigned To (optional)"
                value={editingTask.assignedTo ? editingTask.assignedTo.toString() : ''}
                onChangeText={(text) => setEditingTask({ ...editingTask, assignedTo: text ? parseInt(text) : null })}
              />
              
              <View style={styles.pickerContainer}>
                <Text style={styles.pickerLabel}>Priority:</Text>
                <Picker
                  selectedValue={editingTask.priority}
                  style={styles.picker}
                  onValueChange={(value) => setEditingTask({ ...editingTask, priority: value })}
                >
                  <Picker.Item label="Low" value="low" />
                  <Picker.Item label="Medium" value="medium" />
                  <Picker.Item label="High" value="high" />
                </Picker>
              </View>
              
              <View style={styles.pickerContainer}>
                <Text style={styles.pickerLabel}>Status:</Text>
                <Picker
                  selectedValue={editingTask.status}
                  style={styles.picker}
                  onValueChange={(value) => setEditingTask({ ...editingTask, status: value })}
                >
                  <Picker.Item label="Pending" value="pending" />
                  <Picker.Item label="In Progress" value="in_progress" />
                  <Picker.Item label="Completed" value="completed" />
                  <Picker.Item label="Cancelled" value="cancelled" />
                </Picker>
              </View>
              
              <View style={styles.pickerContainer}>
                <Text style={styles.pickerLabel}>Due Date:</Text>
                <TouchableOpacity 
                  style={styles.datePickerButton}
                  onPress={() => {
                    DateTimePickerAndroid.open({
                      value: editingTask.dueDate ? new Date(editingTask.dueDate) : new Date(),
                      onChange: (event, date) => {
                        if (date) setEditingTask({ ...editingTask, dueDate: date.toISOString() });
                      },
                      mode: 'date',
                      is24Hour: true,
                    });
                  }}
                >
                  <Text style={styles.datePickerButtonText}>
                    {editingTask.dueDate ? new Date(editingTask.dueDate).toLocaleDateString() : 'Select Date'}
                  </Text>
                </TouchableOpacity>
              </View>
              
              <View style={styles.modalActions}>
                <TouchableOpacity style={[styles.modalButton, { backgroundColor: '#2196F3' }]} onPress={handleEditTask}>
                  <Text style={styles.modalButtonText}>Update Task</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[styles.modalButton, { backgroundColor: '#F44336' }]} onPress={() => {
                  setShowEditTaskModal(false);
                  setEditingTask(null);
                }}>
                  <Text style={styles.modalButtonText}>Cancel</Text>
                </TouchableOpacity>
              </View>
            </>
          )}
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff', padding: 20 },
  header: { fontSize: 20, fontWeight: 'bold', marginBottom: 16, color: '#1e3c72', textAlign: 'center' },
  label: { fontSize: 14, fontWeight: '600', color: '#333', marginTop: 10 },
  input: { backgroundColor: '#f5f5f5', borderRadius: 8, padding: 10, fontSize: 16, marginBottom: 10 },
  
  // Assignment Type Selection
  assignmentTypeContainer: { 
    flexDirection: 'row', 
    marginBottom: 15,
    gap: 10
  },
  assignmentTypeButton: { 
    flex: 1, 
    backgroundColor: '#e0e0e0', 
    borderRadius: 8, 
    padding: 12, 
    alignItems: 'center' 
  },
  assignmentTypeButtonSelected: { 
    backgroundColor: '#1e3c72' 
  },
  assignmentTypeButtonText: { 
    color: '#333', 
    fontWeight: 'bold',
    fontSize: 14
  },
  assignmentTypeButtonTextSelected: { 
    color: '#fff' 
  },
  
  // Volunteer Selection
  volunteerChip: { backgroundColor: '#e0e0e0', borderRadius: 16, paddingHorizontal: 14, paddingVertical: 8, marginRight: 8 },
  volunteerChipSelected: { backgroundColor: '#2196F3' },
  volunteerChipText: { color: '#333', fontWeight: 'bold' },
  
  // Team Selection
  teamChip: { backgroundColor: '#e0e0e0', borderRadius: 16, paddingHorizontal: 14, paddingVertical: 8, marginRight: 8 },
  teamChipSelected: { backgroundColor: '#4CAF50' },
  teamChipText: { color: '#333', fontWeight: 'bold' },
  
  // Event Selection
  eventChip: { backgroundColor: '#e0e0e0', borderRadius: 16, paddingHorizontal: 14, paddingVertical: 8, marginRight: 8 },
  eventChipSelected: { backgroundColor: '#4CAF50' },
  eventChipText: { color: '#333', fontWeight: 'bold' },
  
  // Buttons
  buttonContainer: { 
    flexDirection: 'row', 
    gap: 10, 
    marginTop: 15 
  },
  assignButton: { 
    flex: 2,
    backgroundColor: '#1e3c72', 
    borderRadius: 8, 
    padding: 14 
  },
  assignButtonText: { 
    color: '#fff', 
    fontWeight: 'bold', 
    textAlign: 'center', 
    fontSize: 16 
  },
  resetButton: { 
    flex: 1,
    backgroundColor: '#607D8B', 
    borderRadius: 8, 
    padding: 14 
  },
  resetButtonText: { 
    color: '#fff', 
    fontWeight: 'bold', 
    textAlign: 'center', 
    fontSize: 16 
  },
  
  // Task Display
  taskCard: { backgroundColor: '#f5f5f5', borderRadius: 10, padding: 14, marginBottom: 14 },
  taskHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8
  },
  taskTitle: { fontSize: 16, fontWeight: 'bold', color: '#333' },
  priorityBadge: {
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 12
  },
  taskDescription: { fontSize: 14, color: '#666', marginBottom: 4 },
  taskDetails: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
    fontSize: 12,
    color: '#888'
  },
  taskDetail: {
    flex: 1,
    marginRight: 10
  },
  taskActions: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginTop: 10
  },
  actionButton: {
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: 8,
    alignItems: 'center'
  },
  actionButtonText: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 14
  },
  statusButton: { backgroundColor: '#e0e0e0', borderRadius: 6, paddingVertical: 6, paddingHorizontal: 10, marginRight: 6 },
  statusButtonSelected: { backgroundColor: '#2196F3' },
  statusButtonText: { color: '#fff', fontWeight: 'bold' },
  deleteButton: { backgroundColor: '#F44336', borderRadius: 6, paddingVertical: 6, paddingHorizontal: 10, marginLeft: 8 },
  deleteButtonText: { color: '#fff', fontWeight: 'bold' },
  backButton: { backgroundColor: '#607D8B', borderRadius: 8, padding: 12, marginTop: 18 },
  backButtonText: { color: '#fff', fontWeight: 'bold', textAlign: 'center', fontSize: 16 },
  noDataText: {
    fontSize: 16,
    color: '#888',
    textAlign: 'center',
    marginTop: 20
  },
  modalInput: {
    backgroundColor: '#f5f5f5',
    borderRadius: 8,
    padding: 10,
    fontSize: 16,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#ccc'
  },
  modalActions: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginTop: 20
  },
  modalButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
    marginHorizontal: 5
  },
  modalButtonText: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 16
  },
  pickerContainer: {
    marginBottom: 10
  },
  pickerLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
    marginBottom: 5
  },
  picker: {
    backgroundColor: '#f5f5f5',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#ccc'
  },
  datePickerButton: {
    backgroundColor: '#f5f5f5',
    borderRadius: 8,
    padding: 10,
    borderWidth: 1,
    borderColor: '#ccc'
  },
  datePickerButtonText: {
    fontSize: 16,
    color: '#333'
  },
  testButton: {
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 10,
    marginBottom: 10
  },
  testButtonText: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 16
  }
});

export default AdminTaskManagement; 