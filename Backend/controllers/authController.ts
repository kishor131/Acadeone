import { Request, Response } from 'express';
import User from '../models/User';
import jwt from 'jsonwebtoken';
import { sendOTP, sendWelcomeEmail, sendApprovalEmail, sendRejectionEmail } from '../emailService';

// Generate JWT Token
const generateToken = (userId: string) => {
    return jwt.sign(
        { id: userId },
        process.env.JWT_SECRET || 'your_secret_key',
        { expiresIn: '7d' }
    );
};

// Generate random OTP
const generateOTP = (): string => {
    return Math.floor(100000 + Math.random() * 900000).toString();
};

// Generate Student ID (STU{YEAR}{NUMBER})
const generateStudentId = async (): Promise<string> => {
    const year = new Date().getFullYear();
    const count = await User.countDocuments({
        role: 'student',
        studentId: { $regex: `^STU${year}` }
    });
    return `STU${year}${String(count + 1).padStart(3, '0')}`;
};

// Generate Teacher ID (TECH{YEAR}{NUMBER})
const generateTeacherId = async (): Promise<string> => {
    const year = new Date().getFullYear();
    const count = await User.countDocuments({
        role: 'teacher',
        teacherId: { $regex: `^TECH${year}` }
    });
    return `TECH${year}${String(count + 1).padStart(3, '0')}`;
};

// ── Send OTP ──────────────────────────────────────────────────────────────────
export const sendOTPEmail = async (
    req: Request,
    res: Response
): Promise<void> => {
    try {
        const { email, role } = req.body;
        console.log('SENDING OTP TO:', email, role);

        if (!email || !role) {
            res.status(400).json({
                message: 'Email and role are required'
            });
            return;
        }

        if (!['student', 'teacher'].includes(role)) {
            res.status(400).json({
                message: 'Role must be student or teacher'
            });
            return;
        }

        // Check if email already registered
       // Check if email already registered and verified
            const existingUser = await User.findOne({ email, emailVerified: true });
            if (existingUser) {
                res.status(400).json({
                    message: 'Email already registered'
                });
                return;
            }

        // Generate OTP
        const otp = generateOTP();
        console.log('GENERATED OTP:', otp);
        const otpExpires = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes

        // Store OTP temporarily (you can use a separate OTP collection or temp field)
        // For now, storing in a temp document
        const tempUser = await User.findOneAndUpdate(
            { email },
            {
                otp,
                otpExpires,
                role
            },
            { upsert: true, new: true }
        );

        // Send OTP email
        console.log('Generated OTP:', otp);
        await sendOTP(email, otp, role);
       console.log('Email sent successfully'); 

        res.status(200).json({
            message: 'OTP sent to email',
            email
        });

    } catch (err: any) {
        console.error('[Send OTP ERROR]', err);
        res.status(500).json({
            message: 'Error sending OTP',
            error: err.message
        });
    }
};

// ── Verify OTP & Register ──────────────────────────────────────────────────────
export const verifyOTPAndRegister = async (
    req: Request,
    res: Response
): Promise<void> => {
    try {
        const { email, otp, role, name, password, dob, gender, nationality, phone, currentAddress, department, course, semester, institution, designation, subjects } = req.body;

        // Verify OTP
        const user = await User.findOne({ email, emailVerified: false });

        if (!user || !user.otp || user.otp !== otp) {
            res.status(400).json({ message: 'Invalid OTP' });
            return;
        }

        if (user.otpExpires && new Date() > user.otpExpires) {
            res.status(400).json({ message: 'OTP expired' });
            return;
        }

        // Update user with all profile data
        user.name = name || user.name;
        user.password = password;
        user.dob = dob || '';
        user.gender = gender || '';
        user.nationality = nationality || '';
        user.phone = phone || '';
        user.currentAddress = currentAddress || '';
        user.department = department || '';
        user.course = course || '';
        user.semester = semester || '';
        user.emailVerified = true;
        user.otp = undefined;
        user.otpExpires = undefined;

        // Generate ID based on role
        if (role === 'student') {
            const year = new Date().getFullYear();
            const count = await User.countDocuments({ studentId: { $exists: true } });
            user.studentId = `STU${year}${String(count + 1).padStart(3, '0')}`;
            user.status = 'active';
        } else if (role === 'teacher') {
            const year = new Date().getFullYear();
            const count = await User.countDocuments({ teacherId: { $exists: true } });
            user.teacherId = `TECH${year}${String(count + 1).padStart(3, '0')}`;
            user.status = 'pending';
            user.institution = institution || '';
            user.designation = designation || '';
            user.subjects = subjects || [];
        }

        await user.save();

        // Send welcome email
        await sendWelcomeEmail(
            email,
            name,
            role === 'student' ? user.studentId! : user.teacherId!,
            role
        );

        // Generate JWT
        const token = jwt.sign(
            { id: user._id, email: user.email, role: user.role },
            process.env.JWT_SECRET as string,
            { expiresIn: '7d' }
        );

        res.status(201).json({
            message: 'Registration successful',
            token,
            user: {
                _id: user._id,
                name: user.name,
                email: user.email,
                role: user.role,
                     studentId: user.studentId,
        teacherId: user.teacherId,
        department: user.department,
        course: user.course,
        semester: user.semester,
        designation: user.designation,

            }
        });
    } catch (err: any) {
        console.error('[Verify OTP] Error:', err);
        res.status(500).json({
            message: 'Error during registration',
            error: err.message,
        });
    }
};
// ── Login (Email or ID) ────────────────────────────────────────────────────────
// ── Login (Email or ID) ────────────────────────────────────────────────────────
export const loginUser = async (
    req: Request,
    res: Response
): Promise<void> => {
    try {
        const { credential, password, role } = req.body;

        if (!credential || !password) {
            res.status(400).json({
                message: 'Email/ID and password required'
            });
            return;
        }

        // Find user by email or ID
        let user = await User.findOne({
            $or: [
                { email: credential.toLowerCase() },
                { studentId: credential },
                { teacherId: credential }
            ]
        });

        if (!user) {
            res.status(401).json({
                message: 'Invalid email/ID or password'
            });
            return;
        }

        // Check password
        const match = await user.matchPassword(password);
        if (!match) {
            res.status(401).json({
                message: 'Invalid email/ID or password'
            });
            return;
        }

        // For teachers, check if approved
        if (user.role === 'teacher' && user.status !== 'approved') {
            res.status(403).json({
                message: 'Your registration is pending admin approval'
            });
            return;
        }

        // ✅ FIX: Include role in token (like verifyOTPAndRegister does)
        const token = jwt.sign(
            { id: user._id, email: user.email, role: user.role },
            process.env.JWT_SECRET as string,
            { expiresIn: '7d' }
        );

        res.status(200).json({
            message: 'Login successful',
            token,
            user: {
                _id: user._id,
                name: user.name,
                email: user.email,
                role: user.role,
                studentId: user.studentId,
                teacherId: user.teacherId,
                department: user.department,
                course: user.course,
                semester: user.semester,
                designation: user.designation,
                status: user.status
            }
        });

    } catch (err: any) {
        console.error('[Login]', err);
        res.status(500).json({
            message: 'Server error'
        });
    }
};
// GET user profile
// GET user profile
export const getUserProfile = async (req: Request, res: Response): Promise<void> => {
    try {
        const userId = (req as any).user?.id;
        const user = await User.findById(userId);
        if (!user) { res.status(404).json({ message: 'User not found' }); return; }

        res.status(200).json({
            _id: user._id,
            name: user.name,
            email: user.email,
            dob: user.dob || '',
            gender: user.gender || '',
            nationality: user.nationality || '',
            phone: user.phone || '',
            currentAddress: user.currentAddress || '',
            department: user.department || '',
            course: user.course || '',
            semester: user.semester || '',
            institution: user.institution || '',
            designation: user.designation || '',
            subjects: user.subjects || [],
            role: user.role,
            studentId: user.studentId,
            teacherId: user.teacherId,
        });
    } catch (err: any) {
        res.status(500).json({ message: 'Error fetching profile', error: err.message });
    }
};

// UPDATE user profile
export const updateUserProfile = async (req: Request, res: Response): Promise<void> => {
    try {
        const userId = (req as any).user?.id;
        const {
            name, dob, gender, nationality, phone, currentAddress,
            department, course, semester,
            // ✅ Add these
            institution, designation, subjects,
        } = req.body;

        const user = await User.findByIdAndUpdate(
            userId,
            { name, dob, gender, nationality, phone, currentAddress, department, course, semester, institution, designation, subjects },
            { new: true }
        );

        if (!user) { res.status(404).json({ message: 'User not found' }); return; }

        res.status(200).json({
            message: 'Profile updated successfully',
            user: {
                _id: user._id,
                name: user.name,
                email: user.email,
                dob: user.dob,
                gender: user.gender,
                nationality: user.nationality,
                phone: user.phone,
                currentAddress: user.currentAddress,
                department: user.department,
                course: user.course,
                semester: user.semester,
                institution: user.institution,
                designation: user.designation,
                subjects: user.subjects,
                role: user.role,
            },
        });
    } catch (err: any) {
        res.status(500).json({ message: 'Error updating profile', error: err.message });
    }
};
// Admin creation 
export const setupFirstAdmin = async (
    _req: Request,
    res: Response
): Promise<void> => {
    try {
        // Check if admin already exists
        const existingAdmin = await User.findOne({ role: 'admin' });
        
        if (existingAdmin) {
            res.status(400).json({ 
                message: 'Admin already exists',
                adminEmail: existingAdmin.email
            });
            return;
        }

        // Create first admin
        const adminUser = new User({
            name: 'Admin',
            email: 'admin@acadeone.com',
            password: 'admin123', // Will be hashed by pre-save hook
            role: 'admin',
            adminId: 'ADMIN2026001',
            status: 'active',
            emailVerified: true,
        });

        await adminUser.save();

        res.status(201).json({
            message: 'First admin created successfully',
            admin: {
                name: adminUser.name,
                email: adminUser.email,
                adminId: adminUser.adminId,
            },
            credentials: {
                email: 'admin@acadeone.com',
                password: 'admin123',
                note: 'Change password after first login'
            }
        });
    } catch (err: any) {
        res.status(500).json({
            message: 'Error creating admin',
            error: err.message,
        });
    }
};
// ── Admin: Approve Teacher Registration ────────────────────────────────────────
export const approveTeacher = async (
    req: Request,
    res: Response
): Promise<void> => {
    try {
        console.log('Approve request received');
        console.log('User from middleware:', (req as any).user);
        
        const { teacherId } = req.params;
        const adminId = (req as any).user?.id; // From auth middleware

        if (!adminId) {
            res.status(401).json({
                message: 'Admin authentication required'
            });
            return;
        }

        // Find teacher
        const teacher = await User.findById(teacherId);

        if (!teacher || teacher.role !== 'teacher') {
            res.status(404).json({
                message: 'Teacher not found'
            });
            return;
        }

        if (teacher.status !== 'pending') {
            res.status(400).json({
                message: 'Teacher is not pending approval'
            });
            return;
        }

        // Approve teacher
        teacher.status = 'approved';
        teacher.approvedBy = adminId;
        teacher.approvedAt = new Date();
        await teacher.save();

        // Send approval email with Teacher ID
        await sendApprovalEmail(teacher.email, teacher.name, teacher.teacherId!);

        res.status(200).json({
            message: 'Teacher approved successfully',
            teacher: {
                _id: teacher._id,
                name: teacher.name,
                email: teacher.email,
                teacherId: teacher.teacherId,
                status: teacher.status
            }
        });

    } catch (err: any) {
        console.error('[Approve Teacher]', err);
        res.status(500).json({
            message: 'Server error'
        });
    }
};

// ── Admin: Reject Teacher Registration ──────────────────────────────────────────
export const rejectTeacher = async (
    req: Request,
    res: Response
): Promise<void> => {
    try {
        const { teacherId } = req.params;
        const { reason } = req.body;
        const adminId = (req as any).user?.id; // From auth middleware

        if (!adminId) {
            res.status(401).json({
                message: 'Admin authentication required'
            });
            return;
        }

        if (!reason) {
            res.status(400).json({
                message: 'Rejection reason is required'
            });
            return;
        }

        // Find teacher
        const teacher = await User.findById(teacherId);

        if (!teacher || teacher.role !== 'teacher') {
            res.status(404).json({
                message: 'Teacher not found'
            });
            return;
        }

        if (teacher.status !== 'pending') {
            res.status(400).json({
                message: 'Teacher is not pending approval'
            });
            return;
        }

        // Reject teacher
        teacher.status = 'rejected';
        teacher.rejectionReason = reason;
        teacher.approvedBy = adminId;
        teacher.approvedAt = new Date();
        await teacher.save();

        // Send rejection email
        await sendRejectionEmail(teacher.email, teacher.name, reason);

        res.status(200).json({
            message: 'Teacher rejected successfully',
            teacher: {
                _id: teacher._id,
                name: teacher.name,
                email: teacher.email,
                status: teacher.status
            }
        });

    } catch (err: any) {
        console.error('[Reject Teacher]', err);
        res.status(500).json({
            message: 'Server error'
        });
    }
};


// ── Get Pending Teacher Registrations (Admin only) ────────────────────────────
export const getPendingTeachers = async (
    req: Request,
    res: Response
): Promise<void> => {
    try {
        const teachers = await User.find({
            role: 'teacher',
            status: 'pending'
        }).select('-password -otp -otpExpires');

        res.status(200).json({
            message: 'Pending teachers retrieved',
            teachers
        });

    } catch (err: any) {
        console.error('[Get Pending Teachers]', err);
        res.status(500).json({
            message: 'Server error'
        });
    }
};


// ── Admin: Get All Users ───────────────────────────────────────────────────────
export const getAllUsers = async (
    req: Request,
    res: Response
): Promise<void> => {
    try {
        const adminId = (req as any).user?.id;
        if (!adminId) {
            res.status(401).json({ message: 'Admin authentication required' });
            return;
        }

        const { role, status, search } = req.query;

        const filter: Record<string, any> = {};

        if (role && role !== 'all') filter.role = role;
        if (status && status !== 'all') filter.status = status;
        if (search) {
            filter.$or = [
                { name:      { $regex: search, $options: 'i' } },
                { email:     { $regex: search, $options: 'i' } },
                { studentId: { $regex: search, $options: 'i' } },
                { teacherId: { $regex: search, $options: 'i' } },
            ];
        }

        const users = await User.find(filter)
            .select('-password -otp -otpExpires')
            .sort({ createdAt: -1 });

        res.status(200).json({
            success: true,
            data: users,
        });
    } catch (err: any) {
        console.error('[Get All Users]', err);
        res.status(500).json({ message: 'Server error', error: err.message });
    }
};

// ── Admin: Update Any User Profile ────────────────────────────────────────────
export const adminUpdateUser = async (
    req: Request,
    res: Response
): Promise<void> => {
    try {
        const adminId = (req as any).user?.id;
        if (!adminId) {
            res.status(401).json({ message: 'Admin authentication required' });
            return;
        }

        const { userId } = req.params;

        const {
            name, email, phone, dob, gender, nationality,
            currentAddress, department, course, semester,
            institution, designation, subjects, status, role,
        } = req.body;

        const user = await User.findById(userId);
        if (!user) {
            res.status(404).json({ message: 'User not found' });
            return;
        }

        // Update allowed fields
        if (name)           user.name           = name;
        if (email)          user.email          = email;
        if (phone)          user.phone          = phone;
        if (dob)            user.dob            = dob;
        if (gender)         user.gender         = gender;
        if (nationality)    user.nationality    = nationality;
        if (currentAddress) user.currentAddress = currentAddress;
        if (department)     user.department     = department;
        if (course)         user.course         = course;
        if (semester)       user.semester       = semester;
        if (institution)    user.institution    = institution;
        if (designation)    user.designation    = designation;
        if (subjects)       user.subjects       = subjects;
        if (status)         user.status         = status;
        if (role)           user.role           = role;

        await user.save();

        res.status(200).json({
            success: true,
            message: 'User updated successfully',
            data: {
                _id:            user._id,
                name:           user.name,
                email:          user.email,
                role:           user.role,
                status:         user.status,
                studentId:      user.studentId,
                teacherId:      user.teacherId,
                phone:          user.phone,
                dob:            user.dob,
                gender:         user.gender,
                nationality:    user.nationality,
                currentAddress: user.currentAddress,
                department:     user.department,
                course:         user.course,
                semester:       user.semester,
                institution:    user.institution,
                designation:    user.designation,
                subjects:       user.subjects,
            },
        });
    } catch (err: any) {
        console.error('[Admin Update User]', err);
        res.status(500).json({ message: 'Server error', error: err.message });
    }
};

// ── Admin: Delete User ─────────────────────────────────────────────────────────
export const adminDeleteUser = async (
    req: Request,
    res: Response
): Promise<void> => {
    try {
        const adminId = (req as any).user?.id;
        if (!adminId) {
            res.status(401).json({ message: 'Admin authentication required' });
            return;
        }

        const { userId } = req.params;

        // Prevent admin from deleting themselves
        if (userId === adminId) {
            res.status(400).json({ message: 'Cannot delete your own account' });
            return;
        }

        const user = await User.findByIdAndDelete(userId);
        if (!user) {
            res.status(404).json({ message: 'User not found' });
            return;
        }

        res.status(200).json({
            success: true,
            message: 'User deleted successfully',
        });
    } catch (err: any) {
        console.error('[Admin Delete User]', err);
        res.status(500).json({ message: 'Server error', error: err.message });
    }
};
// GET /api/auth/user-details/:id
export const getUserDetails = async (
    req: Request,
    res: Response
): Promise<void> => {
    try {
        const user = await User.findById(req.params.id);

        if (!user) {
            res.status(404).json({
                success: false,
                message: 'User not found'
            });
            return;
        }

        // Student
        if (user.role === 'student') {
            res.json({
                success: true,
                data: {
                    role: user.role,
                    name: user.name,
                    studentId: user.studentId,
                    department: user.department,
                    course: user.course,
                    semester: user.semester
                }
            });
            return;
        }

        // Teacher
        res.json({
            success: true,
            data: {
                role: user.role,
                name: user.name,
                teacherId: user.teacherId
            }
        });

    } catch (err: any) {
        res.status(500).json({
            success: false,
            message: err.message
        });
    }
};