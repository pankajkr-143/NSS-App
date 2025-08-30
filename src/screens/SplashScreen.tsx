import React, { useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Dimensions,
  StatusBar,
  Image,
} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import DatabaseService from '../services/DatabaseService';

const { width, height } = Dimensions.get('window');

interface SplashScreenProps {
  onInitializationComplete: () => void;
}

const SplashScreen: React.FC<SplashScreenProps> = ({ onInitializationComplete }) => {
  useEffect(() => {
    initializeApp();
  }, []);

  const initializeApp = async () => {
    try {
      // Initialize database
      await DatabaseService.initDatabase();
      
      // Simulate loading time for better UX
      setTimeout(() => {
        onInitializationComplete();
      }, 2000);
    } catch (error) {
      console.error('App initialization error:', error);
      // Still proceed after delay even if there's an error
      setTimeout(() => {
        onInitializationComplete();
      }, 2000);
    }
  };

  return (
    <LinearGradient
      colors={['#1e3c72', '#2a5298', '#4a90e2']}
      style={styles.container}
    >
      <StatusBar barStyle="light-content" backgroundColor="#1e3c72" />
      
      <View style={styles.content}>
        {/* NSS Logo */}
        <View style={styles.logoContainer}>
          <Image source={require('../assets/image.png')} style={styles.logo} />
        </View>

        {/* App Title */}
        <Text style={styles.title}>NSS Unit Management</Text>
        <Text style={styles.subtitle}>Digital Solutions for NSS Activities</Text>

        {/* College Info */}
        <View style={styles.collegeInfo}>
          <Text style={styles.collegeName}>TIT TECHNOCRATS GROUP</Text>
          <Text style={styles.collegeLocation}>Bhopal, Madhya Pradesh</Text>
        </View>

        {/* Loading Indicator */}
        <View style={styles.loadingContainer}>
          <View style={styles.loadingDot} />
          <View style={[styles.loadingDot, styles.loadingDot2]} />
          <View style={[styles.loadingDot, styles.loadingDot3]} />
        </View>

        {/* Version Info */}
        <Text style={styles.version}>Version 1.0.0</Text>

        {/* Developer Organization Details */}
        <View style={styles.developerSection}>
          <Text style={styles.developerTitle}>🚀 Developed by</Text>
          <Text style={styles.companyName}>Macky's Tech</Text>
          <Text style={styles.companyWebsite}>www.mackystech.vercel.app</Text>
          <Text style={styles.founderName}>Founder: Er. Pankaj Kumar</Text>
        </View>
      </View>
    </LinearGradient>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  content: {
    alignItems: 'center',
    paddingHorizontal: 40,
  },
  logoContainer: {
    marginBottom: 40,
  },
  logo: {
    width: 120,
    height: 120,
    resizeMode: 'contain',
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#ffffff',
    textAlign: 'center',
    marginBottom: 8,
    letterSpacing: 1,
  },
  subtitle: {
    fontSize: 16,
    color: 'rgba(255, 255, 255, 0.8)',
    textAlign: 'center',
    marginBottom: 60,
  },
  collegeInfo: {
    alignItems: 'center',
    marginBottom: 60,
  },
  collegeName: {
    fontSize: 18,
    fontWeight: '600',
    color: '#ffffff',
    marginBottom: 4,
  },
  collegeLocation: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.7)',
  },
  loadingContainer: {
    flexDirection: 'row',
    marginBottom: 40,
  },
  loadingDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#ffffff',
    marginHorizontal: 4,
    opacity: 0.6,
  },
  loadingDot2: {
    opacity: 0.8,
  },
  loadingDot3: {
    opacity: 1,
  },
  version: {
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.5)',
    position: 'absolute',
    bottom: 40,
  },
  developerSection: {
    alignItems: 'center',
    marginTop: 40,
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

export default SplashScreen; 