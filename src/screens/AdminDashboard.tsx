import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  RefreshControl,
  Modal,
  TextInput,
} from 'react-native';
import { useAuth } from '../contexts/AuthContext';
import DatabaseService, { User, Feedback, Achievement, Team, Task, Notification } from '../services/DatabaseService';
import AdminUserManagement from './AdminUserManagement';
import AdminEventManagement from './AdminEventManagement';
import AdminAttendanceManagement from './AdminAttendanceManagement';
import AdminTeamManagement from './AdminTeamManagement';
import AdminNSSContactManagement from './AdminNSSContactManagement';

interface DashboardStats {
  totalVolunteers: number;
  pendingApprovals: number;
  totalEvents: number;
  totalFeedback: number;
  totalTasks: number;
  totalNotifications: number;
}

const AdminDashboard: React.FC = () => {
  const { user, logout, clearAllData } = useAuth();
  const [stats, setStats] = useState<DashboardStats>({
    totalVolunteers: 0,
    pendingApprovals: 0,
    totalEvents: 0,
    totalFeedback: 0,
    totalTasks: 0,
    totalNotifications: 0,
  });
  const [refreshing, setRefreshing] = useState(false);
  const [currentScreen, setCurrentScreen] = useState<'dashboard' | 'users' | 'events' | 'reports' | 'attendance' | 'notifications' | 'feedback' | 'achievements' | 'teams' | 'tasks' | 'nssContacts'>('dashboard');
  const [showApproveModal, setShowApproveModal] = useState(false);
  const [pendingVolunteers, setPendingVolunteers] = useState<User[]>([]);
  const [showNotificationModal, setShowNotificationModal] = useState(false);
  const [notificationText, setNotificationText] = useState('');
  const [notificationTitle, setNotificationTitle] = useState('');
  const [allNotifications, setAllNotifications] = useState<Array<Notification & { sentByName: string; sentToName?: string }>>([]);
  const [editingNotification, setEditingNotification] = useState<Notification | null>(null);
  const [notificationType, setNotificationType] = useState<'announcement' | 'event' | 'reminder'>('announcement');
  const [notificationRecipient, setNotificationRecipient] = useState<number | null>(null);
  const [allTasks, setAllTasks] = useState<Array<Task & { assignedByName: string; assignedToName?: string; teamName?: string; eventTitle?: string; createdByName: string }>>([]);
  const [showTaskModal, setShowTaskModal] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [taskForm, setTaskForm] = useState({
    title: '',
    description: '',
    assignedTo: 0,
    eventId: 0,
    status: 'pending' as Task['status'],
    priority: 'medium' as Task['priority'],
    dueDate: '',
    teamId: 0
  });
  const [feedback, setFeedback] = useState<Feedback[]>([]);
  const [achievements, setAchievements] = useState<Array<Achievement & { userName: string; userEmail: string }>>([]);
  const [teams, setTeams] = useState<Team[]>([]);
  const [teamMembers, setTeamMembers] = useState<Record<number, Array<any>>>({});
  const [showCreateTeamModal, setShowCreateTeamModal] = useState(false);
  const [newTeamName, setNewTeamName] = useState('');
  const [newTeamDescription, setNewTeamDescription] = useState('');
  const [availableVolunteers, setAvailableVolunteers] = useState<User[]>([]);
  const [selectedTeamMembers, setSelectedTeamMembers] = useState<number[]>([]);
  const [editingTeam, setEditingTeam] = useState<Team | null>(null);

  const loadDashboardData = useCallback(async () => {
    try {
      const volunteers = await DatabaseService.getUsersByRole('volunteer');
      const leaders = await DatabaseService.getUsersByRole('leader');
      const events = await DatabaseService.getEvents();
      const feedbackData = await DatabaseService.getFeedback();
      setFeedback(feedbackData);

      const achievementsData = await DatabaseService.getAllAchievementsWithUserDetails();
      setAchievements(achievementsData);

      const teamsData = await DatabaseService.getTeams();
      setTeams(teamsData);
      
      // Load all notifications
      const notificationsData = await DatabaseService.getAllNotifications();
      setAllNotifications(notificationsData);
      
      // Load all tasks
      const tasksData = await DatabaseService.getAllTasks();
      setAllTasks(tasksData);
      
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

      const pendingVolunteersList = volunteers.filter(v => !v.isApproved);
      const pendingLeaders = leaders.filter(l => !l.isApproved);

      const dashboardStats = {
        totalVolunteers: volunteers.length,
        pendingApprovals: pendingVolunteersList.length + pendingLeaders.length,
        totalEvents: events.length,
        totalFeedback: feedbackData.length,
        totalTasks: tasksData.length, // Update totalTasks
        totalNotifications: notificationsData.length,
      };
      setStats(dashboardStats);
    } catch (error) {
      console.error('Error loading dashboard data:', error);
    }
  }, []);

  useEffect(() => {
    loadDashboardData();
  }, [loadDashboardData]);

  const loadPendingVolunteers = async () => {
    const volunteers = await DatabaseService.getUsersByRole('volunteer');
    setPendingVolunteers(volunteers.filter(v => !v.isApproved));
  };

  const handleApproveVolunteer = async (userId: number) => {
    await DatabaseService.updateUserApproval(userId, true);
    await loadPendingVolunteers();
    await loadDashboardData();
  };

  const handleSendNotification = async () => {
    if (!notificationTitle.trim() || !notificationText.trim()) {
      Alert.alert('Error', 'Please provide both title and message');
      return;
    }
    
    if (!user || !user.id) {
      Alert.alert('Error', 'User not authenticated. Please log in again.');
      return;
    }
    
    try {
      await DatabaseService.createNotification({
        title: notificationTitle.trim(),
        message: notificationText.trim(),
        type: notificationType,
        sentBy: user.id,
        sentTo: notificationRecipient, // Use selected recipient or null for broadcast
        isRead: false
      });
      
      Alert.alert('Success', 'Notification sent successfully!');
      setShowNotificationModal(false);
      setNotificationTitle('');
      setNotificationText('');
      setEditingNotification(null); // Reset editing state
      setNotificationType('announcement'); // Reset type
      setNotificationRecipient(null); // Reset recipient
      await loadDashboardData(); // Refresh to show new notification
    } catch (error) {
      Alert.alert('Error', `Failed to send notification: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  };

  const handleUpdateNotification = async () => {
    if (!notificationTitle.trim() || !notificationText.trim()) {
      Alert.alert('Error', 'Please provide both title and message');
      return;
    }

    if (!editingNotification) return;

    try {
      await DatabaseService.updateNotification(editingNotification.id, {
        title: notificationTitle.trim(),
        message: notificationText.trim(),
        type: notificationType,
        sentTo: notificationRecipient,
        isRead: false
      });
      
      Alert.alert('Success', 'Notification updated successfully!');
      setShowNotificationModal(false);
      setNotificationTitle('');
      setNotificationText('');
      setEditingNotification(null); // Reset editing state
      setNotificationType('announcement'); // Reset type
      setNotificationRecipient(null); // Reset recipient
      await loadDashboardData(); // Refresh to show new notification
    } catch (error) {
      Alert.alert('Error', `Failed to update notification: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  };

  const handleCreateTask = async () => {
    if (!taskForm.title.trim() || !taskForm.description.trim()) {
      Alert.alert('Error', 'Please fill in all required fields');
      return;
    }

    if (!user || !user.id) {
      Alert.alert('Error', 'User not authenticated. Please log in again.');
      return;
    }

    try {
      await DatabaseService.createTask({
        title: taskForm.title.trim(),
        description: taskForm.description.trim(),
        assignedTo: taskForm.assignedTo || null,
        assignedBy: user.id,
        createdBy: user.id,
        eventId: taskForm.eventId || undefined,
        status: taskForm.status,
        priority: taskForm.priority,
        dueDate: taskForm.dueDate || undefined,
        teamId: taskForm.teamId || undefined
      });
      
      Alert.alert('Success', 'Task created successfully!');
      setShowTaskModal(false);
      resetTaskForm();
      await loadDashboardData();
    } catch (error) {
      Alert.alert('Error', `Failed to create task: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  };

  const handleUpdateTask = async () => {
    if (!editingTask || !taskForm.title.trim() || !taskForm.description.trim()) {
      Alert.alert('Error', 'Please fill in all required fields');
      return;
    }

    if (!user || !user.id) {
      Alert.alert('Error', 'User not authenticated. Please log in again.');
      return;
    }

    try {
      await DatabaseService.updateTask(editingTask.id, {
        title: taskForm.title.trim(),
        description: taskForm.description.trim(),
        assignedTo: taskForm.assignedTo || null,
        eventId: taskForm.eventId || undefined,
        status: taskForm.status,
        priority: taskForm.priority,
        dueDate: taskForm.dueDate || undefined,
        teamId: taskForm.teamId || undefined
      });
      
      Alert.alert('Success', 'Task updated successfully!');
      setShowTaskModal(false);
      setEditingTask(null);
      resetTaskForm();
      await loadDashboardData();
    } catch (error) {
      Alert.alert('Error', `Failed to update task: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  };

  const handleDeleteTask = async (taskId: number) => {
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
              await loadDashboardData();
              Alert.alert('Success', 'Task deleted successfully!');
            } catch (error) {
              Alert.alert('Error', `Failed to delete task: ${error instanceof Error ? error.message : 'Unknown error'}`);
            }
          }
        }
      ]
    );
  };

  const resetTaskForm = () => {
    setTaskForm({
      title: '',
      description: '',
      assignedTo: 0,
      eventId: 0,
      status: 'pending',
      priority: 'medium',
      dueDate: '',
      teamId: 0
    });
  };

  const openTaskModal = (task?: Task) => {
    if (task) {
      setEditingTask(task);
      setTaskForm({
        title: task.title,
        description: task.description,
        assignedTo: task.assignedTo || 0,
        eventId: task.eventId || 0,
        status: task.status,
        priority: task.priority || 'medium',
        dueDate: task.dueDate || '',
        teamId: task.teamId || 0
      });
    } else {
      setEditingTask(null);
      resetTaskForm();
    }
    setShowTaskModal(true);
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
      
      // Refresh dashboard data to update available volunteers list
      await loadDashboardData();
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
      
      // Refresh dashboard data to update available volunteers list
      await loadDashboardData();
    } catch (error) {
      Alert.alert('Error', `Failed to update team: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  };

  const resetTeamForm = () => {
    setNewTeamName('');
    setNewTeamDescription('');
    setSelectedTeamMembers([]);
    setEditingTeam(null);
  };

  const refreshAvailableVolunteers = async () => {
    try {
      const volunteers = await DatabaseService.getUsersByRole('volunteer');
      const approvedVolunteers = volunteers.filter(v => v.isApproved);
      
      // Get all volunteers who are already in teams
      const volunteersInTeams = new Set<number>();
      Object.values(teamMembers).forEach(members => {
        members.forEach(member => {
          volunteersInTeams.add(member.userId);
        });
      });
      
      // Filter out volunteers who are already in teams
      const availableVolunteers = approvedVolunteers.filter(v => !volunteersInTeams.has(v.id));
      setAvailableVolunteers(availableVolunteers);
    } catch (error) {
      console.error('Error refreshing available volunteers:', error);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadDashboardData();
    setRefreshing(false);
  };

  const handleLogout = () => {
    Alert.alert(
      'Logout',
      'Are you sure you want to logout?',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Logout', onPress: logout, style: 'destructive' },
      ]
    );
  };

  const handleClearAllData = () => {
    Alert.alert(
      'Clear All Data',
      'This will permanently delete all data including users, events, attendance records, and feedback. This action cannot be undone. Are you sure?',
      [
        { text: 'Cancel', style: 'cancel' },
        { 
          text: 'Clear All Data', 
          onPress: async () => {
            try {
              await clearAllData();
              Alert.alert('Success', 'All data has been cleared successfully. You will be logged out and returned to the login screen.');
            } catch (error) {
              Alert.alert('Error', 'Failed to clear data. Please try again.');
            }
          }, 
          style: 'destructive' 
        },
      ]
    );
  };

  const StatCard = ({ title, value, color, icon }: { title: string; value: number; color: string; icon: string }) => (
    <View style={[styles.statCard, { borderLeftColor: color }]}>
      <Text style={styles.statIcon}>{icon}</Text>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statTitle}>{title}</Text>
    </View>
  );

  const QuickActionButton = ({ title, onPress, color }: { title: string; onPress: () => void; color: string }) => (
    <TouchableOpacity style={[styles.actionButton, { backgroundColor: color }]} onPress={onPress}>
      <Text style={styles.actionButtonText}>{title}</Text>
    </TouchableOpacity>
  );

  const renderDashboard = () => (
    <>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerContent}>
          <View>
            <Text style={styles.welcomeText}>Welcome back,</Text>
            <Text style={styles.userName}>{user?.name}</Text>
            <Text style={styles.userRole}>Administrator</Text>
          </View>
          <TouchableOpacity style={styles.logoutButton} onPress={handleLogout}>
            <Text style={styles.logoutButtonText}>Logout</Text>
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView
        style={styles.content}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      >
        {/* Stats Section */}
        <View style={styles.statsSection}>
          <Text style={styles.sectionTitle}>Dashboard Overview</Text>
          <View style={styles.statsGrid}>
            <StatCard
              title="Total Volunteers"
              value={stats.totalVolunteers}
              color="#4CAF50"
              icon="👥"
            />
            <StatCard
              title="Pending Approvals"
              value={stats.pendingApprovals}
              color="#FF9800"
              icon="⏳"
            />
            <StatCard
              title="Total Events"
              value={stats.totalEvents}
              color="#2196F3"
              icon="📅"
            />
            <StatCard
              title="Feedback"
              value={stats.totalFeedback}
              color="#9C27B0"
              icon="💬"
            />
            <StatCard
              title="Total Tasks"
              value={stats.totalTasks}
              color="#FFC107"
              icon="📝"
            />
            <StatCard
              title="Total Notifications"
              value={stats.totalNotifications}
              color="#E91E63"
              icon="🔔"
            />
          </View>
        </View>

        {/* Quick Actions */}
        <View style={styles.actionsSection}>
          <Text style={styles.sectionTitle}>Quick Actions</Text>
          <View style={styles.actionsGrid}>
            <QuickActionButton
              title="Manage Users"
              onPress={() => setCurrentScreen('users')}
              color="#4CAF50"
            />
            <QuickActionButton
              title="Manage Events"
              onPress={() => setCurrentScreen('events')}
              color="#2196F3"
            />
            <QuickActionButton
              title="Approve Requests"
              onPress={() => { setShowApproveModal(true); loadPendingVolunteers(); }}
              color="#FF9800"
            />
            <QuickActionButton
              title="View Reports"
              onPress={() => setCurrentScreen('reports')}
              color="#9C27B0"
            />
            <QuickActionButton
              title="Send Notifications"
              onPress={() => setShowNotificationModal(true)}
              color="#F44336"
            />
            <QuickActionButton
              title="Manage Notifications"
              onPress={() => setCurrentScreen('notifications')}
              color="#FF5722"
            />
            <QuickActionButton
              title="Manage Attendance"
              onPress={() => setCurrentScreen('attendance')}
              color="#607D8B"
            />
            <QuickActionButton
              title="Manage Teams"
              onPress={() => setCurrentScreen('teams')}
              color="#00BCD4"
            />
            <QuickActionButton
              title="Manage Tasks"
              onPress={() => setCurrentScreen('tasks')}
              color="#795548"
            />
            <QuickActionButton
              title="NSS Contacts"
              onPress={() => setCurrentScreen('nssContacts')}
              color="#9C27B0"
            />
            <QuickActionButton
              title="Manage Feedback"
              onPress={() => setCurrentScreen('feedback')}
              color="#FF9800"
            />
            <QuickActionButton
              title="Manage Achievements"
              onPress={() => setCurrentScreen('achievements')}
              color="#9C27B0"
            />
            <QuickActionButton
              title="Clear All Data"
              onPress={handleClearAllData}
              color="#F44336"
            />
          </View>
        </View>

        {/* Recent Activity */}
        <View style={styles.activitySection}>
          <Text style={styles.sectionTitle}>Recent Activity</Text>
          <View style={styles.activityCard}>
            <Text style={styles.activityText}>📊 Dashboard loaded successfully</Text>
            <Text style={styles.activityTime}>Just now</Text>
          </View>
          <View style={styles.activityCard}>
            <Text style={styles.activityText}>🔐 User authentication completed</Text>
            <Text style={styles.activityTime}>2 minutes ago</Text>
          </View>
          <View style={styles.activityCard}>
            <Text style={styles.activityText}>📱 App initialized</Text>
            <Text style={styles.activityTime}>5 minutes ago</Text>
          </View>
        </View>

        {/* Developer Organization Details */}
        <View style={styles.developerSection}>
          <View style={styles.developerCard}>
            <View style={styles.developerHeader}>
              <Text style={styles.developerTitle}>🚀 Developed by</Text>
            </View>
            <View style={styles.developerContent}>
              <Text style={styles.companyName}>Macky's Tech</Text>
              <Text style={styles.companyWebsite}>www.mackystech.vercel.app</Text>
              <Text style={styles.founderName}>Founder: Er. Pankaj Kumar</Text>
              <Text style={styles.developerDescription}>
                Empowering organizations with innovative digital solutions
              </Text>
            </View>
          </View>
        </View>
      </ScrollView>
    </>
  );

  const renderScreen = () => {
    switch (currentScreen) {
      case 'users':
        return <AdminUserManagement onBack={() => setCurrentScreen('dashboard')} />;
      case 'events':
        return <AdminEventManagement onBack={() => setCurrentScreen('dashboard')} />;
      case 'reports':
        return (
          <View style={{ flex: 1, backgroundColor: '#fff', padding: 20 }}>
            <Text style={{ fontSize: 20, fontWeight: 'bold', marginBottom: 20 }}>Reports & Analytics</Text>
            <Text>Reports and analytics will be implemented here.</Text>
            <TouchableOpacity style={{ marginTop: 20, backgroundColor: '#2196F3', padding: 12, borderRadius: 8 }} onPress={() => setCurrentScreen('dashboard')}>
              <Text style={{ color: '#fff', textAlign: 'center', fontWeight: 'bold' }}>Back to Dashboard</Text>
            </TouchableOpacity>
          </View>
        );
      case 'attendance':
        return <AdminAttendanceManagement onBack={() => setCurrentScreen('dashboard')} />;
      case 'tasks':
        return (
          <View style={{ flex: 1, backgroundColor: '#fff' }}>
            <View style={styles.header}> 
              <View style={styles.headerContent}>
                <Text style={[styles.userName, { fontSize: 20 }]}>Task Management</Text>
                <TouchableOpacity style={styles.logoutButton} onPress={() => setCurrentScreen('dashboard')}>
                  <Text style={styles.logoutButtonText}>Back</Text>
                </TouchableOpacity>
              </View>
            </View>
            <ScrollView style={{ padding: 16 }}>
              <TouchableOpacity 
                style={[styles.actionButton, { backgroundColor: '#4CAF50', marginBottom: 20, alignSelf: 'flex-start' }]}
                onPress={() => openTaskModal()}
              >
                <Text style={styles.actionButtonText}>➕ Create New Task</Text>
              </TouchableOpacity>
              
              {allTasks.length === 0 ? (
                <Text style={styles.noDataText}>No tasks created yet.</Text>
              ) : (
                allTasks.map(task => (
                  <View key={task.id} style={styles.taskCard}>
                    <View style={styles.taskHeader}>
                      <Text style={styles.taskTitle}>{task.title || 'Untitled Task'}</Text>
                      <View style={[styles.taskStatus, {
                        backgroundColor: (task.status || 'pending') === 'pending' ? '#FFF3E0' : 
                                      (task.status || 'pending') === 'in_progress' ? '#E3F2FD' : 
                                      (task.status || 'pending') === 'completed' ? '#E8F5E8' : '#FFEBEE'
                      }]}>
                        <Text style={{
                          color: (task.status || 'pending') === 'pending' ? '#FF9800' : 
                                 (task.status || 'pending') === 'in_progress' ? '#2196F3' : 
                                 (task.status || 'pending') === 'completed' ? '#4CAF50' : '#F44336',
                          fontSize: 12,
                          fontWeight: '600'
                        }}>
                          {(task.status || 'pending').replace('_', ' ').toUpperCase()}
                        </Text>
                      </View>
                    </View>
                    
                    <View style={styles.taskPriority}>
                      <Text style={{
                        color: (task.priority || 'medium') === 'high' ? '#F44336' : 
                               (task.priority || 'medium') === 'medium' ? '#FF9800' : '#4CAF50',
                        fontSize: 12,
                        fontWeight: '600'
                      }}>
                        Priority: {(task.priority || 'medium').toUpperCase()}
                      </Text>
                    </View>
                    
                    <Text style={styles.taskDescription}>{task.description || 'No description'}</Text>
                    <Text style={styles.taskAssignedBy}>👤 Assigned by: {task.assignedByName || 'Unknown'}</Text>
                    {task.assignedToName && (
                      <Text style={styles.taskAssignedTo}>📧 Assigned to: {task.assignedToName}</Text>
                    )}
                    {task.teamName && (
                      <Text style={styles.taskTeam}>👥 Team: {task.teamName}</Text>
                    )}
                    {task.eventTitle && (
                      <Text style={styles.taskEvent}>📅 Related Event: {task.eventTitle}</Text>
                    )}
                    {task.dueDate && (
                      <Text style={styles.taskDueDate}>⏰ Due: {task.dueDate}</Text>
                    )}
                    <Text style={styles.taskCreated}>📝 Created: {task.createdAt || 'Unknown'}</Text>
                    
                    <View style={styles.taskActions}>
                      <TouchableOpacity 
                        style={[styles.actionButton, { backgroundColor: '#FF9800' }]}
                        onPress={() => openTaskModal(task)}
                      >
                        <Text style={styles.actionButtonText}>✏️ Edit</Text>
                      </TouchableOpacity>
                      <TouchableOpacity 
                        style={[styles.actionButton, { backgroundColor: '#F44336' }]}
                        onPress={() => handleDeleteTask(task.id)}
                      >
                        <Text style={styles.actionButtonText}>🗑️ Delete</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                ))
              )}
            </ScrollView>
          </View>
        );
      case 'feedback':
        return (
          <View style={{ flex: 1, backgroundColor: '#fff' }}>
            <View style={styles.header}> 
              <View style={styles.headerContent}>
                <Text style={[styles.userName, { fontSize: 20 }]}>Feedback Management</Text>
                <TouchableOpacity style={styles.logoutButton} onPress={() => setCurrentScreen('dashboard')}>
                  <Text style={styles.logoutButtonText}>Back</Text>
                </TouchableOpacity>
              </View>
            </View>
            <ScrollView style={{ padding: 16 }}>
              {feedback.length === 0 ? (
                <Text style={styles.noDataText}>No feedback submitted yet.</Text>
              ) : (
                feedback.map(feedbackItem => (
                  <View key={feedbackItem.id} style={styles.feedbackCard}>
                    <View style={styles.feedbackHeader}>
                      <Text style={styles.feedbackSubject}>{feedbackItem.subject || 'No subject'}</Text>
                      <View style={[styles.feedbackStatus, {
                        backgroundColor: (feedbackItem.status || 'pending') === 'pending' ? '#FFF3E0' : 
                                      (feedbackItem.status || 'pending') === 'reviewed' ? '#E3F2FD' : '#E8F5E8'
                      }]}>
                        <Text style={{
                          color: (feedbackItem.status || 'pending') === 'pending' ? '#FF9800' : 
                                 (feedbackItem.status || 'pending') === 'reviewed' ? '#2196F3' : '#4CAF50',
                          fontSize: 12,
                          fontWeight: '600'
                        }}>
                          {(feedbackItem.status || 'pending').toUpperCase()}
                        </Text>
                      </View>
                    </View>
                    <Text style={styles.feedbackUser}>👤 {(feedbackItem.userName || 'Unknown')} ({(feedbackItem.userEmail || 'No email')})</Text>
                    <Text style={styles.feedbackMessage}>{feedbackItem.message || 'No message'}</Text>
                    {feedbackItem.eventTitle && (
                      <Text style={styles.feedbackEvent}>📅 Related Event: {feedbackItem.eventTitle}</Text>
                    )}
                    <Text style={styles.feedbackDate}>📝 Submitted: {feedbackItem.createdAt || 'Unknown'}</Text>
                    <View style={styles.feedbackActions}>
                      {(feedbackItem.status || 'pending') === 'pending' && (
                        <TouchableOpacity 
                          style={[styles.actionButton, { backgroundColor: '#2196F3' }]}
                          onPress={async () => {
                            try {
                              await DatabaseService.updateFeedbackStatus(feedbackItem.id, 'reviewed');
                              await loadDashboardData();
                            } catch (error) {
                              console.error('Error updating feedback:', error);
                            }
                          }}
                        >
                          <Text style={styles.actionButtonText}>Mark Reviewed</Text>
                        </TouchableOpacity>
                      )}
                      {(feedbackItem.status || 'pending') !== 'resolved' && (
                        <TouchableOpacity 
                          style={[styles.actionButton, { backgroundColor: '#4CAF50' }]}
                          onPress={async () => {
                            try {
                              await DatabaseService.updateFeedbackStatus(feedbackItem.id, 'resolved');
                              await loadDashboardData();
                            } catch (error) {
                              console.error('Error updating feedback:', error);
                            }
                          }}
                        >
                          <Text style={styles.actionButtonText}>Mark Resolved</Text>
                        </TouchableOpacity>
                      )}
                      <TouchableOpacity 
                        style={[styles.actionButton, { backgroundColor: '#F44336' }]}
                        onPress={async () => {
                          try {
                            await DatabaseService.deleteFeedback(feedbackItem.id);
                            await loadDashboardData();
                          } catch (error) {
                            console.error('Error deleting feedback:', error);
                          }
                        }}
                      >
                        <Text style={styles.actionButtonText}>Delete</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                ))
              )}
            </ScrollView>
          </View>
        );

      case 'achievements':
        return (
          <View style={{ flex: 1, backgroundColor: '#fff' }}>
            <View style={styles.header}> 
              <View style={styles.headerContent}>
                <Text style={[styles.userName, { fontSize: 20 }]}>Achievements Management</Text>
                <TouchableOpacity style={styles.logoutButton} onPress={() => setCurrentScreen('dashboard')}>
                  <Text style={styles.logoutButtonText}>Back</Text>
                </TouchableOpacity>
              </View>
            </View>
            <ScrollView style={{ padding: 16 }}>
              {achievements.length === 0 ? (
                <Text style={styles.noDataText}>No achievements submitted yet.</Text>
              ) : (
                achievements.map(achievement => (
                  <View key={achievement.id} style={styles.achievementCard}>
                    <View style={styles.achievementHeader}>
                      <Text style={styles.achievementTitle}>{achievement.title || 'Untitled Achievement'}</Text>
                      <View style={[styles.achievementStatus, {
                        backgroundColor: (achievement.verified || false) ? '#E8F5E8' : '#FFF3E0'
                      }]}>
                        <Text style={{
                          color: (achievement.verified || false) ? '#4CAF50' : '#FF9800',
                          fontSize: 12,
                          fontWeight: '600'
                        }}>
                          {(achievement.verified || false) ? '✓ VERIFIED' : '⏳ PENDING'}
                        </Text>
                      </View>
                    </View>
                    <Text style={styles.achievementUser}>👤 {(achievement.userName || 'Unknown')} ({(achievement.userEmail || 'No email')})</Text>
                    <Text style={styles.achievementDesc}>{achievement.description || 'No description'}</Text>
                    <Text style={styles.achievementType}>🏷️ Type: {(achievement.type || 'other').charAt(0).toUpperCase() + (achievement.type || 'other').slice(1)}</Text>
                    <Text style={styles.achievementDate}>📅 Date: {achievement.date || 'No date'}</Text>
                    {achievement.issuer && (
                      <Text style={styles.achievementIssuer}>🏢 Issuer: {achievement.issuer}</Text>
                    )}
                    {achievement.documentUrl && (
                      <Text style={styles.achievementDocument}>📄 Document: {achievement.documentUrl}</Text>
                    )}
                    <Text style={styles.achievementCreated}>📝 Submitted: {achievement.createdAt || 'Unknown'}</Text>
                    <View style={styles.achievementActions}>
                      <TouchableOpacity 
                        style={[styles.actionButton, { 
                          backgroundColor: (achievement.verified || false) ? '#FF9800' : '#4CAF50' 
                        }]} 
                        onPress={async () => {
                          try {
                            await DatabaseService.updateAchievementVerifiedStatus(achievement.id, !(achievement.verified || false));
                            await loadDashboardData();
                          } catch (error) {
                            console.error('Error updating achievement:', error);
                          }
                        }}
                      >
                        <Text style={styles.actionButtonText}>
                          {(achievement.verified || false) ? 'Mark Unverified' : 'Mark Verified'}
                        </Text>
                      </TouchableOpacity>
                      <TouchableOpacity 
                        style={[styles.actionButton, { backgroundColor: '#F44336' }]}
                        onPress={async () => {
                          try {
                            await DatabaseService.deleteAchievement(achievement.id);
                            await loadDashboardData();
                          } catch (error) {
                            console.error('Error deleting achievement:', error);
                          }
                        }}
                      >
                        <Text style={styles.actionButtonText}>Delete</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                ))
              )}
            </ScrollView>
          </View>
        );
      case 'teams':
        return <AdminTeamManagement onBack={() => setCurrentScreen('dashboard')} />;
      case 'nssContacts':
        return <AdminNSSContactManagement onBack={() => setCurrentScreen('dashboard')} />;
      case 'notifications':
        return (
          <View style={{ flex: 1, backgroundColor: '#fff' }}>
            <View style={styles.header}> 
              <View style={styles.headerContent}>
                <Text style={[styles.userName, { fontSize: 20 }]}>Notification Management</Text>
                <TouchableOpacity style={styles.logoutButton} onPress={() => setCurrentScreen('dashboard')}>
                  <Text style={styles.logoutButtonText}>Back</Text>
                </TouchableOpacity>
              </View>
            </View>
            <ScrollView style={{ padding: 16 }}>
              <TouchableOpacity 
                style={[styles.actionButton, { backgroundColor: '#4CAF50', marginBottom: 20, alignSelf: 'flex-start' }]}
                onPress={() => {
                  setEditingNotification(null);
                  setNotificationTitle('');
                  setNotificationText('');
                  setNotificationType('announcement');
                  setNotificationRecipient(null);
                  setShowNotificationModal(true);
                }}
              >
                <Text style={styles.actionButtonText}>➕ Send New Notification</Text>
              </TouchableOpacity>
              
              {allNotifications.length === 0 ? (
                <Text style={styles.noDataText}>No notifications sent yet.</Text>
              ) : (
                allNotifications.map(notification => (
                  <View key={notification.id} style={styles.notificationCard}>
                    <View style={styles.notificationHeader}>
                      <Text style={styles.notificationTitle}>{notification.title || 'Untitled Notification'}</Text>
                      <View style={[styles.notificationType, {
                        backgroundColor: (notification.type || 'announcement') === 'announcement' ? '#E3F2FD' : 
                                      (notification.type || 'announcement') === 'event' ? '#E8F5E8' : '#FFF3E0'
                      }]}>
                        <Text style={{
                          color: (notification.type || 'announcement') === 'announcement' ? '#2196F3' : 
                                 (notification.type || 'announcement') === 'event' ? '#4CAF50' : '#FF9800',
                          fontSize: 12,
                          fontWeight: '600'
                        }}>
                          {(notification.type || 'announcement').toUpperCase()}
                        </Text>
                      </View>
                    </View>
                    <Text style={styles.notificationMessage}>{notification.message || 'No message'}</Text>
                    <Text style={styles.notificationSender}>👤 Sent by: {notification.sentByName || 'Unknown'}</Text>
                    {notification.sentToName && (
                      <Text style={styles.notificationRecipient}>📧 To: {notification.sentToName}</Text>
                    )}
                    {!notification.sentToName && (
                      <Text style={styles.notificationRecipient}>📢 Broadcast to all users</Text>
                    )}
                    <Text style={styles.notificationDate}>📅 Sent: {notification.createdAt || 'Unknown'}</Text>
                    <View style={styles.notificationActions}>
                      <TouchableOpacity 
                        style={[styles.actionButton, { backgroundColor: '#FF9800' }]}
                        onPress={() => {
                          setEditingNotification(notification);
                          setNotificationTitle(notification.title || '');
                          setNotificationText(notification.message || '');
                          setNotificationType(notification.type || 'announcement');
                          setNotificationRecipient(notification.sentTo || null);
                          setShowNotificationModal(true);
                        }}
                      >
                        <Text style={styles.actionButtonText}>✏️ Edit</Text>
                      </TouchableOpacity>
                      <TouchableOpacity 
                        style={[styles.actionButton, { backgroundColor: '#F44336' }]}
                        onPress={async () => {
                          Alert.alert(
                            'Delete Notification',
                            'Are you sure you want to delete this notification?',
                            [
                              { text: 'Cancel', style: 'cancel' },
                              { 
                                text: 'Delete', 
                                style: 'destructive',
                                onPress: async () => {
                                  try {
                                    await DatabaseService.deleteNotification(notification.id);
                                    await loadDashboardData();
                                    Alert.alert('Success', 'Notification deleted successfully!');
                                  } catch (error) {
                                    Alert.alert('Error', `Failed to delete notification: ${error instanceof Error ? error.message : 'Unknown error'}`);
                                  }
                                }
                              }
                            ]
                          );
                        }}
                      >
                        <Text style={styles.actionButtonText}>🗑️ Delete</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                ))
              )}
            </ScrollView>
          </View>
        );
      default:
        return renderDashboard();
    }
  };

  if (!user) {
    return (
      <View style={styles.container}>
        <Text style={styles.errorText}>User not authenticated. Please log in again.</Text>
        <TouchableOpacity style={styles.logoutButton} onPress={handleLogout}>
          <Text style={styles.logoutButtonText}>Go to Login</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {renderScreen()}
      
      {/* Approve Requests Modal */}
      <Modal visible={showApproveModal} animationType="slide" onRequestClose={() => setShowApproveModal(false)}>
        <View style={{ flex: 1, backgroundColor: '#fff', padding: 20 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
            <Text style={{ fontSize: 20, fontWeight: 'bold' }}>Pending Volunteer Approvals</Text>
            <TouchableOpacity 
              style={{ backgroundColor: '#F44336', padding: 8, borderRadius: 6 }}
              onPress={() => setShowApproveModal(false)}
            >
              <Text style={{ color: '#fff', fontWeight: 'bold' }}>✕</Text>
            </TouchableOpacity>
          </View>
          <ScrollView style={{ flex: 1 }}>
            {pendingVolunteers.length === 0 ? (
              <View style={{ alignItems: 'center', justifyContent: 'center', paddingVertical: 40 }}>
                <Text style={{ fontSize: 16, color: '#666' }}>No pending volunteers to approve.</Text>
              </View>
            ) : (
              pendingVolunteers.map(v => (
                <View key={v.id} style={{ 
                  marginBottom: 16, 
                  padding: 16, 
                  backgroundColor: '#f8f9fa', 
                  borderRadius: 12,
                  borderLeftWidth: 4,
                  borderLeftColor: '#FF9800'
                }}>
                  <View style={{ marginBottom: 12 }}>
                    <Text style={{ fontWeight: 'bold', fontSize: 18, color: '#333', marginBottom: 4 }}>{v.name}</Text>
                    <Text style={{ fontSize: 14, color: '#666', marginBottom: 8 }}>{v.email}</Text>
                    <View style={{ flexDirection: 'row', gap: 8, marginBottom: 8 }}>
                      <View style={{ backgroundColor: '#28a745', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6 }}>
                        <Text style={{ color: '#fff', fontSize: 10, fontWeight: 'bold' }}>VOLUNTEER</Text>
                      </View>
                      <View style={{ backgroundColor: '#dc3545', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6 }}>
                        <Text style={{ color: '#fff', fontSize: 10, fontWeight: 'bold' }}>PENDING</Text>
                      </View>
                    </View>
                  </View>
                  
                  <View style={{ marginBottom: 12 }}>
                    <Text style={{ fontSize: 14, color: '#666', marginBottom: 4 }}>📱 {v.phone}</Text>
                    <Text style={{ fontSize: 14, color: '#666', marginBottom: 4 }}>🏫 {v.college}</Text>
                    <Text style={{ fontSize: 14, color: '#666', marginBottom: 4 }}>🏢 {v.nssUnit}</Text>
                    {v.fatherName && <Text style={{ fontSize: 14, color: '#666', marginBottom: 4 }}>👨 {v.fatherName}</Text>}
                    {v.category && <Text style={{ fontSize: 14, color: '#666', marginBottom: 4 }}>📋 {v.category}</Text>}
                    {v.collegeRollNumber && <Text style={{ fontSize: 14, color: '#666', marginBottom: 4 }}>🎓 {v.collegeRollNumber}</Text>}
                    {v.branch && <Text style={{ fontSize: 14, color: '#666', marginBottom: 4 }}>🔬 {v.branch}</Text>}
                    {v.graduationYear && <Text style={{ fontSize: 14, color: '#666', marginBottom: 4 }}>📅 {v.graduationYear}</Text>}
                    {v.dob && <Text style={{ fontSize: 14, color: '#666', marginBottom: 4 }}>🎂 {v.dob}</Text>}
                    {v.doj && <Text style={{ fontSize: 14, color: '#666', marginBottom: 4 }}>📝 {v.doj}</Text>}
                    {v.address && <Text style={{ fontSize: 14, color: '#666', marginBottom: 4 }}>📍 {v.address}</Text>}
                  </View>
                  
                  <TouchableOpacity 
                    style={{ 
                      backgroundColor: '#4CAF50', 
                      padding: 12, 
                      borderRadius: 8,
                      alignItems: 'center'
                    }} 
                    onPress={() => handleApproveVolunteer(v.id)}
                  >
                    <Text style={{ color: '#fff', fontWeight: 'bold', fontSize: 16 }}>✓ Approve Volunteer</Text>
                  </TouchableOpacity>
                </View>
              ))
            )}
          </ScrollView>
        </View>
      </Modal>

      {/* Notification Modal */}
      <Modal visible={showNotificationModal} animationType="slide" onRequestClose={() => setShowNotificationModal(false)}>
        <View style={{ flex: 1, backgroundColor: '#fff', padding: 20 }}>
          <Text style={{ fontSize: 24, fontWeight: 'bold', marginBottom: 20 }}>
            {editingNotification ? 'Edit Notification' : 'Send Notification'}
          </Text>
          
          {/* Notification Type Selection */}
          <View style={{ marginBottom: 20 }}>
            <Text style={{ fontSize: 16, fontWeight: '600', marginBottom: 10, color: '#333' }}>Type:</Text>
            <View style={{ flexDirection: 'row', justifyContent: 'space-around' }}>
              {(['announcement', 'event', 'reminder'] as const).map(type => (
                <TouchableOpacity
                  key={type}
                  style={{
                    paddingHorizontal: 16,
                    paddingVertical: 8,
                    borderRadius: 20,
                    backgroundColor: notificationType === type ? '#2196F3' : '#f0f0f0',
                    borderWidth: 1,
                    borderColor: notificationType === type ? '#2196F3' : '#ddd'
                  }}
                  onPress={() => setNotificationType(type)}
                >
                  <Text style={{
                    color: notificationType === type ? '#fff' : '#333',
                    fontWeight: '600',
                    textTransform: 'capitalize'
                  }}>
                    {type}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
          
          <TextInput
            style={{ borderWidth: 1, borderColor: '#ddd', borderRadius: 8, padding: 12, marginBottom: 20, fontSize: 16 }}
            placeholder="Notification Title *"
            value={notificationTitle}
            onChangeText={setNotificationTitle}
          />
          <TextInput
            style={{ borderWidth: 1, borderColor: '#ddd', borderRadius: 8, padding: 12, marginBottom: 20, fontSize: 16 }}
            placeholder="Type your notification message here..."
            value={notificationText}
            onChangeText={setNotificationText}
            multiline
            numberOfLines={4}
          />
          
          {/* Recipient Selection */}
          <View style={{ marginBottom: 20 }}>
            <Text style={{ fontSize: 16, fontWeight: '600', marginBottom: 10, color: '#333' }}>Recipient:</Text>
            <TouchableOpacity
              style={{
                padding: 12,
                borderWidth: 1,
                borderColor: '#ddd',
                borderRadius: 8,
                backgroundColor: notificationRecipient === null ? '#e3f2fd' : '#f5f5f5'
              }}
              onPress={() => setNotificationRecipient(null)}
            >
              <Text style={{ color: notificationRecipient === null ? '#1976d2' : '#666' }}>
                📢 Broadcast to all users
              </Text>
            </TouchableOpacity>
          </View>
          
          <View style={{ flexDirection: 'row', justifyContent: 'space-around' }}>
            <TouchableOpacity 
              style={{ 
                flex: 1, 
                marginRight: 10, 
                backgroundColor: editingNotification ? '#FF9800' : '#2196F3', 
                padding: 12, 
                borderRadius: 8 
              }} 
              onPress={editingNotification ? handleUpdateNotification : handleSendNotification}
            >
              <Text style={{ color: '#fff', textAlign: 'center', fontWeight: 'bold' }}>
                {editingNotification ? 'Update' : 'Send'}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity 
              style={{ 
                flex: 1, 
                marginLeft: 10, 
                backgroundColor: '#F44336', 
                padding: 12, 
                borderRadius: 8 
              }} 
              onPress={() => {
                setShowNotificationModal(false);
                setNotificationTitle('');
                setNotificationText('');
                setEditingNotification(null);
                setNotificationType('announcement');
                setNotificationRecipient(null);
              }}
            >
              <Text style={{ color: '#fff', textAlign: 'center', fontWeight: 'bold' }}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
      
      {/* Task Modal */}
      <Modal visible={showTaskModal} animationType="slide" onRequestClose={() => setShowTaskModal(false)}>
        <View style={{ flex: 1, backgroundColor: '#fff', padding: 20 }}>
          <Text style={{ fontSize: 24, fontWeight: 'bold', marginBottom: 20 }}>
            {editingTask ? 'Edit Task' : 'Create New Task'}
          </Text>
          
          <TextInput
            style={{ borderWidth: 1, borderColor: '#ddd', borderRadius: 8, padding: 12, marginBottom: 20, fontSize: 16 }}
            placeholder="Task Title *"
            value={taskForm.title}
            onChangeText={(text) => setTaskForm(prev => ({ ...prev, title: text }))}
          />
          
          <TextInput
            style={{ borderWidth: 1, borderColor: '#ddd', borderRadius: 8, padding: 12, marginBottom: 20, fontSize: 16 }}
            placeholder="Task Description *"
            value={taskForm.description}
            onChangeText={(text) => setTaskForm(prev => ({ ...prev, description: text }))}
            multiline
            numberOfLines={4}
          />
          
          {/* Priority Selection */}
          <View style={{ marginBottom: 20 }}>
            <Text style={{ fontSize: 16, fontWeight: '600', marginBottom: 10, color: '#333' }}>Priority:</Text>
            <View style={{ flexDirection: 'row', justifyContent: 'space-around' }}>
              {(['low', 'medium', 'high'] as const).map(priority => (
                <TouchableOpacity
                  key={priority}
                  style={{
                    paddingHorizontal: 16,
                    paddingVertical: 8,
                    borderRadius: 20,
                    backgroundColor: taskForm.priority === priority ? '#2196F3' : '#f0f0f0',
                    borderWidth: 1,
                    borderColor: taskForm.priority === priority ? '#2196F3' : '#ddd'
                  }}
                  onPress={() => setTaskForm(prev => ({ ...prev, priority }))}
                >
                  <Text style={{
                    color: taskForm.priority === priority ? '#fff' : '#333',
                    fontWeight: '600',
                    textTransform: 'capitalize'
                  }}>
                    {priority}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
          
          {/* Status Selection */}
          <View style={{ marginBottom: 20 }}>
            <Text style={{ fontSize: 16, fontWeight: '600', marginBottom: 10, color: '#333' }}>Status:</Text>
            <View style={{ flexDirection: 'row', justifyContent: 'space-around' }}>
              {(['pending', 'in_progress', 'completed', 'cancelled'] as const).map(status => (
                <TouchableOpacity
                  key={status}
                  style={{
                    paddingHorizontal: 16,
                    paddingVertical: 8,
                    borderRadius: 20,
                    backgroundColor: taskForm.status === status ? '#2196F3' : '#f0f0f0',
                    borderWidth: 1,
                    borderColor: taskForm.status === status ? '#2196F3' : '#ddd'
                  }}
                  onPress={() => setTaskForm(prev => ({ ...prev, status }))}
                >
                  <Text style={{
                    color: taskForm.status === status ? '#fff' : '#333',
                    fontWeight: '600',
                    textTransform: 'capitalize'
                  }}>
                    {status.replace('_', ' ')}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
          
          <TextInput
            style={{ borderWidth: 1, borderColor: '#ddd', borderRadius: 8, padding: 12, marginBottom: 20, fontSize: 16 }}
            placeholder="Due Date (optional)"
            value={taskForm.dueDate}
            onChangeText={(text) => setTaskForm(prev => ({ ...prev, dueDate: text }))}
          />
          
          <View style={{ flexDirection: 'row', justifyContent: 'space-around' }}>
            <TouchableOpacity 
              style={{ 
                flex: 1, 
                marginRight: 10, 
                backgroundColor: editingTask ? '#FF9800' : '#2196F3', 
                padding: 12, 
                borderRadius: 8 
              }} 
              onPress={editingTask ? handleUpdateTask : handleCreateTask}
            >
              <Text style={{ color: '#fff', textAlign: 'center', fontWeight: 'bold' }}>
                {editingTask ? 'Update' : 'Create'}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity 
              style={{ 
                flex: 1, 
                marginLeft: 10, 
                backgroundColor: '#F44336', 
                padding: 12, 
                borderRadius: 8 
              }} 
              onPress={() => {
                setShowTaskModal(false);
                setEditingTask(null);
                resetTaskForm();
              }}
            >
              <Text style={{ color: '#fff', textAlign: 'center', fontWeight: 'bold' }}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
      
      {/* Create Team Modal */}
      <Modal visible={showCreateTeamModal} animationType="slide" onRequestClose={() => setShowCreateTeamModal(false)}>
        <View style={{ flex: 1, backgroundColor: '#fff', padding: 20 }}>
          <Text style={{ fontSize: 24, fontWeight: 'bold', marginBottom: 20, textAlign: 'center' }}>
            {editingTeam ? 'Edit Team' : 'Create New Team'}
          </Text>
          
          {/* Available Volunteers Info */}
          <View style={{ backgroundColor: '#e3f2fd', padding: 15, borderRadius: 8, marginBottom: 20 }}>
            <Text style={{ fontSize: 16, fontWeight: '600', color: '#1976d2', marginBottom: 5 }}>
              Available Volunteers: {availableVolunteers.length}
            </Text>
            <Text style={{ fontSize: 14, color: '#424242' }}>
              Note: Each volunteer can only be part of one team at a time.
            </Text>
          </View>
          
          <TextInput
            style={{ borderWidth: 1, borderColor: '#ddd', borderRadius: 8, padding: 12, marginBottom: 15, fontSize: 16 }}
            placeholder="Team Name"
            value={newTeamName}
            onChangeText={setNewTeamName}
          />
          
          <TextInput
            style={{ borderWidth: 1, borderColor: '#ddd', borderRadius: 8, padding: 12, marginBottom: 15, fontSize: 16 }}
            placeholder="Team Description"
            value={newTeamDescription}
            onChangeText={setNewTeamDescription}
            multiline
            numberOfLines={3}
          />

          {/* Team Members Selection */}
          <Text style={{ fontSize: 16, fontWeight: '600', marginBottom: 10, color: '#333' }}>Team Members:</Text>
          {availableVolunteers.length === 0 ? (
            <View style={{ backgroundColor: '#ffebee', padding: 15, borderRadius: 8, marginBottom: 15 }}>
              <Text style={{ fontSize: 14, color: '#c62828', textAlign: 'center' }}>
                No available volunteers. All approved volunteers are already assigned to teams.
              </Text>
            </View>
          ) : (
            <ScrollView style={{ maxHeight: 200, marginBottom: 15 }}>
              {availableVolunteers.map(volunteer => {
                const isSelected = selectedTeamMembers.includes(volunteer.id);
                return (
                  <TouchableOpacity
                    key={volunteer.id}
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      padding: 12,
                      backgroundColor: isSelected ? '#e3f2fd' : '#f5f5f5',
                      borderRadius: 8,
                      marginBottom: 8,
                      borderWidth: 1,
                      borderColor: isSelected ? '#2196F3' : '#ddd'
                    }}
                    onPress={() => {
                      if (isSelected) {
                        setSelectedTeamMembers(prev => prev.filter(id => id !== volunteer.id));
                      } else {
                        setSelectedTeamMembers(prev => [...prev, volunteer.id]);
                      }
                    }}
                  >
                    <View style={{
                      width: 20,
                      height: 20,
                      borderRadius: 10,
                      backgroundColor: isSelected ? '#2196F3' : '#ddd',
                      marginRight: 12,
                      alignItems: 'center',
                      justifyContent: 'center'
                    }}>
                      {isSelected && <Text style={{ color: '#fff', fontSize: 14 }}>✓</Text>}
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontSize: 16, fontWeight: '600', color: '#333' }}>{volunteer.name}</Text>
                      <Text style={{ fontSize: 14, color: '#666' }}>{volunteer.email}</Text>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          )}
          
          <Text style={{ fontSize: 14, color: '#666', marginBottom: 15 }}>
            Selected Members: {selectedTeamMembers.length}
          </Text>
          
          <TouchableOpacity 
            style={{ backgroundColor: '#4CAF50', padding: 15, borderRadius: 8, marginBottom: 10 }}
            onPress={editingTeam ? handleUpdateTeam : handleCreateTeam}
          >
            <Text style={{ color: '#fff', textAlign: 'center', fontWeight: 'bold', fontSize: 16 }}>
              {editingTeam ? 'Update Team' : 'Create Team'}
            </Text>
          </TouchableOpacity>
          
          <TouchableOpacity 
            style={{ backgroundColor: '#F44336', padding: 15, borderRadius: 8 }}
            onPress={() => {
              setShowCreateTeamModal(false);
              resetTeamForm();
            }}
          >
            <Text style={{ color: '#fff', textAlign: 'center', fontWeight: 'bold', fontSize: 16 }}>Cancel</Text>
          </TouchableOpacity>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },
  errorText: {
    fontSize: 18,
    color: '#ff3b30',
    textAlign: 'center',
    marginBottom: 20,
  },
  header: {
    backgroundColor: '#1e3c72',
    paddingTop: 50,
    paddingBottom: 20,
    paddingHorizontal: 20,
    width: '100%',
  },
  headerContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  welcomeText: {
    fontSize: 16,
    color: 'rgba(255, 255, 255, 0.8)',
  },
  userName: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#ffffff',
    marginBottom: 4,
  },
  userRole: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.7)',
  },
  logoutButton: {
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
  },
  logoutButtonText: {
    color: '#ffffff',
    fontWeight: '600',
  },
  content: {
    flex: 1,
    width: '100%',
  },
  statsSection: {
    padding: 20,
    width: '100%',
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 15,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    width: '100%',
  },
  statCard: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 20,
    marginBottom: 15,
    width: '48%',
    borderLeftWidth: 4,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 3.84,
    elevation: 5,
  },
  statIcon: {
    fontSize: 24,
    marginBottom: 8,
  },
  statValue: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 4,
  },
  statTitle: {
    fontSize: 14,
    color: '#666',
    fontWeight: '500',
  },
  actionsSection: {
    padding: 20,
    paddingTop: 0,
    width: '100%',
  },
  actionsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    width: '100%',
  },
  actionButton: {
    backgroundColor: '#4CAF50',
    borderRadius: 12,
    padding: 16,
    marginBottom: 15,
    width: '48%',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 3.84,
    elevation: 5,
  },
  actionButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '600',
  },
  activitySection: {
    padding: 20,
    paddingTop: 0,
    width: '100%',
  },
  activityCard: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 1,
    },
    shadowOpacity: 0.05,
    shadowRadius: 2.22,
    elevation: 3,
  },
  activityText: {
    fontSize: 14,
    color: '#333',
    flex: 1,
  },
  activityTime: {
    fontSize: 12,
    color: '#999',
  },
  screenContainer: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  screenHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    backgroundColor: '#1e3c72',
  },
  screenTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#ffffff',
  },
  refreshButton: {
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    padding: 8,
    borderRadius: 6,
  },
  refreshButtonText: {
    color: '#ffffff',
    fontSize: 20,
  },
  screenContent: {
    flex: 1,
    padding: 20,
  },
  noDataText: {
    fontSize: 16,
    color: '#666',
    textAlign: 'center',
    marginTop: 40,
    fontStyle: 'italic'
  },
  feedbackCard: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 1,
    },
    shadowOpacity: 0.05,
    shadowRadius: 2.22,
    elevation: 3,
  },
  feedbackHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  feedbackSubject: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
    flex: 1,
    marginRight: 10,
  },
  feedbackStatus: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  feedbackUser: {
    fontSize: 14,
    color: '#666',
    marginBottom: 4,
  },
  feedbackMessage: {
    fontSize: 14,
    color: '#333',
    marginBottom: 4,
  },
  feedbackEvent: {
    fontSize: 14,
    color: '#666',
    marginBottom: 4,
  },
  feedbackDate: {
    fontSize: 12,
    color: '#999',
    marginBottom: 8,
  },
  feedbackActions: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginTop: 10,
  },
  achievementCard: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 1,
    },
    shadowOpacity: 0.05,
    shadowRadius: 2.22,
    elevation: 3,
  },
  achievementHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  achievementTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
    flex: 1,
    marginRight: 10,
  },
  achievementStatus: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  achievementUser: {
    fontSize: 14,
    color: '#666',
    marginBottom: 4,
  },
  achievementDesc: {
    fontSize: 14,
    color: '#333',
    marginBottom: 4,
  },
  achievementType: {
    fontSize: 14,
    color: '#666',
    marginBottom: 4,
  },
  achievementDate: {
    fontSize: 12,
    color: '#999',
    marginBottom: 8,
  },
  achievementIssuer: {
    fontSize: 14,
    color: '#666',
    marginBottom: 4,
  },
  achievementDocument: {
    fontSize: 14,
    color: '#666',
    marginBottom: 4,
  },
  achievementCreated: {
    fontSize: 12,
    color: '#999',
    marginBottom: 8,
  },
  achievementActions: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginTop: 10,
  },
  teamCard: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 1,
    },
    shadowOpacity: 0.05,
    shadowRadius: 2.22,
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
    marginRight: 10,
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
    fontSize: 14,
    color: '#666',
    marginBottom: 8,
  },
  membersList: {
    marginTop: 8,
    paddingLeft: 10,
  },
  membersTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 8,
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
  teamActions: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginTop: 10,
  },
  notificationCard: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 1,
    },
    shadowOpacity: 0.05,
    shadowRadius: 2.22,
    elevation: 3,
  },
  notificationHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  notificationTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
    flex: 1,
    marginRight: 10,
  },
  notificationType: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  notificationMessage: {
    fontSize: 14,
    color: '#333',
    marginBottom: 4,
  },
  notificationSender: {
    fontSize: 14,
    color: '#666',
    marginBottom: 4,
  },
  notificationRecipient: {
    fontSize: 14,
    color: '#666',
    marginBottom: 4,
  },
  notificationDate: {
    fontSize: 12,
    color: '#999',
    marginBottom: 8,
  },
  notificationActions: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginTop: 10,
  },
  taskCard: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 1,
    },
    shadowOpacity: 0.05,
    shadowRadius: 2.22,
    elevation: 3,
  },
  taskHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  taskTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
    flex: 1,
    marginRight: 10,
  },
  taskStatus: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  taskPriority: {
    marginBottom: 8,
  },
  taskDescription: {
    fontSize: 14,
    color: '#333',
    marginBottom: 8,
  },
  taskAssignedBy: {
    fontSize: 14,
    color: '#666',
    marginBottom: 4,
  },
  taskAssignedTo: {
    fontSize: 14,
    color: '#666',
    marginBottom: 4,
  },
  taskTeam: {
    fontSize: 14,
    color: '#666',
    marginBottom: 4,
  },
  taskEvent: {
    fontSize: 14,
    color: '#666',
    marginBottom: 4,
  },
  taskDueDate: {
    fontSize: 14,
    color: '#999',
    marginBottom: 8,
  },
  taskCreated: {
    fontSize: 12,
    color: '#999',
    marginBottom: 8,
  },
  taskActions: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginTop: 10,
  },
  developerSection: {
    padding: 20,
    paddingTop: 0,
    width: '100%',
  },
  developerCard: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 20,
    marginBottom: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  developerHeader: {
    alignItems: 'center',
    marginBottom: 15,
  },
  developerTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1e3c72',
  },
  developerContent: {
    alignItems: 'center',
  },
  companyName: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 8,
  },
  companyWebsite: {
    fontSize: 16,
    color: '#2196F3',
    marginBottom: 6,
    textDecorationLine: 'underline',
  },
  founderName: {
    fontSize: 16,
    color: '#666',
    marginBottom: 8,
  },
  developerDescription: {
    fontSize: 14,
    color: '#888',
    textAlign: 'center',
    fontStyle: 'italic',
  },
});

export default AdminDashboard; 