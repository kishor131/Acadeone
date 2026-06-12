import mongoose, { Document, Schema, Model } from 'mongoose';
import bcrypt from 'bcryptjs';

export interface IUser extends Document {
    name: string;
    email: string;
    password: string;
    role: 'student' | 'teacher' | 'admin';
    studentId?: string;
    teacherId?: string;
    adminId?: string;
    status: 'active' | 'pending' | 'approved' | 'rejected';
    emailVerified: boolean;
    otp?: string;
    otpExpires?: Date;
    approvedBy?: mongoose.Types.ObjectId;
    approvedAt?: Date;
    rejectionReason?: string;
    // Profile fields
    dob?: string;
    gender?: string;
    nationality?: string;
    phone?: string;
    currentAddress?: string;
    department?: string;
    course?: string;
    semester?: string;
    createdAt: Date;
    updatedAt: Date;
    institution?: string;
    designation?: string;
    subjects?: string[];
    matchPassword(entered: string): Promise<boolean>;
}

const UserSchema = new Schema<IUser>(
    {
        name: {
            type: String,
            required: true,
            trim: true
        },
        email: {
            type: String,
            required: true,
            unique: true,
            lowercase: true
        },
        password: {
            type: String,
            required: true
        },
        role: {
            type: String,
            enum: ['student', 'teacher', 'admin'],
            default: 'student'
        },
        studentId: {
            type: String,
            unique: true,
            sparse: true
        },
        teacherId: {
            type: String,
            unique: true,
            sparse: true
        },
        adminId: {
            type: String,
            unique: true,
            sparse: true
        },
        status: {
            type: String,
            enum: ['active', 'pending', 'approved', 'rejected'],
            default: 'pending'
        },
        emailVerified: {
            type: Boolean,
            default: false
        },
        otp: String,
        otpExpires: Date,
        approvedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User'
        },
        approvedAt: Date,
        rejectionReason: String,
        // Profile fields
        dob: {
            type: String,
            default: ''
        },
        gender: {
            type: String,
            default: ''
        },
        nationality: {
            type: String,
            default: ''
        },
        phone: {
            type: String,
            default: ''
        },
        currentAddress: {
            type: String,
            default: ''
        },
        institution: {
            type: String,
            default: ''
        },
        designation: {
            type: String,
            default: ''
        },
        subjects: [{
            type: String
        }],
        department: {
            type: String,
            default: ''
        },
        course: {
            type: String,
            default: ''
        },
        semester: {
            type: String,
            default: ''
        }
    },
    { timestamps: true }
);

// Hash password before saving
UserSchema.pre<IUser>('save', async function (next) {
    if (!this.isModified('password')) {
        console.log('PASSWORD NOT MODIFIED - SKIPPING HASH');
        return next();
    }
    
    console.log('HASHING PASSWORD:', this.password);
    this.password = await bcrypt.hash(this.password, 10);
    console.log('HASHED PASSWORD:', this.password);
    next();
});

// Compare password
UserSchema.methods.matchPassword = async function (entered: string): Promise<boolean> {
    console.log('COMPARING:');
    console.log('  Entered:', entered);
    console.log('  Stored (first 20 chars):', this.password.substring(0, 20) + '...');
    
    const result = await bcrypt.compare(entered, this.password);
    console.log('  Match result:', result);
    
    return result;
};

const User: Model<IUser> = mongoose.model<IUser>('User', UserSchema);
export default User;