import { useState, useRef, useEffect } from "react";

const Attendance = () => {
  const [department, setDepartment] = useState("");
  const [course, setCourse] = useState("");
  const [semester, setSemester] = useState("");
  const [subject, setSubject] = useState("");

  const [image, setImage] = useState<string | null>(null);
  const [showOptions, setShowOptions] = useState(false);

  const [cameraOn, setCameraOn] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    if (cameraOn && videoRef.current) {
      navigator.mediaDevices
        .getUserMedia({ video: true })
        .then((stream) => {
          videoRef.current!.srcObject = stream;
        });
    }
  }, [cameraOn]);

  const [errors, setErrors] = useState({
    department: false,
    course: false,
    semester: false,
    subject: false,
  });

  const departments = [
    "Computer Application",
    "Engineering and Technology",
    "Science",
  ];

  const courses = ["B.Tech", "MCA", "BCA"];

  const semesters = ["1", "2", "3", "4", "5", "6"];

  const subjects = [
    "Data Structures (CS201)",
    "DBMS (CS202)",
    "Operating Systems (CS203)",
  ];

  const inputBase =
    "w-full rounded-xl border border-border bg-input/50 px-4 py-3 text-sm text-foreground placeholder:text-muted-foreground outline-none transition-all duration-200 focus:border-brand focus:ring-4 focus:ring-brand/20 hover:border-brand/40";

  // 📸 CAMERA
  const openCamera = async () => {
    try {
      const stream =
        await navigator.mediaDevices.getUserMedia({
          video: true,
        });

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }

      setCameraOn(true);
      setShowOptions(false);
    } catch {
      alert("Camera not accessible");
    }
  };

  //capture function
  const captureImage = () => {
    const video = videoRef.current;

    if (!video) return;

    const canvas = document.createElement("canvas");

    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;

    const ctx = canvas.getContext("2d");

    ctx?.drawImage(video, 0, 0);

    const data = canvas.toDataURL("image/png");

    setImage(data);

    // stop camera
    const stream = video.srcObject as MediaStream;

    stream
      .getTracks()
      .forEach((track) => track.stop());

    video.srcObject = null;

    setCameraOn(false);
  };

  // 📂 FILE UPLOAD
  const handleFile = (e: any) => {
    const file = e.target.files[0];

    if (file) {
      setImage(URL.createObjectURL(file));
      setShowOptions(false);
    }
  };

  // ✅ VALIDATION BEFORE OPTIONS
  const validate = () => {
    const newErrors = {
      department: !department,
      course: !course,
      semester: !semester,
      subject: !subject,
    };

    setErrors(newErrors);

    return !Object.values(newErrors).some(Boolean);
  };

  return (
    <div className="min-h-screen px-4 py-8 md:px-6 md:py-10">
      <div className="mx-auto max-w-7xl">
        {/* HERO */}
        <div className="mb-8 overflow-hidden rounded-3xl border border-border bg-gradient-to-br from-cyan-500/10 via-card/70 to-brand/10 p-6 shadow-sm backdrop-blur md:p-8">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <h1 className="font-serif text-3xl font-bold tracking-tight text-slate-800 md:text-4xl">
                Attendance Management
              </h1>

              <p className="mt-1 text-sm text-muted-foreground">
                Upload classroom images and manage attendance.
              </p>
            </div>

            <div className="flex flex-wrap gap-3">
              <div className="rounded-full border border-border bg-card/70 px-4 py-2 text-sm shadow-sm">
                <span className="text-muted-foreground">
                  Department:
                </span>

                <strong className="ml-1 text-foreground">
                  {department || "—"}
                </strong>
              </div>

              <div className="rounded-full border border-border bg-card/70 px-4 py-2 text-sm shadow-sm">
                <span className="text-muted-foreground">
                  Subject:
                </span>

                <strong className="ml-1 text-foreground">
                  {subject || "—"}
                </strong>
              </div>
            </div>
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
          {/* LEFT */}
          <div className="rounded-3xl border border-border bg-card/80 p-6 shadow-sm backdrop-blur md:p-8">
            {/* FORM */}
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              {/* Department */}
              <div>
                <label className="mb-2 block text-xs font-medium uppercase tracking-wider text-muted-foreground">
                  Department{" "}
                  {errors.department && (
                    <span className="text-red-500">
                      * required
                    </span>
                  )}
                </label>

                <select
                  value={department}
                  onChange={(e) =>
                    setDepartment(e.target.value)
                  }
                  className={inputBase}
                >
                  <option value="">
                    Select Department
                  </option>

                  {departments.map((d) => (
                    <option key={d}>{d}</option>
                  ))}
                </select>
              </div>

              {/* Course */}
              <div>
                <label className="mb-2 block text-xs font-medium uppercase tracking-wider text-muted-foreground">
                  Course{" "}
                  {errors.course && (
                    <span className="text-red-500">
                      * required
                    </span>
                  )}
                </label>

                <select
                  value={course}
                  onChange={(e) =>
                    setCourse(e.target.value)
                  }
                  className={inputBase}
                >
                  <option value="">
                    Select Course
                  </option>

                  {courses.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </div>

              {/* Semester */}
              <div>
                <label className="mb-2 block text-xs font-medium uppercase tracking-wider text-muted-foreground">
                  Semester{" "}
                  {errors.semester && (
                    <span className="text-red-500">
                      * required
                    </span>
                  )}
                </label>

                <select
                  value={semester}
                  onChange={(e) =>
                    setSemester(e.target.value)
                  }
                  className={inputBase}
                >
                  <option value="">
                    Select Semester
                  </option>

                  {semesters.map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </div>

              {/* Subject */}
              <div>
                <label className="mb-2 block text-xs font-medium uppercase tracking-wider text-muted-foreground">
                  Subject{" "}
                  {errors.subject && (
                    <span className="text-red-500">
                      * required
                    </span>
                  )}
                </label>

                <select
                  value={subject}
                  onChange={(e) =>
                    setSubject(e.target.value)
                  }
                  className={inputBase}
                >
                  <option value="">
                    Select Subject
                  </option>

                  {subjects.map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </div>
            </div>

            {/* UPLOAD SECTION */}
            <div className="mt-8">
              <p className="mb-3 text-sm text-muted-foreground">
                Upload a clear image of the class
              </p>

              <div className="relative inline-block">
                <button
                  onClick={() => {
                    if (!validate()) return;

                    setShowOptions(!showOptions);
                  }}
                  className="rounded-2xl bg-gradient-to-r from-brand to-cyan-500 px-6 py-3 font-semibold text-white shadow-lg shadow-brand/30 transition-all hover:shadow-xl hover:shadow-brand/40"
                >
                  Click / Upload
                </button>

                {showOptions && (
                  <div className="absolute left-0 top-16 z-10 w-56 overflow-hidden rounded-2xl border border-border bg-card shadow-xl backdrop-blur">
                    <label
                      htmlFor="fileUpload"
                      className="block cursor-pointer px-5 py-4 text-sm transition-all hover:bg-brand/5"
                    >
                      Upload from device
                    </label>

                    <button
                      onClick={openCamera}
                      className="w-full px-5 py-4 text-left text-sm transition-all hover:bg-brand/5"
                    >
                      Use Camera
                    </button>
                  </div>
                )}

                <input
                  id="fileUpload"
                  type="file"
                  accept="image/*"
                  onChange={handleFile}
                  className="hidden"
                />
              </div>
            </div>

            {/* ADD SUBJECT */}
            <div className="mt-8">
              <button className="text-sm font-medium text-brand underline underline-offset-4">
                + Add New Subject
              </button>
            </div>
          </div>

          {/* RIGHT */}
          <div className="rounded-3xl border border-border bg-card/80 p-6 shadow-sm backdrop-blur">
            {image ? (
              <>
                <div className="overflow-hidden rounded-2xl border border-border">
                  <img
                    src={image}
                    className="h-56 w-full object-cover"
                  />
                </div>

                <div className="mt-5 space-y-3">
                  <div className="rounded-2xl border border-border bg-input/30 p-4">
                    <p className="font-semibold text-foreground">
                      {subject}
                    </p>

                    <p className="mt-1 text-sm text-muted-foreground">
                      Dept: {department}
                    </p>

                    <p className="text-sm text-muted-foreground">
                      Semester: {semester}
                    </p>
                  </div>

                  <button
                    className="w-full rounded-2xl bg-gradient-to-r from-brand to-cyan-500 px-6 py-3 font-semibold text-white shadow-lg shadow-brand/30 transition-all hover:shadow-xl hover:shadow-brand/40"
                    onClick={() =>
                      alert("Attendance Granted ✔")
                    }
                  >
                    Mark Attendance
                  </button>
                </div>
              </>
            ) : (
              <div className="flex h-full min-h-[300px] items-center justify-center rounded-2xl border border-dashed border-border bg-input/20 text-center">
                <div>
                  <p className="font-medium text-foreground">
                    No image uploaded
                  </p>

                  <p className="mt-1 text-sm text-muted-foreground">
                    Upload or capture an image to continue
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* CAMERA */}
        {cameraOn && (
          <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-black/80 p-4 backdrop-blur">
            <div className="w-full max-w-4xl overflow-hidden rounded-3xl border border-border bg-card p-5 shadow-2xl">
              <video
                ref={videoRef}
                autoPlay
                className="mb-5 w-full rounded-2xl"
              />

              <div className="flex justify-center gap-4">
                <button
                  onClick={captureImage}
                  className="rounded-2xl bg-gradient-to-r from-green-500 to-emerald-500 px-6 py-3 font-semibold text-white shadow-lg transition-all hover:scale-[1.02]"
                >
                  Capture
                </button>

                <button
                  onClick={() => setCameraOn(false)}
                  className="rounded-2xl bg-gradient-to-r from-red-500 to-rose-500 px-6 py-3 font-semibold text-white shadow-lg transition-all hover:scale-[1.02]"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default Attendance;