import { useState, useEffect, useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import {
    ChevronLeft,
    Mic,
    MicOff,
    Video,
    VideoOff,
    RefreshCw,
    AlertCircle,
    Camera,
} from "lucide-react";
import { microserviceApi, getSdkConfig, getCurrentUser } from "@/services/api";
import placeholderImg from "../assets/placeholder.png";
import toast from "react-hot-toast";

export default function MeetingLobby() {
    const { company, letter, api_key, meeting_id, meetingId } = useParams();
    const actualMeetingId = meeting_id || meetingId;
    const navigate = useNavigate();

    const [loading, setLoading] = useState(true);
    const [isValid, setIsValid] = useState(null);
    const [meetingDetails, setMeetingDetails] = useState(null);

    const [name, setName] = useState("");
    const [micOn, setMicOn] = useState(true);
    const [videoOn, setVideoOn] = useState(true);

    // Media Device States
    const [audioDevices, setAudioDevices] = useState([]);
    const [videoDevices, setVideoDevices] = useState([]);
    const [selectedAudioId, setSelectedAudioId] = useState("");
    const [selectedVideoId, setSelectedVideoId] = useState("");
    const [audioLevel, setAudioLevel] = useState(0);

    const videoRef = useRef(null);
    const streamRef = useRef(null);
    const audioContextRef = useRef(null);
    const analyserRef = useRef(null);
    const animFrameRef = useRef(null);

    // -----------------------------------------------------------------
    // 1. LIVE AUDIO VOLUME ANALYSER
    // -----------------------------------------------------------------
    const setupAudioAnalyser = (stream) => {
        try {
            const audioTrack = stream.getAudioTracks()[0];
            if (!audioTrack) return;

            const AudioCtx = window.AudioContext || window.webkitAudioContext;
            if (!AudioCtx) return;

            const audioCtx = new AudioCtx();
            audioContextRef.current = audioCtx;
            const analyser = audioCtx.createAnalyser();
            analyser.fftSize = 64;
            analyserRef.current = analyser;

            const source = audioCtx.createMediaStreamSource(new MediaStream([audioTrack]));
            source.connect(analyser);

            const dataArray = new Uint8Array(analyser.frequencyBinCount);

            const checkVolume = () => {
                if (!analyserRef.current) return;
                analyserRef.current.getByteFrequencyData(dataArray);
                let sum = 0;
                for (let i = 0; i < dataArray.length; i++) {
                    sum += dataArray[i];
                }
                const average = sum / dataArray.length;
                setAudioLevel(Math.min(100, Math.round((average / 128) * 100)));
                animFrameRef.current = requestAnimationFrame(checkVolume);
            };

            checkVolume();
        } catch (e) {
            console.warn("Could not setup audio analyser:", e);
        }
    };

    // -----------------------------------------------------------------
    // 2. ENUMERATE DEVICES & INITIALIZE USER MEDIA
    // -----------------------------------------------------------------
    useEffect(() => {
        let mounted = true;

        const initDevicesAndMedia = async () => {
            try {
                const initialStream = await navigator.mediaDevices.getUserMedia({
                    video: true,
                    audio: true,
                });

                if (!mounted) {
                    initialStream.getTracks().forEach((t) => t.stop());
                    return;
                }

                streamRef.current = initialStream;
                if (videoRef.current) {
                    videoRef.current.srcObject = initialStream;
                }

                const devices = await navigator.mediaDevices.enumerateDevices();
                const audios = devices.filter((d) => d.kind === "audioinput");
                const videos = devices.filter((d) => d.kind === "videoinput");

                setAudioDevices(audios);
                setVideoDevices(videos);

                const savedAudio = localStorage.getItem("preferred_audio_device");
                const savedVideo = localStorage.getItem("preferred_video_device");

                const activeAudio =
                    audios.find((d) => d.deviceId === savedAudio)?.deviceId ||
                    audios[0]?.deviceId ||
                    "";
                const activeVideo =
                    videos.find((d) => d.deviceId === savedVideo)?.deviceId ||
                    videos[0]?.deviceId ||
                    "";

                setSelectedAudioId(activeAudio);
                setSelectedVideoId(activeVideo);

                setupAudioAnalyser(initialStream);
            } catch (err) {
                console.warn("Error accessing initial media devices:", err);
            }
        };

        initDevicesAndMedia();

        const handleDeviceChange = async () => {
            try {
                const devices = await navigator.mediaDevices.enumerateDevices();
                setAudioDevices(devices.filter((d) => d.kind === "audioinput"));
                setVideoDevices(devices.filter((d) => d.kind === "videoinput"));
            } catch (err) {
                console.warn("Device change error:", err);
            }
        };

        navigator.mediaDevices.addEventListener("devicechange", handleDeviceChange);

        return () => {
            mounted = false;
            navigator.mediaDevices.removeEventListener("devicechange", handleDeviceChange);
            if (streamRef.current) {
                streamRef.current.getTracks().forEach((track) => track.stop());
            }
            if (audioContextRef.current && audioContextRef.current.state !== "closed") {
                audioContextRef.current.close().catch(() => {});
            }
            if (animFrameRef.current) {
                cancelAnimationFrame(animFrameRef.current);
            }
        };
    }, []);

    // -----------------------------------------------------------------
    // 3. DEVICE SWITCHING HANDLERS
    // -----------------------------------------------------------------
    const handleSwitchMicrophone = async (deviceId) => {
        setSelectedAudioId(deviceId);
        localStorage.setItem("preferred_audio_device", deviceId);

        try {
            const newStream = await navigator.mediaDevices.getUserMedia({
                audio: { deviceId: { exact: deviceId } },
            });

            if (streamRef.current) {
                streamRef.current.getAudioTracks().forEach((track) => {
                    track.stop();
                    streamRef.current.removeTrack(track);
                });

                const newAudioTrack = newStream.getAudioTracks()[0];
                if (newAudioTrack) {
                    newAudioTrack.enabled = micOn;
                    streamRef.current.addTrack(newAudioTrack);
                    setupAudioAnalyser(streamRef.current);
                }
            }
            toast.success("Microphone updated!");
        } catch (err) {
            console.error("Failed to switch microphone:", err);
            toast.error("Could not switch microphone.");
        }
    };

    const handleSwitchCamera = async (deviceId) => {
        setSelectedVideoId(deviceId);
        localStorage.setItem("preferred_video_device", deviceId);

        try {
            const newStream = await navigator.mediaDevices.getUserMedia({
                video: { deviceId: { exact: deviceId } },
            });

            if (streamRef.current) {
                streamRef.current.getVideoTracks().forEach((track) => {
                    track.stop();
                    streamRef.current.removeTrack(track);
                });

                const newVideoTrack = newStream.getVideoTracks()[0];
                if (newVideoTrack) {
                    newVideoTrack.enabled = videoOn;
                    streamRef.current.addTrack(newVideoTrack);

                    if (videoRef.current) {
                        videoRef.current.srcObject = null;
                        videoRef.current.srcObject = streamRef.current;
                    }
                }
            }
            toast.success("Camera updated!");
        } catch (err) {
            console.error("Failed to switch camera:", err);
            toast.error("Could not switch camera.");
        }
    };

    // -----------------------------------------------------------------
    // 4. TOGGLE MIC / CAM
    // -----------------------------------------------------------------
    useEffect(() => {
        if (streamRef.current) {
            streamRef.current.getAudioTracks().forEach((track) => {
                track.enabled = micOn;
            });

            if (videoOn) {
                const videoTracks = streamRef.current.getVideoTracks();
                if (videoTracks.length === 0 || videoTracks.every((t) => t.readyState === "ended")) {
                    navigator.mediaDevices
                        .getUserMedia({
                            video: selectedVideoId ? { deviceId: { exact: selectedVideoId } } : true,
                        })
                        .then((newStream) => {
                            newStream.getVideoTracks().forEach((track) => {
                                streamRef.current.addTrack(track);
                            });
                            if (videoRef.current) {
                                videoRef.current.srcObject = null;
                                videoRef.current.srcObject = streamRef.current;
                            }
                        })
                        .catch((err) => console.error("Error accessing camera:", err));
                } else {
                    videoTracks.forEach((track) => {
                        track.enabled = true;
                    });
                    if (videoRef.current && videoRef.current.srcObject !== streamRef.current) {
                        videoRef.current.srcObject = streamRef.current;
                    }
                }
            } else {
                streamRef.current.getVideoTracks().forEach((track) => {
                    track.stop();
                    streamRef.current.removeTrack(track);
                });
            }
        }
    }, [videoOn, micOn, selectedVideoId]);

    // -----------------------------------------------------------------
    // 5. VALIDATE MEETING LINK
    // -----------------------------------------------------------------
    const currentUser = getCurrentUser();
    const loggedInName = currentUser.name || "User";

    const isMicroserviceAuth =
        sessionStorage.getItem("microservice_authenticated") === "true";

    useEffect(() => {
        const token = localStorage.getItem("token");
        const isLoggedIn = !!token && token !== "null" && token !== "undefined";

        if (api_key && !isMicroserviceAuth && !isLoggedIn && !getSdkConfig().enabled) {
            const frontendUrl = window.location.origin;
            const targetUrl = `${frontendUrl}/auth-return?redirect=/${company}/${letter || "a"}/${api_key}/${meeting_id}`;
            window.location.href = `/api/login/?next=${encodeURIComponent(targetUrl)}`;
            return;
        }

        const validateMeeting = async () => {
            try {
                let response;
                if (company) {
                    response = await microserviceApi.get(
                        `/api/meeting/validate/${company}/${api_key}/${meeting_id}`
                    );
                } else {
                    response = await microserviceApi.get(
                        `/api/meeting/validate-lobby/${actualMeetingId}/`
                    );
                }
                setMeetingDetails(response.data);
                setIsValid(true);
            } catch (err) {
                console.error(err);
                setIsValid(false);
            } finally {
                setLoading(false);
            }
        };

        validateMeeting();
    }, [company, api_key, meeting_id, actualMeetingId, letter, isMicroserviceAuth]);

    const loggedInEmail = currentUser.email;
    const isLoggedIn = Boolean(localStorage.getItem("token") || (getSdkConfig().enabled && getSdkConfig().sessionToken));
    const isHost =
        isLoggedIn &&
        meetingDetails &&
        meetingDetails.created_by_email?.toLowerCase() === loggedInEmail?.toLowerCase();

    const handleJoin = (e) => {
        e.preventDefault();

        const finalName = isLoggedIn ? loggedInName : name.trim();
        if (!finalName) {
            alert("Please enter your name to join the meeting.");
            return;
        }

        const role = isHost ? "host" : isLoggedIn ? "user" : "guest";
        const comp = company || meetingDetails?.company || "huddle";
        const lettr = letter || "a";
        const key = api_key || meetingDetails?.api_key || "kTh35Mm1gA8lX4StIrpfYIvtmStj2XCUVMm3nIdrnU8";

        navigate(
            `/${comp}/${lettr}/${key}/room/${actualMeetingId}?name=${encodeURIComponent(
                finalName
            )}&role=${role}&mic=${micOn}&video=${videoOn}`
        );
    };

    if (loading) {
        return (
            <div className="min-h-screen bg-[#F7F8FA] flex flex-col items-center justify-center">
                <RefreshCw className="animate-spin text-[#162B66] size-8 mb-3" />
                <span className="text-sm font-medium text-slate-600">
                    Validating meeting link...
                </span>
            </div>
        );
    }

    if (isValid === false) {
        return (
            <div className="min-h-screen bg-[#F7F8FA] flex items-center justify-center p-4">
                <Card className="max-w-md w-full border border-slate-200/80 shadow-[0_8px_30px_rgba(15,23,42,0.04)] rounded-2xl overflow-hidden bg-white">
                    <CardContent className="p-8 text-center space-y-5">
                        <div className="w-12 h-12 rounded-2xl bg-red-50 flex items-center justify-center mx-auto text-red-500 border border-red-100">
                            <AlertCircle className="size-6" />
                        </div>
                        <div className="space-y-1.5">
                            <h1 className="text-xl font-semibold text-slate-900">Invalid Meeting Link</h1>
                            <p className="text-sm text-slate-500 leading-relaxed">
                                This meeting link is invalid or has expired. Please check with the organizer.
                            </p>
                        </div>
                        <Button
                            onClick={() => navigate("/login")}
                            className="w-full bg-[#162B66] hover:bg-[#1E3A8A] text-white h-10 rounded-xl font-medium transition-colors cursor-pointer"
                        >
                            Return to Login
                        </Button>
                    </CardContent>
                </Card>
            </div>
        );
    }

    const meetingDate = meetingDetails?.datetime
        ? meetingDetails.datetime
        : new Date().toLocaleDateString(undefined, {
              weekday: "long",
              year: "numeric",
              month: "long",
              day: "numeric",
          });

    return (
        <div className="min-h-screen bg-[#F7F8FA] text-slate-800 flex flex-col select-none overflow-x-hidden">
            {/* Header */}
            <header className="h-16 bg-white border-b border-slate-200/80 flex items-center justify-between px-4 sm:px-8 shrink-0 z-20">
                <div className="flex items-center gap-3.5">
                    <button
                        onClick={() => navigate(-1)}
                        className="p-2 border border-slate-200 hover:border-slate-300 rounded-xl hover:bg-slate-50 text-slate-600 hover:text-slate-900 transition-colors cursor-pointer flex items-center justify-center"
                        title="Go back"
                    >
                        <ChevronLeft size={18} />
                    </button>
                    <div className="leading-tight text-left">
                        <h2 className="text-base font-semibold text-slate-900">
                            {meetingDetails?.company_name || "Huddle"}
                        </h2>
                        <p className="text-xs text-slate-500">{meetingDate}</p>
                    </div>
                </div>

                <div className="flex items-center gap-2 bg-slate-100 text-slate-700 px-3 py-1.5 rounded-full text-xs font-medium">
                    <span className="w-1.5 h-1.5 bg-[#162B66] rounded-full" />
                    <span>Pre-join Lobby</span>
                </div>
            </header>

            {/* Main Content */}
            <main className="flex-1 max-w-6xl mx-auto w-full px-4 sm:px-6 py-6 sm:py-10 flex flex-col lg:flex-row items-center justify-center gap-8 lg:gap-10 min-h-0">
                {/* Left: Preview & Devices */}
                <div className="w-full max-w-2xl flex flex-col gap-3.5">
                    <div className="relative rounded-2xl overflow-hidden bg-slate-950 border border-slate-800/80 shadow-lg w-full aspect-video flex items-center justify-center">
                        {videoOn ? (
                            <video
                                ref={videoRef}
                                autoPlay
                                playsInline
                                muted
                                className="w-full h-full object-cover transform -scale-x-100"
                            />
                        ) : (
                            <div className="text-center p-6 space-y-4">
                                <div className="w-24 h-24 rounded-full bg-slate-800 flex items-center justify-center mx-auto shadow-inner overflow-hidden border-2 border-slate-700">
                                    <img
                                        src={placeholderImg}
                                        alt="User placeholder"
                                        className="w-full h-full object-cover"
                                    />
                                </div>
                                <p className="text-slate-400 font-medium text-sm">
                                    Your camera is off
                                </p>
                            </div>
                        )}

                        {/* LIVE MIC LEVEL BADGE */}
                        <div className="absolute top-4 left-4 bg-black/60 backdrop-blur-xl border border-white/10 px-3 py-1.5 rounded-xl text-white text-xs font-semibold flex items-center gap-2 shadow-md">
                            {micOn ? (
                                <>
                                    <div className="flex items-end gap-0.5 h-3">
                                        <span
                                            className="w-1 bg-green-400 rounded-full transition-all duration-75"
                                            style={{ height: `${Math.max(25, audioLevel)}%` }}
                                        />
                                        <span
                                            className="w-1 bg-green-400 rounded-full transition-all duration-75 delay-75"
                                            style={{ height: `${Math.max(20, audioLevel * 1.2)}%` }}
                                        />
                                        <span
                                            className="w-1 bg-green-400 rounded-full transition-all duration-75 delay-150"
                                            style={{ height: `${Math.max(30, audioLevel * 0.8)}%` }}
                                        />
                                    </div>
                                    <span className="text-green-400 font-bold">Microphone Active</span>
                                </>
                            ) : (
                                <>
                                    <MicOff size={14} className="text-red-400" />
                                    <span className="text-red-400">Microphone Muted</span>
                                </>
                            )}
                        </div>

                        {/* MEDIA TOGGLE OVERLAYS */}
                        <div className="absolute bottom-4 left-1/2 -translate-x-1/2 bg-black/55 backdrop-blur-md border border-white/10 rounded-2xl p-1.5 flex items-center gap-2 shadow-xl">
                            <button
                                onClick={() => setMicOn(!micOn)}
                                className={`w-10 h-10 rounded-xl flex items-center justify-center transition-colors cursor-pointer ${
                                    micOn
                                        ? "bg-white/10 text-white hover:bg-white/20"
                                        : "bg-red-500 text-white hover:bg-red-600"
                                }`}
                                title={micOn ? "Mute microphone" : "Unmute microphone"}
                            >
                                {micOn ? <Mic size={17} /> : <MicOff size={17} />}
                            </button>

                            <button
                                onClick={() => setVideoOn(!videoOn)}
                                className={`w-10 h-10 rounded-xl flex items-center justify-center transition-colors cursor-pointer ${
                                    videoOn
                                        ? "bg-white/10 text-white hover:bg-white/20"
                                        : "bg-red-500 text-white hover:bg-red-600"
                                }`}
                                title={videoOn ? "Turn camera off" : "Turn camera on"}
                            >
                                {videoOn ? <Video size={17} /> : <VideoOff size={17} />}
                            </button>
                        </div>
                    </div>

                    {/* Hardware Device Selectors */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-white p-4 rounded-2xl border border-slate-200/80 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
                        <div className="flex flex-col gap-1.5">
                            <label className="text-xs font-medium text-slate-500 flex items-center gap-1.5">
                                <Mic size={13} className="text-[#162B66]" />
                                <span>Microphone</span>
                            </label>
                            <select
                                value={selectedAudioId}
                                onChange={(e) => handleSwitchMicrophone(e.target.value)}
                                className="w-full bg-[#F7F8FA] hover:bg-slate-100 text-slate-800 border border-slate-200 rounded-xl px-3 py-2 text-xs font-medium outline-none focus:ring-2 focus:ring-[#162B66]/15 transition-colors cursor-pointer truncate"
                            >
                                {audioDevices.length === 0 ? (
                                    <option value="">Default Microphone</option>
                                ) : (
                                    audioDevices.map((device, idx) => (
                                        <option key={device.deviceId || idx} value={device.deviceId}>
                                            {device.label || `Microphone ${idx + 1}`}
                                        </option>
                                    ))
                                )}
                            </select>
                        </div>

                        <div className="flex flex-col gap-1.5">
                            <label className="text-xs font-medium text-slate-500 flex items-center gap-1.5">
                                <Camera size={13} className="text-[#162B66]" />
                                <span>Camera</span>
                            </label>
                            <select
                                value={selectedVideoId}
                                onChange={(e) => handleSwitchCamera(e.target.value)}
                                className="w-full bg-[#F7F8FA] hover:bg-slate-100 text-slate-800 border border-slate-200 rounded-xl px-3 py-2 text-xs font-medium outline-none focus:ring-2 focus:ring-[#162B66]/15 transition-colors cursor-pointer truncate"
                            >
                                {videoDevices.length === 0 ? (
                                    <option value="">Default Camera</option>
                                ) : (
                                    videoDevices.map((device, idx) => (
                                        <option key={device.deviceId || idx} value={device.deviceId}>
                                            {device.label || `Camera ${idx + 1}`}
                                        </option>
                                    ))
                                )}
                            </select>
                        </div>
                    </div>

                    <p className="text-xs text-slate-500 text-center">
                        Check your audio and video settings before joining the room.
                    </p>
                </div>

                {/* Right: Details & Join Form */}
                <div className="w-full max-w-md shrink-0">
                    <Card className="border border-slate-200/80 shadow-[0_8px_30px_rgba(15,23,42,0.04)] rounded-2xl overflow-hidden bg-white">
                        <CardContent className="p-6 sm:p-7 space-y-5 text-left">
                            <div className="space-y-2 border-b border-slate-100 pb-5">
                                <span className="inline-flex items-center bg-indigo-50 text-[#162B66] px-2.5 py-0.5 rounded-full text-xs font-medium">
                                    Upcoming Huddle
                                </span>
                                <h1 className="text-xl font-semibold text-slate-900 tracking-tight leading-snug">
                                    {meetingDetails?.title || "Architecture Review"}
                                </h1>
                                <p className="text-xs text-slate-500 flex items-center gap-1.5 tabular-nums">
                                    <span className="w-1.5 h-1.5 bg-[#162B66] rounded-full" />
                                    {meetingDetails?.datetime || "Today"}
                                </p>
                            </div>

                            {/* Participants avatar row */}
                            <div className="space-y-2">
                                <span className="text-xs font-medium text-slate-500 block">
                                    Invited participants ({meetingDetails?.participants?.length || 0})
                                </span>
                                <div className="flex items-center gap-2">
                                    <div className="flex -space-x-2 overflow-hidden">
                                        {(meetingDetails?.participants || []).slice(0, 4).map((email, idx) => (
                                            <img
                                                key={idx}
                                                className="inline-block h-7 w-7 rounded-full ring-2 ring-white"
                                                src={`https://i.pravatar.cc/100?u=${encodeURIComponent(email)}`}
                                                alt={email}
                                                title={email}
                                            />
                                        ))}
                                        {(meetingDetails?.participants || []).length > 4 && (
                                            <div className="flex items-center justify-center h-7 w-7 rounded-full bg-slate-100 text-slate-600 ring-2 ring-white text-[11px] font-medium tabular-nums">
                                                +{(meetingDetails?.participants || []).length - 4}
                                            </div>
                                        )}
                                    </div>
                                    <span className="text-xs text-slate-500 truncate max-w-50 ml-1">
                                        {(meetingDetails?.participants || []).slice(0, 2).join(", ")}
                                        {(meetingDetails?.participants || []).length > 2 && "..."}
                                    </span>
                                </div>
                            </div>

                            {/* Form container */}
                            <form onSubmit={handleJoin} className="space-y-4 pt-1">
                                {!isLoggedIn ? (
                                    <div className="space-y-1.5 text-left">
                                        <label className="text-xs font-medium text-slate-700">
                                            Your display name
                                        </label>
                                        <Input
                                            value={name}
                                            onChange={(e) => setName(e.target.value)}
                                            placeholder="Enter your name"
                                            className="rounded-xl border-slate-200 h-10 text-sm focus:border-[#162B66]"
                                        />
                                    </div>
                                ) : (
                                    <div className="p-3 bg-[#F7F8FA] border border-slate-200/70 rounded-xl">
                                        <p className="text-xs text-slate-600 leading-relaxed">
                                            Signed in as{" "}
                                            <span className="font-semibold text-slate-900">{loggedInName}</span>.{" "}
                                            {isHost
                                                ? "You will join as the host."
                                                : "You will join as a participant."}
                                        </p>
                                    </div>
                                )}

                                <Button
                                    type="submit"
                                    className="w-full bg-[#162B66] hover:bg-[#1E3A8A] text-white rounded-xl font-medium h-11 transition-colors cursor-pointer flex items-center justify-center gap-2 text-sm"
                                >
                                    Join Room
                                </Button>
                            </form>
                        </CardContent>
                    </Card>
                </div>
            </main>
        </div>
    );
}
