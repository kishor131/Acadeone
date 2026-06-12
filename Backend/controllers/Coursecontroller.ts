import { Request, Response } from 'express';
import Course from '../models/Course';
import User from '../models/User';
import mongoose from 'mongoose';

// ── GET /api/courses ───────────────────────────────────────────────────────
// Public — used by registration page for cascading dropdowns
// Returns all courses grouped by department
export const getCourses = async (req: Request, res: Response): Promise<void> => {
  try {
    const { department } = req.query;
    const filter = department ? { department: department as string } : {};
    const courses = await Course.find(filter).sort({ department: 1, name: 1 });
    res.json({ success: true, data: courses });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// ── GET /api/courses/departments ───────────────────────────────────────────
// Returns unique department list
export const getDepartments = async (_req: Request, res: Response): Promise<void> => {
  try {
    const departments = await Course.distinct('department');
    res.json({ success: true, data: departments.sort() });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// ── GET /api/courses/:id ───────────────────────────────────────────────────
export const getCourseById = async (req: Request, res: Response): Promise<void> => {
  try {
    const course = await Course.findById(req.params.id);
    if (!course) { res.status(404).json({ success: false, message: 'Course not found' }); return; }
    res.json({ success: true, data: course });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// ── POST /api/courses ──────────────────────────────────────────────────────
// Admin only
// Body: { 
//   name, 
//   code, 
//   department,
//   totalSemesters,  // NEW: number of semesters (e.g., 4 for BCA)
//   subjects: [{ name, code, semester }]  // UPDATED: semester field added
// }
export const createCourse = async (req: Request, res: Response): Promise<void> => {
  try {
    const { name, code, department, totalSemesters, subjects } = req.body;

    // Validate required fields
    if (!name || !code || !department || !totalSemesters) {
      res.status(400).json({ 
        success: false, 
        message: 'name, code, department, and totalSemesters are required' 
      });
      return;
    }

    // Validate totalSemesters is a valid number
    if (typeof totalSemesters !== 'number' || totalSemesters < 1 || totalSemesters > 8) {
      res.status(400).json({ 
        success: false, 
        message: 'totalSemesters must be a number between 1 and 8' 
      });
      return;
    }

    // Validate subjects if provided
    if (subjects && Array.isArray(subjects)) {
      for (const subject of subjects) {
        if (!subject.name || !subject.code || typeof subject.semester !== 'number') {
          res.status(400).json({ 
            success: false, 
            message: 'Each subject must have name, code, and semester (number)' 
          });
          return;
        }
        if (subject.semester < 1 || subject.semester > totalSemesters) {
          res.status(400).json({ 
            success: false, 
            message: `Subject semester must be between 1 and ${totalSemesters}` 
          });
          return;
        }
      }
    }

    // Check if course code already exists
    const existing = await Course.findOne({ code: code.toUpperCase() });
    if (existing) {
      res.status(409).json({ success: false, message: 'Course code already exists' });
      return;
    }

    // Create course with semester support
    const course = await Course.create({
      name,
      code: code.toUpperCase(),
      department,
      totalSemesters,
      subjects: (subjects || []).map((s: any) => ({
        name: s.name,
        code: s.code.toUpperCase(),
        semester: s.semester,  // NEW: Save semester for each subject
      })),
    });

    res.status(201).json({ success: true, data: course });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// ── PUT /api/courses/:id ───────────────────────────────────────────────────
// Admin only — update course details / subjects
// Body: { name, code, department, totalSemesters, subjects: [{ name, code, semester }] }
export const updateCourse = async (req: Request, res: Response): Promise<void> => {
  try {
    const { name, code, department, totalSemesters, subjects } = req.body;

    const course = await Course.findById(req.params.id);
    if (!course) { 
      res.status(404).json({ success: false, message: 'Course not found' }); 
      return; 
    }

    // If totalSemesters is being updated, validate it
    const newTotalSemesters = totalSemesters || course.totalSemesters;
    if (totalSemesters && (typeof totalSemesters !== 'number' || totalSemesters < 1 || totalSemesters > 8)) {
      res.status(400).json({ 
        success: false, 
        message: 'totalSemesters must be a number between 1 and 8' 
      });
      return;
    }

    // Validate subjects if provided
    if (subjects && Array.isArray(subjects)) {
      for (const subject of subjects) {
        if (!subject.name || !subject.code || typeof subject.semester !== 'number') {
          res.status(400).json({ 
            success: false, 
            message: 'Each subject must have name, code, and semester (number)' 
          });
          return;
        }
        if (subject.semester < 1 || subject.semester > newTotalSemesters) {
          res.status(400).json({ 
            success: false, 
            message: `Subject semester must be between 1 and ${newTotalSemesters}` 
          });
          return;
        }
      }
    }

    // Update course
    const updatedCourse = await Course.findByIdAndUpdate(
      req.params.id,
      {
        ...(name && { name }),
        ...(code && { code: code.toUpperCase() }),
        ...(department && { department }),
        ...(totalSemesters && { totalSemesters }),
        ...(subjects !== undefined && {
          subjects: subjects.map((s: any) => ({
            name: s.name,
            code: s.code.toUpperCase(),
            semester: s.semester,  // NEW: Save semester
          })),
        }),
      },
      { new: true }
    );

    res.json({ success: true, data: updatedCourse });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// ── DELETE /api/courses/:id ────────────────────────────────────────────────
// Admin only
export const deleteCourse = async (req: Request, res: Response): Promise<void> => {
  try {
    const course = await Course.findByIdAndDelete(req.params.id);
    if (!course) { res.status(404).json({ success: false, message: 'Course not found' }); return; }
    res.json({ success: true, message: 'Course deleted' });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// ── POST /api/courses/:id/assign-teacher ──────────────────────────────────
// Admin only
// Body: { 
//   teacherId, 
//   subjects: [{ code, semester }]  // UPDATED: Now includes semester
// }
// Example:
// {
//   "teacherId": "643abc...",
//   "subjects": [
//     { "code": "DS101", "semester": 1 },
//     { "code": "WD101", "semester": 1 },
//     { "code": "AD201", "semester": 2 }
//   ]
// }
export const assignTeacher = async (req: Request, res: Response): Promise<void> => {
  try {
    const { teacherId, subjects } = req.body;

    // Validate input
    if (!teacherId || !subjects?.length) {
      res.status(400).json({ 
        success: false, 
        message: 'teacherId and subjects (array of {code, semester}) are required' 
      });
      return;
    }

    // Validate subjects structure
    if (!Array.isArray(subjects)) {
      res.status(400).json({ 
        success: false, 
        message: 'subjects must be an array' 
      });
      return;
    }

    for (const subject of subjects) {
      if (!subject.code || typeof subject.semester !== 'number') {
        res.status(400).json({ 
          success: false, 
          message: 'Each subject must have code (string) and semester (number)' 
        });
        return;
      }
    }

    // Fetch course and teacher
    const [course, teacher] = await Promise.all([
      Course.findById(req.params.id),
      User.findById(teacherId),
    ]);

    if (!course) { 
      res.status(404).json({ success: false, message: 'Course not found' }); 
      return; 
    }
    if (!teacher) { 
      res.status(404).json({ success: false, message: 'Teacher not found' }); 
      return; 
    }

    // Map subject codes with semester to full subject details
    const subjectAssignments = subjects
      .map((subjectRequest: any) => {
        const courseSubject = course.subjects.find(
          (s: any) => 
            s.code === subjectRequest.code.toUpperCase() && 
            s.semester === subjectRequest.semester
        );

        if (!courseSubject) {
          return null;
        }

        return {
          subjectCode: courseSubject.code,
          subjectName: courseSubject.name,
          semester: courseSubject.semester,
        };
      })
      .filter((assignment: any): assignment is NonNullable<typeof assignment> => assignment !== null);

    if (subjectAssignments.length === 0) {
      res.status(400).json({ 
        success: false, 
        message: 'No matching subjects found in this course' 
      });
      return;
    }

    // Check if teacher already assigned and update or add
    const existingTeacherIndex = course.assignedTeachers.findIndex(
      (t: any) => t.teacherId.toString() === teacherId
    );

    if (existingTeacherIndex >= 0) {
      // Update existing assignment
      course.assignedTeachers[existingTeacherIndex] = {
        teacherId: teacher._id as mongoose.Types.ObjectId,
        teacherName: teacher.name,
        subjectAssignments,  // UPDATED: Use full assignment objects
      };
    } else {
      // Add new teacher assignment
      course.assignedTeachers.push({
        teacherId: teacher._id as mongoose.Types.ObjectId,
        teacherName: teacher.name,
        subjectAssignments,  // UPDATED: Use full assignment objects
      });
    }

    await course.save();

    // Update teacher's profile with all assigned subjects
    const allSubjectCodes = Array.from(
      new Set(
        course.assignedTeachers.flatMap((t: any) =>
          t.subjectAssignments.map((s: any) => s.subjectCode)
        )
      )
    );

    await User.findByIdAndUpdate(teacherId, {
      subjects: allSubjectCodes,
      department: course.department,
    });

    res.json({ success: true, data: course });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// ── DELETE /api/courses/:id/assign-teacher/:teacherId ─────────────────────
// Admin only — remove teacher assignment
export const removeTeacher = async (req: Request, res: Response): Promise<void> => {
  try {
    const course = await Course.findById(req.params.id);
    if (!course) { 
      res.status(404).json({ success: false, message: 'Course not found' }); 
      return; 
    }

    course.assignedTeachers = course.assignedTeachers.filter(
      (t: any) => t.teacherId.toString() !== req.params.teacherId
    );
    await course.save();

    res.json({ success: true, data: course });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
};