import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Modal,
  Image,
} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import { useAuth } from '../contexts/AuthContext';
import DatabaseService from '../services/DatabaseService';
import DatePickerField from '../components/DatePickerField';
import { ensureYMD } from '../utils/helpers';

const LoginScreen: React.FC = () => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const { login } = useAuth();
  const [showVolunteerModal, setShowVolunteerModal] = useState(false);
  const [volunteerForm, setVolunteerForm] = useState({
    name: '',
    fatherName: '',
    category: '',
    mobile: '',
    email: '',
    collegeRollNumber: '',
    branch: '',
    graduationYear: '',
    dob: '',
    doj: '',
    address: '',
    password: '',
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleLogin = async () => {
    if (!username.trim() || !password.trim()) {
      Alert.alert('Error', 'Please enter both username and password');
      return;
    }

    setIsLoading(true);
    try {
      const success = await login(username.trim(), password);
      if (!success) {
        Alert.alert('Login Failed', 'Invalid credentials or account not approved');
      }
    } catch (error) {
      Alert.alert('Error', 'An error occurred during login');
    } finally {
      setIsLoading(false);
    }
  };

  const handleDemoLogin = (role: 'admin' | 'leader' | 'volunteer') => {
    let demoUsername = '';
    let demoPassword = '';

    switch (role) {
      case 'admin':
        demoUsername = 'admin';
        demoPassword = 'admin123';
        break;
      case 'leader':
        demoUsername = 'leader';
        demoPassword = 'leader123';
        break;
      case 'volunteer':
        demoUsername = 'volunteer';
        demoPassword = 'volunteer123';
        break;
    }

    setUsername(demoUsername);
    setPassword(demoPassword);
  };

  const handleVolunteerSubmit = async () => {
    // Basic validation
    if (!volunteerForm.name || !volunteerForm.mobile || !volunteerForm.email || !volunteerForm.collegeRollNumber || !volunteerForm.password) {
      Alert.alert('Error', 'Please fill all required fields (Name, Mobile, Email, Roll Number, Password)');
      return;
    }
    setIsSubmitting(true);
    try {
      console.log('Creating volunteer with data:', volunteerForm);
      
      const userId = await DatabaseService.createUser({
        username: volunteerForm.collegeRollNumber,
        password: volunteerForm.password,
        role: 'volunteer',
        name: volunteerForm.name,
        fatherName: volunteerForm.fatherName || '',
        category: volunteerForm.category || '',
        collegeRollNumber: volunteerForm.collegeRollNumber,
        branch: volunteerForm.branch || '',
        graduationYear: volunteerForm.graduationYear || '',
        dob: volunteerForm.dob || '',
        doj: volunteerForm.doj || '',
        address: volunteerForm.address || '',
        email: volunteerForm.email,
        phone: volunteerForm.mobile,
        college: 'Default College', // Set default values
        nssUnit: 'NSS Unit 1',
        isApproved: false,
      });
      
      console.log('Volunteer created successfully with ID:', userId);
      Alert.alert('Success', 'Registration submitted! Awaiting admin approval.');
      setShowVolunteerModal(false);
      setVolunteerForm({
        name: '', fatherName: '', category: '', mobile: '', email: '', collegeRollNumber: '', branch: '', graduationYear: '', dob: '', doj: '', address: '', password: '',
      });
    } catch (error) {
      console.error('Volunteer registration error:', error);
      Alert.alert('Error', `Registration failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <LinearGradient
      colors={['#1e3c72', '#2a5298', '#4a90e2']}
      style={styles.container}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.keyboardView}
      >
        <ScrollView contentContainerStyle={styles.scrollContent}>
          <View style={styles.content}>
            {/* Header */}
            <View style={styles.header}>
              <Image source={require('../assets/image.png')} style={styles.logo} />
              <Text style={styles.title}>Welcome Back</Text>
              <Text style={styles.subtitle}>Sign in to your NSS account</Text>
            </View>

            {/* Login Form */}
            <View style={styles.form}>
              <View style={styles.inputContainer}>
                <Text style={styles.label}>Username</Text>
                <TextInput
                  style={styles.input}
                  value={username}
                  onChangeText={setUsername}
                  placeholder="Enter your username"
                  placeholderTextColor="#999"
                  autoCapitalize="none"
                  autoCorrect={false}
                />
              </View>

              <View style={styles.inputContainer}>
                <Text style={styles.label}>Password</Text>
                <TextInput
                  style={styles.input}
                  value={password}
                  onChangeText={setPassword}
                  placeholder="Enter your password"
                  placeholderTextColor="#999"
                  secureTextEntry
                  autoCapitalize="none"
                />
              </View>

              <TouchableOpacity
                style={[styles.loginButton, isLoading && styles.loginButtonDisabled]}
                onPress={handleLogin}
                disabled={isLoading}
              >
                <Text style={styles.loginButtonText}>
                  {isLoading ? 'Signing In...' : 'Sign In'}
                </Text>
              </TouchableOpacity>
            </View>

            {/* Demo Login Buttons */}
            <View style={styles.demoSection}>
              <Text style={styles.demoTitle}>Quick Demo Login</Text>
              <View style={styles.demoButtons}>
                <TouchableOpacity
                  style={[styles.demoButton, styles.adminButton]}
                  onPress={() => handleDemoLogin('admin')}
                >
                  <Text style={styles.demoButtonText}>Admin</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.demoButton, styles.leaderButton]}
                  onPress={() => handleDemoLogin('leader')}
                >
                  <Text style={styles.demoButtonText}>Leader</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.demoButton, styles.volunteerButton]}
                  onPress={() => handleDemoLogin('volunteer')}
                >
                  <Text style={styles.demoButtonText}>Volunteer</Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* Be Volunteer Button */}
            <TouchableOpacity style={{ marginTop: 20, backgroundColor: '#28a745', borderRadius: 8, padding: 14 }} onPress={() => setShowVolunteerModal(true)}>
              <Text style={{ color: '#fff', fontWeight: 'bold', textAlign: 'center', fontSize: 16 }}>Be Volunteer (Join Us)</Text>
            </TouchableOpacity>

            {/* Footer */}
            <View style={styles.footer}>
              <Text style={styles.footerText}>
                Don't have an account? Contact your NSS coordinator
              </Text>
            </View>

            {/* Developer Organization Details */}
            <View style={styles.developerSection}>
              <Text style={styles.developerTitle}>🚀 Developed by</Text>
              <Text style={styles.companyName}>Macky's Tech</Text>
              <Text style={styles.companyWebsite}>www.mackystech.vercel.app</Text>
              <Text style={styles.founderName}>Founder: Er. Pankaj Kumar</Text>
            </View>
          </View>
        </ScrollView>
        {/* Volunteer Registration Modal */}
        <Modal visible={showVolunteerModal} animationType="slide" onRequestClose={() => setShowVolunteerModal(false)}>
          <ScrollView contentContainerStyle={{ padding: 24, backgroundColor: '#fff', flexGrow: 1 }}>
            <Text style={{ fontSize: 22, fontWeight: 'bold', marginBottom: 18, color: '#1e3c72', textAlign: 'center' }}>Volunteer Registration</Text>
            <TextInput style={styles.input} placeholder="Full Name *" value={volunteerForm.name} onChangeText={t => setVolunteerForm({ ...volunteerForm, name: t })} />
            <TextInput style={styles.input} placeholder="Father Name" value={volunteerForm.fatherName} onChangeText={t => setVolunteerForm({ ...volunteerForm, fatherName: t })} />
            <TextInput style={styles.input} placeholder="Category" value={volunteerForm.category} onChangeText={t => setVolunteerForm({ ...volunteerForm, category: t })} />
            <TextInput style={styles.input} placeholder="Mobile Number *" value={volunteerForm.mobile} onChangeText={t => setVolunteerForm({ ...volunteerForm, mobile: t })} keyboardType="phone-pad" />
            <TextInput style={styles.input} placeholder="Email Id *" value={volunteerForm.email} onChangeText={t => setVolunteerForm({ ...volunteerForm, email: t })} keyboardType="email-address" />
            <TextInput style={styles.input} placeholder="College Roll Number * (used as username)" value={volunteerForm.collegeRollNumber} onChangeText={t => setVolunteerForm({ ...volunteerForm, collegeRollNumber: t })} />
            <TextInput style={styles.input} placeholder="Branch" value={volunteerForm.branch} onChangeText={t => setVolunteerForm({ ...volunteerForm, branch: t })} />
            <TextInput style={styles.input} placeholder="Graduation Passed Year" value={volunteerForm.graduationYear} onChangeText={t => setVolunteerForm({ ...volunteerForm, graduationYear: t })} keyboardType="numeric" />
            <DatePickerField
              label="Date of Birth (YYYY-MM-DD)"
              value={volunteerForm.dob}
              onChange={(t) => setVolunteerForm({ ...volunteerForm, dob: ensureYMD(t) })}
            />
            <DatePickerField
              label="Date of Joining (YYYY-MM-DD)"
              value={volunteerForm.doj}
              onChange={(t) => setVolunteerForm({ ...volunteerForm, doj: ensureYMD(t) })}
            />
            <TextInput style={styles.input} placeholder="Address" value={volunteerForm.address} onChangeText={t => setVolunteerForm({ ...volunteerForm, address: t })} multiline />
            <TextInput style={styles.input} placeholder="Set Password *" value={volunteerForm.password} onChangeText={t => setVolunteerForm({ ...volunteerForm, password: t })} secureTextEntry />
            <TouchableOpacity style={{ marginTop: 18, backgroundColor: '#1e3c72', borderRadius: 8, padding: 14 }} onPress={handleVolunteerSubmit} disabled={isSubmitting}>
              <Text style={{ color: '#fff', fontWeight: 'bold', textAlign: 'center', fontSize: 16 }}>{isSubmitting ? 'Submitting...' : 'Submit'}</Text>
            </TouchableOpacity>
            <TouchableOpacity style={{ marginTop: 10, backgroundColor: '#F44336', borderRadius: 8, padding: 14 }} onPress={() => setShowVolunteerModal(false)}>
              <Text style={{ color: '#fff', fontWeight: 'bold', textAlign: 'center', fontSize: 16 }}>Cancel</Text>
            </TouchableOpacity>
          </ScrollView>
        </Modal>
      </KeyboardAvoidingView>
    </LinearGradient>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  keyboardView: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
  },
  content: {
    paddingHorizontal: 30,
    paddingVertical: 40,
  },
  header: {
    alignItems: 'center',
    marginBottom: 40,
  },
  logo: {
    width: 80,
    height: 80,
    resizeMode: 'contain',
    marginBottom: 20,
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#ffffff',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 16,
    color: 'rgba(255, 255, 255, 0.8)',
    textAlign: 'center',
  },
  form: {
    marginBottom: 30,
  },
  inputContainer: {
    marginBottom: 20,
  },
  label: {
    fontSize: 16,
    fontWeight: '600',
    color: '#ffffff',
    marginBottom: 8,
  },
  input: {
    backgroundColor: 'rgba(255, 255, 255, 0.9)',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 16,
    color: '#333',
  },
  loginButton: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    paddingVertical: 16,
    alignItems: 'center',
    marginTop: 10,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
    elevation: 5,
  },
  loginButtonDisabled: {
    opacity: 0.6,
  },
  loginButtonText: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1e3c72',
  },
  demoSection: {
    marginBottom: 30,
  },
  demoTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#ffffff',
    textAlign: 'center',
    marginBottom: 15,
  },
  demoButtons: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  demoButton: {
    flex: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    borderRadius: 8,
    paddingVertical: 12,
    paddingHorizontal: 8,
    marginHorizontal: 4,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.3)',
  },
  adminButton: {
    backgroundColor: 'rgba(220, 53, 69, 0.8)',
  },
  leaderButton: {
    backgroundColor: 'rgba(255, 193, 7, 0.8)',
  },
  volunteerButton: {
    backgroundColor: 'rgba(40, 167, 69, 0.8)',
  },
  demoButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#ffffff',
  },
  footer: {
    alignItems: 'center',
  },
  footerText: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.7)',
    textAlign: 'center',
  },
  developerSection: {
    alignItems: 'center',
    marginTop: 30,
    paddingTop: 20,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.2)',
  },
  developerTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: 'rgba(255, 255, 255, 0.9)',
    marginBottom: 8,
  },
  companyName: {
    fontSize: 18,
    fontWeight: '600',
    color: '#ffffff',
    marginBottom: 4,
  },
  companyWebsite: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.8)',
    marginBottom: 4,
    textDecorationLine: 'underline',
  },
  founderName: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.7)',
  },
});

export default LoginScreen; 