# NSS Unit Management Mobile App

A comprehensive React Native mobile application for managing National Service Scheme (NSS) activities in colleges. This app provides role-based dashboards for Administrators, Leaders, and Volunteers with offline-capable SQLite database support.

## 🎯 Features

### ✅ **Currently Implemented**
- **Authentication System** - Secure login with role-based access
- **SQLite Database** - Offline-capable local storage
- **Role-based Dashboards** - Tailored interfaces for each user type
- **User Management** - Complete CRUD operations for all users
- **Event Management** - Full event lifecycle management
- **Attendance System** - Digital attendance marking and tracking
- **Modern UI/UX** - Professional, responsive design
- **Data Clearing** - Complete data reset functionality
- **Fresh Start** - Clean database with only admin user

### 🔐 Authentication & User Management
- Role-based login system (Admin, Leader, Volunteer)
- Secure user authentication with SQLite storage
- User approval system for new registrations
- Profile management with editable information

### 📊 Admin Dashboard (Fully Functional)
- **User Management** - Complete CRUD operations
  - Add new users (Admin, Leader, Volunteer)
  - Edit user profiles and roles
  - Approve/Disapprove user accounts
  - Delete users (except admins)
  - View all user details and status
- **Event Management** - Complete event lifecycle
  - Create new events with full details
  - Edit existing events
  - Assign leaders to events
  - Set event status (upcoming, ongoing, completed)
  - Delete events with cascade cleanup
  - View event participation statistics
- **Dashboard Overview** - Real-time statistics
- **Data Management** - Clear all data functionality
- **Real-time Updates** - Pull-to-refresh on all screens

### 👥 Leader Dashboard
- View and manage assigned volunteers
- Mark and track attendance
- Create and manage NSS events
- Send updates and notifications
- Access participation reports
- Event calendar management

### 🎯 Volunteer Dashboard
- Personal profile with NSS details
- Register for events and mark participation
- View event calendar and upcoming programs
- Submit feedback and suggestions
- Track attendance history and achievements
- Receive notifications and updates

### 📱 Core Features
- **Offline Support**: SQLite database for offline functionality
- **Modern UI/UX**: Clean, responsive design with role-specific themes
- **Real-time Updates**: Live data synchronization
- **Push Notifications**: Local notification system
- **Event Management**: Comprehensive event creation and tracking
- **Attendance System**: Digital attendance marking and tracking
- **Reports & Analytics**: Detailed participation and activity reports

## 🛠️ Tech Stack

- **Frontend**: React Native 0.80.2
- **Database**: SQLite (react-native-sqlite-storage)
- **Storage**: In-memory storage for session management (AsyncStorage ready)
- **State Management**: React Context API
- **UI Components**: Custom components with modern design
- **Styling**: react-native-linear-gradient for beautiful gradients
- **Navigation**: Simple screen-based navigation (ready for React Navigation)
- **Notifications**: Local notification system (ready for implementation)

## 📋 Prerequisites

- Node.js (>= 18)
- React Native CLI
- Android Studio (for Android development)
- Xcode (for iOS development, macOS only)
- JDK 11 or newer

## 🚀 Installation & Setup

### 1. Clone the Repository
```bash
git clone <repository-url>
cd MyAndroidApp
```

### 2. Install Dependencies
```bash
npm install
```

### 3. iOS Setup (macOS only)
```bash
cd ios
pod install
cd ..
```

### 4. Android Setup
Make sure you have Android Studio installed and configured with:
- Android SDK
- Android SDK Platform-Tools
- Android Emulator or physical device

### 5. Run the Application

#### For Android:
```bash
npm run android
```

#### For iOS:
```bash
npm run ios
```

## 🔑 Demo Credentials

The app starts with a clean database and only the admin account:

### Admin Account (Default)
- **Username**: `admin`
- **Password**: `admin123`
- **Role**: Administrator

### Creating Additional Users
Use the Admin Dashboard to create:
- **Leaders** - Can manage events and volunteers
- **Volunteers** - Can participate in events and track attendance

All new users are automatically approved by the admin.

## 📱 App Structure

```
src/
├── components/          # Reusable UI components
│   ├── StatCard.tsx
│   └── QuickActionButton.tsx
├── screens/            # Screen components
│   ├── SplashScreen.tsx
│   ├── LoginScreen.tsx
│   ├── AdminDashboard.tsx
│   ├── AdminUserManagement.tsx
│   ├── AdminEventManagement.tsx
│   ├── LeaderDashboard.tsx
│   └── VolunteerDashboard.tsx
├── services/           # Business logic and API services
│   └── DatabaseService.ts
├── contexts/           # React Context providers
│   └── AuthContext.tsx
├── utils/              # Utility functions
│   ├── helpers.ts
│   └── Storage.ts
├── types/              # TypeScript type definitions
└── assets/             # Images, fonts, etc.
```

## 🗄️ Database Schema

The app uses SQLite with the following main tables:

- **users**: User accounts and profiles
- **events**: NSS events and activities
- **attendance**: Event attendance records
- **notifications**: System notifications
- **feedback**: User feedback and suggestions

## 🎨 UI/UX Design

- **Color Scheme**: Professional blue gradient theme
- **Role-based Colors**:
  - Admin: Blue (#1e3c72)
  - Leader: Orange (#FF9800)
  - Volunteer: Green (#4CAF50)
- **Modern Design**: Card-based layouts with shadows
- **Responsive**: Adapts to different screen sizes
- **Accessible**: High contrast and readable fonts

## 🔧 Configuration

### College Information
Update college details in the splash screen:
```typescript
// src/screens/SplashScreen.tsx
<Text style={styles.collegeName}>Your College Name</Text>
<Text style={styles.collegeLocation}>City, State</Text>
```

### Database Configuration
Database settings can be modified in:
```typescript
// src/services/DatabaseService.ts
this.database = await SQLite.openDatabase({
  name: 'NSSDatabase.db',
  location: 'default',
});
```

## 📊 Features Roadmap

### Phase 1 (Current)
- ✅ Basic authentication system
- ✅ Role-based dashboards
- ✅ SQLite database integration
- ✅ User management
- ✅ Event management (basic)

### Phase 2 (Planned)
- 🔄 Advanced event management
- 🔄 Attendance marking system
- 🔄 Notification system
- 🔄 Reports and analytics
- 🔄 Profile editing

### Phase 3 (Future)
- 📅 Calendar integration
- 📅 Push notifications
- 📅 Offline sync
- 📅 Advanced reporting
- 📅 Multi-language support

## 🗑️ Data Management

### Clear All Data

The app provides multiple ways to clear all data:

#### Option 1: Through Admin Dashboard
1. Log in as an admin user
2. Navigate to the Admin Dashboard
3. Click the "Clear All Data" button
4. Confirm the action

#### Option 2: Command Line Script
```bash
npm run clear-data
```

#### Option 3: Manual Database Reset
```bash
# Stop the app first
# Delete database files manually
rm -f NSSDatabase.db*
# Restart the app
npm start
```

### What Gets Cleared
- All user accounts (except default admin)
- All events and activities
- All attendance records
- All notifications
- All feedback submissions
- User session data

### After Clearing Data
The app will automatically recreate:
- Default admin account (admin/admin123)
- Default leader account (leader/leader123)
- Default volunteer account (volunteer/volunteer123)
- Sample events for demonstration

## 🐛 Troubleshooting

### Common Issues

1. **SQLite not working on Android**
   - Ensure you have the latest react-native-sqlite-storage
   - Check Android permissions in AndroidManifest.xml

2. **Build errors**
   - Clean and rebuild: `cd android && ./gradlew clean && cd ..`
   - Reset Metro cache: `npx react-native start --reset-cache`

3. **iOS build issues**
   - Run `cd ios && pod install && cd ..`
   - Clean build folder in Xcode

4. **Data persistence issues**
   - Clear all data: `npm run clear-data`
   - Restart the app completely

### Debug Mode
Enable SQLite debug mode in DatabaseService.ts:
```typescript
SQLite.DEBUG(true);
```

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests if applicable
5. Submit a pull request

## 📄 License

This project is licensed under the MIT License - see the LICENSE file for details.

## 📞 Support

For support and questions:
- Create an issue in the repository
- Contact the development team
- Check the documentation

## 🙏 Acknowledgments

- React Native community
- SQLite contributors
- NSS community for requirements and feedback

---

**Built with ❤️ for NSS Units across India**
# NSS-App
