import nodemailer from 'nodemailer';

const transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASSWORD
    }
});

export const sendOTP = async (email: string, otp: string, role: string) => {
    try {
        await transporter.sendMail({
            from: process.env.EMAIL_USER,
            to: email,
            subject: 'Email Verification OTP - Acadeone',
            html: `<h2>Your OTP: ${otp}</h2><p>Valid for 10 minutes</p>`
        });
        return true;
    } catch (error) {
        console.error('Error sending OTP:', error);
        throw error;
    }
};

export const sendWelcomeEmail = async (
    email: string,
    name: string,
    id: string,
    role: 'student' | 'teacher' | 'admin'
): Promise<void> => {
    const transporter = nodemailer.createTransport({
        service: 'gmail',
        auth: {
            user: process.env.EMAIL_USER,
            pass: process.env.EMAIL_PASSWORD
        }
    });

    const isTeacher = role === 'teacher';

    const subject = isTeacher 
        ? 'Teacher Registration Submitted - Pending Admin Approval' 
        : 'Welcome to Acadeone!';

    const html = isTeacher
        ? `
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
                <h2>Welcome, ${name}!</h2>
                <p>Thank you for registering with Acadeone as a teacher.</p>
                
                <div style="background-color: #f5f5f5; padding: 20px; border-radius: 8px; margin: 20px 0;">
                    <h3 style="color: #ff6b35;">⏳ Your Application is Pending Admin Approval</h3>
                    <p>We have received your registration. Your application is now under review by our admin team.</p>
                    <p><strong>Your Teacher ID:</strong> ${id}</p>
                    <p>You will receive another email once an admin has reviewed and approved your application.</p>
                </div>

                <p>Once approved, you'll be able to:</p>
                <ul>
                    <li>Login with your Teacher ID (${id}) and password</li>
                    <li>Access the teacher dashboard</li>
                    <li>Start creating and managing exams</li>
                </ul>

                <p style="color: #999; font-size: 12px; margin-top: 30px;">
                    If you have any questions, please contact our support team.
                </p>
            </div>
        `
        : `
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
                <h2>Welcome to Acadeone, ${name}!</h2>
                <p>Your account has been successfully created.</p>
                
                <div style="background-color: #f5f5f5; padding: 20px; border-radius: 8px; margin: 20px 0;">
                    <p><strong>Your Student ID:</strong> ${id}</p>
                    <p>You can now login using:</p>
                    <ul>
                        <li>Email: ${email}</li>
                        <li>Student ID: ${id}</li>
                    </ul>
                </div>

                <p>Ready to get started?</p>
                <a href="http://localhost:3000" style="background-color: #ff6b35; color: white; padding: 10px 20px; text-decoration: none; border-radius: 5px; display: inline-block;">
                    Go to Acadeone
                </a>

                <p style="color: #999; font-size: 12px; margin-top: 30px;">
                    If you have any questions, please contact our support team.
                </p>
            </div>
        `;

    await transporter.sendMail({
        from: process.env.EMAIL_USER,
        to: email,
        subject,
        html
    });
};

export const sendApprovalEmail = async (email: string, name: string, teacherId: string) => {
    try {
        await transporter.sendMail({
            from: process.env.EMAIL_USER,
            to: email,
            subject: 'Teacher Registration Approved - Acadeone',
            html: `
                <h2>Great News ${name}!</h2>
                <p>Your teacher registration has been approved!</p>
                <p><strong>Your Teacher ID: ${teacherId}</strong></p>
                <p>You can now login.</p>
            `
        });
        return true;
    } catch (error) {
        console.error('Error sending approval email:', error);
        throw error;
    }
};

export const sendRejectionEmail = async (email: string, name: string, reason: string) => {
    try {
        await transporter.sendMail({
            from: process.env.EMAIL_USER,
            to: email,
            subject: 'Teacher Registration Update - Acadeone',
            html: `
                <h2>Registration Update</h2>
                <p>Hello ${name},</p>
                <p>Your teacher registration has been rejected.</p>
                <p><strong>Reason: ${reason}</strong></p>
            `
        });
        return true;
    } catch (error) {
        console.error('Error sending rejection email:', error);
        throw error;
    }
};