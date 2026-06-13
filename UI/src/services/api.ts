import axios, { AxiosResponse } from 'axios';

// ─────────────────────────────────────────
// Single Axios Instance for All Modules
// ─────────────────────────────────────────
const API = axios.create({
    baseURL:  import.meta.env.VITE_API_URL || 'http://localhost:5000/api',
});

// Request Interceptor - Add JWT Token
API.interceptors.request.use((config) => {
    const token = localStorage.getItem('token');
    console.log('REQUEST INTERCEPTOR - Token:', token ? 'EXISTS' : 'NOT FOUND');

    if (token) {
        config.headers.Authorization = `Bearer ${token}`;
        console.log('Added Authorization header');
    }
    return config;
});

// Response Interceptor - Handle 401
API.interceptors.response.use(
    (response) => response,
    (error) => {
        if (error.response?.status === 401) {
            localStorage.removeItem('token');
            localStorage.removeItem('user');
            window.location.href = '/';
        }
        return Promise.reject(error);
    }
);

// ─────────────────────────────────────────
// TYPES
// ─────────────────────────────────────────

export interface AuthResponse {
    token: string;
    user: {
        _id: string;
        name: string;
        email: string;
        role: string;
        studentId?: string;
        teacherId?: string;
    };
    message: string;
}

export interface Subject {
    name: string;
    code: string;
    semester: number;
}

export interface CourseData {
    name: string;
    code: string;
    department: string;
    totalSemesters: number;
    subjects: Subject[];
}

export interface ExamData {
    title: string;
    subject: string;
    created_by: string;
    duration: number;
    target_department: string;
    target_course: string;
    target_semester: string;
    total_marks: number;
    start_time: string;
    end_time: string;
    questions: unknown[];
}

export interface AssignmentData {
    title: string;
    subject: string;
    description: string;
    created_by: string;
    deadline: string;
    total_marks: number;
    target_department?: string;
    target_course?: string;
    target_semester?: string;
}

export interface ReviewSubmissionData {
    status: 'pending' | 'accepted' | 'rejected';
    marks_obtained?: number;
    feedback?: string;
}

export interface StartExamData {
    exam_id: string;
    student_id: string;
}

export interface SubmitExamData {
    exam_id: string;
    student_id: string;
    answers: unknown[];
    is_auto_submitted?: boolean;
    tab_violations?: number;
}

export interface ProctoringReportData {
    exam_id: string;
    student_id: string;
    total_strikes: number;
    total_warnings: number;
    is_reported: boolean;
    events: unknown[];
}

export interface LostFoundClaimData {
    itemId: string;
    claimerId: string;
    claimerName: string;
    claimerRole: string;
    message: string;
}
export interface NoteData {
  _id: string;
  title: string;
  description?: string;
  subject: string;
  department: string;
  course: string;
  semester: string;
  file_name: string;
  file_path: string;
  file_type: string;
  file_size: number;
  uploaded_by: string;
  teacher_name: string;
  createdAt: string;
  updatedAt: string;
}

// ═════════════════════════════════════════
// AUTHENTICATION APIs
// ═════════════════════════════════════════

export const sendOTPEmail = (data: {
    email: string;
    role: 'student' | 'teacher';
}): Promise<AxiosResponse> =>
    API.post('/auth/send-otp', data);

export const verifyOTPAndRegister = (data: {
    name: string;
    email: string;
    password: string;
    otp: string;
    role: string;
    [key: string]: unknown;
}): Promise<AxiosResponse<AuthResponse>> =>
    API.post('/auth/verify-otp-register', data);

export const loginUser = (data: {
    credential: string;
    password: string;
}): Promise<AxiosResponse<AuthResponse>> =>
    API.post('/auth/login', data);

export const fetchUserProfile = (): Promise<AxiosResponse> =>
    API.get('/auth/profile');

export const updateUserProfile = (data: {
    name?: string;
    dob?: string;
    gender?: string;
    nationality?: string;
    phone?: string;
    currentAddress?: string;
    department?: string;
    course?: string;
    semester?: string;
    institution?: string;
    designation?: string;
    subjects?: string[];
}): Promise<AxiosResponse> =>
    API.put('/auth/profile', data);

export const changePassword = (data: {
    currentPassword: string;
    newPassword: string;
}): Promise<AxiosResponse> =>
    API.put('/auth/change-password', data);

// ═════════════════════════════════════════
// EXAM APIs
// ═════════════════════════════════════════

export const createExam = (data: ExamData): Promise<AxiosResponse> =>
    API.post('/exams/create', data);

export const getAllExams = (): Promise<AxiosResponse> =>
    API.get('/exams');

export const getExamById = (id: string): Promise<AxiosResponse> =>
    API.get(`/exams/${id}`);

export const getActiveExams = (): Promise<AxiosResponse> =>
    API.get('/exams/active');

export const updateExam = (id: string, data: Partial<ExamData>): Promise<AxiosResponse> =>
    API.put(`/exams/${id}`, data);

export const deleteExam = (id: string): Promise<AxiosResponse> =>
    API.delete(`/exams/${id}`);

export const getUpcomingExams = (): Promise<AxiosResponse> =>
    API.get('/exams/upcoming');

export const getCompletedExams = (): Promise<AxiosResponse> =>
    API.get('/exams/completed');

export const getActiveExamsForStudent = (): Promise<AxiosResponse> =>
    API.get('/exams/student/active');

export const getUpcomingExamsForStudent = (): Promise<AxiosResponse> =>
    API.get('/exams/student/upcoming');

export const getCompletedExamsForStudent = (): Promise<AxiosResponse> =>
    API.get('/exams/student/completed');

// ═════════════════════════════════════════
// ASSIGNMENT APIs
// ═════════════════════════════════════════

// ─────────────────────────────────────────
// Teacher Endpoints
// ─────────────────────────────────────────

export const createAssignment = (data: AssignmentData): Promise<AxiosResponse> =>
    API.post('/assignments/create', data);

export const getAllAssignments = (): Promise<AxiosResponse> =>
    API.get('/assignments');

export const getAssignmentById = (id: string): Promise<AxiosResponse> =>
    API.get(`/assignments/${id}`);

export const updateAssignment = (id: string, data: Partial<AssignmentData>): Promise<AxiosResponse> =>
    API.put(`/assignments/${id}`, data);

export const deleteAssignment = (id: string): Promise<AxiosResponse> =>
    API.delete(`/assignments/${id}`);

export const getSubmissions = (id: string): Promise<AxiosResponse> =>
    API.get(`/assignments/submissions/${id}`);

export const reviewSubmission = (id: string, data: ReviewSubmissionData): Promise<AxiosResponse> =>
    API.put(`/assignments/review/${id}`, data);

// ─────────────────────────────────────────
// Student Endpoints
// ─────────────────────────────────────────

export const getActiveAssignmentsForStudents = (): Promise<AxiosResponse> =>
    API.get('/assignments/student/active');

export const getCompletedAssignmentsForStudents = (): Promise<AxiosResponse> =>
    API.get('/assignments/student/completed');

export const getMySubmissions = (studentId: string): Promise<AxiosResponse> =>
    API.get(`/assignments/my-submissions/${studentId}`);

export const submitAssignment = (formData: FormData): Promise<AxiosResponse> =>
    API.post('/assignments/submit', formData, {
        headers: {
            'Content-Type': 'multipart/form-data'
        }
    });

// ═════════════════════════════════════════
// RESULT & PROCTORING APIs
// ═════════════════════════════════════════

export const startExam = (data: StartExamData): Promise<AxiosResponse> =>
    API.post('/results/start', data);

export const submitExam = (data: SubmitExamData): Promise<AxiosResponse> =>
    API.post('/results/submit', data);

export const saveProctoringReport = (data: ProctoringReportData): Promise<AxiosResponse> =>
    API.post('/results/proctoring', data);

export const getResultsByExam = (examId: string): Promise<AxiosResponse> =>
    API.get(`/results/exam/${examId}`);

export const getResultsByStudent = (studentId: string): Promise<AxiosResponse> =>
    API.get(`/results/student/${studentId}`);

export const getProctoringReports = (examId: string): Promise<AxiosResponse> =>
    API.get(`/results/proctoring/${examId}`);

// ═════════════════════════════════════════
// PERFORMANCE APIs
// ═════════════════════════════════════════

export const getStudentPerformance = (
    studentId: string,
    view?: 'weekly' | 'monthly' | 'yearly'
): Promise<AxiosResponse> =>
    API.get(`/performance/${studentId}${view ? `?view=${view}` : ''}`);

// ═════════════════════════════════════════
// LOST & FOUND: ITEMS
// ═════════════════════════════════════════

/**
 * Report a lost or found item (multipart — includes image file)
 */
export const reportItem = (formData: FormData): Promise<AxiosResponse> =>
    API.post('/items', formData, {
    });

/**
 * Get all items — optionally filter by reporterId
 */
export const getItems = (reporterId?: string): Promise<AxiosResponse> =>
    API.get('/items', {
        params: reporterId ? { reporterId } : undefined,
    });

/**
 * Get a single item by ID (with populated matches)
 */
export const getItemById = (id: string): Promise<AxiosResponse> =>
    API.get(`/items/${id}`);

/**
 * Update item status — { status: 'Approved' | 'Rejected' | 'Disputed' | ... }
 */
export const updateItemStatus = (id: string, status: string): Promise<AxiosResponse> =>
    API.put(`/items/${id}`, { status });

/**
 * Delete an item (admin only)
 */
export const deleteItem = (id: string): Promise<AxiosResponse> =>
    API.delete(`/items/${id}`);

/**
 * Confirm item receipt — marks both lost + found items as Resolved
 */
export const confirmReceipt = (lostItemId: string, foundItemId: string): Promise<AxiosResponse> =>
    API.post('/items/confirm', { lostItemId, foundItemId });

// ═════════════════════════════════════════
// LOST & FOUND: CLAIMS
// ═════════════════════════════════════════
export const getUserDetails = (userId: string) =>
    API.get(`/auth/user-details/${userId}`);
/**
 * Get all claims (admin only)
 */
export const getClaims = (): Promise<AxiosResponse> =>
    API.get('/claims');

/**
 * Submit a new claim
 */
export const createClaim = (data: LostFoundClaimData): Promise<AxiosResponse> =>
    API.post('/claims', data);

/**
 * Update claim status — admin only
 */
export const updateClaimStatus = (id: string, status: string): Promise<AxiosResponse> =>
    API.put(`/claims/${id}`, { status });

/**
 * Delete a claim — admin only
 */
export const deleteClaim = (id: string): Promise<AxiosResponse> =>
    API.delete(`/claims/${id}`);

// ═════════════════════════════════════════
// LOST & FOUND: MESSAGES
// ═════════════════════════════════════════

/**
 * Fetch all messages for a chat room
 */
export const getMessages = (roomId: string) => {
  return API.get(`/messages/${roomId}`);
};

/**
 * Send a message (text or with image via multipart)
 */
export const sendMessage = (formData: FormData): Promise<AxiosResponse> =>
    API.post('/messages', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
    });

/**
 * Soft-delete a message
 */
export const deleteMessage = (messageId: string, userId: string) => {
  return API.put(`/messages/${messageId}/delete`, {
    userId, // Backend will validate this is the sender
  });
};

/**
 * Upload an image and get back { imageUrl }
 */
export const uploadChatImage = (file: File) => {
  const formData = new FormData();
  formData.append('image', file);
  // Let Axios auto-set Content-Type for multipart
  return API.post('/upload', formData);
};

// ── Admin: User Management ────────────────────────────────────────────────────

export const getAllUsers = (params?: {
    role?: string;
    status?: string;
    search?: string;
}) => API.get('/auth/users', { params });

export const adminUpdateUser = (userId: string, data: Record<string, unknown>) =>
    API.put(`/auth/users/${userId}`, data);

export const adminDeleteUser = (userId: string) =>
    API.delete(`/auth/users/${userId}`);

// ── Admin: Teacher Approval ───────────────────────────────────────────────────

export const getPendingTeachers = () =>
    API.get('/auth/pending-teachers');

export const approveTeacher = (teacherId: string) =>
    API.put(`/auth/approve-teacher/${teacherId}`);

export const rejectTeacher = (teacherId: string, reason: string) =>
    API.put(`/auth/reject-teacher/${teacherId}`, { reason });

// ── COURSES API ───────────────────────────────────────────────────────────────

/**
 * Get all courses, optionally filtered by department
 */
export const getCourses = (department?: string) =>
    API.get('/courses', { params: department ? { department } : undefined });

/**
 * Get all departments
 */
export const getDepartments = () =>
    API.get('/courses/departments');

/**
 * Get a single course by ID
 */
export const getCourseById = (id: string) =>
    API.get(`/courses/${id}`);

/**
 * Get public courses (for student registration)
 */
export const getPublicCourses = (): Promise<AxiosResponse> =>
    API.get('/courses/public');

/**
 * Create a new course with subjects and semesters
 * 
 * @param data Course data including subjects with semester assignments
 * 
 * Example:
 * {
 *   name: "BCA",
 *   code: "BCA2026",
 *   department: "Computer Science",
 *   totalSemesters: 4,
 *   subjects: [
 *     { name: "Data Structures", code: "DS101", semester: 1 },
 *     { name: "Web Dev", code: "WD101", semester: 1 },
 *     { name: "Advanced DSA", code: "AD201", semester: 2 }
 *   ]
 * }
 */
export const createCourse = (data: CourseData) =>
    API.post('/courses', data);

/**
 * Update a course
 */
export const updateCourse = (id: string, data: Partial<CourseData>) =>
    API.put(`/courses/${id}`, data);

/**
 * Delete a course
 */
export const deleteCourse = (id: string) =>
    API.delete(`/courses/${id}`);

/**
 * Assign a teacher to course subjects
 * 
 * @param courseId Course ID
 * @param data Teacher ID and subjects to assign (with semesters)
 * 
 * Example:
 * {
 *   teacherId: "teacher123",
 *   subjects: [
 *     { code: "DS101", semester: 1 },
 *     { code: "WD101", semester: 1 },
 *     { code: "AD201", semester: 2 }
 *   ]
 * }
 */
export const assignTeacherToCourse = (courseId: string, data: {
    teacherId: string;
    subjects: {
        code: string;
        semester: number;
    }[];
}) => API.post(`/courses/${courseId}/assign-teacher`, data);

/**
 * Remove a teacher from course
 */
export const removeTeacherFromCourse = (courseId: string, teacherId: string) =>
    API.delete(`/courses/${courseId}/assign-teacher/${teacherId}`);

/**
 * Get courses assigned to a teacher
 */
export const getTeacherAssignedCourses = (): Promise<AxiosResponse> =>
    API.get('/courses/teacher-assignments');

// ═════════════════════════════════════════
// DEFAULT EXPORT
// ═════════════════════════════════════════
export const uploadNote = (formData: FormData): Promise<AxiosResponse> =>
  API.post('/notes/upload', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
 
// Teacher: get all notes they uploaded
export const getTeacherNotes = (): Promise<AxiosResponse> =>
  API.get('/notes/teacher');
 
// Student/Teacher: get notes filtered by dept/course/semester/subject
export const getNotes = (params: {
  department?: string;
  course?: string;
  semester?: string;
  subject?: string;
}): Promise<AxiosResponse> =>
  API.get('/notes', { params });
 
// Teacher: delete a note
export const deleteNote = (id: string): Promise<AxiosResponse> =>
  API.delete(`/notes/${id}`);
//conversation---------------
export const getConversations = () => {
  return API.get('/conversations');
};
export const getConversation = (conversationId: string) => {
  return API.get(`/conversations/${conversationId}`);
};
export const markConversationAsRead = (conversationId: string) => {
  return API.put(`/conversations/${conversationId}/mark-as-read`);
};
export const deleteConversation = (conversationId: string) => {
  return API.delete(`/conversations/${conversationId}`);
};
export const getTotalUnreadCount = async (): Promise<number> => {
  try {
    const response = await getConversations();
    const conversations = response.data.data || [];
    return conversations.reduce(
      (sum: number, conv: any) => sum + (conv.unreadCount || 0),
      0
    );
  } catch (err) {
    console.error('Failed to get unread count:', err);
    return 0;
  }
};
export const createConversation = (
  matchId: string,
  senderId: string,
  receiverId: string
) => {
  return API.post('/conversations', {
    matchId,
    senderId,
    receiverId,
  });
};
export default API;