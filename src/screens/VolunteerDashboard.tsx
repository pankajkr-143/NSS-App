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
  Image,
} from 'react-native';
import { useAuth } from '../contexts/AuthContext';
import DatabaseService, { Event, Notification, Feedback, Attendance, Achievement, Team, Task } from '../services/DatabaseService';

interface VolunteerStats {
  totalEvents: number;
  attendedEvents: number;
  upcomingEvents: number;
  totalHours: number;
  totalTasks: number;
  completedTasks: number;
}

const VolunteerDashboard: React.FC = () => {
  const { user, logout } = useAuth();
  const [stats, setStats] = useState<VolunteerStats>({
    totalEvents: 0,
    attendedEvents: 0,
    upcomingEvents: 0,
    totalHours: 0,
    totalTasks: 0,
    completedTasks: 0,
  });
  const [refreshing, setRefreshing] = useState(false);
  const [events, setEvents] = useState<Event[]>([]);
  const [registrationMap, setRegistrationMap] = useState<Record<number, boolean>>({});
  const [unread, setUnread] = useState<Notification | null>(null);
  const [showNotif, setShowNotif] = useState(false);
  const [myRegisteredEvents, setMyRegisteredEvents] = useState<Event[]>([]);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [showNotifications, setShowNotifications] = useState(false);
  const [showProfile, setShowProfile] = useState(false);
  const [showFeedback, setShowFeedback] = useState(false);
  const [feedbackForm, setFeedbackForm] = useState({
    subject: '',
    message: '',
    eventId: null as number | null,
  });
  const [profileForm, setProfileForm] = useState({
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
  });
  const [userFeedback, setUserFeedback] = useState<Feedback[]>([]);
  const [attendanceHistory, setAttendanceHistory] = useState<Array<Attendance & { eventTitle: string; eventDate: string; eventTime: string; eventLocation: string }>>([]);
  const [eventsByMonth, setEventsByMonth] = useState<Record<string, Event[]>>({});
  const [showAttendanceHistory, setShowAttendanceHistory] = useState(false);
  const [showCalendar, setShowCalendar] = useState(false);
  const [achievements, setAchievements] = useState<Achievement[]>([]);
  const [showAchievements, setShowAchievements] = useState(false);
  const [showAddAchievement, setShowAddAchievement] = useState(false);
  const [achievementForm, setAchievementForm] = useState({
    title: '',
    description: '',
    type: 'certificate' as Achievement['type'],
    date: '',
    issuer: '',
    documentUrl: ''
  });
  const [userTeams, setUserTeams] = useState<Array<Team & { userRole: string; memberCount: number }>>([]);
  const [showTeams, setShowTeams] = useState(false);
  const [assignedTasks, setAssignedTasks] = useState<Array<Task & { assignedByName: string; teamName?: string; isTeamTask?: boolean }>>([]);
  const [nssContacts, setNssContacts] = useState<Array<{ name: string; position: string; phone?: string; email?: string; image?: string }>>([]);
  const [showTasks, setShowTasks] = useState(false);
  const [currentScreen, setCurrentScreen] = useState<'dashboard' | 'events' | 'myEvents' | 'notifications' | 'profile' | 'feedback' | 'attendanceHistory' | 'calendar' | 'achievements' | 'teams' | 'tasks'>('dashboard');

  const loadDashboardData = useCallback(async () => {
    try {
      const allEvents = await DatabaseService.getEvents();
      
      // Calculate volunteer-specific stats
      let attendedEvents = 0;
      let upcomingEvents = 0;
      let totalHours = 0;

      for (const event of allEvents) {
        const attendance = await DatabaseService.getAttendanceByEvent(event.id);
        const userAttendance = attendance.find(a => a.userId === user?.id);
        
        if (userAttendance) {
          if (userAttendance.status === 'present') {
            attendedEvents++;
            totalHours += 2; // Assuming 2 hours per event
          }
        }
        
        if (event.status === 'upcoming') {
          upcomingEvents++;
        }
      }

      // Load tasks for the volunteer (including team tasks)
      const tasks = await DatabaseService.getTasksForUserIncludingTeams(user?.id || 0);
      setAssignedTasks(tasks);

      // Load NSS contacts
      try {
        const contacts = await DatabaseService.getAllNSSContacts();
        setNssContacts(contacts);
      } catch (error) {
        console.warn('Failed to load NSS contacts:', error);
        setNssContacts([]);
      }

      // Load teams
      const teams = await DatabaseService.getUserTeams(user?.id || 0);
      setUserTeams(teams);

      setStats({
        totalEvents: allEvents.length,
        attendedEvents,
        upcomingEvents,
        totalHours,
        totalTasks: tasks.length,
        completedTasks: tasks.filter(t => t.status === 'completed').length,
      });

      setEvents(allEvents);
      setMyRegisteredEvents(allEvents.filter(e => e.status === 'upcoming'));
      
      // Load notifications
      const notifs = await DatabaseService.getNotificationsForUser(user?.id || 0);
      setNotifications(notifs);
      const unreadNotif = notifs.find(n => !n.isRead);
      setUnread(unreadNotif || null);
      
      // Load feedback
      const feedback = await DatabaseService.getFeedbackByUser(user?.id || 0);
      setUserFeedback(feedback);
      
      // Load attendance history
      const attendance = await DatabaseService.getAttendanceByUser(user?.id || 0);
      setAttendanceHistory(attendance);
      
      // Load achievements
      const userAchievements = await DatabaseService.getAchievementsForUser(user?.id || 0);
      setAchievements(userAchievements);
      
      // Load profile data
      if (user) {
        setProfileForm({
          name: user.name,
          fatherName: user.fatherName || '',
          category: user.category || '',
          collegeRollNumber: user.collegeRollNumber || '',
          branch: user.branch || '',
          graduationYear: user.graduationYear || '',
          dob: user.dob || '',
          doj: user.doj || '',
          address: user.address || '',
          email: user.email,
          phone: user.phone,
          college: user.college,
          nssUnit: user.nssUnit,
        });
      }
      
      // Group events by month
      const eventsByMonthMap: Record<string, Event[]> = {};
      allEvents.forEach(event => {
        const month = new Date(event.date).toLocaleDateString('en-US', { year: 'numeric', month: 'long' });
        if (!eventsByMonthMap[month]) {
          eventsByMonthMap[month] = [];
        }
        eventsByMonthMap[month].push(event);
      });
      setEventsByMonth(eventsByMonthMap);
      
    } catch (error) {
      console.error('Error loading dashboard data:', error);
    }
  }, [user?.id]);

  useEffect(() => {
    loadDashboardData();
  }, [loadDashboardData]);

  const loadProfileData = async () => {
    if (user) {
      setProfileForm({
        name: user.name || '',
        fatherName: user.fatherName || '',
        category: user.category || '',
        collegeRollNumber: user.collegeRollNumber || '',
        branch: user.branch || '',
        graduationYear: user.graduationYear || '',
        dob: user.dob || '',
        doj: user.doj || '',
        address: user.address || '',
        email: user.email || '',
        phone: user.phone || '',
        college: user.college || '',
        nssUnit: user.nssUnit || '',
      });
    }
  };

  const getAchievementIcon = (type: string): string => {
    switch (type) {
      case 'certificate': return '🏆';
      case 'role': return '👑';
      case 'award': return '⭐';
      case 'recognition': return '🎖️';
      case 'skill': return '💪';
      case 'other': return '🌟';
      default: return '🏅';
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
          <TouchableOpacity style={styles.logoutButton} onPress={logout}>
            <Text style={styles.logoutButtonText}>🚪 Logout</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Main Content */}
      <ScrollView
        style={styles.content}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      >
        {/* Stats Section */}
        <View style={styles.statsSection}>
          <Text style={styles.sectionTitle}>My Overview</Text>
          <View style={styles.statsGrid}>
            <StatCard title="Total Events" value={stats.totalEvents} color="#2196F3" icon="📅" />
            <StatCard title="Attended Events" value={stats.attendedEvents} color="#4CAF50" icon="✅" />
            <StatCard title="Upcoming Events" value={stats.upcomingEvents} color="#FF9800" icon="⏰" />
            <StatCard title="Total Hours" value={stats.totalHours} color="#9C27B0" icon="⏱️" />
            <StatCard title="Total Tasks" value={stats.totalTasks} color="#607D8B" icon="📋" />
            <StatCard title="Completed Tasks" value={stats.completedTasks} color="#4CAF50" icon="🎯" />
          </View>
        </View>

        {/* Quick Actions */}
        <View style={styles.actionsSection}>
          <Text style={styles.sectionTitle}>Quick Actions</Text>
          <View style={styles.actionsGrid}>
            <QuickActionButton
              title="View Events"
              onPress={() => setCurrentScreen('events')}
              color="#4CAF50"
            />
            <QuickActionButton
              title="My Events"
              onPress={() => setCurrentScreen('myEvents')}
              color="#2196F3"
            />
            <QuickActionButton
              title="Notifications"
              onPress={() => setCurrentScreen('notifications')}
              color="#FF9800"
            />
            <QuickActionButton
              title="My Profile"
              onPress={() => setCurrentScreen('profile')}
              color="#2196F3"
            />
            <QuickActionButton
              title="Submit Feedback"
              onPress={() => setCurrentScreen('feedback')}
              color="#FF9800"
            />
            <QuickActionButton
              title="Attendance History"
              onPress={() => setCurrentScreen('attendanceHistory')}
              color="#9C27B0"
            />
            <QuickActionButton
              title="Event Calendar"
              onPress={() => setCurrentScreen('calendar')}
              color="#607D8B"
            />
            <QuickActionButton
              title="My Achievements"
              onPress={() => setCurrentScreen('achievements')}
              color="#FF9800"
            />
            <QuickActionButton
              title="My Teams"
              onPress={() => setCurrentScreen('teams')}
              color="#795548"
            />
            <QuickActionButton
              title="My Tasks"
              onPress={() => setCurrentScreen('tasks')}
              color="#FF5722"
            />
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

  const renderEvents = () => (
    <View style={{ flex: 1, backgroundColor: '#fff' }}>
      <View style={styles.header}>
        <View style={styles.headerContent}>
          <Text style={[styles.userName, { fontSize: 20 }]}>All Available Events</Text>
          <TouchableOpacity style={styles.logoutButton} onPress={() => setCurrentScreen('dashboard')}>
            <Text style={styles.logoutButtonText}>Back</Text>
          </TouchableOpacity>
        </View>
      </View>
      <ScrollView style={{ padding: 16 }}>
        {events.length === 0 ? (
          <Text style={{ color: '#666' }}>No events available.</Text>
        ) : (
          events.map(ev => (
                  <View key={ev.id} style={styles.eventCard}>
                    <View style={styles.eventHeader}>
                      <Text style={styles.eventTitle}>{ev.title}</Text>
                      <Text style={[styles.eventStatus, ev.status === 'completed' && { color: '#4CAF50', backgroundColor: '#E8F5E8' }]}>{ev.status.toUpperCase()}</Text>
                    </View>
                    <Text style={styles.eventDate}>📅 {ev.date}  ⏰ {ev.time}</Text>
                    <Text style={styles.eventLocation}>📍 {ev.location}</Text>
                    {ev.status === 'upcoming' && (
                registrationMap[ev.id] ? (
                  <Text style={{ color: '#4CAF50', fontWeight: '600', textAlign: 'center', marginTop: 8 }}>✓ Already Registered</Text>
                ) : (
                  <TouchableOpacity style={styles.registerButton} onPress={async () => {
                    await DatabaseService.registerUserForEvent(ev.id, user!.id);
                        await loadDashboardData();
                      }}>
                    <Text style={styles.registerButtonText}>Register</Text>
                      </TouchableOpacity>
                )
                    )}
                  </View>
                ))
              )}
      </ScrollView>
            </View>
  );

  const renderMyEvents = () => (
    <View style={{ flex: 1, backgroundColor: '#fff' }}>
      <View style={styles.header}>
        <View style={styles.headerContent}>
          <Text style={[styles.userName, { fontSize: 20 }]}>My Registered Events</Text>
          <TouchableOpacity style={styles.logoutButton} onPress={() => setCurrentScreen('dashboard')}>
            <Text style={styles.logoutButtonText}>Back</Text>
          </TouchableOpacity>
        </View>
      </View>
      <ScrollView style={{ padding: 16 }}>
        {myRegisteredEvents.length === 0 ? (
          <Text style={{ color: '#666' }}>You haven't registered for any events yet.</Text>
        ) : (
          myRegisteredEvents.map(ev => (
                  <View key={ev.id} style={styles.eventCard}>
                    <View style={styles.eventHeader}>
                      <Text style={styles.eventTitle}>{ev.title}</Text>
                      <Text style={[styles.eventStatus, ev.status === 'completed' && { color: '#4CAF50', backgroundColor: '#E8F5E8' }]}>{ev.status.toUpperCase()}</Text>
                    </View>
                    <Text style={styles.eventDate}>📅 {ev.date}  ⏰ {ev.time}</Text>
                    <Text style={styles.eventLocation}>📍 {ev.location}</Text>
                    {ev.status === 'upcoming' && (
                <TouchableOpacity style={[styles.registerButton, { backgroundColor: '#DC3545' }]} onPress={async () => {
                  await DatabaseService.unregisterUserFromEvent(ev.id, user!.id);
                          await loadDashboardData();
                        }}>
                  <Text style={styles.registerButtonText}>Unregister</Text>
                        </TouchableOpacity>
                    )}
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
          <Text style={[styles.userName, { fontSize: 20 }]}>Notifications</Text>
          <TouchableOpacity style={styles.logoutButton} onPress={() => setCurrentScreen('dashboard')}>
            <Text style={styles.logoutButtonText}>Back</Text>
          </TouchableOpacity>
        </View>
      </View>
      <ScrollView style={{ padding: 16 }}>
            {notifications.length === 0 ? (
              <Text style={{ color: '#666' }}>No notifications available.</Text>
            ) : (
              notifications.map(notification => (
                <View key={notification.id} style={[styles.eventCard, !notification.isRead && { borderLeftWidth: 4, borderLeftColor: '#2196F3' }]}>
                  <View style={styles.eventHeader}>
                    <Text style={styles.eventTitle}>{notification.title}</Text>
                    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                      {!notification.isRead && (
                        <View style={{ backgroundColor: '#2196F3', borderRadius: 8, paddingHorizontal: 6, paddingVertical: 2, marginRight: 8 }}>
                          <Text style={{ color: 'white', fontSize: 10, fontWeight: '600' }}>NEW</Text>
                        </View>
                      )}
                      <Text style={[styles.eventStatus, { fontSize: 12 }]}>{notification.createdAt}</Text>
                    </View>
                  </View>
                  <Text style={styles.eventLocation}>{notification.message}</Text>
                  {!notification.isRead && (
                    <TouchableOpacity style={[styles.registerButton, { backgroundColor: '#4CAF50', marginTop: 8 }]} onPress={async () => {
                      await DatabaseService.markNotificationRead(notification.id);
                      await loadDashboardData();
                    }}>
                      <Text style={styles.registerButtonText}>Mark as Read</Text>
                    </TouchableOpacity>
                  )}
                </View>
              ))
            )}
      </ScrollView>
          </View>
  );

  const renderProfile = () => {
    // Load profile data when this screen is opened
    React.useEffect(() => {
      loadProfileData();
    }, []);
    
    return (
      <View style={{ flex: 1, backgroundColor: '#fff' }}>
        <View style={styles.header}>
          <View style={styles.headerContent}>
            <Text style={[styles.userName, { fontSize: 20 }]}>My Profile</Text>
            <TouchableOpacity style={styles.logoutButton} onPress={() => setCurrentScreen('dashboard')}>
              <Text style={styles.logoutButtonText}>Back</Text>
            </TouchableOpacity>
          </View>
                </View>
        <ScrollView style={{ padding: 16 }}>
          <View style={styles.profileCard}>
            <View style={styles.profileHeader}>
              <View style={styles.avatar}>
                <Text style={styles.avatarText}>{user?.name?.charAt(0) || 'V'}</Text>
                </View>
              <View style={styles.profileInfo}>
                <Text style={styles.profileName}>{user?.name}</Text>
                <Text style={styles.profileEmail}>{user?.email}</Text>
                <Text style={styles.profileCollege}>{user?.college}</Text>
                </View>
                </View>
            <View style={styles.profileDetails}>
              <View style={styles.detailRow}>
                <Text style={styles.detailLabel}>NSS Unit:</Text>
                <Text style={styles.detailValue}>{user?.nssUnit}</Text>
                </View>
              <View style={styles.detailRow}>
                <Text style={styles.detailLabel}>Phone:</Text>
                <Text style={styles.detailValue}>{user?.phone}</Text>
              </View>
              <View style={styles.detailRow}>
                <Text style={styles.detailLabel}>Father's Name:</Text>
                <Text style={styles.detailValue}>{user?.fatherName || 'N/A'}</Text>
                </View>
              <View style={styles.detailRow}>
                <Text style={styles.detailLabel}>Category:</Text>
                <Text style={styles.detailValue}>{user?.category || 'N/A'}</Text>
                </View>
              <View style={styles.detailRow}>
                <Text style={styles.detailLabel}>College Roll Number:</Text>
                <Text style={styles.detailValue}>{user?.collegeRollNumber || 'N/A'}</Text>
                </View>
              <View style={styles.detailRow}>
                <Text style={styles.detailLabel}>Branch:</Text>
                <Text style={styles.detailValue}>{user?.branch || 'N/A'}</Text>
              </View>
              <View style={styles.detailRow}>
                <Text style={styles.detailLabel}>Graduation Year:</Text>
                <Text style={styles.detailValue}>{user?.graduationYear || 'N/A'}</Text>
                </View>
              <View style={styles.detailRow}>
                <Text style={styles.detailLabel}>Date of Birth:</Text>
                <Text style={styles.detailValue}>{user?.dob || 'N/A'}</Text>
                </View>
              <View style={styles.detailRow}>
                <Text style={styles.detailLabel}>Date of Joining:</Text>
                <Text style={styles.detailValue}>{user?.doj || 'N/A'}</Text>
                </View>
              <View style={styles.detailRow}>
                <Text style={styles.detailLabel}>Address:</Text>
                <Text style={styles.detailValue}>{user?.address || 'N/A'}</Text>
              </View>
              </View>
            </View>
          </ScrollView>
        </View>
    );
  };

  const renderFeedback = () => (
    <View style={{ flex: 1, backgroundColor: '#fff' }}>
      <View style={styles.header}>
        <View style={styles.headerContent}>
          <Text style={[styles.userName, { fontSize: 20 }]}>Submit Feedback</Text>
          <TouchableOpacity style={styles.logoutButton} onPress={() => setCurrentScreen('dashboard')}>
            <Text style={styles.logoutButtonText}>Back</Text>
            </TouchableOpacity>
          </View>
      </View>
      <ScrollView style={{ padding: 16 }}>
        <View style={styles.eventCard}>
          <Text style={styles.sectionTitle}>Submit Your Feedback</Text>
                <TextInput
            style={styles.input}
            placeholder="Subject"
                  value={feedbackForm.subject}
                  onChangeText={(text) => setFeedbackForm({ ...feedbackForm, subject: text })}
                />
                <TextInput
            style={[styles.input, { height: 100, textAlignVertical: 'top' }]}
            placeholder="Message"
                  value={feedbackForm.message}
                  onChangeText={(text) => setFeedbackForm({ ...feedbackForm, message: text })}
                  multiline
                />
                  <TouchableOpacity
            style={[styles.registerButton, { backgroundColor: '#4CAF50', marginTop: 16 }]}
                onPress={async () => {
              if (!feedbackForm.subject || !feedbackForm.message) {
                Alert.alert('Error', 'Please fill all fields');
                    return;
                  }
                  try {
                    await DatabaseService.createFeedback({
                      userId: user!.id,
                  subject: feedbackForm.subject,
                  message: feedbackForm.message,
                  status: 'pending',
                });
                    Alert.alert('Success', 'Feedback submitted successfully!');
                    setFeedbackForm({ subject: '', message: '', eventId: null });
                setCurrentScreen('dashboard');
                  } catch (error) {
                    console.error('Error submitting feedback:', error);
                Alert.alert('Error', 'Failed to submit feedback');
                  }
                }}
              >
            <Text style={styles.registerButtonText}>Submit Feedback</Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
        </View>
  );

  const renderAttendanceHistory = () => (
    <View style={{ flex: 1, backgroundColor: '#fff' }}>
      <View style={styles.header}>
        <View style={styles.headerContent}>
          <Text style={[styles.userName, { fontSize: 20 }]}>Attendance History</Text>
          <TouchableOpacity style={styles.logoutButton} onPress={() => setCurrentScreen('dashboard')}>
            <Text style={styles.logoutButtonText}>Back</Text>
            </TouchableOpacity>
          </View>
              </View>
      <ScrollView style={{ padding: 16 }}>
        {attendanceHistory.length === 0 ? (
          <Text style={{ color: '#666' }}>No attendance records found.</Text>
            ) : (
          attendanceHistory.map(record => (
            <View key={record.id} style={styles.eventCard}>
                  <View style={styles.eventHeader}>
                <Text style={styles.eventTitle}>{record.eventTitle}</Text>
                <Text style={[styles.eventStatus, record.status === 'present' && { color: '#4CAF50', backgroundColor: '#E8F5E8' }]}>{record.status.toUpperCase()}</Text>
                    </View>
              <Text style={styles.eventDate}>📅 {record.eventDate}  ⏰ {record.eventTime}</Text>
              <Text style={styles.eventLocation}>📍 {record.eventLocation}</Text>
              <Text style={styles.eventLocation}>Marked at: {record.markedAt}</Text>
                </View>
              ))
            )}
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
        {Object.keys(eventsByMonth).length === 0 ? (
          <Text style={{ color: '#666' }}>No events found.</Text>
        ) : (
          Object.entries(eventsByMonth).map(([month, monthEvents]) => (
            <View key={month} style={styles.eventCard}>
              <Text style={styles.sectionTitle}>{month}</Text>
              {monthEvents.map(ev => (
                <View key={ev.id} style={[styles.eventCard, { marginTop: 8, backgroundColor: '#f8f9fa' }]}>
                  <Text style={styles.eventTitle}>{ev.title}</Text>
                  <Text style={styles.eventDate}>📅 {ev.date}  ⏰ {ev.time}</Text>
                  <Text style={styles.eventLocation}>📍 {ev.location}</Text>
                  <Text style={[styles.eventStatus, ev.status === 'completed' && { color: '#4CAF50' }]}>{ev.status.toUpperCase()}</Text>
                        </View>
                      ))}
                    </View>
          ))
            )}
          </ScrollView>
        </View>
  );

  const renderAchievements = () => (
    <View style={{ flex: 1, backgroundColor: '#fff' }}>
      <View style={styles.header}>
        <View style={styles.headerContent}>
          <Text style={[styles.userName, { fontSize: 20 }]}>My Achievements</Text>
          <TouchableOpacity style={styles.logoutButton} onPress={() => setCurrentScreen('dashboard')}>
            <Text style={styles.logoutButtonText}>Back</Text>
          </TouchableOpacity>
        </View>
      </View>
      <ScrollView style={{ padding: 16 }}>
        <View style={styles.eventCard}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
            <Text style={styles.sectionTitle}>My Achievements</Text>
              <TouchableOpacity
                style={{ backgroundColor: '#4CAF50', padding: 8, borderRadius: 6 }}
                onPress={() => setShowAddAchievement(true)}
              >
                <Text style={{ color: '#fff', fontWeight: 'bold' }}>➕</Text>
              </TouchableOpacity>
            </View>
            {achievements.length === 0 ? (
            <Text style={{ color: '#666' }}>No achievements yet. Add your first one!</Text>
            ) : (
              achievements.map(achievement => (
              <View key={achievement.id} style={[styles.eventCard, { marginTop: 8, backgroundColor: '#f8f9fa' }]}>
                <View style={styles.eventHeader}>
                  <Text style={styles.eventTitle}>{achievement.title}</Text>
                  <Text style={styles.eventStatus}>{getAchievementIcon(achievement.type)}</Text>
                </View>
                <Text style={styles.eventLocation}>{achievement.description}</Text>
                <Text style={styles.eventDate}>📅 {achievement.date}</Text>
                {achievement.issuer && <Text style={styles.eventLocation}>Issuer: {achievement.issuer}</Text>}
                <Text style={[styles.eventStatus, { fontSize: 12, marginTop: 8 }]}>
                  {achievement.verified ? '✅ Verified' : '⏳ Pending Verification'}
                      </Text>
                </View>
              ))
            )}
        </View>
          </ScrollView>
        </View>
  );

  const renderTeams = () => (
    <View style={{ flex: 1, backgroundColor: '#fff' }}>
      <View style={styles.header}>
        <View style={styles.headerContent}>
          <Text style={[styles.userName, { fontSize: 20 }]}>My Teams</Text>
          <TouchableOpacity style={styles.logoutButton} onPress={() => setCurrentScreen('dashboard')}>
            <Text style={styles.logoutButtonText}>Back</Text>
            </TouchableOpacity>
          </View>
              </View>
      <ScrollView style={{ padding: 16 }}>
        {userTeams.length === 0 ? (
          <Text style={{ color: '#666' }}>You are not part of any teams yet.</Text>
        ) : (
          userTeams.map(team => (
            <View key={team.id} style={styles.eventCard}>
              <View style={styles.eventHeader}>
                <Text style={styles.eventTitle}>{team.name}</Text>
                <Text style={styles.eventStatus}>{team.userRole.toUpperCase()}</Text>
              </View>
              <Text style={styles.eventLocation}>{team.description}</Text>
              <Text style={styles.eventDate}>Members: {team.memberCount}</Text>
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
          <Text style={[styles.userName, { fontSize: 20 }]}>My Tasks</Text>
          <TouchableOpacity style={styles.logoutButton} onPress={() => setCurrentScreen('dashboard')}>
            <Text style={styles.logoutButtonText}>Back</Text>
          </TouchableOpacity>
              </View>
              </View>
      <ScrollView style={{ padding: 16 }}>
        {assignedTasks.length === 0 ? (
          <Text style={{ color: '#666' }}>No tasks assigned to you yet.</Text>
        ) : (
          assignedTasks.map(task => (
            <View key={task.id} style={styles.eventCard}>
              <View style={styles.eventHeader}>
                <Text style={styles.eventTitle}>
                  {task.title}
                  {(task as any).isTeamTask && <Text style={{ color: '#FF9800', fontSize: 12 }}> (Team Task)</Text>}
                </Text>
                <Text style={[styles.eventStatus, task.status === 'completed' && { color: '#4CAF50', backgroundColor: '#E8F5E8' }]}>{task.status.toUpperCase()}</Text>
              </View>
              <Text style={styles.eventLocation}>{task.description}</Text>
              <Text style={styles.eventDate}>Assigned by: {task.assignedByName}</Text>
              {task.teamName && (
                <Text style={[styles.eventDate, { color: '#FF9800', fontWeight: '600' }]}>
                  👥 Team: {task.teamName}
                </Text>
              )}
              {task.dueDate && <Text style={styles.eventDate}>Due: {task.dueDate}</Text>}
              {task.status !== 'completed' && (
              <TouchableOpacity 
                  style={[styles.registerButton, { backgroundColor: '#4CAF50', marginTop: 8 }]}
                onPress={async () => {
                    try {
                      const newStatus = task.status === 'pending' ? 'in_progress' : 'completed';
                      await DatabaseService.updateTaskStatus(task.id, newStatus);
                      await loadDashboardData();
                      Alert.alert('Success', `Task marked as ${newStatus}`);
                  } catch (error) {
                      console.error('Error updating task status:', error);
                      Alert.alert('Error', 'Failed to update task status');
                  }
                }}
              >
                  <Text style={styles.registerButtonText}>
                    {task.status === 'pending' ? 'Start Task' : 'Complete Task'}
                  </Text>
              </TouchableOpacity>
              )}
            </View>
          ))
        )}
          </ScrollView>
        </View>
  );

  return (
    <View style={styles.container}>
      {currentScreen === 'dashboard' && renderDashboard()}
      {currentScreen === 'events' && renderEvents()}
      {currentScreen === 'myEvents' && renderMyEvents()}
      {currentScreen === 'notifications' && renderNotifications()}
      {currentScreen === 'profile' && renderProfile()}
      {currentScreen === 'feedback' && renderFeedback()}
      {currentScreen === 'attendanceHistory' && renderAttendanceHistory()}
      {currentScreen === 'calendar' && renderCalendar()}
      {currentScreen === 'achievements' && renderAchievements()}
      {currentScreen === 'teams' && renderTeams()}
      {currentScreen === 'tasks' && renderTasks()}

      {/* Notification Modal */}
      <Modal visible={showNotif} transparent animationType="fade" onRequestClose={() => setShowNotif(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.notificationModal}>
            <Text style={styles.notificationTitle}>{unread?.title}</Text>
            <Text style={styles.notificationMessage}>{unread?.message}</Text>
            <TouchableOpacity style={styles.notificationButton} onPress={() => setShowNotif(false)}>
              <Text style={styles.notificationButtonText}>Close</Text>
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
    backgroundColor: '#4CAF50',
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
  },
  profileSection: {
    padding: 20,
  },
  profileCard: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 20,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 3.84,
    elevation: 5,
  },
  profileHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 20,
  },
  avatar: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#4CAF50',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 15,
  },
  avatarText: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#ffffff',
  },
  profileInfo: {
    flex: 1,
  },
  profileName: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 4,
  },
  profileEmail: {
    fontSize: 14,
    color: '#666',
    marginBottom: 2,
  },
  profileCollege: {
    fontSize: 14,
    color: '#666',
  },
  profileDetails: {
    borderTopWidth: 1,
    borderTopColor: '#f0f0f0',
    paddingTop: 15,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  detailLabel: {
    fontSize: 14,
    color: '#666',
    fontWeight: '500',
  },
  detailValue: {
    fontSize: 14,
    color: '#333',
  },
  statsSection: {
    padding: 20,
    paddingTop: 0,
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
    shadowOpacity: 0.1,
    shadowRadius: 3.84,
    elevation: 5,
  },
  actionButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '600',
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
  registerButton: {
    backgroundColor: '#4CAF50',
    borderRadius: 8,
    paddingVertical: 8,
    paddingHorizontal: 16,
    alignSelf: 'flex-start',
  },
  registerButtonText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '600',
  },
  achievementsSection: {
    padding: 20,
    paddingTop: 0,
  },
  achievementCard: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    flexDirection: 'row',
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
  achievementIcon: {
    fontSize: 24,
    marginRight: 12,
  },
  achievementContent: {
    flex: 1,
  },
  achievementTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 4,
  },
  achievementDesc: {
    fontSize: 14,
    color: '#666',
  },
  feedbackHistorySection: {
    padding: 20,
    paddingTop: 0,
  },
  modalContainer: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  notificationModal: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 20,
    width: '90%',
    alignItems: 'center',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  notificationTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 8,
  },
  notificationMessage: {
    fontSize: 16,
    color: '#555',
    textAlign: 'center',
    marginBottom: 20,
  },
  notificationButton: {
    backgroundColor: '#4CAF50',
    borderRadius: 10,
    paddingVertical: 12,
    paddingHorizontal: 25,
  },
  notificationButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '600',
  },
  input: {
    backgroundColor: '#f0f0f0',
    borderRadius: 10,
    paddingHorizontal: 15,
    paddingVertical: 12,
    fontSize: 16,
    color: '#333',
    borderWidth: 1,
    borderColor: '#e0e0e0',
    marginBottom: 15,
  },
  calendarMonthSection: {
    marginBottom: 20,
  },
  calendarMonthTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 15,
  },
  achievementDate: {
    fontSize: 12,
    color: '#666',
    marginTop: 4,
  },
  achievementIssuer: {
    fontSize: 12,
    color: '#666',
    marginTop: 4,
  },
  achievementStatus: {
    marginTop: 8,
  },
  achievementStatusText: {
    fontSize: 12,
    fontWeight: '600',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  typeSelector: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-around',
    marginTop: 8,
  },
  typeOption: {
    backgroundColor: '#f0f0f0',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginVertical: 4,
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  typeOptionSelected: {
    backgroundColor: '#4CAF50',
    borderColor: '#4CAF50',
  },
  typeOptionText: {
    fontSize: 14,
    color: '#333',
  },
  typeOptionTextSelected: {
    color: '#ffffff',
    fontWeight: '600',
  },
  teamsSection: {
    padding: 20,
    paddingTop: 0,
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
  },
  teamName: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 4,
  },
  teamDescription: {
    fontSize: 14,
    color: '#666',
    marginBottom: 8,
  },
  teamInfo: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  teamRole: {
    fontSize: 14,
    color: '#666',
  },
  teamMembers: {
    fontSize: 14,
    color: '#666',
  },
  tasksSection: {
    padding: 20,
    paddingTop: 0,
  },
  taskCard: {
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
  taskHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  taskTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#333',
  },
  taskStatusContainer: {
    alignItems: 'flex-end',
  },
  taskStatus: {
    fontSize: 10,
    fontWeight: '600',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  taskDescription: {
    fontSize: 14,
    color: '#666',
    marginBottom: 8,
  },
  taskAssignee: {
    fontSize: 14,
    color: '#666',
    marginBottom: 4,
  },
  taskTeam: {
    fontSize: 14,
    color: '#666',
  },
  taskDueDate: {
    fontSize: 14,
    color: '#FF9800',
    fontWeight: '600',
    marginTop: 8,
  },
  taskActions: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginTop: 15,
  },
  inputRow: {
    marginBottom: 15,
  },
  inputLabel: {
    fontSize: 16,
    color: '#666',
    fontWeight: '500',
    marginBottom: 8,
  },
  textInput: {
    backgroundColor: '#f0f0f0',
    borderRadius: 10,
    paddingHorizontal: 15,
    paddingVertical: 12,
    fontSize: 16,
    color: '#333',
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  editButton: {
    backgroundColor: '#2196F3',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 20,
  },
  editButtonText: {
    color: '#ffffff',
    fontSize: 18,
    fontWeight: '600',
  },
  editActions: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginTop: 20,
  },
  eventSelector: {
    marginTop: 8,
  },
  eventOption: {
    backgroundColor: '#f0f0f0',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  eventOptionSelected: {
    backgroundColor: '#4CAF50',
    borderColor: '#4CAF50',
  },
  eventOptionText: {
    fontSize: 14,
    color: '#333',
    textAlign: 'center',
  },
  eventOptionTextSelected: {
    color: '#ffffff',
    fontWeight: '600',
  },
  feedbackStatusContainer: {
    alignItems: 'flex-end',
  },
  feedbackStatus: {
    fontSize: 10,
    fontWeight: '600',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  completedStatus: {
    backgroundColor: '#E8F5E8',
    color: '#4CAF50',
  },
  nssContactsSection: {
    padding: 20,
    paddingTop: 0,
    backgroundColor: '#f0f0f0',
    borderTopWidth: 1,
    borderTopColor: '#e0e0e0',
  },
  contactsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-around',
  },
  contactCard: {
    backgroundColor: '#ffffff',
    borderRadius: 10,
    padding: 15,
    margin: 8,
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
    fontSize: 14,
    color: '#666',
    marginBottom: 8,
  },
  contactDetail: {
    fontSize: 14,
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

export default VolunteerDashboard; 