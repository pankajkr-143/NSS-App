/**
 * Sample React Native App
 * https://github.com/facebook/react-native
 *
 * @format
 */

import React, { useState, useEffect } from 'react';
import { StatusBar, StyleSheet, View } from 'react-native';
import { AuthProvider, useAuth } from './src/contexts/AuthContext';
import SplashScreen from './src/screens/SplashScreen';
import LoginScreen from './src/screens/LoginScreen';
import AdminDashboard from './src/screens/AdminDashboard';
import LeaderDashboard from './src/screens/LeaderDashboard';
import VolunteerDashboard from './src/screens/VolunteerDashboard';

const AppContent: React.FC = () => {
  const { user, isLoading } = useAuth();
  const [isInitialized, setIsInitialized] = useState(false);

  if (!isInitialized) {
    return <SplashScreen onInitializationComplete={() => setIsInitialized(true)} />;
  }

  if (isLoading) {
  return (
      <View style={styles.loadingContainer}>
        <StatusBar barStyle="light-content" backgroundColor="#1e3c72" />
    </View>
  );
}

  if (!user) {
    return <LoginScreen />;
  }

  // Render role-specific dashboard
  switch (user.role) {
    case 'admin':
      return <AdminDashboard />;
    case 'leader':
      return <LeaderDashboard />;
    case 'volunteer':
      return <VolunteerDashboard />;
    default:
      return <LoginScreen />;
  }
};

const App: React.FC = () => {
  return (
    <AuthProvider>
      <StatusBar barStyle="light-content" backgroundColor="#1e3c72" />
      <AppContent />
    </AuthProvider>
  );
};

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    backgroundColor: '#1e3c72',
  },
});

export default App;
