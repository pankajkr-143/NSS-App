// Date formatting utilities
export const formatDate = (dateString: string, style: 'long' | 'ymd' = 'long'): string => {
  if (style === 'ymd') {
    return ensureYMD(dateString);
  }
  const date = new Date(dateString);
  return date.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
};

export const ensureYMD = (input: string | undefined | null): string => {
  if (!input) return '';
  // If already YYYY-MM-DD, return as-is
  const ymd = /^\d{4}-\d{2}-\d{2}$/;
  if (ymd.test(input)) return input;
  const d = new Date(input);
  if (isNaN(d.getTime())) return '';
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
};

export const parseYMD = (value: string): Date | null => {
  const m = value.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return null;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return isNaN(d.getTime()) ? null : d;
};

export const formatTime = (timeString: string): string => {
  return timeString;
};

// Validation utilities
export const validateEmail = (email: string): boolean => {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
};

export const validatePhone = (phone: string): boolean => {
  const phoneRegex = /^\d{10}$/;
  return phoneRegex.test(phone.replace(/\D/g, ''));
};

// Role-based color utilities
export const getRoleColor = (role: string): string => {
  switch (role) {
    case 'admin':
      return '#1e3c72';
    case 'leader':
      return '#FF9800';
    case 'volunteer':
      return '#4CAF50';
    default:
      return '#666';
  }
};

// Status utilities
export const getStatusColor = (status: string): string => {
  switch (status) {
    case 'upcoming':
      return '#2196F3';
    case 'ongoing':
      return '#FF9800';
    case 'completed':
      return '#4CAF50';
    case 'cancelled':
      return '#F44336';
    default:
      return '#666';
  }
};

// Attendance status utilities
export const getAttendanceStatusColor = (status: string): string => {
  switch (status) {
    case 'present':
      return '#4CAF50';
    case 'absent':
      return '#F44336';
    case 'late':
      return '#FF9800';
    default:
      return '#666';
  }
};

// Notification utilities
export const getNotificationTypeIcon = (type: string): string => {
  switch (type) {
    case 'announcement':
      return '📢';
    case 'event':
      return '📅';
    case 'reminder':
      return '⏰';
    default:
      return '📱';
  }
};

// Event utilities
export const getEventStatusText = (status: string): string => {
  switch (status) {
    case 'upcoming':
      return 'Upcoming';
    case 'ongoing':
      return 'Ongoing';
    case 'completed':
      return 'Completed';
    case 'cancelled':
      return 'Cancelled';
    default:
      return 'Unknown';
  }
};

// Feedback utilities
export const getFeedbackStatusColor = (status: string): string => {
  switch (status) {
    case 'pending':
      return '#FF9800';
    case 'reviewed':
      return '#2196F3';
    case 'resolved':
      return '#4CAF50';
    default:
      return '#666';
  }
};

// String utilities
export const capitalizeFirst = (str: string): string => {
  return str.charAt(0).toUpperCase() + str.slice(1).toLowerCase();
};

export const truncateText = (text: string, maxLength: number): string => {
  if (text.length <= maxLength) return text;
  return text.substring(0, maxLength) + '...';
};

// Number utilities
export const formatNumber = (num: number): string => {
  return num.toLocaleString();
};

// Time utilities
export const getTimeAgo = (dateString: string): string => {
  const date = new Date(dateString);
  const now = new Date();
  const diffInSeconds = Math.floor((now.getTime() - date.getTime()) / 1000);

  if (diffInSeconds < 60) return 'Just now';
  if (diffInSeconds < 3600) return `${Math.floor(diffInSeconds / 60)} minutes ago`;
  if (diffInSeconds < 86400) return `${Math.floor(diffInSeconds / 3600)} hours ago`;
  if (diffInSeconds < 2592000) return `${Math.floor(diffInSeconds / 86400)} days ago`;
  
  return formatDate(dateString);
}; 