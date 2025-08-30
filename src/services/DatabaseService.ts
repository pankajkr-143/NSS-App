import SQLite from 'react-native-sqlite-storage';

SQLite.DEBUG(true);
SQLite.enablePromise(true);

export interface User {
  id: number;
  username: string;
  password: string;
  role: 'admin' | 'leader' | 'volunteer';
  name: string;
  fatherName?: string;
  category?: string;
  collegeRollNumber?: string;
  branch?: string;
  graduationYear?: string;
  dob?: string;
  doj?: string;
  address?: string;
  email: string;
  phone: string;
  college: string;
  nssUnit: string;
  isApproved: boolean;
  createdAt: string;
}

export interface Event {
  id: number;
  title: string;
  description: string;
  date: string;
  time: string;
  location: string;
  leaderId: number;
  maxParticipants: number;
  currentParticipants: number;
  status: 'upcoming' | 'ongoing' | 'completed';
  createdAt: string;
}

export interface Attendance {
  id: number;
  eventId: number;
  userId: number;
  status: 'present' | 'absent' | 'late';
  markedBy: number;
  markedAt: string;
}

export interface Notification {
  id: number;
  title: string;
  message: string;
  type: 'announcement' | 'event' | 'reminder';
  sentBy: number;
  sentTo: number | null; // null for broadcast
  isRead: boolean;
  createdAt: string;
}

export interface Feedback {
  id: number;
  userId: number;
  eventId?: number; // Optional event reference
  subject: string;
  message: string;
  status: 'pending' | 'reviewed' | 'resolved';
  createdAt: string;
  // Additional fields for display
  userName?: string;
  userEmail?: string;
  eventTitle?: string;
}

export interface Task {
  id: number;
  title: string;
  description: string;
  assignedTo: number | null;
  assignedBy: number;
  createdBy: number;
  eventId?: number;
  teamId?: number; // New field for team assignment
  status: 'pending' | 'in_progress' | 'completed' | 'cancelled';
  priority: 'low' | 'medium' | 'high';
  createdAt: string;
  updatedAt: string;
  dueDate?: string;
}

export interface Achievement {
  id: number;
  userId: number;
  title: string;
  description: string;
  type: 'certificate' | 'role' | 'award' | 'recognition' | 'skill' | 'other';
  date: string;
  issuer?: string;
  documentUrl?: string;
  verified: boolean;
  createdAt: string;
  icon?: string; // Emoji icon for the achievement
}

export interface Team {
  id: number;
  name: string;
  description: string;
  leaderId: number;
  createdAt: string;
  isActive: boolean;
}

export interface TeamMember {
  id: number;
  teamId: number;
  userId: number;
  role: 'member' | 'deputy_leader';
  joinedAt: string;
}

export interface NSSContact {
  id: number;
  name: string;
  position: 'president' | 'vice_president' | 'nss_incharge';
  image: string; // Base64 encoded image or image path
  phone: string;
  email: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

class DatabaseService {
  private database: SQLite.SQLiteDatabase | null = null;

  async initDatabase(): Promise<void> {
    try {
      this.database = await SQLite.openDatabase({
        name: 'NSSDatabase.db',
        location: 'default',
      });

      await this.createTables();
      // Ensure older installs gain new columns without requiring a full reset
      await this.runMigrations();
      await this.insertDefaultData();
    } catch (error) {
      console.error('Database initialization error:', error);
      throw error;
    }
  }

  private async createTables(): Promise<void> {
    if (!this.database) throw new Error('Database not initialized');

    const createUsersTable = `
      CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        username TEXT UNIQUE NOT NULL,
        password TEXT NOT NULL,
        role TEXT NOT NULL,
        name TEXT NOT NULL,
        fatherName TEXT,
        category TEXT,
        collegeRollNumber TEXT,
        branch TEXT,
        graduationYear TEXT,
        dob TEXT,
        doj TEXT,
        address TEXT,
        email TEXT NOT NULL,
        phone TEXT NOT NULL,
        college TEXT NOT NULL,
        nssUnit TEXT NOT NULL,
        isApproved INTEGER DEFAULT 0,
        createdAt TEXT DEFAULT CURRENT_TIMESTAMP
      )
    `;

    const createEventsTable = `
      CREATE TABLE IF NOT EXISTS events (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL,
        description TEXT NOT NULL,
        date TEXT NOT NULL,
        time TEXT NOT NULL,
        location TEXT NOT NULL,
        leaderId INTEGER NOT NULL,
        maxParticipants INTEGER DEFAULT 50,
        currentParticipants INTEGER DEFAULT 0,
        status TEXT DEFAULT 'upcoming',
        createdAt TEXT DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (leaderId) REFERENCES users (id)
      )
    `;

    const createAttendanceTable = `
      CREATE TABLE IF NOT EXISTS attendance (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        eventId INTEGER NOT NULL,
        userId INTEGER NOT NULL,
        status TEXT NOT NULL,
        markedBy INTEGER NOT NULL,
        markedAt TEXT DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (eventId) REFERENCES events (id),
        FOREIGN KEY (userId) REFERENCES users (id),
        FOREIGN KEY (markedBy) REFERENCES users (id)
      )
    `;

    const createNotificationsTable = `
      CREATE TABLE IF NOT EXISTS notifications (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL,
        message TEXT NOT NULL,
        type TEXT NOT NULL,
        sentBy INTEGER NOT NULL,
        sentTo INTEGER,
        isRead INTEGER DEFAULT 0,
        createdAt TEXT DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (sentBy) REFERENCES users (id),
        FOREIGN KEY (sentTo) REFERENCES users (id)
      )
    `;

    const createFeedbackTable = `
      CREATE TABLE IF NOT EXISTS feedback (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        userId INTEGER NOT NULL,
        eventId INTEGER,
        subject TEXT NOT NULL,
        message TEXT NOT NULL,
        status TEXT DEFAULT 'pending',
        createdAt TEXT DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (userId) REFERENCES users (id),
        FOREIGN KEY (eventId) REFERENCES events (id)
      )
    `;

    const createTasksTable = `
      CREATE TABLE IF NOT EXISTS tasks (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL,
        description TEXT,
        assignedTo INTEGER,
        assignedBy INTEGER NOT NULL,
        createdBy INTEGER NOT NULL,
        eventId INTEGER,
        teamId INTEGER,
        status TEXT NOT NULL,
        priority TEXT DEFAULT 'medium',
        createdAt TEXT DEFAULT CURRENT_TIMESTAMP,
        updatedAt TEXT DEFAULT CURRENT_TIMESTAMP,
        dueDate TEXT,
        FOREIGN KEY (assignedTo) REFERENCES users(id),
        FOREIGN KEY (assignedBy) REFERENCES users(id),
        FOREIGN KEY (createdBy) REFERENCES users(id),
        FOREIGN KEY (eventId) REFERENCES events(id),
        FOREIGN KEY (teamId) REFERENCES teams(id)
      )
    `;

    const createAchievementsTable = `
      CREATE TABLE IF NOT EXISTS achievements (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        userId INTEGER NOT NULL,
        title TEXT NOT NULL,
        description TEXT NOT NULL,
        type TEXT NOT NULL,
        date TEXT NOT NULL,
        issuer TEXT,
        documentUrl TEXT,
        verified INTEGER DEFAULT 0,
        createdAt TEXT DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (userId) REFERENCES users (id)
      )
    `;

    const createTeamsTable = `
      CREATE TABLE IF NOT EXISTS teams (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        description TEXT,
        leaderId INTEGER NOT NULL,
        createdAt TEXT DEFAULT CURRENT_TIMESTAMP,
        isActive INTEGER DEFAULT 1,
        FOREIGN KEY (leaderId) REFERENCES users (id)
      )
    `;

    const createTeamMembersTable = `
      CREATE TABLE IF NOT EXISTS team_members (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        teamId INTEGER NOT NULL,
        userId INTEGER NOT NULL,
        role TEXT DEFAULT 'member',
        joinedAt TEXT DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (teamId) REFERENCES teams (id),
        FOREIGN KEY (userId) REFERENCES users (id)
      )
    `;

    const createNSSContactsTable = `
      CREATE TABLE IF NOT EXISTS nss_contacts (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        position TEXT NOT NULL,
        image TEXT,
        phone TEXT,
        email TEXT,
        isActive INTEGER DEFAULT 1,
        createdAt TEXT DEFAULT CURRENT_TIMESTAMP,
        updatedAt TEXT DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(position)
      )
    `;

    const createEventRegistrationsTable = `
      CREATE TABLE IF NOT EXISTS event_registrations (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        eventId INTEGER NOT NULL,
        userId INTEGER NOT NULL,
        registeredAt TEXT DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(eventId, userId),
        FOREIGN KEY (eventId) REFERENCES events(id),
        FOREIGN KEY (userId) REFERENCES users(id)
      )
    `;

    await this.database.executeSql(createUsersTable);
    await this.database.executeSql(createEventsTable);
    await this.database.executeSql(createAttendanceTable);
    await this.database.executeSql(createNotificationsTable);
    await this.database.executeSql(createFeedbackTable);
    await this.database.executeSql(createTasksTable);
    await this.database.executeSql(createAchievementsTable);
    await this.database.executeSql(createTeamsTable);
    await this.database.executeSql(createTeamMembersTable);
    await this.database.executeSql(createNSSContactsTable);
    await this.database.executeSql(createEventRegistrationsTable);
  }

  private async insertDefaultData(): Promise<void> {
    if (!this.database) throw new Error('Database not initialized');

    // Check if admin already exists
    const [adminResult] = await this.database.executeSql(
      'SELECT COUNT(*) as count FROM users WHERE role = "admin"'
    );
    
    if (adminResult.rows.item(0).count === 0) {
      // Insert only default admin - no demo data
      await this.database.executeSql(`
        INSERT INTO users (username, password, role, name, email, phone, college, nssUnit, isApproved)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `, ['admin', 'admin123', 'admin', 'System Administrator', 'admin@nss.com', '1234567890', 'Default College', 'NSS Unit 1', 1]);
    }
  }

  private async getTableColumns(tableName: string): Promise<string[]> {
    if (!this.database) throw new Error('Database not initialized');
    const [res] = await this.database.executeSql(`PRAGMA table_info(${tableName})`);
    const cols: string[] = [];
    for (let i = 0; i < res.rows.length; i++) {
      cols.push(res.rows.item(i).name);
    }
    return cols;
  }

  // Lightweight migrations to add newly introduced columns
  private async runMigrations(): Promise<void> {
    const ensureColumn = async (table: string, column: string, type: string, defaultValueSql?: string) => {
      try {
        const columns = await this.getTableColumns(table);
        if (!columns.includes(column)) {
          const defaultValue = defaultValueSql ? ` DEFAULT ${defaultValueSql}` : '';
          await this.database!.executeSql(`ALTER TABLE ${table} ADD COLUMN ${column} ${type}${defaultValue}`);
        }
      } catch (error) {
        console.log(`Column ${column} might already exist in ${table}:`, error);
      }
    };

    try {
      // Users table volunteer detail columns
      await ensureColumn('users', 'fatherName', 'TEXT');
      await ensureColumn('users', 'category', 'TEXT');
      await ensureColumn('users', 'collegeRollNumber', 'TEXT');
      await ensureColumn('users', 'branch', 'TEXT');
      await ensureColumn('users', 'graduationYear', 'TEXT');
      await ensureColumn('users', 'dob', 'TEXT');
      await ensureColumn('users', 'doj', 'TEXT');
      await ensureColumn('users', 'address', 'TEXT');
      
      // Feedback table eventId column
      await ensureColumn('feedback', 'eventId', 'INTEGER');
      
      // Ensure achievements table exists
      const [result] = await this.database!.executeSql("SELECT name FROM sqlite_master WHERE type='table' AND name='achievements'");
      if (result.rows.length === 0) {
        await this.database!.executeSql(`
          CREATE TABLE achievements (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            userId INTEGER NOT NULL,
            title TEXT NOT NULL,
            description TEXT NOT NULL,
            type TEXT NOT NULL,
            date TEXT NOT NULL,
            issuer TEXT,
            documentUrl TEXT,
            verified INTEGER DEFAULT 0,
            createdAt TEXT DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (userId) REFERENCES users (id)
          )
        `);
      }
      
      // Tasks table new columns
      await ensureColumn('tasks', 'createdBy', 'INTEGER');
      await ensureColumn('tasks', 'priority', 'TEXT', "'medium'");
      await ensureColumn('tasks', 'updatedAt', 'TEXT', 'CURRENT_TIMESTAMP');
      await ensureColumn('tasks', 'teamId', 'INTEGER');
      
      // Fix assignedTo column to allow null values for team tasks
      try {
        // Check if assignedTo column has NOT NULL constraint
        const [result] = await this.database!.executeSql("PRAGMA table_info(tasks)");
        const assignedToColumn = result.rows.raw().find((col: any) => col.name === 'assignedTo');
        
        if (assignedToColumn && assignedToColumn.notnull === 1) {
          console.log('Fixing assignedTo column to allow null values...');
          
          // Try the table recreation approach first
          try {
            // Create a new table with the correct schema
            await this.database!.executeSql(`
              CREATE TABLE tasks_new (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                title TEXT NOT NULL,
                description TEXT,
                assignedTo INTEGER,
                assignedBy INTEGER NOT NULL,
                createdBy INTEGER NOT NULL,
                eventId INTEGER,
                teamId INTEGER,
                status TEXT NOT NULL,
                priority TEXT DEFAULT 'medium',
                createdAt TEXT DEFAULT CURRENT_TIMESTAMP,
                updatedAt TEXT DEFAULT CURRENT_TIMESTAMP,
                dueDate TEXT,
                FOREIGN KEY (assignedTo) REFERENCES users(id),
                FOREIGN KEY (assignedBy) REFERENCES users(id),
                FOREIGN KEY (createdBy) REFERENCES users(id),
                FOREIGN KEY (eventId) REFERENCES events(id),
                FOREIGN KEY (teamId) REFERENCES teams(id)
              )
            `);
            
            // Copy data from old table to new table
            await this.database!.executeSql(`
              INSERT INTO tasks_new 
              SELECT id, title, description, assignedTo, assignedBy, 
                     COALESCE(createdBy, 1), eventId, teamId, status, 
                     COALESCE(priority, 'medium'), createdAt, 
                     COALESCE(updatedAt, createdAt), dueDate
              FROM tasks
            `);
            
            // Drop old table and rename new table
            await this.database!.executeSql('DROP TABLE tasks');
            await this.database!.executeSql('ALTER TABLE tasks_new RENAME TO tasks');
            
            console.log('Successfully updated tasks table schema');
          } catch (recreateError) {
            console.log('Table recreation failed, trying alternative approach:', recreateError);
            
            // Alternative: Try to modify the column constraint directly
            try {
              // This is a workaround - we'll use a dummy user ID (0) for team tasks temporarily
              console.log('Using workaround: team tasks will use assignedTo = 0 temporarily');
            } catch (modifyError) {
              console.log('Column modification also failed:', modifyError);
            }
          }
        }
      } catch (error) {
        console.log('Error checking/updating tasks table schema:', error);
      }
      
      // Update existing tasks to have a default createdBy value (assuming admin user with ID 1)
      try {
        await this.database!.executeSql('UPDATE tasks SET createdBy = 1 WHERE createdBy IS NULL');
        await this.database!.executeSql('UPDATE tasks SET updatedAt = createdAt WHERE updatedAt IS NULL');
      } catch (error) {
        console.log('Error updating existing tasks:', error);
      }

      // Insert default NSS contacts if table is empty
      try {
        const [contactResult] = await this.database!.executeSql('SELECT COUNT(*) as count FROM nss_contacts');
        const contactCount = contactResult.rows.item(0).count;
        
        if (contactCount === 0) {
          console.log('Inserting default NSS contacts...');
          await this.database!.executeSql(`
            INSERT INTO nss_contacts (name, position, phone, email, isActive) VALUES 
            ('NSS Incharge', 'nss_incharge', '+91-XXXXXXXXXX', 'nss.incharge@college.edu', 1),
            ('President', 'president', '+91-XXXXXXXXXX', 'president@college.edu', 1),
            ('Vice President', 'vice_president', '+91-XXXXXXXXXX', 'vice.president@college.edu', 1)
          `);
          console.log('Default NSS contacts inserted successfully');
        }
      } catch (error) {
        console.log('Error inserting default NSS contacts:', error);
      }
    } catch (error) {
      console.error('Migration error:', error);
    }
  }

  // User operations
  async createUser(user: Omit<User, 'id' | 'createdAt'>): Promise<number> {
    if (!this.database) throw new Error('Database not initialized');
    
    const [result] = await this.database.executeSql(`
      INSERT INTO users (username, password, role, name, fatherName, category, collegeRollNumber, branch, graduationYear, dob, doj, address, email, phone, college, nssUnit, isApproved)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `, [
      user.username, 
      user.password, 
      user.role, 
      user.name, 
      user.fatherName || null,
      user.category || null,
      user.collegeRollNumber || null,
      user.branch || null,
      user.graduationYear || null,
      user.dob || null,
      user.doj || null,
      user.address || null,
      user.email, 
      user.phone, 
      user.college, 
      user.nssUnit, 
      user.isApproved ? 1 : 0
    ]);
    
    return result.insertId;
  }

  async getUserByUsername(username: string): Promise<User | null> {
    if (!this.database) throw new Error('Database not initialized');
    
    const [result] = await this.database.executeSql(
      'SELECT * FROM users WHERE username = ?',
      [username]
    );
    
    if (result.rows.length > 0) {
      const user = result.rows.item(0);
      return {
        ...user,
        isApproved: Boolean(user.isApproved)
      };
    }
    return null;
  }

  async getUsersByRole(role: string): Promise<User[]> {
    if (!this.database) throw new Error('Database not initialized');
    
    const [result] = await this.database.executeSql(
      'SELECT * FROM users WHERE role = ?',
      [role]
    );
    
    const users: User[] = [];
    for (let i = 0; i < result.rows.length; i++) {
      const user = result.rows.item(i);
      users.push({
        ...user,
        isApproved: Boolean(user.isApproved)
      });
    }
    return users;
  }

  async updateUserApproval(userId: number, isApproved: boolean): Promise<void> {
    if (!this.database) throw new Error('Database not initialized');
    
    await this.database.executeSql(
      'UPDATE users SET isApproved = ? WHERE id = ?',
      [isApproved ? 1 : 0, userId]
    );
  }

  async updateUser(userId: number, userData: Partial<User>): Promise<void> {
    if (!this.database) throw new Error('Database not initialized');
    
    const updates: string[] = [];
    const values: any[] = [];
    
    if (userData.name !== undefined) {
      updates.push('name = ?');
      values.push(userData.name);
    }
    if (userData.fatherName !== undefined) {
      updates.push('fatherName = ?');
      values.push(userData.fatherName);
    }
    if (userData.category !== undefined) {
      updates.push('category = ?');
      values.push(userData.category);
    }
    if (userData.collegeRollNumber !== undefined) {
      updates.push('collegeRollNumber = ?');
      values.push(userData.collegeRollNumber);
    }
    if (userData.branch !== undefined) {
      updates.push('branch = ?');
      values.push(userData.branch);
    }
    if (userData.graduationYear !== undefined) {
      updates.push('graduationYear = ?');
      values.push(userData.graduationYear);
    }
    if (userData.dob !== undefined) {
      updates.push('dob = ?');
      values.push(userData.dob);
    }
    if (userData.doj !== undefined) {
      updates.push('doj = ?');
      values.push(userData.doj);
    }
    if (userData.address !== undefined) {
      updates.push('address = ?');
      values.push(userData.address);
    }
    if (userData.email !== undefined) {
      updates.push('email = ?');
      values.push(userData.email);
    }
    if (userData.phone !== undefined) {
      updates.push('phone = ?');
      values.push(userData.phone);
    }
    if (userData.college !== undefined) {
      updates.push('college = ?');
      values.push(userData.college);
    }
    if (userData.nssUnit !== undefined) {
      updates.push('nssUnit = ?');
      values.push(userData.nssUnit);
    }
    if (userData.role !== undefined) {
      updates.push('role = ?');
      values.push(userData.role);
    }
    
    if (updates.length > 0) {
      values.push(userId);
      await this.database.executeSql(
        `UPDATE users SET ${updates.join(', ')} WHERE id = ?`,
        values
      );
    }
  }

  async deleteUser(userId: number): Promise<void> {
    if (!this.database) throw new Error('Database not initialized');
    
    await this.database.executeSql('DELETE FROM users WHERE id = ?', [userId]);
  }

  async getAllUsers(): Promise<User[]> {
    if (!this.database) throw new Error('Database not initialized');
    
    const [result] = await this.database.executeSql(
      'SELECT * FROM users ORDER BY createdAt DESC'
    );
    
    const users: User[] = [];
    for (let i = 0; i < result.rows.length; i++) {
      const user = result.rows.item(i);
      users.push({
        ...user,
        isApproved: Boolean(user.isApproved)
      });
    }
    return users;
  }

  async getUserById(userId: number): Promise<User | null> {
    if (!this.database) throw new Error('Database not initialized');
    
    const [result] = await this.database.executeSql(
      'SELECT * FROM users WHERE id = ?',
      [userId]
    );
    
    if (result.rows.length > 0) {
      const user = result.rows.item(0);
      return {
        ...user,
        isApproved: Boolean(user.isApproved)
      };
    }
    return null;
  }

  async resetUserPassword(userId: number, newPassword: string): Promise<void> {
    if (!this.database) throw new Error('Database not initialized');
    await this.database.executeSql(
      `UPDATE users SET password = ? WHERE id = ?`,
      [newPassword, userId]
    );
  }

  // Event operations
  async createEvent(event: Omit<Event, 'id' | 'createdAt'>): Promise<number> {
    if (!this.database) throw new Error('Database not initialized');
    
    const [result] = await this.database.executeSql(`
      INSERT INTO events (title, description, date, time, location, leaderId, maxParticipants, currentParticipants, status)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `, [event.title, event.description, event.date, event.time, event.location, event.leaderId, event.maxParticipants, event.currentParticipants, event.status]);
    
    return result.insertId;
  }

  async getEvents(): Promise<Event[]> {
    if (!this.database) throw new Error('Database not initialized');
    
    const [result] = await this.database.executeSql(
      'SELECT * FROM events ORDER BY date DESC'
    );
    
    const events: Event[] = [];
    for (let i = 0; i < result.rows.length; i++) {
      events.push(result.rows.item(i));
    }
    return events;
  }

  async getEventsByLeader(leaderId: number): Promise<Event[]> {
    if (!this.database) throw new Error('Database not initialized');
    
    const [result] = await this.database.executeSql(
      'SELECT * FROM events WHERE leaderId = ? ORDER BY date DESC',
      [leaderId]
    );
    
    const events: Event[] = [];
    for (let i = 0; i < result.rows.length; i++) {
      events.push(result.rows.item(i));
    }
    return events;
  }

  async updateEvent(eventId: number, eventData: Partial<Event>): Promise<void> {
    if (!this.database) throw new Error('Database not initialized');
    
    const updates: string[] = [];
    const values: any[] = [];
    
    if (eventData.title !== undefined) {
      updates.push('title = ?');
      values.push(eventData.title);
    }
    if (eventData.description !== undefined) {
      updates.push('description = ?');
      values.push(eventData.description);
    }
    if (eventData.date !== undefined) {
      updates.push('date = ?');
      values.push(eventData.date);
    }
    if (eventData.time !== undefined) {
      updates.push('time = ?');
      values.push(eventData.time);
    }
    if (eventData.location !== undefined) {
      updates.push('location = ?');
      values.push(eventData.location);
    }
    if (eventData.leaderId !== undefined) {
      updates.push('leaderId = ?');
      values.push(eventData.leaderId);
    }
    if (eventData.maxParticipants !== undefined) {
      updates.push('maxParticipants = ?');
      values.push(eventData.maxParticipants);
    }
    if (eventData.currentParticipants !== undefined) {
      updates.push('currentParticipants = ?');
      values.push(eventData.currentParticipants);
    }
    if (eventData.status !== undefined) {
      updates.push('status = ?');
      values.push(eventData.status);
    }
    
    if (updates.length > 0) {
      values.push(eventId);
      await this.database.executeSql(
        `UPDATE events SET ${updates.join(', ')} WHERE id = ?`,
        values
      );
    }
  }

  async deleteEvent(eventId: number): Promise<void> {
    if (!this.database) throw new Error('Database not initialized');
    
    // First delete related attendance records
    await this.database.executeSql('DELETE FROM attendance WHERE eventId = ?', [eventId]);
    
    // Then delete the event
    await this.database.executeSql('DELETE FROM events WHERE id = ?', [eventId]);
  }

  async getEventById(eventId: number): Promise<Event | null> {
    if (!this.database) throw new Error('Database not initialized');
    
    const [result] = await this.database.executeSql(
      'SELECT * FROM events WHERE id = ?',
      [eventId]
    );
    
    if (result.rows.length > 0) {
      return result.rows.item(0);
    }
    return null;
  }

  // Event registrations
  async isUserRegisteredForEvent(eventId: number, userId: number): Promise<boolean> {
    if (!this.database) throw new Error('Database not initialized');
    const [res] = await this.database.executeSql(
      'SELECT COUNT(*) as count FROM event_registrations WHERE eventId = ? AND userId = ?',
      [eventId, userId]
    );
    return res.rows.item(0).count > 0;
  }

  async registerUserForEvent(eventId: number, userId: number): Promise<void> {
    if (!this.database) throw new Error('Database not initialized');
    const already = await this.isUserRegisteredForEvent(eventId, userId);
    if (!already) {
      await this.database.executeSql(
        'INSERT OR IGNORE INTO event_registrations (eventId, userId) VALUES (?, ?)',
        [eventId, userId]
      );
      await this.database.executeSql(
        'UPDATE events SET currentParticipants = currentParticipants + 1 WHERE id = ?',
        [eventId]
      );
    }
  }

  async unregisterUserFromEvent(eventId: number, userId: number): Promise<void> {
    if (!this.database) throw new Error('Database not initialized');
    const already = await this.isUserRegisteredForEvent(eventId, userId);
    if (already) {
      await this.database.executeSql(
        'DELETE FROM event_registrations WHERE eventId = ? AND userId = ?',
        [eventId, userId]
      );
      await this.database.executeSql(
        'UPDATE events SET currentParticipants = CASE WHEN currentParticipants > 0 THEN currentParticipants - 1 ELSE 0 END WHERE id = ?',
        [eventId]
      );
    }
  }

  async getUsersRegisteredForEvent(eventId: number): Promise<User[]> {
    if (!this.database) throw new Error('Database not initialized');
    const [res] = await this.database.executeSql(
      `SELECT u.* FROM users u
       INNER JOIN event_registrations r ON r.userId = u.id
       WHERE r.eventId = ?
       ORDER BY u.name ASC`,
      [eventId]
    );
    const list: User[] = [];
    for (let i = 0; i < res.rows.length; i++) {
      const u = res.rows.item(i);
      list.push({ ...u, isApproved: Boolean(u.isApproved) });
    }
    return list;
  }

  // Attendance operations
  async markAttendance(attendance: Omit<Attendance, 'id' | 'markedAt'>): Promise<number> {
    if (!this.database) throw new Error('Database not initialized');
    
    const [result] = await this.database.executeSql(`
      INSERT INTO attendance (eventId, userId, status, markedBy)
      VALUES (?, ?, ?, ?)
    `, [attendance.eventId, attendance.userId, attendance.status, attendance.markedBy]);
    
    return result.insertId;
  }

  async getAttendanceByEvent(eventId: number): Promise<Attendance[]> {
    if (!this.database) throw new Error('Database not initialized');
    
    const [result] = await this.database.executeSql(
      'SELECT * FROM attendance WHERE eventId = ?',
      [eventId]
    );
    
    const attendance: Attendance[] = [];
    for (let i = 0; i < result.rows.length; i++) {
      attendance.push(result.rows.item(i));
    }
    return attendance;
  }

  async getAttendanceByUser(userId: number): Promise<Array<Attendance & { eventTitle: string; eventDate: string; eventTime: string; eventLocation: string }>> {
    if (!this.database) throw new Error('Database not initialized');
    
    const [result] = await this.database.executeSql(`
      SELECT a.*, e.title as eventTitle, e.date as eventDate, e.time as eventTime, e.location as eventLocation
      FROM attendance a
      JOIN events e ON a.eventId = e.id
      WHERE a.userId = ?
      ORDER BY e.date DESC, e.time DESC
    `, [userId]);
    
    const attendance: Array<Attendance & { eventTitle: string; eventDate: string; eventTime: string; eventLocation: string }> = [];
    for (let i = 0; i < result.rows.length; i++) {
      attendance.push(result.rows.item(i));
    }
    return attendance;
  }

  async getEventsGroupedByMonth(): Promise<Record<string, Event[]>> {
    if (!this.database) throw new Error('Database not initialized');
    
    const events = await this.getEvents();
    const grouped: Record<string, Event[]> = {};
    
    events.forEach(event => {
      const date = new Date(event.date);
      const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
      
      if (!grouped[monthKey]) {
        grouped[monthKey] = [];
      }
      grouped[monthKey].push(event);
    });
    
    // Sort events within each month by date
    Object.keys(grouped).forEach(monthKey => {
      grouped[monthKey].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
    });
    
    return grouped;
  }

  // Notification operations
  async createNotification(notification: Omit<Notification, 'id' | 'createdAt'>): Promise<number> {
    if (!this.database) throw new Error('Database not initialized');
    
    const [result] = await this.database.executeSql(`
      INSERT INTO notifications (title, message, type, sentBy, sentTo, isRead)
      VALUES (?, ?, ?, ?, ?, ?)
    `, [notification.title, notification.message, notification.type, notification.sentBy, notification.sentTo, notification.isRead ? 1 : 0]);
    
    return result.insertId;
  }

  async getNotificationsForUser(userId: number): Promise<Notification[]> {
    if (!this.database) throw new Error('Database not initialized');
    
    const [result] = await this.database.executeSql(
      'SELECT * FROM notifications WHERE sentTo = ? OR sentTo IS NULL ORDER BY createdAt DESC',
      [userId]
    );
    
    const notifications: Notification[] = [];
    for (let i = 0; i < result.rows.length; i++) {
      const notification = result.rows.item(i);
      notifications.push({
        ...notification,
        isRead: Boolean(notification.isRead)
      });
    }
    return notifications;
  }

  async markNotificationRead(notificationId: number): Promise<void> {
    if (!this.database) throw new Error('Database not initialized');
    await this.database.executeSql('UPDATE notifications SET isRead = 1 WHERE id = ?', [notificationId]);
  }

  async getNotificationsSentByUser(userId: number): Promise<Notification[]> {
    if (!this.database) throw new Error('Database not initialized');
    const [result] = await this.database.executeSql(
      'SELECT * FROM notifications WHERE sentBy = ? ORDER BY createdAt DESC',
      [userId]
    );
    const notifications: Notification[] = [];
    for (let i = 0; i < result.rows.length; i++) {
      const n = result.rows.item(i);
      notifications.push({ ...n, isRead: Boolean(n.isRead) });
    }
    return notifications;
  }

  async updateNotification(notificationId: number, fields: Partial<Pick<Notification, 'title' | 'message' | 'type' | 'sentTo' | 'isRead'>>): Promise<void> {
    if (!this.database) throw new Error('Database not initialized');
    const updates: string[] = [];
    const values: any[] = [];
    if (fields.title !== undefined) { updates.push('title = ?'); values.push(fields.title); }
    if (fields.message !== undefined) { updates.push('message = ?'); values.push(fields.message); }
    if (fields.type !== undefined) { updates.push('type = ?'); values.push(fields.type); }
    if (fields.sentTo !== undefined) { updates.push('sentTo = ?'); values.push(fields.sentTo); }
    if (fields.isRead !== undefined) { updates.push('isRead = ?'); values.push(fields.isRead ? 1 : 0); }
    if (updates.length === 0) return;
    values.push(notificationId);
    await this.database.executeSql(`UPDATE notifications SET ${updates.join(', ')} WHERE id = ?`, values);
  }

  async deleteNotification(notificationId: number): Promise<void> {
    if (!this.database) throw new Error('Database not initialized');
    await this.database.executeSql('DELETE FROM notifications WHERE id = ?', [notificationId]);
  }

  async getAllNotifications(): Promise<Array<Notification & { sentByName: string; sentToName?: string }>> {
    if (!this.database) throw new Error('Database not initialized');
    const [result] = await this.database.executeSql(`
      SELECT n.*, 
             u1.name as sentByName,
             u2.name as sentToName
      FROM notifications n
      LEFT JOIN users u1 ON n.sentBy = u1.id
      LEFT JOIN users u2 ON n.sentTo = u2.id
      ORDER BY n.createdAt DESC
    `);
    
    const notifications: Array<Notification & { sentByName: string; sentToName?: string }> = [];
    for (let i = 0; i < result.rows.length; i++) {
      const notification = result.rows.item(i);
      notifications.push({
        ...notification,
        isRead: Boolean(notification.isRead)
      });
    }
    return notifications;
  }

  // Feedback operations
  async createFeedback(feedback: Omit<Feedback, 'id' | 'createdAt'>): Promise<number> {
    if (!this.database) throw new Error('Database not initialized');
    
    const [result] = await this.database.executeSql(`
      INSERT INTO feedback (userId, eventId, subject, message, status)
      VALUES (?, ?, ?, ?, ?)
    `, [feedback.userId, feedback.eventId || null, feedback.subject, feedback.message, feedback.status]);
    
    return result.insertId;
  }

  async getFeedback(): Promise<Feedback[]> {
    if (!this.database) throw new Error('Database not initialized');
    
    const [result] = await this.database.executeSql(`
      SELECT f.*, u.name as userName, u.email as userEmail, e.title as eventTitle
      FROM feedback f
      LEFT JOIN users u ON f.userId = u.id
      LEFT JOIN events e ON f.eventId = e.id
      ORDER BY f.createdAt DESC
    `);
    
    const feedback: Feedback[] = [];
    for (let i = 0; i < result.rows.length; i++) {
      const item = result.rows.item(i);
      feedback.push({
        id: item.id,
        userId: item.userId,
        eventId: item.eventId,
        subject: item.subject,
        message: item.message,
        status: item.status,
        createdAt: item.createdAt,
        userName: item.userName,
        userEmail: item.userEmail,
        eventTitle: item.eventTitle,
      });
    }
    return feedback;
  }

  async getFeedbackByUser(userId: number): Promise<Feedback[]> {
    if (!this.database) throw new Error('Database not initialized');
    
    const [result] = await this.database.executeSql(`
      SELECT f.*, e.title as eventTitle
      FROM feedback f
      LEFT JOIN events e ON f.eventId = e.id
      WHERE f.userId = ?
      ORDER BY f.createdAt DESC
    `, [userId]);
    
    const feedback: Feedback[] = [];
    for (let i = 0; i < result.rows.length; i++) {
      const item = result.rows.item(i);
      feedback.push({
        id: item.id,
        userId: item.userId,
        eventId: item.eventId,
        subject: item.subject,
        message: item.message,
        status: item.status,
        createdAt: item.createdAt,
        eventTitle: item.eventTitle,
      });
    }
    return feedback;
  }

  async updateFeedbackStatus(feedbackId: number, status: Feedback['status']): Promise<void> {
    if (!this.database) throw new Error('Database not initialized');
    await this.database.executeSql(
      `UPDATE feedback SET status = ? WHERE id = ?`,
      [status, feedbackId]
    );
  }

  async deleteFeedback(feedbackId: number): Promise<void> {
    if (!this.database) throw new Error('Database not initialized');
    await this.database.executeSql(
      `DELETE FROM feedback WHERE id = ?`,
      [feedbackId]
    );
  }

  async createTask(task: Omit<Task, 'id' | 'createdAt' | 'updatedAt'>): Promise<number> {
    if (!this.database) throw new Error('Database not initialized');
    const [result] = await this.database.executeSql(
      `INSERT INTO tasks (title, description, assignedTo, assignedBy, createdBy, eventId, status, priority, dueDate) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [task.title, task.description, task.assignedTo || null, task.assignedBy, task.createdBy, task.eventId || null, task.status, task.priority, task.dueDate || null]
    );
    return result.insertId as number;
  }



  async getTasksAssignedByUser(userId: number): Promise<Task[]> {
    if (!this.database) throw new Error('Database not initialized');
    const [result] = await this.database.executeSql(
      `SELECT * FROM tasks WHERE assignedBy = ? ORDER BY createdAt DESC`,
      [userId]
    );
    const tasks: Task[] = [];
    for (let i = 0; i < result.rows.length; i++) {
      tasks.push(result.rows.item(i));
    }
    return tasks;
  }

  async getTasksForVolunteersByLeader(leaderId: number): Promise<Task[]> {
    if (!this.database) throw new Error('Database not initialized');
    const [result] = await this.database.executeSql(`
      SELECT DISTINCT t.*
      FROM tasks t
      WHERE t.assignedTo IN (
        SELECT id FROM users WHERE role = 'volunteer' AND isApproved = 1
      )
      OR t.teamId IN (
        SELECT tm.teamId 
        FROM team_members tm 
        JOIN users u ON tm.userId = u.id 
        WHERE u.role = 'volunteer' AND u.isApproved = 1
      )
      ORDER BY t.createdAt DESC
    `);
    
    const tasks: Task[] = [];
    for (let i = 0; i < result.rows.length; i++) {
      tasks.push(result.rows.item(i));
    }
    return tasks;
  }

  async updateTaskStatus(taskId: number, status: Task['status']): Promise<void> {
    if (!this.database) throw new Error('Database not initialized');
    await this.database.executeSql(
      `UPDATE tasks SET status = ? WHERE id = ?`,
      [status, taskId]
    );
  }

  async updateTask(taskId: number, fields: Partial<Pick<Task, 'title' | 'description' | 'assignedTo' | 'eventId' | 'status' | 'dueDate' | 'teamId' | 'priority'>>): Promise<void> {
    if (!this.database) throw new Error('Database not initialized');
    
    const updates: string[] = [];
    const values: any[] = [];
    
    if (fields.title !== undefined) {
      updates.push('title = ?');
      values.push(fields.title);
    }
    if (fields.description !== undefined) {
      updates.push('description = ?');
      values.push(fields.description);
    }
    if (fields.assignedTo !== undefined) {
      updates.push('assignedTo = ?');
      values.push(fields.assignedTo);
    }
    if (fields.eventId !== undefined) {
      updates.push('eventId = ?');
      values.push(fields.eventId);
    }
    if (fields.status !== undefined) {
      updates.push('status = ?');
      values.push(fields.status);
    }
    if (fields.dueDate !== undefined) {
      updates.push('dueDate = ?');
      values.push(fields.dueDate);
    }
    if (fields.teamId !== undefined) {
      updates.push('teamId = ?');
      values.push(fields.teamId);
    }
    if (fields.priority !== undefined) {
      updates.push('priority = ?');
      values.push(fields.priority);
    }
    
    if (updates.length === 0) return;
    
    values.push(taskId);
    await this.database.executeSql(`UPDATE tasks SET ${updates.join(', ')} WHERE id = ?`, values);
  }

  async deleteTask(taskId: number): Promise<void> {
    if (!this.database) throw new Error('Database not initialized');
    await this.database.executeSql(
      `DELETE FROM tasks WHERE id = ?`,
      [taskId]
    );
  }

  async createAchievement(achievement: Omit<Achievement, 'id' | 'createdAt'>): Promise<number> {
    if (!this.database) throw new Error('Database not initialized');
    const [result] = await this.database.executeSql(
      `INSERT INTO achievements (userId, title, description, type, date, issuer, documentUrl, verified) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [achievement.userId, achievement.title, achievement.description, achievement.type, achievement.date, achievement.issuer || null, achievement.documentUrl || null, achievement.verified ? 1 : 0]
    );
    return result.insertId as number;
  }

  async getAchievementsForUser(userId: number): Promise<Achievement[]> {
    if (!this.database) throw new Error('Database not initialized');
    const [result] = await this.database.executeSql(
      `SELECT * FROM achievements WHERE userId = ? ORDER BY createdAt DESC`,
      [userId]
    );
    const achievements: Achievement[] = [];
    for (let i = 0; i < result.rows.length; i++) {
      achievements.push(result.rows.item(i));
    }
    return achievements;
  }

  async getAllAchievementsWithUserDetails(): Promise<Array<Achievement & { userName: string; userEmail: string }>> {
    if (!this.database) throw new Error('Database not initialized');
    const [result] = await this.database.executeSql(`
      SELECT a.*, u.name as userName, u.email as userEmail
      FROM achievements a
      JOIN users u ON a.userId = u.id
      ORDER BY a.createdAt DESC
    `);
    
    const achievements: Array<Achievement & { userName: string; userEmail: string }> = [];
    for (let i = 0; i < result.rows.length; i++) {
      achievements.push(result.rows.item(i));
    }
    return achievements;
  }

  async getAchievementsByLeader(leaderId: number): Promise<Achievement[]> {
    if (!this.database) throw new Error('Database not initialized');
    
    // For now, return empty array since there's no direct relationship
    // between achievements and leaders in the current schema
    // This can be enhanced later when we have a proper leader-volunteer relationship
    return [];
  }

  async updateAchievementVerifiedStatus(achievementId: number, verified: boolean): Promise<void> {
    if (!this.database) throw new Error('Database not initialized');
    await this.database.executeSql(
      `UPDATE achievements SET verified = ? WHERE id = ?`,
      [verified ? 1 : 0, achievementId]
    );
  }

  async deleteAchievement(achievementId: number): Promise<void> {
    if (!this.database) throw new Error('Database not initialized');
    await this.database.executeSql(
      `DELETE FROM achievements WHERE id = ?`,
      [achievementId]
    );
  }

  // Team Management Methods
  async createTeam(team: Omit<Team, 'id' | 'createdAt'>): Promise<number> {
    if (!this.database) throw new Error('Database not initialized');
    const [result] = await this.database.executeSql(
      `INSERT INTO teams (name, description, leaderId, isActive) VALUES (?, ?, ?, ?)`,
      [team.name, team.description, team.leaderId, team.isActive ? 1 : 0]
    );
    return result.insertId as number;
  }

  async getTeams(): Promise<Team[]> {
    if (!this.database) throw new Error('Database not initialized');
    const [result] = await this.database.executeSql(
      `SELECT * FROM teams ORDER BY createdAt DESC`
    );
    const teams: Team[] = [];
    for (let i = 0; i < result.rows.length; i++) {
      teams.push(result.rows.item(i));
    }
    return teams;
  }

  async getTeamById(teamId: number): Promise<Team | null> {
    if (!this.database) throw new Error('Database not initialized');
    const [result] = await this.database.executeSql(
      `SELECT * FROM teams WHERE id = ?`,
      [teamId]
    );
    if (result.rows.length > 0) {
      return result.rows.item(0);
    }
    return null;
  }

  async getTeamsByLeader(leaderId: number): Promise<Team[]> {
    if (!this.database) throw new Error('Database not initialized');
    const [result] = await this.database.executeSql(
      `SELECT * FROM teams WHERE leaderId = ? AND isActive = 1 ORDER BY createdAt DESC`,
      [leaderId]
    );
    const teams: Team[] = [];
    for (let i = 0; i < result.rows.length; i++) {
      teams.push(result.rows.item(i));
    }
    return teams;
  }

  async addTeamMember(teamId: number, userId: number, role: 'member' | 'deputy_leader' = 'member'): Promise<number> {
    if (!this.database) throw new Error('Database not initialized');
    const [result] = await this.database.executeSql(
      `INSERT INTO team_members (teamId, userId, role) VALUES (?, ?, ?)`,
      [teamId, userId, role]
    );
    return result.insertId as number;
  }

  async getTeamMembers(teamId: number): Promise<Array<TeamMember & { userName: string; userEmail: string; userRole: string }>> {
    if (!this.database) throw new Error('Database not initialized');
    const [result] = await this.database.executeSql(`
      SELECT tm.*, u.name as userName, u.email as userEmail, u.role as userRole
      FROM team_members tm
      JOIN users u ON tm.userId = u.id
      WHERE tm.teamId = ?
      ORDER BY tm.role DESC, tm.joinedAt ASC
    `, [teamId]);
    
    const members: Array<TeamMember & { userName: string; userEmail: string; userRole: string }> = [];
    for (let i = 0; i < result.rows.length; i++) {
      members.push(result.rows.item(i));
    }
    return members;
  }

  async getUserTeams(userId: number): Promise<Array<Team & { userRole: string; memberCount: number }>> {
    if (!this.database) throw new Error('Database not initialized');
    const [result] = await this.database.executeSql(`
      SELECT t.*, tm.role as userRole, 
             (SELECT COUNT(*) FROM team_members WHERE teamId = t.id) as memberCount
      FROM teams t
      JOIN team_members tm ON t.id = tm.teamId
      WHERE tm.userId = ? AND t.isActive = 1
      ORDER BY t.createdAt DESC
    `, [userId]);
    
    const teams: Array<Team & { userRole: string; memberCount: number }> = [];
    for (let i = 0; i < result.rows.length; i++) {
      teams.push(result.rows.item(i));
    }
    return teams;
  }

  async removeTeamMember(teamId: number, userId: number): Promise<void> {
    if (!this.database) throw new Error('Database not initialized');
    await this.database.executeSql(
      `DELETE FROM team_members WHERE teamId = ? AND userId = ?`,
      [teamId, userId]
    );
  }

  async updateTeam(teamId: number, updates: Partial<Omit<Team, 'id' | 'createdAt'>>): Promise<void> {
    if (!this.database) throw new Error('Database not initialized');
    const fields = Object.keys(updates).map(key => `${key} = ?`).join(', ');
    const values = Object.values(updates);
    await this.database.executeSql(
      `UPDATE teams SET ${fields} WHERE id = ?`,
      [...values, teamId]
    );
  }

  async deleteTeam(teamId: number): Promise<void> {
    if (!this.database) throw new Error('Database not initialized');
    // First remove all team members
    await this.database.executeSql(`DELETE FROM team_members WHERE teamId = ?`, [teamId]);
    // Then delete the team
    await this.database.executeSql(`DELETE FROM teams WHERE id = ?`, [teamId]);
  }

  // Team-based Task Methods
  async assignTaskToTeam(taskId: number, teamId: number): Promise<void> {
    if (!this.database) throw new Error('Database not initialized');
    await this.database.executeSql(
      `UPDATE tasks SET teamId = ? WHERE id = ?`,
      [teamId, taskId]
    );
  }

  async getTasksByTeam(teamId: number): Promise<Task[]> {
    if (!this.database) throw new Error('Database not initialized');
    const [result] = await this.database.executeSql(
      `SELECT * FROM tasks WHERE teamId = ? ORDER BY createdAt DESC`,
      [teamId]
    );
    const tasks: Task[] = [];
    for (let i = 0; i < result.rows.length; i++) {
      tasks.push(result.rows.item(i));
    }
    return tasks;
  }

  async getTasksForUser(userId: number): Promise<Array<Task & { assignedByName: string; teamName?: string }>> {
    if (!this.database) throw new Error('Database not initialized');
    const [result] = await this.database.executeSql(`
      SELECT t.*, u.name as assignedByName
      FROM tasks t
      JOIN users u ON t.assignedBy = u.id
      WHERE t.assignedTo = ?
      ORDER BY t.createdAt DESC
    `, [userId]);
    
    const tasks: Array<Task & { assignedByName: string; teamName?: string }> = [];
    for (let i = 0; i < result.rows.length; i++) {
      tasks.push(result.rows.item(i));
    }
    return tasks;
  }

  async getTasksForUserIncludingTeams(userId: number): Promise<Array<Task & { assignedByName: string; teamName?: string; isTeamTask: boolean }>> {
    if (!this.database) throw new Error('Database not initialized');
    const [result] = await this.database.executeSql(`
      SELECT t.*, u.name as assignedByName, tm.name as teamName,
             CASE WHEN t.teamId IS NOT NULL THEN 1 ELSE 0 END as isTeamTask
      FROM tasks t
      JOIN users u ON t.assignedBy = u.id
      LEFT JOIN teams tm ON t.teamId = tm.id
      WHERE t.assignedTo = ? 
         OR t.teamId IN (
           SELECT teamId FROM team_members WHERE userId = ?
         )
      ORDER BY t.createdAt DESC
    `, [userId, userId]);
    
    const tasks: Array<Task & { assignedByName: string; teamName?: string; isTeamTask: boolean }> = [];
    for (let i = 0; i < result.rows.length; i++) {
      tasks.push(result.rows.item(i));
    }
    return tasks;
  }

  async getAllTasks(): Promise<Array<Task & { assignedByName: string; assignedToName?: string; teamName?: string; eventTitle?: string; createdByName: string }>> {
    if (!this.database) throw new Error('Database not initialized');
    const [result] = await this.database.executeSql(`
      SELECT t.*, 
             u1.name as assignedByName,
             u2.name as assignedToName,
             u3.name as createdByName,
             tm.name as teamName,
             e.title as eventTitle
      FROM tasks t
      LEFT JOIN users u1 ON t.assignedBy = u1.id
      LEFT JOIN users u2 ON t.assignedTo = u2.id
      LEFT JOIN users u3 ON t.createdBy = u3.id
      LEFT JOIN teams tm ON t.teamId = tm.id
      LEFT JOIN events e ON t.eventId = e.id
      ORDER BY t.createdAt DESC
    `);
    
    const tasks: Array<Task & { assignedByName: string; assignedToName?: string; teamName?: string; eventTitle?: string; createdByName: string }> = [];
    for (let i = 0; i < result.rows.length; i++) {
      tasks.push(result.rows.item(i));
    }
    return tasks;
  }

  async closeDatabase(): Promise<void> {
    if (this.database) {
      await this.database.close();
      this.database = null;
    }
  }

  // Clear all data method
  async clearAllData(): Promise<void> {
    if (!this.database) throw new Error('Database not initialized');
    
    const tables = ['users', 'events', 'attendance', 'notifications', 'feedback', 'tasks', 'achievements', 'teams', 'team_members', 'event_registrations', 'nss_contacts'];
    
    for (const table of tables) {
      try {
        await this.database.executeSql(`DELETE FROM ${table}`);
        console.log(`Cleared ${table} table`);
      } catch (error) {
        console.log(`Error clearing ${table} table:`, error);
      }
    }
  }

  // NSS Contacts Methods
  async getAllNSSContacts(): Promise<NSSContact[]> {
    if (!this.database) throw new Error('Database not initialized');
    const [result] = await this.database.executeSql(
      'SELECT * FROM nss_contacts WHERE isActive = 1 ORDER BY position ASC'
    );
    
    const contacts: NSSContact[] = [];
    for (let i = 0; i < result.rows.length; i++) {
      contacts.push(result.rows.item(i));
    }
    return contacts;
  }

  async getNSSContactByPosition(position: NSSContact['position']): Promise<NSSContact | null> {
    if (!this.database) throw new Error('Database not initialized');
    const [result] = await this.database.executeSql(
      'SELECT * FROM nss_contacts WHERE position = ? AND isActive = 1',
      [position]
    );
    
    if (result.rows.length > 0) {
      return result.rows.item(0);
    }
    return null;
  }

  async createNSSContact(contact: Omit<NSSContact, 'id' | 'createdAt' | 'updatedAt'>): Promise<number> {
    if (!this.database) throw new Error('Database not initialized');
    
    const [result] = await this.database.executeSql(`
      INSERT INTO nss_contacts (name, position, image, phone, email, isActive)
      VALUES (?, ?, ?, ?, ?, ?)
    `, [
      contact.name,
      contact.position,
      contact.image || null,
      contact.phone || null,
      contact.email || null,
      contact.isActive ? 1 : 0
    ]);
    
    return result.insertId;
  }

  async updateNSSContact(contactId: number, updates: Partial<Pick<NSSContact, 'name' | 'position' | 'image' | 'phone' | 'email' | 'isActive'>>): Promise<void> {
    if (!this.database) throw new Error('Database not initialized');
    
    const fields = Object.keys(updates).map(key => `${key} = ?`).join(', ');
    const values = Object.values(updates);
    
    await this.database.executeSql(
      `UPDATE nss_contacts SET ${fields}, updatedAt = CURRENT_TIMESTAMP WHERE id = ?`,
      [...values, contactId]
    );
  }

  async deleteNSSContact(contactId: number): Promise<void> {
    if (!this.database) throw new Error('Database not initialized');
    await this.database.executeSql('DELETE FROM nss_contacts WHERE id = ?', [contactId]);
  }
}

export default new DatabaseService(); 