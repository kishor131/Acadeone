import { useRef, useState, useEffect } from "react";
import axios from "axios";
import { motion } from "framer-motion";
import { Camera, UserCircle2, CheckCircle2, Loader2, ChevronRight } from "lucide-react";

const Attendances = () => {
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const [cameraOn, setCameraOn] = useState(false);
  const [captured, setCaptured] = useState(false);
  const [image, setImage] = useState<string | null>(null);
  const [isReady, setIsReady] = useState(false);

  const [name, setName] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!cameraOn || !videoRef.current) return;

    const startCamera = async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "user" },
        });
        videoRef.current!.srcObject = stream;
        await videoRef.current!.play();
        setIsReady(true);
      } catch {
        alert("Camera access denied");
      }
    };

    startCamera();

    return () => {
      if (videoRef.current?.srcObject) {
        const stream = videoRef.current.srcObject as MediaStream;
        stream.getTracks().forEach((track) => track.stop());
      }
    };
  }, [cameraOn]);

  useEffect(() => {
    return () => {
      if (videoRef.current?.srcObject) {
        const stream = videoRef.current.srcObject as MediaStream;
        stream.getTracks().forEach((track) => track.stop());
      }
    };
  }, []);

  const openCamera = async () => {
    if (!name.trim()) {
      alert("Please enter your name first");
      return;
    }
    setCaptured(false);
    setImage(null);
    setIsReady(false);
    setCameraOn(true);
  };

  const captureImage = async () => {
    const video = videoRef.current;
    if (!video || !isReady) {
      alert("Camera still loading...");
      return;
    }

    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext("2d");
    ctx?.drawImage(video, 0, 0);
    const data = canvas.toDataURL("image/png");

    if (!data || data === "data:,") {
      alert("Failed to capture image");
      return;
    }

    setImage(data);

    const stream = video.srcObject as MediaStream;
    if (stream) stream.getTracks().forEach((track) => track.stop());
    video.srcObject = null;
    setCameraOn(false);

    try {
      setLoading(true);
      const response = await axios.post("http://localhost:5000/register", {
        name,
        image: data,
      });

      if (response.data.success) {
        setCaptured(true);
        alert("Face Registered Successfully");
      } else {
        alert(response.data.message);
      }
    } catch (error) {
      console.error(error);
      alert("Registration Failed");
    } finally {
      setLoading(false);
    }
  };

  const today = new Date().toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
      >
        <div className="text-xs font-medium uppercase tracking-wider text-brand">
          Student · Attendance
        </div>
        <h1 className="mt-1 text-2xl font-semibold text-foreground sm:text-3xl">
          Register your face
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          We use this to mark your attendance automatically each class.
        </p>
      </motion.div>

      <div className="grid gap-4 lg:grid-cols-3">
        {/* LEFT — main panel */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.05 }}
          className="rounded-2xl border border-border/60 bg-surface-elevated/70 p-6 backdrop-blur-xl lg:col-span-2"
        >
          {!cameraOn && !captured && (
            <>
              <p className="text-sm text-muted-foreground">
                Kindly register yourself first to keep track of your attendance.
              </p>

              <label className="mt-5 block text-xs font-medium text-muted-foreground">
                Full name
              </label>
              <input
                type="text"
                placeholder="e.g. Sara Khan"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="mt-2 w-full rounded-xl border border-border/60 bg-input/30 px-4 py-3 text-sm text-foreground outline-none transition focus:border-brand/60 focus:ring-2 focus:ring-brand/30"
              />

              <button
                onClick={openCamera}
                className="mt-5 inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-brand to-accent-violet px-4 py-2.5 text-sm font-medium text-brand-foreground shadow-lg shadow-brand/30 transition hover:opacity-95"
              >
                <Camera className="h-4 w-4" />
                Open Camera
                <ChevronRight className="h-4 w-4" />
              </button>
            </>
          )}

          {cameraOn && !captured && (
            <>
              <div className="mb-3 flex items-center justify-between">
                <div className="text-sm font-semibold text-foreground">Live preview</div>
                {!isReady && (
                  <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Loading camera…
                  </span>
                )}
              </div>

              <div className="relative overflow-hidden rounded-2xl border border-border/60 bg-black">
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className="h-72 w-full object-cover"
                />
                <div className="pointer-events-none absolute inset-0 rounded-2xl ring-1 ring-inset ring-brand/20" />
              </div>

              <button
                onClick={captureImage}
                disabled={!isReady || loading}
                className={`mt-4 inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium text-brand-foreground shadow-lg transition ${
                  isReady && !loading
                    ? "bg-gradient-to-r from-brand to-accent-violet shadow-brand/30 hover:opacity-95"
                    : "cursor-not-allowed bg-muted text-muted-foreground shadow-none"
                }`}
              >
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Registering…
                  </>
                ) : (
                  <>
                    <Camera className="h-4 w-4" />
                    Capture
                  </>
                )}
              </button>
            </>
          )}

          {captured && (
            <div className="flex items-start gap-3 rounded-xl border border-border/40 bg-brand/5 p-4">
              <CheckCircle2 className="mt-0.5 h-5 w-5 text-brand" />
              <div>
                <div className="text-sm font-semibold text-foreground">
                  Registration successful
                </div>
                <p className="mt-1 text-sm text-muted-foreground">
                  Kindly wait for your attendance to be updated.
                </p>
              </div>
            </div>
          )}
        </motion.div>

        {/* RIGHT — profile card */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.12 }}
          className="rounded-2xl border border-border/60 bg-gradient-to-br from-brand/10 to-accent-violet/10 p-6 text-center backdrop-blur-xl"
        >
          {image ? (
            <>
              <div className="mx-auto h-40 w-40 overflow-hidden rounded-full ring-2 ring-brand/40">
                <img src={image} className="h-full w-full object-cover" alt={name} />
              </div>
              <p className="mt-4 text-lg font-semibold text-foreground">{name}</p>
              <p className="mt-1 text-xs text-muted-foreground">Uploaded on: {today}</p>
              <div className="mt-4 inline-flex items-center gap-1.5 rounded-full border border-brand/30 bg-brand/10 px-3 py-1 text-xs font-medium text-brand">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Face captured
              </div>
            </>
          ) : (
            <div className="flex flex-col items-center gap-3 py-6">
              <div className="flex h-20 w-20 items-center justify-center rounded-full bg-surface-elevated/60">
                <UserCircle2 className="h-10 w-10 text-muted-foreground" />
              </div>
              <p className="text-sm text-muted-foreground">No image captured</p>
              <p className="text-xs text-muted-foreground/70">
                Your photo will appear here after capture.
              </p>
            </div>
          )}
        </motion.div>
      </div>
    </div>
  );
};

export default Attendances;
