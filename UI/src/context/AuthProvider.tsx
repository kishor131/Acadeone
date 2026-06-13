import React, { useState, useEffect } from 'react';
import { AuthContext, AuthContextType } from './AuthContext';
import { loginUser, verifyOTPAndRegister } from '../services/api';
type User = {
    _id: string;
    name: string;
    email: string;
    role: 'student' | 'teacher' | 'admin';
     studentId?: string;
    teacherId?: string;
    department?: string;
    course?: string;
    semester?: number;
    designation?: string;
};

export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
    const [user, setUser] = useState<User | null>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const initializeAuth = () => {
            const token = localStorage.getItem('token');
            const storedUser = localStorage.getItem('user');

            if (token && storedUser) {
                try {
                    const parsedUser = JSON.parse(storedUser) as User;
                    setUser(parsedUser);
                } catch (err) {
                    console.error('Failed to parse stored user', err);
                    localStorage.removeItem('user');
                    localStorage.removeItem('token');
                }
            }
            setLoading(false);
        };

        initializeAuth();
    }, []);

    const login = async (credential: string, password: string): Promise<void> => {
        try {
            setLoading(true);
            const response = await loginUser({ credential, password });
            const { token, user: userData } = response.data;

            localStorage.setItem('token', token);
            localStorage.setItem('user', JSON.stringify(userData));

            const typedUser: User = {
                _id: userData._id,
                name: userData.name,
                email: userData.email,
                role: userData.role as 'student' | 'teacher' | 'admin',
                studentId: userData.studentId,
                teacherId: userData.teacherId,
            };
            setUser(typedUser);
        } catch (error: unknown) {
            const err = error as { response?: { data?: { message?: string } }; message?: string };
            console.error('Login failed:', err.response?.data?.message || err.message);
            throw error;
        } finally {
            setLoading(false);
        }
    };

    const register = async (data: Record<string, unknown>): Promise<void> => {
    try {
        setLoading(true);
        const response = await verifyOTPAndRegister(data as {
            name: string;
            email: string;
            password: string;
            otp: string;
            role: string;
            [key: string]: unknown;
        });
        const { token, user: userData } = response.data;

        localStorage.setItem('token', token);
        localStorage.setItem('user', JSON.stringify(userData));

        const typedUser: User = {
            _id: userData._id,
            name: userData.name,
            email: userData.email,
            role: userData.role as 'student' | 'teacher' | 'admin',
           studentId: userData.studentId,
                teacherId: userData.teacherId,
                department: userData.department,
                course: userData.course,
                semester: userData.semester,
                designation: userData.designation,
        };
        setUser(typedUser);
    } catch (error: unknown) {
        const err = error as { response?: { data?: { message?: string } }; message?: string };
        console.error('Registration failed:', err.response?.data?.message || err.message);
        throw error;
    } finally {
        setLoading(false);
    }
};

    const logout = (): void => {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        setUser(null);
    };

    const value: AuthContextType = {
        user,
        loading,
        isAuthenticated: !!user,
        login,
        register,
        logout,
    };

    return (
        <AuthContext.Provider value={value}>
            {children}
        </AuthContext.Provider>
    );
};