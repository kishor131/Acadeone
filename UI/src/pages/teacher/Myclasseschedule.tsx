import React, { useEffect, useState } from "react";
import { motion } from "framer-motion";
import {
  BookOpen, Clock, MapPin, Code2, Loader2, AlertCircle,
  Calendar, Users, ChevronDown,
} from "lucide-react";
import { getCourses } from "../../services/api";
import { useAuth } from "../../context/useAuth";

// ─── Types ────────────────────────────────────────────────────────────────────

interface Subject {
  name: string;
  code: string;
  semester: number;  // NEW: Added semester field
}

interface SubjectAssignment {
  subjectCode: string;
  subjectName: string;
  semester: number;
}

interface CourseData {
  _id: string;
  name: string;
  code: string;
  department: string;
  totalSemesters: number;  // NEW: Added
  subjects: Subject[];
  assignedTeachers: Array<{
    teacherId: string;
    teacherName: string;
    subjectAssignments: SubjectAssignment[];  // UPDATED: Changed from subjects array
  }>;
}

interface AllocatedSubject {
  code: string;
  name: string;
  semester: number;  // NEW: Added semester
  courseName: string;
  courseCode: string;
  department: string;
  courseId: string;
  timetable?: Array<{
    dayOfWeek: string;
    startTime: string;
    endTime: string;
  }>;
}

// ─── Main Component ───────────────────────────────────────────────────────────

export default function MyClassesSchedule() {
  const { user } = useAuth();
  const [allocatedSubjects, setAllocatedSubjects] = useState<AllocatedSubject[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [expandedSubject, setExpandedSubject] = useState<string | null>(null);

  const fetchAllocatedSubjects = async () => {
    try {
      setLoading(true);
      setError(null);

      if (!user?._id) {
        setError("Teacher information not found.");
        return;
      }

      // Fetch all courses
      const coursesRes = await getCourses();
      const courses: CourseData[] = coursesRes.data.data || [];

      // Filter courses where this teacher is allocated
      const allocated: AllocatedSubject[] = [];

      for (const course of courses) {
        const teacherAllocation = course.assignedTeachers.find(
          (t) => t.teacherId === user._id
        );

        if (teacherAllocation) {
          // UPDATED: Iterate over subjectAssignments instead of subjects
          for (const assignment of teacherAllocation.subjectAssignments) {
            allocated.push({
              code: assignment.subjectCode,
              name: assignment.subjectName,
              semester: assignment.semester,  // NEW: Include semester
              courseName: course.name,
              courseCode: course.code,
              department: course.department,
              courseId: course._id,
              timetable: [], // Will be populated when timetable feature is ready
            });
          }
        }
      }

      setAllocatedSubjects(allocated);
    } catch (err: any) {
      console.error("Error fetching allocated subjects:", err);
      setError(
        err?.response?.data?.message || "Failed to load your classes."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAllocatedSubjects();
  }, [user?._id]);

  // Group by course for better organization
  const groupedByDept = allocatedSubjects.reduce(
    (acc, subject) => {
      const key = subject.department;
      if (!acc[key]) {
        acc[key] = {
          department: subject.department,
          courses: {},
        };
      }
      if (!acc[key].courses[subject.courseCode]) {
        acc[key].courses[subject.courseCode] = {
          courseCode: subject.courseCode,
          courseName: subject.courseName,
          subjects: [],
        };
      }
      acc[key].courses[subject.courseCode].subjects.push(subject);
      return acc;
    },
    {} as Record<
      string,
      {
        department: string;
        courses: Record<
          string,
          {
            courseCode: string;
            courseName: string;
            subjects: AllocatedSubject[];
          }
        >;
      }
    >
  );

  const dayOrder = [
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
  ];
  const getDayIndex = (day: string) => dayOrder.indexOf(day);

  return (
    <div className="space-y-6">
      {/* HERO */}
      <div className="overflow-hidden rounded-3xl border border-border bg-gradient-to-br from-emerald-500/10 via-card/70 to-brand/10 p-6 backdrop-blur md:p-8">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <h1 className="font-serif text-3xl font-bold tracking-tight text-slate-800 md:text-4xl">
              My Classes & Schedule
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              View all subjects assigned to you, organized by department and
              course.
            </p>
          </div>
          <div className="rounded-2xl border border-border bg-card/70 px-5 py-4 shadow-sm backdrop-blur text-center">
            <p className="text-xs uppercase tracking-wider text-muted-foreground">
              Total Subjects
            </p>
            <p className="mt-1 text-2xl font-bold text-foreground">
              {allocatedSubjects.length}
            </p>
          </div>
        </div>
      </div>

      {/* LOADING STATE */}
      {loading && (
        <div className="flex items-center justify-center gap-3 rounded-3xl border border-border bg-card/60 py-20 text-muted-foreground">
          <Loader2 className="h-6 w-6 animate-spin text-brand" />
          Loading your classes...
        </div>
      )}

      {/* ERROR STATE */}
      {error && (
        <div className="rounded-3xl border border-destructive/30 bg-destructive/10 p-6 flex items-start gap-4">
          <AlertCircle className="h-6 w-6 text-destructive shrink-0 mt-0.5" />
          <div>
            <h3 className="font-semibold text-destructive">Error</h3>
            <p className="text-sm text-destructive/80 mt-1">{error}</p>
          </div>
        </div>
      )}

      {/* EMPTY STATE */}
      {!loading && !error && allocatedSubjects.length === 0 && (
        <div className="flex flex-col items-center justify-center gap-3 rounded-3xl border border-dashed border-border bg-card/60 py-20 text-center">
          <BookOpen className="h-12 w-12 text-muted-foreground/30" />
          <p className="text-sm text-muted-foreground">
            No subjects assigned yet. Check back later!
          </p>
        </div>
      )}

      {/* DEPARTMENTS & COURSES */}
      {!loading && !error && allocatedSubjects.length > 0 && (
        <div className="space-y-6">
          {Object.entries(groupedByDept).map(([deptKey, deptData]) => (
            <motion.div
              key={deptKey}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              className="space-y-4"
            >
              {/* Department Header */}
              <div className="flex items-center gap-3">
                <div className="h-1 w-8 rounded-full bg-gradient-to-r from-brand to-accent-violet" />
                <h2 className="font-serif text-xl font-semibold text-slate-800">
                  {deptData.department}
                </h2>
                <span className="rounded-full bg-brand/10 px-3 py-1 text-xs font-semibold text-brand">
                  {Object.keys(deptData.courses).length} Course
                  {Object.keys(deptData.courses).length !== 1 ? "s" : ""}
                </span>
              </div>

              {/* Courses in Department */}
              <div className="space-y-3">
                {Object.entries(deptData.courses).map(([courseKey, courseData]) => (
                  <div
                    key={courseKey}
                    className="rounded-2xl border border-border bg-card/70 p-6 shadow-sm backdrop-blur"
                  >
                    {/* Course Header */}
                    <div className="flex items-center justify-between mb-4">
                      <div>
                        <h3 className="font-semibold text-slate-800">
                          {courseData.courseName}
                        </h3>
                        <p className="text-xs text-muted-foreground mt-0.5">
                          {courseData.courseCode}
                        </p>
                      </div>
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-input/40 px-3 py-1 text-xs text-muted-foreground">
                        <Users className="h-3 w-3" />
                        {courseData.subjects.length} Subject
                        {courseData.subjects.length !== 1 ? "s" : ""}
                      </span>
                    </div>

                    {/* Subjects Grid */}
                    <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                      {courseData.subjects.map((subject) => (
                        <motion.div
                          key={subject.code}
                          initial={{ opacity: 0, scale: 0.95 }}
                          animate={{ opacity: 1, scale: 1 }}
                          className="rounded-xl border border-cyan-500/30 bg-cyan-500/10 p-4 cursor-pointer transition-all hover:border-cyan-500/50 hover:bg-cyan-500/20"
                          onClick={() =>
                            setExpandedSubject(
                              expandedSubject === subject.code ? null : subject.code
                            )
                          }
                        >
                          {/* Subject Header */}
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex-1">
                              <div className="flex items-center gap-2">
                                <h4 className="font-semibold text-cyan-900">
                                  {subject.name}
                                </h4>
                                {/* NEW: Show semester badge */}
                                <span className="inline-flex items-center gap-1 rounded-full bg-violet-600/20 px-2 py-0.5 text-xs font-semibold text-violet-700">
                                  Sem {subject.semester}
                                </span>
                              </div>
                              <div className="mt-2 inline-flex items-center gap-1 rounded-full bg-cyan-600/20 px-2.5 py-0.5">
                                <Code2 className="h-3 w-3 text-cyan-700" />
                                <span className="text-xs font-mono font-bold text-cyan-700">
                                  {subject.code}
                                </span>
                              </div>
                            </div>
                            <ChevronDown
                              className={`h-4 w-4 text-cyan-700 transition-transform ${
                                expandedSubject === subject.code ? "rotate-180" : ""
                              }`}
                            />
                          </div>

                          {/* Expanded Details */}
                          {expandedSubject === subject.code && (
                            <motion.div
                              initial={{ opacity: 0, height: 0 }}
                              animate={{ opacity: 1, height: "auto" }}
                              exit={{ opacity: 0, height: 0 }}
                              className="mt-4 space-y-3 border-t border-cyan-500/20 pt-4"
                            >
                              {/* Course & Department & Semester */}
                              <div className="space-y-2">
                                <div className="flex items-center gap-2 text-sm">
                                  <BookOpen className="h-4 w-4 text-cyan-700" />
                                  <span className="text-muted-foreground">
                                    Course:
                                  </span>
                                  <span className="font-medium text-foreground">
                                    {subject.courseName} ({subject.courseCode})
                                  </span>
                                </div>
                                <div className="flex items-center gap-2 text-sm">
                                  <MapPin className="h-4 w-4 text-cyan-700" />
                                  <span className="text-muted-foreground">
                                    Department:
                                  </span>
                                  <span className="font-medium text-foreground">
                                    {subject.department}
                                  </span>
                                </div>
                                {/* NEW: Show semester info */}
                                <div className="flex items-center gap-2 text-sm">
                                  <Calendar className="h-4 w-4 text-cyan-700" />
                                  <span className="text-muted-foreground">
                                    Semester:
                                  </span>
                                  <span className="font-medium text-foreground">
                                    {subject.semester}
                                  </span>
                                </div>
                              </div>

                              {/* Timetable (if available) */}
                              {subject.timetable && subject.timetable.length > 0 ? (
                                <div className="space-y-2">
                                  <p className="text-xs font-semibold uppercase text-muted-foreground">
                                    Class Schedule
                                  </p>
                                  <div className="space-y-1">
                                    {subject.timetable
                                      .sort(
                                        (a, b) =>
                                          getDayIndex(a.dayOfWeek) -
                                          getDayIndex(b.dayOfWeek)
                                      )
                                      .map((slot, idx) => (
                                        <div
                                          key={idx}
                                          className="flex items-center gap-2 rounded-lg bg-cyan-600/10 px-3 py-2"
                                        >
                                          <Calendar className="h-3.5 w-3.5 text-cyan-700" />
                                          <span className="text-xs font-medium text-cyan-900">
                                            {slot.dayOfWeek}
                                          </span>
                                          <span className="text-xs text-cyan-700/70">
                                            •
                                          </span>
                                          <Clock className="h-3.5 w-3.5 text-cyan-700" />
                                          <span className="text-xs font-medium text-cyan-900">
                                            {slot.startTime} - {slot.endTime}
                                          </span>
                                        </div>
                                      ))}
                                  </div>
                                </div>
                              ) : (
                                <div className="rounded-lg bg-amber-500/10 border border-amber-500/30 p-3 text-xs text-amber-700">
                                  📅 Timetable not yet generated. Check back after admin
                                  creates the schedule.
                                </div>
                              )}
                            </motion.div>
                          )}
                        </motion.div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </motion.div>
          ))}
        </div>
      )}
    </div>
  );
}