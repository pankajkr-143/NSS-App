import React, { useState, useEffect } from 'react';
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
  Image,
} from 'react-native';
import { useAuth } from '../contexts/AuthContext';
import DatabaseService, { User, Event, Notification, Task, Achievement, Team } from '../services/DatabaseService';
import DatePickerField from '../components/DatePickerField';
import { ensureYMD } from '../utils/helpers';

interface LeaderStats {
  assignedVolunteers: number;
  upcomingEvents: number;
  completedEvents: number;
  totalAttendance: number;
  totalTasks: number;
  completedTasks: number;
  tasksAssignedByLeader: number;
  activeTeams: number;
  totalNotifications: number;
}

const LeaderDashboard: React.FC = () => {
  const { user, logout } = useAuth();
  const [showNotificationModal, setShowNotificationModal] = useState(false);
  const [showTaskModal, setShowTaskModal] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [lastUpdated, setLastUpdated] = useState<Date>(new Date());
  const [isUpdating, setIsUpdating] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [currentScreen, setCurrentScreen] = useState<'dashboard' | 'volunteers' | 'createEvent' | 'attendance' | 'notifications' | 'reports' | 'calendar' | 'achievements' | 'tasks' | 'teams'>('dashboard');
  const [volunteers, setVolunteers] = useState<User[]>([]);
  const [events, setEvents] = useState<Event[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [achievements, setAchievements] = useState<Achievement[]>([]);
  const [stats, setStats] = useState<LeaderStats>({
    assignedVolunteers: 0,
    upcomingEvents: 0,
    completedEvents: 0,
    totalAttendance: 0,
    totalTasks: 0,
    completedTasks: 0,
    tasksAssignedByLeader: 0,
    activeTeams: 0,
    totalNotifications: 0,
  });
  const [notifTitle, setNotifTitle] = useState('');
  const [_message, _setMessage] = useState('');
  const [notifMessage, setNotifMessage] = useState('');
  const [leaderNotifications, setLeaderNotifications] = useState<Notification[]>([]);
  const [taskForm, setTaskForm] = useState({
    title: '',
    description: '',
    dueDate: '',
    assignmentType: 'individual' as 'individual' | 'team',
    assignedTo: 0,
    assignedTeamId: 0,
    eventId: 0,
  });
  const [newEvent, setNewEvent] = useState({ title: '', description: '', date: '', time: '', location: '', maxParticipants: 50 });

  // Team management states
  const [teams, setTeams] = useState<Team[]>([]);
  const [teamMembers, setTeamMembers] = useState<Record<number, Array<any>>>({});
  const [nssContacts, setNssContacts] = useState<Array<{ name: string; position: string; phone?: string; email?: string; image?: string }>>([]);

  const loadDashboardData = async () => {
    try {
      setIsUpdating(true);
      
      // Load volunteers with error handling
      let vols: User[] = [];
      try {
        vols = (await DatabaseService.getUsersByRole('volunteer')).filter(v => v.isApproved);
        setVolunteers(vols);
      } catch (error) {
        console.warn('Failed to load volunteers:', error);
        setVolunteers([]);
      }
      
      // Load events with error handling
      let evs: Event[] = [];
      try {
        evs = await DatabaseService.getEventsByLeader(user?.id || 0);
        setEvents(evs);
      } catch (error) {
        console.warn('Failed to load events:', error);
        setEvents([]);
      }
      
      // Load notifications with error handling
      let notes: Notification[] = [];
      try {
        notes = await DatabaseService.getNotificationsSentByUser(user?.id || 0);
        setLeaderNotifications(notes);
      } catch (error) {
        console.warn('Failed to load notifications:', error);
        setLeaderNotifications([]);
      }
      
      // Load achievements (simplified)
      let achievements: Achievement[] = [];
      try {
        achievements = await DatabaseService.getAchievementsByLeader(user?.id || 0);
        setAchievements(achievements);
      } catch (error) {
        console.warn('Failed to load achievements:', error);
        setAchievements([]);
      }
      
      // Load tasks assigned to volunteers (not just assigned by this leader)
      let leaderTasks: Task[] = [];
      try {
        leaderTasks = await DatabaseService.getTasksForVolunteersByLeader(user?.id || 0);
      } catch (taskError) {
        console.warn('Failed to load tasks for volunteers:', taskError);
        // Fallback to individual volunteer task loading
        for (const volunteer of vols) {
          try {
            const userTasks = await DatabaseService.getTasksForUserIncludingTeams(volunteer.id);
            leaderTasks.push(...userTasks);
          } catch (volunteerTaskError) {
            console.warn(`Failed to load tasks for volunteer ${volunteer.id}:`, volunteerTaskError);
          }
        }
      }
      setTasks(leaderTasks);
      
      // Load teams and team members
      const teamsData = await DatabaseService.getTeams();
      setTeams(teamsData);
      
      // Load team members for each team
      const teamMembersData: Record<number, Array<any>> = {};
      for (const team of teamsData) {
        const members = await DatabaseService.getTeamMembers(team.id);
        teamMembersData[team.id] = members;
      }
      setTeamMembers(teamMembersData);
      
      // Load NSS contacts
      try {
        const contacts = await DatabaseService.getAllNSSContacts();
        setNssContacts(contacts);
      } catch (error) {
        console.warn('Failed to load NSS contacts:', error);
        setNssContacts([]);
      }
      
      // Calculate stats
      const upcomingEvents = evs.filter(e => e.status === 'upcoming');
      const completedEvents = evs.filter(e => e.status === 'completed');
      const completedTasks = leaderTasks.filter((task: Task) => task.status === 'completed');
      const tasksAssignedByLeader = leaderTasks.filter((task: Task) => task.assignedBy === user?.id);
      
      let totalAttendance = 0;
      for (const event of evs) {
        try {
          const attendanceRecords = await DatabaseService.getAttendanceByEvent(event.id);
          totalAttendance += attendanceRecords.length;
        } catch (attendanceError) {
          console.warn(`Failed to load attendance for event ${event.id}:`, attendanceError);
          // Continue with other events
        }
      }
 
      setStats({
        assignedVolunteers: vols.length,
        upcomingEvents: upcomingEvents.length,
        completedEvents: completedEvents.length,
        totalAttendance,
        totalTasks: leaderTasks.length,
        completedTasks: completedTasks.length,
        tasksAssignedByLeader: tasksAssignedByLeader.length,
        activeTeams: teamsData.length, // Set to 0 since teams are removed
        totalNotifications: notes.length,
      });
      
      setLastUpdated(new Date());
      setIsUpdating(false);
    } catch (error) {
      console.error('Error loading dashboard data:', error);
      setIsUpdating(false);
      // Show user-friendly error message
      Alert.alert(
        'Data Loading Error',
        'Failed to load dashboard data. Please try refreshing.',
        [
          { text: 'OK', style: 'default' },
          { text: 'Retry', onPress: () => loadDashboardData() }
        ]
      );
    }
  };

  useEffect(() => {
    loadDashboardData();
  }, []);

  const onRefresh = async () => {
    setRefreshing(true);
    setIsUpdating(true);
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
          <View style={styles.headerTextSection}>
            <Text style={styles.welcomeText}>Welcome</Text>
            <Text style={styles.userName}>{user?.name}</Text>
          </View>
          <TouchableOpacity style={styles.logoutButton} onPress={handleLogout}>
            <Text style={styles.logoutButtonText}>🚪 Logout</Text>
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
        <ScrollView 
          style={styles.statsSection}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
          }
        >
          {isUpdating ? (
            <View style={styles.loadingContainer}>
              <Text style={styles.loadingText}>Loading dashboard data...</Text>
            </View>
          ) : (
            <>
              <View style={styles.statsHeader}>
          <Text style={styles.sectionTitle}>Leader Overview</Text>
                <View style={styles.statsHeaderActions}>
                  <Text style={styles.lastUpdatedText}>Last updated: {formatTimeAgo(lastUpdated)}</Text>
                  <TouchableOpacity 
                    style={styles.refreshButton} 
                    onPress={() => {
                      setIsUpdating(true);
                      loadDashboardData();
                    }}
                  >
                    <Text style={styles.refreshButtonText}>🔄 Refresh</Text>
                  </TouchableOpacity>
          </View>
        </View>
              <View style={styles.statsGrid}>
                <StatCard title="Total Volunteers" value={stats.assignedVolunteers} color="#4CAF50" icon="👥" />
                <StatCard title="Upcoming Events" value={stats.upcomingEvents} color="#2196F3" icon="📅" />
                <StatCard title="Completed Events" value={stats.completedEvents} color="#FF9800" icon="✅" />
                <StatCard title="Total Attendance" value={stats.totalAttendance} color="#9C27B0" icon="📊" />
                <StatCard title="Total Tasks" value={stats.totalTasks} color="#607D8B" icon="📋" />
                <StatCard title="Completed Tasks" value={stats.completedTasks} color="#4CAF50" icon="🎯" />
                <StatCard title="Tasks Assigned by You" value={stats.tasksAssignedByLeader} color="#E91E63" icon="✋" />
                <StatCard title="Notifications" value={stats.totalNotifications} color="#FF5722" icon="🔔" />
                <StatCard title="Achievements" value={achievements.length} color="#FFD700" icon="🏆" />
              </View>
            </>
          )}
        </ScrollView>

        {/* Quick Actions */}
        <View style={styles.actionsSection}>
          <Text style={styles.sectionTitle}>Quick Actions</Text>
          <View style={styles.actionsGrid}>
            <QuickActionButton title="View Volunteers" onPress={() => setCurrentScreen('volunteers')} color="#4CAF50" />
            <QuickActionButton title="Create Event" onPress={() => setCurrentScreen('createEvent')} color="#2196F3" />
            <QuickActionButton title="Send Updates" onPress={() => setShowNotificationModal(true)} color="#9C27B0" />
            <QuickActionButton title="View Reports" onPress={() => setCurrentScreen('reports')} color="#607D8B" />
            <QuickActionButton title="Calendar" onPress={() => setCurrentScreen('calendar')} color="#FF9800" />
            <QuickActionButton title="View Achievements" onPress={() => setCurrentScreen('achievements')} color="#FFC107" />
            <QuickActionButton title="Assign Tasks" onPress={() => setCurrentScreen('attendance')} color="#795548" />
            <QuickActionButton title="View Tasks" onPress={() => setCurrentScreen('tasks')} color="#E91E63" />
            <QuickActionButton title="View Teams" onPress={() => setCurrentScreen('teams')} color="#00BCD4" />
          </View>
        </View>

        {/* Leader Events List (real data) */}
        <View style={styles.eventsSection}>
          <Text style={styles.sectionTitle}>Your Events</Text>
          {events.length === 0 ? (
            <Text style={{ color: '#666' }}>No events yet. Create one from Quick Actions.</Text>
          ) : (
            events.map(ev => (
              <View key={ev.id} style={styles.eventCard}>
                <View style={styles.eventHeader}>
                  <Text style={styles.eventTitle}>{ev.title}</Text>
                  <Text style={[styles.eventStatus, ev.status === 'completed' && styles.completedStatus]}>{ev.status.toUpperCase()}</Text>
                </View>
                <Text style={styles.eventDate}>Date: {ev.date}</Text>
                <Text style={styles.eventLocation}>Location: {ev.location}</Text>
                <Text style={styles.eventParticipants}>Leader ID: {ev.leaderId}</Text>
              </View>
            ))
          )}
        </View>

        {/* NSS Contacts Footer */}
        {nssContacts.length > 0 && (
          <View style={styles.nssContactsSection}>
            <Text style={styles.sectionTitle}>NSS Leadership</Text>
            <View style={styles.contactsGrid}>
              {nssContacts.map((contact, index) => (
                <View key={index} style={styles.contactCard}>
                  {contact.image && (
                    <Image 
                      source={{ uri: `data:image/jpeg;base64,${contact.image}` }} 
                      style={styles.contactImage} 
                    />
                  )}
                  <Text style={styles.contactName}>{contact.name}</Text>
                  <Text style={styles.contactPosition}>{contact.position.replace('_', ' ').toUpperCase()}</Text>
                  {contact.phone && (
                    <Text style={styles.contactDetail}>📞 {contact.phone}</Text>
                  )}
                  {contact.email && (
                    <Text style={styles.contactDetail}>📧 {contact.email}</Text>
                  )}
                </View>
              ))}
            </View>
          </View>
        )}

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

  const renderVolunteers = () => (
    <View style={{ flex: 1, backgroundColor: '#fff' }}>
      <View style={styles.header}> 
        <View style={styles.headerContent}>
          <Text style={[styles.userName, { fontSize: 20 }]}>Volunteers</Text>
          <TouchableOpacity style={styles.logoutButton} onPress={() => setCurrentScreen('dashboard')}>
            <Text style={styles.logoutButtonText}>Back</Text>
          </TouchableOpacity>
        </View>
      </View>
      <ScrollView style={{ padding: 16 }}>
        {volunteers.length === 0 ? (
          <Text style={{ color: '#666' }}>No approved volunteers found.</Text>
        ) : (
          volunteers.map(v => (
            <View key={v.id} style={styles.eventCard}>
              <Text style={styles.eventTitle}>{v.name}</Text>
              <Text style={styles.eventLocation}>{v.email}</Text>
              <Text style={styles.eventLocation}>{v.phone}</Text>
            </View>
          ))
        )}
      </ScrollView>
    </View>
  );

  const handleCreateEvent = async () => {
    if (!newEvent.title || !newEvent.description || !newEvent.date || !newEvent.time || !newEvent.location) {
      Alert.alert('Error', 'Please fill all fields');
      return;
    }
    try {
      await DatabaseService.createEvent({
        title: newEvent.title,
        description: newEvent.description,
        date: ensureYMD(newEvent.date),
        time: newEvent.time,
        location: newEvent.location,
        leaderId: user!.id,
        maxParticipants: newEvent.maxParticipants,
        currentParticipants: 0,
        status: 'upcoming',
      });
      Alert.alert('Success', 'Event created');
      setCurrentScreen('dashboard');
      setNewEvent({ title: '', description: '', date: '', time: '', location: '', maxParticipants: 50 });
      await loadDashboardData();
    } catch (e) {
      Alert.alert('Error', 'Failed to create event');
    }
  };

  const renderCreateEvent = () => (
    <View style={{ flex: 1, backgroundColor: '#fff' }}>
      <View style={styles.header}> 
        <View style={styles.headerContent}>
          <Text style={[styles.userName, { fontSize: 20 }]}>Create Event</Text>
          <TouchableOpacity style={styles.logoutButton} onPress={() => setCurrentScreen('dashboard')}>
            <Text style={styles.logoutButtonText}>Back</Text>
          </TouchableOpacity>
        </View>
      </View>
      <ScrollView style={{ padding: 16 }}>
        <Text style={styles.sectionHeader}>Event Details</Text>
        <TextInput
          style={styles.textInput}
          placeholder="Title *"
          value={newEvent.title}
          onChangeText={(t)=> setNewEvent({ ...newEvent, title: t })}
        />
        <TextInput
          style={[styles.textInput, styles.multiline]}
          placeholder="Description *"
          value={newEvent.description}
          onChangeText={(t)=> setNewEvent({ ...newEvent, description: t })}
          multiline
          numberOfLines={4}
        />
        <DatePickerField label="Date (YYYY-MM-DD) *" value={newEvent.date} onChange={(v)=> setNewEvent({ ...newEvent, date: v })} />
        <TextInput
          style={styles.textInput}
          placeholder="Time (HH:MM) *"
          value={newEvent.time}
          onChangeText={(t)=> setNewEvent({ ...newEvent, time: t })}
        />
        <TextInput
          style={styles.textInput}
          placeholder="Location *"
          value={newEvent.location}
          onChangeText={(t)=> setNewEvent({ ...newEvent, location: t })}
        />
        <TextInput
          style={styles.textInput}
          placeholder="Max Participants"
          keyboardType="numeric"
          value={String(newEvent.maxParticipants)}
          onChangeText={(t)=> setNewEvent({ ...newEvent, maxParticipants: parseInt(t||'50') || 50 })}
        />
        <TouchableOpacity style={[styles.actionButton, { width: '100%' }]} onPress={handleCreateEvent}>
          <Text style={styles.actionButtonText}>Create Event</Text>
        </TouchableOpacity>
      </ScrollView>
    </View>
  );

  // Repurpose 'attendance' screen to Assign Tasks per requirements
  const handleAssignTasks = async () => {
    if (!taskForm.title || !taskForm.description) {
      Alert.alert('Error', 'Please fill all required fields');
      return;
    }

    if (taskForm.assignmentType === 'individual' && taskForm.assignedTo === 0) {
      Alert.alert('Error', 'Please select a volunteer for individual assignment');
      return;
    }

    if (taskForm.assignmentType === 'team' && taskForm.assignedTeamId === 0) {
      Alert.alert('Error', 'Please select a team for team assignment');
      return;
    }

    // Additional validation for team assignment
    if (taskForm.assignmentType === 'team' && taskForm.assignedTeamId !== 0) {
      const selectedTeam = teams.find(team => team.id === taskForm.assignedTeamId);
      if (!selectedTeam) {
        Alert.alert('Error', 'Selected team not found. Please refresh and try again.');
        return;
      }
      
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

    if (!user || !user.id) {
      Alert.alert('Error', 'User not authenticated. Please log in again.');
      return;
    }

    try {
      if (taskForm.assignmentType === 'individual') {
        // Individual assignment
        await DatabaseService.createTask({
          title: taskForm.title,
          description: taskForm.description,
          assignedTo: taskForm.assignedTo,
          assignedBy: user.id,
          createdBy: user.id,
          eventId: taskForm.eventId || undefined,
          status: 'pending',
          priority: 'medium',
          dueDate: taskForm.dueDate || undefined,
        });
      } else {
        // Team assignment - create task with null assignedTo, then assign to team
        console.log('Creating task for team assignment:', {
          title: taskForm.title,
          description: taskForm.description,
          assignedTo: null,
          assignedBy: user.id,
          createdBy: user.id,
          eventId: taskForm.eventId || undefined,
          status: 'pending',
          priority: 'medium',
          dueDate: taskForm.dueDate || undefined,
        });
        
        const taskId = await DatabaseService.createTask({
          title: taskForm.title,
          description: taskForm.description,
          assignedTo: null, // Set to null for team tasks
          assignedBy: user.id,
          createdBy: user.id,
          eventId: taskForm.eventId || undefined,
          status: 'pending',
          priority: 'medium',
          dueDate: taskForm.dueDate || undefined,
        });
        
        console.log('Task created successfully with ID:', taskId);
        console.log('Now assigning task to team:', taskForm.assignedTeamId);
        
        // Now assign the task to the team
        try {
          await DatabaseService.assignTaskToTeam(taskId, taskForm.assignedTeamId);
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
                title: taskForm.title,
                description: taskForm.description,
                assignedTo: 0, // Use dummy value for old database schema
                assignedBy: user.id,
                createdBy: user.id,
                eventId: taskForm.eventId || undefined,
                status: 'pending',
                priority: 'medium',
                dueDate: taskForm.dueDate || undefined,
              });
              
              // Try team assignment again
              await DatabaseService.assignTaskToTeam(newTaskId, taskForm.assignedTeamId);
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
      
      Alert.alert('Success', `Task assigned to ${taskForm.assignmentType === 'individual' ? 'volunteer' : 'team'}!`);
      setShowTaskModal(false);
      resetTaskForm();
      await loadDashboardData();
    } catch (error) {
      console.error('Task assignment error:', error);
      Alert.alert('Error', `Failed to assign task: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  };

  const resetTaskForm = () => {
    setTaskForm({ 
      title: '', 
      description: '', 
      dueDate: '', 
      assignmentType: 'individual',
      assignedTo: 0,
      assignedTeamId: 0,
      eventId: 0, 
    });
  };

  const renderAttendance = () => (
    <View style={{ flex: 1, backgroundColor: '#fff' }}>
      <View style={styles.header}> 
        <View style={styles.headerContent}>
          <Text style={[styles.userName, { fontSize: 20 }]}>Assign Tasks</Text>
          <TouchableOpacity style={styles.logoutButton} onPress={() => setCurrentScreen('dashboard')}>
            <Text style={styles.logoutButtonText}>Back</Text>
          </TouchableOpacity>
        </View>
      </View>
      <ScrollView style={{ padding: 16 }}>
        <TouchableOpacity 
          style={[styles.actionButton, { backgroundColor: '#4CAF50', marginBottom: 20, alignSelf: 'flex-start' }]}
          onPress={() => {
            setShowTaskModal(true);
            setEditingTask(null);
            resetTaskForm();
          }}
        >
          <Text style={styles.actionButtonText}>➕ Assign New Task</Text>
              </TouchableOpacity>
        
        <Text style={styles.sectionHeader}>Task Assignment</Text>
        <Text style={{ color: '#666', marginBottom: 16 }}>
          Assign tasks to individual volunteers or entire teams. Tasks can be linked to specific events for better organization.
        </Text>
        
        {/* Task List */}
        <Text style={styles.sectionHeader}>Your Assigned Tasks</Text>
        {tasks.length === 0 ? (
          <Text style={{ color: '#666' }}>No tasks assigned yet. Create your first task to get started.</Text>
        ) : (
          tasks.map(task => (
            <View key={task.id} style={styles.eventCard}>
              <View style={styles.eventHeader}>
                <Text style={styles.eventTitle}>{task.title}</Text>
                <Text style={[styles.eventStatus, task.status === 'completed' && styles.completedStatus]}>{task.status.toUpperCase()}</Text>
        </View>
              <Text style={styles.eventLocation}>{task.description}</Text>
              <Text style={styles.eventDate}>Due: {task.dueDate || 'No due date'}</Text>
              <Text style={styles.eventParticipants}>
                Assigned to: {task.assignedTo ? `User ${task.assignedTo}` : (task.teamId ? 'Team Task' : 'Unassigned')}
              </Text>
              {task.teamId && (
                <Text style={[styles.eventDate, { color: '#FF9800', fontWeight: '600' }]}>
                  👥 Team ID: {task.teamId}
                </Text>
              )}
              <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
                <TouchableOpacity 
                  style={[styles.actionButton, { backgroundColor: '#FFC107', flex: 1 }]} 
                  onPress={() => {
                    setEditingTask(task);
                    setShowTaskModal(true);
                  }}
                >
                  <Text style={styles.actionButtonText}>✏️ Edit</Text>
            </TouchableOpacity>
                <TouchableOpacity 
                  style={[styles.actionButton, { backgroundColor: '#4CAF50', flex: 1 }]} 
                  onPress={async () => {
                    await DatabaseService.updateTaskStatus(task.id, 'completed');
                    Alert.alert('Success', 'Task marked as completed!');
                    await loadDashboardData();
                  }}
                >
                  <Text style={styles.actionButtonText}>✅ Complete</Text>
        </TouchableOpacity>
                <TouchableOpacity 
                  style={[styles.actionButton, { backgroundColor: '#F44336', flex: 1 }]} 
                  onPress={async () => {
                    Alert.alert(
                      'Delete Task',
                      'Are you sure you want to delete this task?',
                      [
                        { text: 'Cancel', style: 'cancel' },
                        { 
                          text: 'Delete', 
                          style: 'destructive',
                          onPress: async () => {
                            await DatabaseService.deleteTask(task.id);
                            Alert.alert('Success', 'Task deleted!');
                            await loadDashboardData();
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

  const renderNotifications = () => (
    <View style={{ flex: 1, backgroundColor: '#fff' }}>
      <View style={styles.header}> 
        <View style={styles.headerContent}>
          <Text style={[styles.userName, { fontSize: 20 }]}>Send Updates</Text>
          <TouchableOpacity style={styles.logoutButton} onPress={() => setCurrentScreen('dashboard')}>
            <Text style={styles.logoutButtonText}>Back</Text>
          </TouchableOpacity>
        </View>
      </View>
      <ScrollView style={{ padding: 16 }}>
        <Text style={styles.sectionHeader}>Create Update</Text>
        <TextInput
          style={styles.textInput}
          placeholder="Title *"
          value={notifTitle}
          onChangeText={setNotifTitle}
        />
        <TextInput
          style={[styles.textInput, styles.multiline]}
          placeholder="Message *"
          value={notifMessage}
          onChangeText={setNotifMessage}
          multiline
          numberOfLines={4}
        />
        <TouchableOpacity style={[styles.actionButton, { width: '100%', backgroundColor: '#2196F3' }]} onPress={async () => {
          if (!notifTitle || !notifMessage) { Alert.alert('Error', 'Provide title and message'); return; }
          await DatabaseService.createNotification({ title: notifTitle, message: notifMessage, type: 'announcement', sentBy: user!.id, sentTo: null, isRead: false });
          Alert.alert('Sent', 'Update sent.');
          setNotifTitle(''); setNotifMessage('');
          setLeaderNotifications(await DatabaseService.getNotificationsSentByUser(user!.id));
          await loadDashboardData(); // Refresh stats
        }}>
          <Text style={styles.actionButtonText}>Send Broadcast</Text>
        </TouchableOpacity>

        <Text style={{ color: '#333', fontWeight: '600', marginVertical: 12 }}>Your Updates</Text>
        {leaderNotifications.map(n => (
          <View key={n.id} style={styles.eventCard}>
            <Text style={styles.eventTitle}>{n.title}</Text>
            <Text style={styles.eventLocation}>{n.message}</Text>
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
              <TouchableOpacity style={[styles.actionButton, { backgroundColor: '#FFC107' }]} onPress={() => {
                Alert.prompt?.('Edit Title', undefined, async (t)=> { await DatabaseService.updateNotification(n.id, { title: t || n.title }); setLeaderNotifications(await DatabaseService.getNotificationsSentByUser(user!.id)); });
              }}>
                <Text style={styles.actionButtonText}>Edit</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.actionButton, { backgroundColor: '#DC3545' }]} onPress={async ()=> { await DatabaseService.deleteNotification(n.id); setLeaderNotifications(await DatabaseService.getNotificationsSentByUser(user!.id)); }}>
                <Text style={styles.actionButtonText}>Delete</Text>
              </TouchableOpacity>
            </View>
          </View>
        ))}
      </ScrollView>
    </View>
  );

  const renderReports = () => (
    <View style={{ flex: 1, backgroundColor: '#fff' }}>
      <View style={styles.header}> 
        <View style={styles.headerContent}>
          <Text style={[styles.userName, { fontSize: 20 }]}>Reports</Text>
          <TouchableOpacity style={styles.logoutButton} onPress={() => setCurrentScreen('dashboard')}>
            <Text style={styles.logoutButtonText}>Back</Text>
          </TouchableOpacity>
        </View>
      </View>
      <ScrollView style={{ padding: 16 }}>
        <Text style={{ color: '#333', fontWeight: '600', marginBottom: 8 }}>Summary</Text>
        <Text style={{ color: '#666' }}>Events: {events.length}</Text>
        <Text style={{ color: '#666' }}>Upcoming: {events.filter(e=>e.status==='upcoming').length}</Text>
        <Text style={{ color: '#666' }}>Completed: {events.filter(e=>e.status==='completed').length}</Text>
        <Text style={{ color: '#666' }}>Assigned Volunteers: {volunteers.length}</Text>
        <Text style={{ color: '#666' }}>Total Attendance (present): {stats.totalAttendance}</Text>
        <Text style={{ color: '#666' }}>Total Tasks: {stats.totalTasks}</Text>
        <Text style={{ color: '#666' }}>Completed Tasks: {stats.completedTasks}</Text>
        <Text style={{ color: '#666' }}>Active Teams: {stats.activeTeams}</Text>
        <Text style={{ color: '#666' }}>Total Notifications: {stats.totalNotifications}</Text>
      </ScrollView>
    </View>
  );

  const renderCalendar = () => (
    <View style={{ flex: 1, backgroundColor: '#fff' }}>
      <View style={styles.header}> 
        <View style={styles.headerContent}>
          <Text style={[styles.userName, { fontSize: 20 }]}>Event Calendar</Text>
          <TouchableOpacity style={styles.logoutButton} onPress={() => setCurrentScreen('dashboard')}>
            <Text style={styles.logoutButtonText}>Back</Text>
          </TouchableOpacity>
        </View>
      </View>
      <ScrollView style={{ padding: 16 }}>
        {events
          .slice()
          .sort((a,b)=>a.date.localeCompare(b.date))
          .map(ev => (
            <View key={ev.id} style={styles.eventCard}>
              <Text style={styles.eventTitle}>{ev.date} — {ev.title}</Text>
              <Text style={styles.eventLocation}>{ev.location}</Text>
              <View style={{ marginTop: 8 }}>
                <Text style={{ color:'#333', fontWeight:'600', marginBottom:6 }}>Manage Participants</Text>
                {/* list registered */}
                <TouchableOpacity style={[styles.actionButton, { width:'100%', backgroundColor:'#eee' }]} onPress={async ()=>{
                  const regs = await DatabaseService.getUsersRegisteredForEvent(ev.id);
                  Alert.alert('Registered Volunteers', regs.length ? regs.map(r=>r.name).join(', ') : 'No one registered');
                }}>
                  <Text style={{ color:'#333' }}>View Registered</Text>
                </TouchableOpacity>
                {/* add/remove via simple prompt names -> choose by tap list; here we allow quick add by presenting all volunteers to toggle */}
                <View style={{ flexDirection:'row', flexWrap:'wrap', gap:8, marginTop:8 }}>
                  {volunteers.map(v => (
                    <TouchableOpacity key={v.id} style={[styles.roleBadge, { backgroundColor:'#fafafa' }]} onPress={async ()=>{
                      const isReg = await DatabaseService.isUserRegisteredForEvent(ev.id, v.id);
                      if (isReg) {
                        await DatabaseService.unregisterUserFromEvent(ev.id, v.id);
                      } else {
                        await DatabaseService.registerUserForEvent(ev.id, v.id);
                      }
                      Alert.alert('Updated', `${v.name} ${isReg ? 'removed from' : 'added to'} event`);
                    }}>
                      <Text style={{ color:'#333' }}>{v.name}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
            </View>
          ))}
        {events.length === 0 && <Text style={{ color: '#666' }}>No events scheduled.</Text>}
      </ScrollView>
    </View>
  );

  const renderAchievements = () => (
    <View style={{ flex: 1, backgroundColor: '#fff' }}>
      <View style={styles.header}> 
        <View style={styles.headerContent}>
          <Text style={[styles.userName, { fontSize: 20 }]}>Your Achievements</Text>
          <TouchableOpacity style={styles.logoutButton} onPress={() => setCurrentScreen('dashboard')}>
            <Text style={styles.logoutButtonText}>Back</Text>
          </TouchableOpacity>
        </View>
      </View>
      <ScrollView style={{ padding: 16 }}>
        <Text style={styles.sectionHeader}>Your Achievements</Text>
        {achievements.length === 0 ? (
          <Text style={{ color: '#666' }}>No achievements yet. You'll earn them by completing tasks and events.</Text>
        ) : (
          achievements.map(a => (
            <View key={a.id} style={styles.eventCard}>
              <Text style={styles.eventTitle}>{a.title}</Text>
              <Text style={styles.eventLocation}>{a.description}</Text>
              <Text style={styles.eventDate}>Date: {a.date}</Text>
            </View>
          ))
        )}
      </ScrollView>
    </View>
  );

  const renderTasks = () => (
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
          onPress={() => {
            setShowTaskModal(true);
            setEditingTask(null);
            resetTaskForm();
          }}
        >
          <Text style={styles.actionButtonText}>➕ Assign New Task</Text>
        </TouchableOpacity>
        
        <Text style={styles.sectionHeader}>Your Assigned Tasks</Text>
        <Text style={{ color: '#666', marginBottom: 16 }}>
          Assign tasks to individual volunteers or entire teams. Tasks can be linked to specific events for better organization.
        </Text>
        
        {/* Task List */}
        <Text style={styles.sectionHeader}>Your Assigned Tasks</Text>
        {tasks.length === 0 ? (
          <Text style={{ color: '#666' }}>No tasks assigned yet. Create your first task to get started.</Text>
        ) : (
          tasks.map(task => (
            <View key={task.id} style={styles.eventCard}>
              <View style={styles.eventHeader}>
                <Text style={styles.eventTitle}>{task.title}</Text>
                <Text style={[styles.eventStatus, task.status === 'completed' && styles.completedStatus]}>{task.status.toUpperCase()}</Text>
              </View>
              <Text style={styles.eventLocation}>{task.description}</Text>
              <Text style={styles.eventDate}>Due: {task.dueDate || 'No due date'}</Text>
              <Text style={styles.eventParticipants}>
                Assigned to: {task.assignedTo ? `User ${task.assignedTo}` : (task.teamId ? 'Team Task' : 'Unassigned')}
              </Text>
              {task.teamId && (
                <Text style={[styles.eventDate, { color: '#FF9800', fontWeight: '600' }]}>
                  👥 Team ID: {task.teamId}
                </Text>
              )}
              <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
                <TouchableOpacity 
                  style={[styles.actionButton, { backgroundColor: '#FFC107', flex: 1 }]} 
                  onPress={() => {
                    setEditingTask(task);
                    setShowTaskModal(true);
                  }}
                >
                  <Text style={styles.actionButtonText}>✏️ Edit</Text>
                </TouchableOpacity>
                <TouchableOpacity 
                  style={[styles.actionButton, { backgroundColor: '#4CAF50', flex: 1 }]} 
                  onPress={async () => {
                    await DatabaseService.updateTaskStatus(task.id, 'completed');
                    Alert.alert('Success', 'Task marked as completed!');
                    await loadDashboardData();
                  }}
                >
                  <Text style={styles.actionButtonText}>✅ Complete</Text>
                </TouchableOpacity>
                <TouchableOpacity 
                  style={[styles.actionButton, { backgroundColor: '#F44336', flex: 1 }]} 
                  onPress={async () => {
                    Alert.alert(
                      'Delete Task',
                      'Are you sure you want to delete this task?',
                      [
                        { text: 'Cancel', style: 'cancel' },
                        { 
                          text: 'Delete', 
                          style: 'destructive',
                          onPress: async () => {
                            await DatabaseService.deleteTask(task.id);
                            Alert.alert('Success', 'Task deleted!');
                            await loadDashboardData();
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

  const renderTeams = () => (
    <View style={{ flex: 1, backgroundColor: '#fff' }}>
      <View style={styles.header}> 
        <View style={styles.headerContent}>
          <Text style={[styles.userName, { fontSize: 20 }]}>Your Teams</Text>
          <TouchableOpacity style={styles.logoutButton} onPress={() => setCurrentScreen('dashboard')}>
            <Text style={styles.logoutButtonText}>Back</Text>
          </TouchableOpacity>
        </View>
      </View>
      <ScrollView style={{ padding: 16 }}>
        <Text style={styles.sectionHeader}>Your Teams</Text>
        {teams.length === 0 ? (
          <Text style={{ color: '#666' }}>You haven't created any teams yet. Create one from Quick Actions.</Text>
        ) : (
          teams.map(team => (
            <View key={team.id} style={styles.teamCard}>
              <View style={styles.teamHeader}>
                <Text style={styles.teamName}>{team.name}</Text>
                <Text style={[styles.teamStatus, { backgroundColor: team.isActive ? '#E8F5E8' : '#FFEBEE' }]}>
                  <Text style={{ color: team.isActive ? '#4CAF50' : '#F44336', fontSize: 12, fontWeight: '600' }}>
                    {team.isActive ? 'ACTIVE' : 'INACTIVE'}
                  </Text>
                </Text>
              </View>
              <Text style={styles.teamDescription}>{team.description}</Text>
              <Text style={styles.teamMembers}>Members: {teamMembers[team.id]?.length || 0}</Text>
              <View style={styles.membersList}>
                <Text style={styles.membersTitle}>Team Members</Text>
                {teamMembers[team.id]?.map((member, index) => (
                  <View key={member.id || index} style={styles.memberItem}>
                    <Text style={styles.memberName}>• {member.userName || `Member ${index + 1}`}</Text>
                    <Text style={styles.memberRole}>Role: {member.role || 'Member'}</Text>
                  </View>
                ))}
              </View>
              <View style={styles.teamActions}>
                <TouchableOpacity style={[styles.actionButton, { backgroundColor: '#FFC107' }]} onPress={() => {
                  Alert.prompt('Edit Team Name', undefined, async (t) => {
                    if (t) {
                      await DatabaseService.updateTeam(team.id, { name: t });
                      await loadDashboardData();
                    }
                  });
                }}>
                  <Text style={styles.actionButtonText}>Edit Name</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[styles.actionButton, { backgroundColor: '#DC3545' }]} onPress={async () => {
                  Alert.alert(
                    'Delete Team',
                    `Are you sure you want to delete team "${team.name}"? This action cannot be undone.`,
                    [
                      { text: 'Cancel', style: 'cancel' },
                      { 
                        text: 'Delete', 
                        style: 'destructive',
                        onPress: async () => {
                          await DatabaseService.deleteTeam(team.id);
                          await loadDashboardData();
                          Alert.alert('Team Deleted', `Team "${team.name}" has been deleted.`);
                        }
                      }
                    ]
                  );
                }}>
                  <Text style={styles.actionButtonText}>Delete Team</Text>
                </TouchableOpacity>
              </View>
            </View>
          ))
        )}
      </ScrollView>
    </View>
  );

  const formatTimeAgo = (date: Date) => {
    const now = new Date();
    const diffInSeconds = Math.floor((now.getTime() - date.getTime()) / 1000);
    
    if (diffInSeconds < 60) return `${diffInSeconds}s ago`;
    if (diffInSeconds < 3600) return `${Math.floor(diffInSeconds / 60)}m ago`;
    if (diffInSeconds < 86400) return `${Math.floor(diffInSeconds / 3600)}h ago`;
    return `${Math.floor(diffInSeconds / 86400)}d ago`;
  };

  return (
    <View style={styles.container}>
      {currentScreen === 'dashboard' && renderDashboard()}
      {currentScreen === 'volunteers' && renderVolunteers()}
      {currentScreen === 'createEvent' && renderCreateEvent()}
      {currentScreen === 'attendance' && renderAttendance()}
      {currentScreen === 'notifications' && renderNotifications()}
      {currentScreen === 'reports' && renderReports()}
      {currentScreen === 'calendar' && renderCalendar()}
      {currentScreen === 'achievements' && renderAchievements()}
      {currentScreen === 'tasks' && renderTasks()}
      {currentScreen === 'teams' && renderTeams()}
      
      {/* Task Modal */}
      <Modal visible={showTaskModal} animationType="slide" onRequestClose={() => setShowTaskModal(false)}>
        <View style={{ flex: 1, backgroundColor: '#fff', padding: 20 }}>
          <Text style={{ fontSize: 24, fontWeight: 'bold', marginBottom: 20, textAlign: 'center' }}>
            {editingTask ? 'Edit Task' : 'Assign New Task'}
          </Text>
          
          <TextInput
            style={styles.textInput}
            placeholder="Task Title *"
            value={taskForm.title}
            onChangeText={(text) => setTaskForm({ ...taskForm, title: text })}
          />
          
          <TextInput
            style={[styles.textInput, styles.multiline]}
            placeholder="Description"
            value={taskForm.description}
            onChangeText={(text) => setTaskForm({ ...taskForm, description: text })}
            multiline
            numberOfLines={4}
          />
          
          <DatePickerField 
            label="Due Date (YYYY-MM-DD)" 
            value={taskForm.dueDate} 
            onChange={(v) => setTaskForm({ ...taskForm, dueDate: v })} 
          />
          
          {/* Assignment Type Selection */}
          <View style={{ marginBottom: 16 }}>
            <Text style={{ color: '#333', marginBottom: 8, fontWeight: '600' }}>Assignment Type *</Text>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <TouchableOpacity 
                style={[
                  styles.roleBadge, 
                  taskForm.assignmentType === 'individual' && styles.leaderOptionSelected
                ]} 
                onPress={() => setTaskForm({ ...taskForm, assignmentType: 'individual' })}
              >
                <Text style={[
                  styles.leaderOptionText, 
                  taskForm.assignmentType === 'individual' && styles.leaderOptionTextSelected
                ]}>
                  Individual
                </Text>
              </TouchableOpacity>
              <TouchableOpacity 
                style={[
                  styles.roleBadge, 
                  taskForm.assignmentType === 'team' && styles.leaderOptionSelected
                ]} 
                onPress={() => setTaskForm({ ...taskForm, assignmentType: 'team' })}
              >
                <Text style={[
                  styles.leaderOptionText, 
                  taskForm.assignmentType === 'team' && styles.leaderOptionTextSelected
                ]}>
                  Team
                </Text>
              </TouchableOpacity>
            </View>
          </View>
          
          {/* Individual Assignment */}
          {taskForm.assignmentType === 'individual' && (
            <View style={{ marginBottom: 16 }}>
              <Text style={{ color: '#333', marginBottom: 8, fontWeight: '600' }}>Select Volunteer *</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {volunteers.map(v => (
                  <TouchableOpacity 
                    key={v.id} 
                    style={[
                      styles.roleBadge, 
                      taskForm.assignedTo === v.id && styles.leaderOptionSelected
                    ]} 
                    onPress={() => setTaskForm({ ...taskForm, assignedTo: v.id })}
                  >
                    <Text style={[
                      styles.leaderOptionText, 
                      taskForm.assignedTo === v.id && styles.leaderOptionTextSelected
                    ]}>
                      {v.name}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          )}
          
          {/* Team Assignment */}
          {taskForm.assignmentType === 'team' && (
            <View style={{ marginBottom: 16 }}>
              <Text style={{ color: '#333', marginBottom: 8, fontWeight: '600' }}>Select Team *</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {teams.map(team => (
                  <TouchableOpacity 
                    key={team.id} 
                    style={[
                      styles.roleBadge, 
                      taskForm.assignedTeamId === team.id && styles.leaderOptionSelected
                    ]} 
                    onPress={() => setTaskForm({ ...taskForm, assignedTeamId: team.id })}
                  >
                    <Text style={[
                      styles.leaderOptionText, 
                      taskForm.assignedTeamId === team.id && styles.leaderOptionTextSelected
                    ]}>
                      {team.name} ({teamMembers[team.id]?.length || 0} members)
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
              
              {/* Debug: Test Team Assignment */}
              {taskForm.assignedTeamId !== 0 && (
                <TouchableOpacity 
                  style={[styles.actionButton, { backgroundColor: '#FF9800', marginTop: 10 }]} 
                  onPress={async () => {
                    try {
                      const selectedTeam = teams.find(team => team.id === taskForm.assignedTeamId);
                      console.log('Testing team assignment for team:', selectedTeam?.id);
                      const testTaskId = await DatabaseService.createTask({
                        title: 'TEST TASK',
                        description: 'This is a test task for debugging',
                        assignedTo: null,
                        assignedBy: user?.id || 1,
                        createdBy: user?.id || 1,
                        status: 'pending',
                        priority: 'medium'
                      });
                      console.log('Test task created with ID:', testTaskId);
                      
                      await DatabaseService.assignTaskToTeam(testTaskId, taskForm.assignedTeamId);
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
                  <Text style={styles.actionButtonText}>🧪 Test Team Assignment</Text>
                </TouchableOpacity>
              )}
            </View>
          )}
          
          {/* Event Link (Optional) */}
          <View style={{ marginBottom: 16 }}>
            <Text style={{ color: '#333', marginBottom: 8, fontWeight: '600' }}>Link to Event (Optional)</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {events.map(e => (
                <TouchableOpacity 
                  key={e.id} 
                  style={[
                    styles.roleBadge, 
                    taskForm.eventId === e.id && styles.leaderOptionSelected
                  ]} 
                  onPress={() => setTaskForm({ ...taskForm, eventId: taskForm.eventId === e.id ? 0 : e.id })}
                >
                  <Text style={[
                    styles.leaderOptionText, 
                    taskForm.eventId === e.id && styles.leaderOptionTextSelected
                  ]}>
                    {e.title}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
          
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <TouchableOpacity 
              style={[styles.actionButton, { flex: 2 }]} 
              onPress={handleAssignTasks}
            >
              <Text style={styles.actionButtonText}>
                {editingTask ? 'Update Task' : 'Assign Task'}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity 
              style={[styles.actionButton, { flex: 1, backgroundColor: '#607D8B' }]} 
              onPress={() => {
                setShowTaskModal(false);
                setEditingTask(null);
                resetTaskForm();
              }}
            >
              <Text style={styles.actionButtonText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Notification Modal */}
      <Modal visible={showNotificationModal} animationType="slide" onRequestClose={() => setShowNotificationModal(false)}>
        <View style={{ flex: 1, backgroundColor: '#fff', padding: 20 }}>
          <Text style={{ fontSize: 24, fontWeight: 'bold', marginBottom: 20, textAlign: 'center' }}>Send Notification</Text>
          
          <TextInput
            style={styles.textInput}
            placeholder="Title *"
            value={notifTitle}
            onChangeText={setNotifTitle}
          />
          
          <TextInput
            style={[styles.textInput, styles.multiline]}
            placeholder="Message *"
            value={notifMessage}
            onChangeText={setNotifMessage}
            multiline
            numberOfLines={4}
          />
          
          <TouchableOpacity 
            style={[styles.actionButton, { backgroundColor: '#2196F3', marginBottom: 10 }]} 
            onPress={async () => {
              if (!notifTitle || !notifMessage) { 
                Alert.alert('Error', 'Provide title and message'); 
                return; 
              }
              await DatabaseService.createNotification({ 
                title: notifTitle, 
                message: notifMessage, 
                type: 'announcement', 
                sentBy: user!.id, 
                sentTo: null, 
                isRead: false 
              });
              Alert.alert('Sent', 'Notification sent successfully!');
              setNotifTitle(''); 
              setNotifMessage('');
              setShowNotificationModal(false);
              await loadDashboardData();
            }}
          >
            <Text style={styles.actionButtonText}>Send Notification</Text>
          </TouchableOpacity>
          
          <TouchableOpacity 
            style={[styles.actionButton, { backgroundColor: '#F44336' }]} 
            onPress={() => setShowNotificationModal(false)}
          >
            <Text style={styles.actionButtonText}>Cancel</Text>
          </TouchableOpacity>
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
    backgroundColor: '#FF9800',
    paddingTop: 50,
    paddingBottom: 20,
    paddingHorizontal: 20,
  },
  headerContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  headerTextSection: {
    flex: 1,
    marginRight: 10,
  },
  welcomeText: {
    fontSize: 16,
    color: '#ffffff',
    opacity: 0.9,
    marginBottom: 4,
  },
  userName: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#ffffff',
  },
  logoutButton: {
    backgroundColor: 'rgba(255, 255, 255, 0.25)',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.3)',
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 3.84,
    elevation: 5,
  },
  logoutButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '600',
    textAlign: 'center',
  },
  content: {
    flex: 1,
  },
  statsSection: {
    padding: 20,
    backgroundColor: '#f8f9fa',
    borderRadius: 12,
    margin: 20,
    marginTop: 0,
  },
  statsHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  statsHeaderActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 0,
    flex: 1,
  },
  lastUpdatedText: {
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.7)',
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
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
    backgroundColor: '#ffffff',
    borderRadius: 12,
    margin: 20,
    marginTop: 10,
  },
  actionsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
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
    shadowOpacity: 0.15,
    shadowRadius: 3.84,
    elevation: 8,
    borderWidth: 1,
    borderColor: 'rgba(0, 0, 0, 0.1)',
  },
  actionButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '700',
    textAlign: 'center',
  },
  eventsSection: {
    padding: 20,
    paddingTop: 0,
    backgroundColor: '#ffffff',
    borderRadius: 12,
    margin: 20,
    marginTop: 10,
  },
  eventCard: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 1,
    },
    shadowOpacity: 0.05,
    shadowRadius: 2.22,
    elevation: 3,
  },
  eventHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  eventTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#333',
    flex: 1,
  },
  eventStatus: {
    fontSize: 12,
    fontWeight: '600',
    color: '#2196F3',
    backgroundColor: '#E3F2FD',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  completedStatus: {
    color: '#4CAF50',
    backgroundColor: '#E8F5E8',
  },
  eventDate: {
    fontSize: 12,
    color: '#666',
    marginTop: 4,
  },
  eventLocation: {
    fontSize: 14,
    color: '#666',
    marginBottom: 4,
  },
  eventParticipants: {
    fontSize: 14,
    color: '#666',
  },
  textInput: {
    backgroundColor: '#f8f9fa',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: '#e0e0e0',
    fontSize: 16,
    color: '#333',
    marginBottom: 12,
  },
  multiline: {
    textAlignVertical: 'top',
    minHeight: 90,
  },
  sectionHeader: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 16,
    marginTop: 8,
  },
  roleBadge: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#ccc',
  },
  leaderOption: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#ccc',
  },
  leaderOptionSelected: {
    backgroundColor: '#e0e0e0',
    borderColor: '#999',
  },
  leaderOptionText: {
    color: '#333',
    fontSize: 14,
  },
  leaderOptionTextSelected: {
    fontWeight: 'bold',
    color: '#007bff',
  },
  refreshButton: {
    backgroundColor: 'rgba(33, 150, 243, 0.1)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: 'rgba(33, 150, 243, 0.3)',
  },
  refreshButtonText: {
    color: '#2196F3',
    fontSize: 12,
    fontWeight: '600',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  loadingText: {
    fontSize: 18,
    color: '#333',
    fontStyle: 'italic',
  },
  taskActionButton: {
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 1,
    },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 3,
    borderWidth: 1,
    borderColor: 'rgba(0, 0, 0, 0.1)',
  },
  taskActionButtonText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'center',
  },
  teamCard: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 1,
    },
    shadowOpacity: 0.05,
    shadowRadius: 2.22,
    elevation: 3,
    borderLeftWidth: 4,
    borderLeftColor: '#00BCD4',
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
    fontSize: 12,
    fontWeight: '600',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  teamDescription: {
    fontSize: 14,
    color: '#666',
    marginBottom: 8,
  },
  teamMembers: {
    fontSize: 14,
    color: '#666',
    marginBottom: 8,
  },
  membersList: {
    backgroundColor: '#f8f9fa',
    padding: 12,
    borderRadius: 8,
    marginBottom: 12,
  },
  membersTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
    marginBottom: 8,
  },
  memberItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  memberName: {
    fontSize: 14,
    color: '#333',
  },
  memberRole: {
    fontSize: 12,
    color: '#666',
    fontStyle: 'italic',
  },
  teamActions: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 8,
  },
  notificationCard: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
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
    fontSize: 16,
    fontWeight: 'bold',
    color: '#333',
    flex: 1,
  },
  notificationType: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  notificationMessage: {
    fontSize: 14,
    color: '#666',
    marginBottom: 8,
  },
  notificationSender: {
    fontSize: 12,
    color: '#666',
    marginBottom: 4,
  },
  notificationRecipient: {
    fontSize: 12,
    color: '#666',
    fontStyle: 'italic',
  },
  notificationDate: {
    fontSize: 12,
    color: '#999',
    marginTop: 8,
  },
  notificationActions: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 8,
  },
  noDataText: {
    fontSize: 16,
    color: '#666',
    textAlign: 'center',
    padding: 20,
  },
  nssContactsSection: {
    padding: 20,
    backgroundColor: '#f8f9fa',
    borderRadius: 12,
    margin: 20,
    marginTop: 10,
    borderLeftWidth: 4,
    borderLeftColor: '#FF9800',
  },
  contactsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginTop: 10,
  },
  contactCard: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    width: '48%', // Adjust as needed for two columns
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 1,
    },
    shadowOpacity: 0.05,
    shadowRadius: 2.22,
    elevation: 3,
    alignItems: 'center',
  },
  contactImage: {
    width: 50,
    height: 50,
    borderRadius: 25,
    marginBottom: 8,
  },
  contactName: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 4,
  },
  contactPosition: {
    fontSize: 12,
    color: '#666',
    marginBottom: 4,
  },
  contactDetail: {
    fontSize: 12,
    color: '#666',
    marginTop: 4,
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

export default LeaderDashboard; 