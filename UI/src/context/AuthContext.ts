import { createContext } from 'react';

type User = {
    _id: string;
    name: string;
    email: string;
    role: 'student' | 'teacher' | 'admin';
    // ✅ ADD THESE:
    studentId?: string;
    teacherId?: string;
    department?: string;
    course?: string;
    semester?: number;
    designation?: string;
};

export type AuthContextType = {
    user: User | null;
    loading: boolean;
    isAuthenticated: boolean;
    login: (credential: string, password: string) => Promise<void>;
    register: (data: Record<string, unknown>) => Promise<void>;
    logout: () => void;
};

export const AuthContext = createContext<AuthContextType | undefined>(undefined);