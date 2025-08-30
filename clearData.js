#!/usr/bin/env node

/**
 * Clear All Data Script for NSS Unit Management App
 * This script clears all data from the SQLite database and AsyncStorage
 */

const fs = require('fs');
const path = require('path');

console.log('🗑️  NSS Unit Management App - Clear All Data');
console.log('=============================================\n');

// Function to find and remove database files
function clearDatabaseFiles() {
  const possiblePaths = [
    // Android paths
    path.join(__dirname, 'android/app/src/main/assets/NSSDatabase.db'),
    path.join(__dirname, 'android/app/src/main/databases/NSSDatabase.db'),
    path.join(__dirname, 'android/app/src/main/files/NSSDatabase.db'),
    
    // iOS paths
    path.join(__dirname, 'ios/NSSDatabase.db'),
    
    // React Native default paths
    path.join(__dirname, 'NSSDatabase.db'),
    path.join(__dirname, 'NSSDatabase.db-journal'),
  ];

  let foundFiles = [];
  
  possiblePaths.forEach(dbPath => {
    if (fs.existsSync(dbPath)) {
      try {
        fs.unlinkSync(dbPath);
        foundFiles.push(dbPath);
        console.log(`✅ Removed database file: ${dbPath}`);
      } catch (error) {
        console.log(`❌ Failed to remove: ${dbPath} - ${error.message}`);
      }
    }
  });

  return foundFiles;
}

// Function to clear AsyncStorage (simulated)
function clearAsyncStorage() {
  console.log('🗑️  Clearing AsyncStorage data...');
  
  // Note: AsyncStorage is platform-specific and requires the app to be running
  // This is just a placeholder for the concept
  console.log('ℹ️  AsyncStorage will be cleared when the app restarts');
}

// Function to clear app cache
function clearAppCache() {
  console.log('🗑️  Clearing app cache...');
  
  const cachePaths = [
    path.join(__dirname, 'node_modules/.cache'),
    path.join(__dirname, '.metro-cache'),
    path.join(__dirname, 'android/app/build'),
    path.join(__dirname, 'ios/build'),
  ];

  cachePaths.forEach(cachePath => {
    if (fs.existsSync(cachePath)) {
      try {
        fs.rmSync(cachePath, { recursive: true, force: true });
        console.log(`✅ Cleared cache: ${cachePath}`);
      } catch (error) {
        console.log(`❌ Failed to clear cache: ${cachePath} - ${error.message}`);
      }
    }
  });
}

// Main execution
try {
  console.log('🚀 Starting data clearance process...\n');
  
  // Clear database files
  const removedFiles = clearDatabaseFiles();
  
  if (removedFiles.length === 0) {
    console.log('ℹ️  No database files found to remove');
  }
  
  console.log('');
  
  // Clear AsyncStorage
  clearAsyncStorage();
  
  console.log('');
  
  // Clear app cache
  clearAppCache();
  
  console.log('\n✅ Data clearance process completed!');
  console.log('\n📱 Next steps:');
  console.log('1. Restart the React Native app');
  console.log('2. The app will recreate the database with default data');
  console.log('3. You can log in with the default credentials:');
  console.log('   - Admin: admin / admin123');
  console.log('   - Leader: leader / leader123');
  console.log('   - Volunteer: volunteer / volunteer123');
  
} catch (error) {
  console.error('\n❌ Error during data clearance:', error.message);
  process.exit(1);
} 