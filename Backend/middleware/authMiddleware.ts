import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';

export interface AuthRequest extends Request {
    user?: any;
}

export const authenticateToken = (
    req: AuthRequest,
    res: Response,
    next: NextFunction
): void => {
    try {  
        console.log('=== AUTH MIDDLEWARE ===');
        console.log('Headers:', req.headers);
        console.log('Authorization header:', req.headers.authorization);
        const authHeader = req.headers['authorization'];
        const token = authHeader && authHeader.split(' ')[1]; // Bearer TOKEN
        console.log('Extracted token:', token ? token.substring(0, 20) + '...' : 'NO TOKEN');
        if (!token) {
            console.log('No token found!');
            res.status(401).json({ message: 'No token provided' });
            return;
        }
        console.log('Verifying token...');
        const decoded = jwt.verify(token, process.env.JWT_SECRET as string);
        req.user = decoded;
        next();
    } catch (err: any) {
        console.error('Auth error:', err.message);
        res.status(401).json({
            message: 'Invalid or expired token',
            error: err.message,
        });
    }
};
export const requireAdmin = (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): void => {
  if (req.user?.role?.toLowerCase() !== 'admin') {
    res.status(403).json({ success: false, message: 'Admin access required' });
    return;
  }
  next();
};