import { useState, useEffect, useRef } from "react";
import {
    Mic,
    MicOff,
    Video,
    VideoOff,
    UserPlus,
    MoreVertical,
    MoreHorizontal,
    MessageSquare,
    FilePenLine,
    ChevronDown,
    PhoneOff,
    UserMinus,
    Users,
    Check,
    SmilePlus,
    Sparkles,
    X,
} from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "../ui/dialog";
import ReactionIcon, { REACTION_LIST } from "./ReactionIcon";

const ScreenShareIcon = ({ size = 18, className = "" }) => (
    <svg
        width={size}
        height={size}
        viewBox="0 0 22 22"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={className}
    >
        <path
            d="M6.75 15.25H6C6 15.5125 6.13724 15.7559 6.36184 15.8917C6.58645 16.0276 6.86574 16.0361 7.09822 15.9143L6.75 15.25ZM0 20.75C0 21.1642 0.335786 21.5 0.75 21.5C1.16421 21.5 1.5 21.1642 1.5 20.75H0.75H0ZM9.99281 13.55L10.341 14.2143L10.3689 14.1997L10.3955 14.1828L9.99281 13.55ZM11.5413 16.0054L11.8935 16.6676L11.9166 16.6553L11.9388 16.6414L11.5413 16.0054ZM7.51426 18.1473L7.16207 17.4852L7.13896 17.4975L7.11677 17.5113L7.51426 18.1473ZM4.71778 17.4436L5.36896 17.0715V17.0715L4.71778 17.4436ZM4.40118 15.3779C4.19567 15.0183 3.73753 14.8933 3.3779 15.0988C3.01826 15.3043 2.89331 15.7625 3.09882 16.1221L3.75 15.75L4.40118 15.3779ZM12.0167 14.0278L12.6598 13.6419V13.6419L12.0167 14.0278ZM7.5 18.75C7.5 18.3358 7.16421 18 6.75 18C6.33579 18 6 18.3358 6 18.75H6.75H7.5ZM6 20.75C6 21.1642 6.33579 21.5 6.75 21.5C7.16421 21.5 7.5 21.1642 7.5 20.75H6.75H6ZM11.6173 12.8473L11.2146 13.4801L12.4801 14.2854L12.8827 13.6527L12.25 13.25L11.6173 12.8473ZM16.3827 8.15266C16.6051 7.8032 16.5021 7.33963 16.1527 7.11725C15.8032 6.89487 15.3396 6.99789 15.1173 7.34734L15.75 7.75L16.3827 8.15266ZM4 3.25C4 3.66421 4.33579 4 4.75 4C5.16421 4 5.5 3.66421 5.5 3.25H4.75H4ZM17.75 10C17.3358 10 17 10.3358 17 10.75C17 11.1642 17.3358 11.5 17.75 11.5V10.75V10ZM8.75 4C8.33579 4 8 4.33579 8 4.75C8 5.16421 8.33579 5.5 8.75 5.5V4.75V4ZM16.75 5.5C17.1642 5.5 17.5 5.16421 17.5 4.75C17.5 4.33579 17.1642 4 16.75 4V4.75V5.5ZM8.75 7C8.33579 7 8 7.33579 8 7.75C8 8.16421 8.33579 8.5 8.75 8.5V7.75V7ZM12.75 8.5C13.1642 8.5 13.5 8.16421 13.5 7.75C13.5 7.33579 13.1642 7 12.75 7V7.75V8.5ZM5.75 7.75H5C5 8.44036 4.44036 9 3.75 9V9.75V10.5C5.26878 10.5 6.5 9.26878 6.5 7.75H5.75ZM3.75 9.75V9C3.05964 9 2.5 8.44036 2.5 7.75H1.75H1C1 9.26878 2.23122 10.5 3.75 10.5V9.75ZM1.75 7.75H2.5C2.5 7.05964 3.05964 6.5 3.75 6.5V5.75V5C2.23122 5 1 6.23122 1 7.75H1.75ZM3.75 5.75V6.5C4.44036 6.5 5 7.05964 5 7.75H5.75H6.5C6.5 6.23122 5.26878 5 3.75 5V5.75ZM6.75 15.25H7.5V14.75H6.75H6V15.25H6.75ZM0.75 14.75H0V20.75H0.75H1.5V14.75H0.75ZM6.75 15.25L7.09822 15.9143L10.341 14.2143L9.99281 13.55L9.64458 12.8858L6.40178 14.5857L6.75 15.25ZM11.5413 16.0054L11.1891 15.3433L7.16207 17.4852L7.51426 18.1473L7.86646 18.8095L11.8935 16.6676L11.5413 16.0054ZM4.71778 17.4436L5.36896 17.0715L4.40118 15.3779L3.75 15.75L3.09882 16.1221L4.0666 17.8157L4.71778 17.4436ZM9.99281 13.55L10.3955 14.1828C10.7284 13.9709 11.1705 14.0753 11.3736 14.4137L12.0167 14.0278L12.6598 13.6419C12.0226 12.5799 10.635 12.2524 9.59015 12.9173L9.99281 13.55ZM7.51426 18.1473L7.11677 17.5113C6.51495 17.8875 5.72107 17.6877 5.36896 17.0715L4.71778 17.4436L4.0666 17.8157C4.84123 19.1713 6.58776 19.6108 7.91176 18.7833L7.51426 18.1473ZM0.75 14.75H1.5C1.5 13.5074 2.50736 12.5 3.75 12.5V11.75V11C1.67893 11 0 12.6789 0 14.75H0.75ZM12.0167 14.0278L11.3736 14.4137C11.5703 14.7416 11.4681 15.1667 11.1438 15.3694L11.5413 16.0054L11.9388 16.6414C12.9566 16.0053 13.2773 14.6711 12.6598 13.6419L12.0167 14.0278ZM6.75 14.75H7.5C7.5 12.6789 5.82107 11 3.75 11V11.75V12.5C4.99264 12.5 6 13.5074 6 14.75H6.75ZM6.75 18.75H6V20.75H6.75H7.5V18.75H6.75ZM12.25 13.25L12.8827 13.6527L16.3827 8.15266L15.75 7.75L15.1173 7.34734L11.6173 12.8473L12.25 13.25ZM4.75 3.25H5.5V2.75H4.75H4V3.25H4.75ZM6.75 0.75V1.5H18.75V0.75V0H6.75V0.75ZM20.75 2.75H20V8.75H20.75H21.5V2.75H20.75ZM18.75 10.75V10H17.75V10.75V11.5H18.75V10.75ZM20.75 8.75H20C20 9.44036 19.4404 10 18.75 10V10.75V11.5C20.2688 11.5 21.5 10.2688 21.5 8.75H20.75ZM18.75 0.75V1.5C19.4404 1.5 20 2.05964 20 2.75H20.75H21.5C21.5 1.23122 20.2688 0 18.75 0V0.75ZM4.75 2.75H5.5C5.5 2.05964 6.05964 1.5 6.75 1.5V0.75V0C5.23122 0 4 1.23122 4 2.75H4.75ZM8.75 4.75V5.5H16.75V4.75V4H8.75V4.75ZM8.75 7.75V8.5H12.75V7.75V7H8.75V7.75Z"
            fill="currentColor"
        />
    </svg>
);

const HandRaiseIcon = ({ size = 18, className = "" }) => (
    <svg
        width={size}
        height={size}
        viewBox="0 0 19 22"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={className}
    >
        <path
            d="M18.002 15V7.5C18.002 6.672 17.361 6 16.522 6C16.002 6 15.002 6.3 15.002 7.5M15.002 7.5V4.5C15.002 3.672 14.361 3 13.522 3C13.015 3 12.002 3.3 12.002 4.5M15.002 7.5V10M12.002 4.5V2.5C12.002 1.672 11.361 1 10.522 1C9.68195 1 9.00195 1.672 9.00195 2.5V4.5M12.002 4.5V10M9.00195 4.5C9.00195 3.3 8.00895 3 7.50195 3C6.66195 3 6.00195 3.691 6.00195 4.52V13M9.00195 4.5V10"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            stroke="currentColor"
        />
        <path
            d="M18.0018 15.0004C18.0018 19.0004 14.8678 21.0004 11.0018 21.0004C7.1358 21.0004 5.8058 20.0004 2.8058 15.0004L1.2348 12.3954C0.698802 11.5274 1.1278 10.4014 2.1158 10.0814C2.4389 9.97632 2.78647 9.97289 3.11158 10.0716C3.43669 10.1703 3.72368 10.3664 3.9338 10.6334L6.0018 13.0334"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            stroke="currentColor"
        />
    </svg>
);

const Footer = ({
    isMicOn,
    toggleMic,
    isVideoOn,
    toggleVideo,
    isHandRaised,
    toggleHandRaise,
    showMenuPage,
    setShowMenuPage,
    showParticipants = false,
    setShowParticipants,
    setShowHandRaise,
    isLocalScreenSharing = false,
    isAnotherUserSharing = false,
    sharerLabel = "",
    handleShareClick,
    onAddParticipantsClick,
    userRole = "participant",
    handleKickParticipant,
    handleEndMeeting,
    handleLeave,
    liveParticipants = [],
    userId,
    switchAudioDevice,
    switchVideoDevice,
    activeMenu,
    setActiveMenu,
    unreadChatCount = 0,
    onReaction,
    captionsEnabled = false,
    onToggleCaptions,
}) => {
    const [isKickDialogOpen, setIsKickDialogOpen] = useState(false);
    const [isHostControlsOpen, setIsHostControlsOpen] = useState(false);
    const [showReactionMenu, setShowReactionMenu] = useState(false);

    const [audioDevices, setAudioDevices] = useState([]);
    const [videoDevices, setVideoDevices] = useState([]);
    const [activeAudioId, setActiveAudioId] = useState("");
    const [activeVideoId, setActiveVideoId] = useState("");
    const [showAudioMenu, setShowAudioMenu] = useState(false);
    const [showVideoMenu, setShowVideoMenu] = useState(false);
    const [showMobileMenu, setShowMobileMenu] = useState(false);
    const [popCounts, setPopCounts] = useState({});

    const triggerPop = (key) => {
        setPopCounts((prev) => ({ ...prev, [key]: (prev[key] || 0) + 1 }));
    };

    const hasAutoSelected = useRef(false);

    useEffect(() => {
        const getDevices = async () => {
            try {
                const devices = await navigator.mediaDevices.enumerateDevices();
                const audios = devices.filter((d) => d.kind === "audioinput");
                const videos = devices.filter((d) => d.kind === "videoinput");
                setAudioDevices(audios);
                setVideoDevices(videos);

                if (!hasAutoSelected.current) {
                    if (audios.length > 0) {
                        const keywords = ["bluetooth", "headset", "airpods", "earbuds", "headphones", "hands-free"];
                        const preferred = audios.find((d) =>
                            keywords.some((kw) => d.label.toLowerCase().includes(kw))
                        );
                        if (preferred) {
                            setActiveAudioId(preferred.deviceId);
                            switchAudioDevice?.(preferred.deviceId);
                        } else {
                            setActiveAudioId(audios[0].deviceId);
                        }
                    }
                    if (videos.length > 0) {
                        setActiveVideoId(videos[0].deviceId);
                    }
                    hasAutoSelected.current = true;
                }
            } catch (err) {
                console.warn("Could not enumerate devices:", err);
            }
        };
        getDevices();
        navigator.mediaDevices.addEventListener("devicechange", getDevices);
        return () => {
            navigator.mediaDevices.removeEventListener("devicechange", getDevices);
        };
    }, [switchAudioDevice]);

    return (
        <footer
            aria-label="Meeting Controls Dock"
            className="min-h-16 sm:h-16 py-2 sm:py-0 pb-[max(0.5rem,env(safe-area-inset-bottom))] sm:pb-0 bg-[#f5f5f7]/85 backdrop-blur-[20px] backdrop-saturate-[180%] border-t border-[#e0e0e0] flex items-center justify-between px-2.5 sm:px-6 shrink-0 z-40 select-none w-full relative"
        >
            {/* LEFT SECTION (DESKTOP): BALANCED SPACER */}
            <div className="hidden sm:flex items-center w-28 lg:w-36 shrink-0" />

            {/* CENTER SECTION: PRIMARY FLOATING ISLAND CONTROLS */}
            <div className="flex-1 lg:flex-none flex items-center justify-center gap-1.5 sm:gap-3 min-w-0">
                {/* 1. MICROPHONE CONTROL (SPLIT BUTTON ON DESKTOP) */}
                <div className={`relative flex items-center rounded-full border transition-all duration-200 active:scale-95 ${
                    isMicOn
                        ? "bg-white border-[#e0e0e0] shadow-xs hover:shadow-sm"
                        : "bg-[#ff3b30] border-transparent shadow-sm shadow-[#ff3b30]/25 text-white"
                }`}>
                    <button
                        onClick={() => {
                            triggerPop("mic");
                            toggleMic?.();
                        }}
                        className={`group w-10 h-10 sm:w-11 sm:h-11 rounded-full flex items-center justify-center transition-all cursor-pointer ${
                            isMicOn
                                ? "text-[#1d1d1f] hover:bg-slate-50"
                                : "text-white"
                        }`}
                        title={isMicOn ? "Turn microphone off" : "Turn microphone on"}
                    >
                        <span key={`mic-${popCounts.mic || 0}`} className={popCounts.mic ? "animate-icon-pop inline-flex" : "inline-flex transition-transform duration-200 group-hover:scale-110"}>
                            {isMicOn ? <Mic size={18} strokeWidth={2} /> : <MicOff size={18} strokeWidth={2} />}
                        </span>
                    </button>

                    <button
                        onClick={() => {
                            setShowAudioMenu(!showAudioMenu);
                            setShowVideoMenu(false);
                        }}
                        className={`hidden sm:flex items-center justify-center pr-2.5 pl-0.5 cursor-pointer transition-colors ${
                            isMicOn ? "text-[#7a7a7a] hover:text-[#1d1d1f]" : "text-white/80 hover:text-white"
                        }`}
                        title="Microphone options"
                    >
                        <ChevronDown size={13} className={`transition-transform duration-200 ${showAudioMenu ? "rotate-180" : ""}`} />
                    </button>

                    {/* AUDIO DROPDOWN MENU */}
                    {showAudioMenu && (
                        <div className="absolute bottom-14 left-0 w-64 bg-white border border-slate-200 shadow-2xl rounded-2xl py-2 z-50 animate-scale-in">
                            <div className="px-3.5 pb-2 text-[11px] font-bold text-slate-400 uppercase tracking-wider border-b border-slate-100">
                                Select Microphone
                            </div>
                            <div className="max-h-60 overflow-y-auto py-1">
                                {audioDevices.length === 0 ? (
                                    <div className="px-3.5 py-2 text-xs text-slate-400">No microphones found</div>
                                ) : (
                                    audioDevices.map((device) => (
                                        <button
                                            key={device.deviceId}
                                            onClick={() => {
                                                setActiveAudioId(device.deviceId);
                                                switchAudioDevice?.(device.deviceId);
                                                setShowAudioMenu(false);
                                            }}
                                            className={`w-full text-left px-3.5 py-2 text-xs flex items-center justify-between transition-colors ${
                                                activeAudioId === device.deviceId
                                                    ? "bg-indigo-50 text-indigo-700 font-semibold"
                                                    : "hover:bg-slate-50 text-slate-700"
                                            }`}
                                        >
                                            <span className="truncate pr-2">
                                                {device.label || `Microphone ${device.deviceId.slice(0, 5)}`}
                                            </span>
                                            {activeAudioId === device.deviceId && (
                                                <Check size={14} className="shrink-0 text-indigo-600" />
                                            )}
                                        </button>
                                    ))
                                )}
                            </div>
                        </div>
                    )}
                </div>

                {/* 2. CAMERA CONTROL (SPLIT BUTTON ON DESKTOP) */}
                <div className={`relative flex items-center rounded-full border transition-all duration-200 active:scale-95 ${
                    isVideoOn
                        ? "bg-white border-[#e0e0e0] shadow-xs hover:shadow-sm"
                        : "bg-[#ff3b30] border-transparent shadow-sm shadow-[#ff3b30]/25 text-white"
                }`}>
                    <button
                        onClick={() => {
                            triggerPop("video");
                            toggleVideo?.();
                        }}
                        className={`group w-10 h-10 sm:w-11 sm:h-11 rounded-full flex items-center justify-center transition-all cursor-pointer ${
                            isVideoOn
                                ? "text-[#1d1d1f] hover:bg-slate-50"
                                : "text-white"
                        }`}
                        title={isVideoOn ? "Turn camera off" : "Turn camera on"}
                    >
                        <span key={`video-${popCounts.video || 0}`} className={popCounts.video ? "animate-icon-pop inline-flex" : "inline-flex transition-transform duration-200 group-hover:scale-110"}>
                            {isVideoOn ? <Video size={18} strokeWidth={2} /> : <VideoOff size={18} strokeWidth={2} />}
                        </span>
                    </button>

                    <button
                        onClick={() => {
                            setShowVideoMenu(!showVideoMenu);
                            setShowAudioMenu(false);
                        }}
                        className={`hidden sm:flex items-center justify-center pr-2.5 pl-0.5 cursor-pointer transition-colors ${
                            isVideoOn ? "text-[#7a7a7a] hover:text-[#1d1d1f]" : "text-white/80 hover:text-white"
                        }`}
                        title="Camera options"
                    >
                        <ChevronDown size={13} className={`transition-transform duration-200 ${showVideoMenu ? "rotate-180" : ""}`} />
                    </button>

                    {/* VIDEO DROPDOWN MENU */}
                    {showVideoMenu && (
                        <div className="absolute bottom-14 left-0 w-64 bg-white border border-[#e0e0e0] shadow-xl rounded-2xl py-2 z-50 animate-scale-in">
                            <div className="px-3.5 pb-2 text-[11px] font-bold text-[#7a7a7a] uppercase tracking-wider border-b border-[#f0f0f0]">
                                Select Camera
                            </div>
                            <div className="max-h-60 overflow-y-auto py-1">
                                {videoDevices.length === 0 ? (
                                    <div className="px-3.5 py-2 text-xs text-[#7a7a7a]">No cameras found</div>
                                ) : (
                                    videoDevices.map((device) => (
                                        <button
                                            key={device.deviceId}
                                            onClick={() => {
                                                setActiveVideoId(device.deviceId);
                                                switchVideoDevice?.(device.deviceId);
                                                setShowVideoMenu(false);
                                            }}
                                            className={`w-full text-left px-3.5 py-2 text-xs flex items-center justify-between transition-colors ${
                                                activeVideoId === device.deviceId
                                                    ? "bg-[#0066cc]/10 text-[#0066cc] font-semibold"
                                                    : "hover:bg-[#f5f5f7] text-[#1d1d1f]"
                                            }`}
                                        >
                                            <span className="truncate pr-2">
                                                {device.label || `Camera ${device.deviceId.slice(0, 5)}`}
                                            </span>
                                            {activeVideoId === device.deviceId && (
                                                <Check size={14} className="shrink-0 text-[#0066cc]" />
                                            )}
                                        </button>
                                    ))
                                )}
                            </div>
                        </div>
                    )}
                </div>

                {/* 3. PRESENTATION (DESKTOP & TABLET) */}
                <button
                    onClick={() => {
                        triggerPop("share");
                        handleShareClick?.();
                    }}
                    disabled={isAnotherUserSharing && !isLocalScreenSharing}
                    className={`group hidden sm:flex w-10 h-10 sm:w-11 sm:h-11 rounded-full items-center justify-center transition-all duration-200 active:scale-90 cursor-pointer border ${
                        isAnotherUserSharing && !isLocalScreenSharing
                            ? "bg-[#f5f5f7] text-[#cccccc] border-[#e0e0e0] cursor-not-allowed"
                            : isLocalScreenSharing
                              ? "bg-[#0066cc] text-white border-transparent shadow-sm shadow-[#0066cc]/25"
                              : "bg-white hover:bg-slate-50 text-[#1d1d1f] border-[#e0e0e0] shadow-xs hover:shadow-sm"
                    }`}
                    title={
                        isAnotherUserSharing
                            ? `${sharerLabel} is presenting`
                            : isLocalScreenSharing
                              ? "Stop presenting"
                              : "Present screen"
                    }
                >
                    <span key={`share-${popCounts.share || 0}`} className={popCounts.share ? "animate-icon-pop inline-flex" : "inline-flex transition-transform duration-200 group-hover:-translate-y-0.5"}>
                        <ScreenShareIcon size={18} />
                    </span>
                </button>

                {/* 4. HAND RAISE */}
                <button
                    onClick={() => {
                        triggerPop("hand");
                        toggleHandRaise?.();
                    }}
                    className={`group w-10 h-10 sm:w-11 sm:h-11 rounded-full flex items-center justify-center transition-all duration-200 active:scale-90 cursor-pointer border ${
                        isHandRaised
                            ? "bg-[#ff9500] text-white border-transparent shadow-sm shadow-[#ff9500]/30"
                            : "bg-white hover:bg-slate-50 text-[#1d1d1f] border-[#e0e0e0] shadow-xs hover:shadow-sm"
                    }`}
                    title={isHandRaised ? "Lower hand" : "Raise hand"}
                >
                    <span
                        key={`hand-${popCounts.hand || 0}`}
                        className={
                            isHandRaised
                                ? "animate-hand-wave inline-flex"
                                : popCounts.hand
                                  ? "animate-icon-pop inline-flex"
                                  : "inline-flex transition-transform duration-200 group-hover:-rotate-12 group-hover:scale-110"
                        }
                    >
                        <HandRaiseIcon size={18} />
                    </span>
                </button>

                {/* 4.5 LIVE CAPTIONS (CC) */}
                <button
                    onClick={() => {
                        triggerPop("captions");
                        onToggleCaptions?.();
                    }}
                    className={`group w-10 h-10 sm:w-11 sm:h-11 rounded-full flex items-center justify-center transition-all duration-200 active:scale-90 cursor-pointer border text-xs font-bold tracking-tight ${
                        captionsEnabled
                            ? "bg-[#0066cc] text-white border-transparent shadow-sm shadow-[#0066cc]/25"
                            : "bg-white hover:bg-slate-50 text-[#1d1d1f] border-[#e0e0e0] shadow-xs hover:shadow-sm"
                    }`}
                    title={captionsEnabled ? "Turn off live captions" : "Turn on live captions"}
                    aria-pressed={captionsEnabled}
                    data-testid="toggle-captions-btn"
                >
                    <span key={`captions-${popCounts.captions || 0}`} className={popCounts.captions ? "animate-icon-pop inline-flex" : "inline-flex"}>
                        CC
                    </span>
                </button>

                {/* 5. REACTIONS POPUP (DESKTOP) */}
                <div className="hidden sm:flex relative items-center">
                    <button
                        onClick={() => {
                            triggerPop("react");
                            setShowReactionMenu(!showReactionMenu);
                        }}
                        className={`group w-10 h-10 sm:w-11 sm:h-11 rounded-full flex items-center justify-center transition-all duration-200 active:scale-90 cursor-pointer border ${
                            showReactionMenu
                                ? "bg-[#162B66] text-white border-transparent shadow-sm"
                                : "bg-white hover:bg-slate-50 text-[#1d1d1f] border-[#e0e0e0] shadow-xs hover:shadow-sm"
                        }`}
                        title="Send reaction"
                    >
                        <span key={`react-${popCounts.react || 0}`} className={popCounts.react ? "animate-icon-pop inline-flex" : "inline-flex transition-transform duration-200 group-hover:scale-110 group-hover:rotate-6"}>
                            <SmilePlus size={18} strokeWidth={2} />
                        </span>
                    </button>

                    {showReactionMenu && (
                        <div className="absolute bottom-14 left-1/2 -translate-x-1/2 bg-white/95 backdrop-blur-xl border border-slate-200 shadow-2xl rounded-full py-2 px-3 z-50 flex items-center gap-2 animate-scale-in">
                            {REACTION_LIST.map(({ emoji, label }) => (
                                <button
                                    key={emoji}
                                    onClick={() => {
                                        onReaction?.(emoji);
                                        setShowReactionMenu(false);
                                    }}
                                    className="hover:scale-125 active:scale-95 transition-transform p-1.5 rounded-full hover:bg-slate-100/80 cursor-pointer inline-flex items-center justify-center"
                                    title={label}
                                >
                                    <ReactionIcon emoji={emoji} size={24} />
                                </button>
                            ))}
                        </div>
                    )}
                </div>

                {/* 6. HOST CONTROLS POPUP (DESKTOP) */}
                {userRole === "host" && (
                    <div className="hidden sm:flex items-center gap-1.5">
                        <button
                            onClick={() => {
                                triggerPop("addUser");
                                onAddParticipantsClick?.();
                            }}
                            className="group w-10 h-10 sm:w-11 sm:h-11 rounded-full flex items-center justify-center bg-white hover:bg-slate-50 text-[#1d1d1f] border border-[#e0e0e0] shadow-xs hover:shadow-sm transition-all duration-200 active:scale-90 cursor-pointer"
                            title="Add participants"
                        >
                            <span key={`addUser-${popCounts.addUser || 0}`} className={popCounts.addUser ? "animate-icon-pop inline-flex" : "inline-flex transition-transform duration-200 group-hover:scale-110"}>
                                <UserPlus size={17} strokeWidth={2} />
                            </span>
                        </button>

                        <div className="relative">
                            <button
                                onClick={() => setIsHostControlsOpen(!isHostControlsOpen)}
                                className={`w-8 h-8 rounded-full flex items-center justify-center transition-all cursor-pointer ${
                                    isHostControlsOpen ? "bg-slate-200 text-slate-900" : "text-slate-500 hover:bg-slate-100"
                                }`}
                                title="Host options"
                            >
                                <MoreVertical size={16} />
                            </button>

                            {isHostControlsOpen && (
                                <div className="absolute bottom-12 right-0 w-48 bg-white border border-slate-200 shadow-2xl rounded-2xl py-2 z-50 flex flex-col gap-1 animate-scale-in">
                                    <button
                                        onClick={() => {
                                            setIsKickDialogOpen(true);
                                            setIsHostControlsOpen(false);
                                        }}
                                        className="flex items-center gap-2 px-3 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50 w-full text-left cursor-pointer"
                                    >
                                        <UserMinus size={14} /> Remove participant
                                    </button>
                                    <button
                                        onClick={() => {
                                            setIsHostControlsOpen(false);
                                            if (window.confirm("End the meeting for all participants?")) {
                                                handleEndMeeting();
                                            }
                                        }}
                                        className="flex items-center gap-2 px-3 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50 w-full text-left cursor-pointer"
                                    >
                                        <PhoneOff size={14} /> End meeting for all
                                    </button>
                                </div>
                            )}
                        </div>
                    </div>
                )}

                {/* 7. MOBILE MORE BUTTON (XS / SM <640px) */}
                <div className="sm:hidden relative">
                    <button
                        onClick={() => setShowMobileMenu(true)}
                        className={`w-10 h-10 rounded-full flex items-center justify-center transition-all cursor-pointer border ${
                            unreadChatCount > 0
                                ? "bg-indigo-50 border-indigo-200 text-indigo-700"
                                : "bg-slate-100 text-slate-700 border-slate-200"
                        }`}
                        title="More options"
                    >
                        <MoreHorizontal size={18} />
                        {unreadChatCount > 0 && (
                            <span className="absolute -top-1 -right-1 w-4 h-4 bg-rose-500 rounded-full text-[9px] font-bold text-white flex items-center justify-center">
                                {unreadChatCount}
                            </span>
                        )}
                    </button>
                </div>

                {/* 8. LEAVE CALL BUTTON (ALWAYS VISIBLE & PROMINENT) */}
                <button
                    onClick={handleLeave}
                    className="group h-9 sm:h-11 px-3.5 sm:px-5 rounded-full flex items-center justify-center gap-2 bg-[#ff3b30] hover:bg-[#ff453a] active:scale-95 text-white font-medium text-xs sm:text-sm tracking-[-0.12px] shadow-sm shadow-[#ff3b30]/25 transition-all duration-200 cursor-pointer shrink-0"
                    title="Leave meeting"
                >
                    <PhoneOff size={16} strokeWidth={2} className="transition-transform duration-200 group-hover:-rotate-12" />
                    <span className="hidden sm:inline">Leave</span>
                </button>
            </div>

            {/* RIGHT SECTION (DESKTOP): SIDEBAR DOCKED TOOL BUTTONS */}
            <div className="hidden sm:flex items-center gap-2.5">
                {/* PARTICIPANTS */}
                <button
                    onClick={() => {
                        setShowParticipants?.(!showParticipants);
                        setShowMenuPage?.(false);
                        setShowHandRaise?.(false);
                    }}
                    className={`relative w-10 h-10 sm:w-11 sm:h-11 rounded-full flex items-center justify-center transition-all active:scale-95 cursor-pointer border ${
                        showParticipants
                            ? "bg-[#0066cc] text-white border-transparent shadow-xs"
                            : "bg-white hover:bg-slate-50 text-[#1d1d1f] border-[#e0e0e0] shadow-xs"
                    }`}
                    title="Participants"
                >
                    <Users size={16} />
                </button>

                {/* NOTES */}
                <button
                    onClick={() => {
                        if (showMenuPage && activeMenu === "notes") {
                            setShowMenuPage(false);
                        } else {
                            setActiveMenu?.("notes");
                            setShowMenuPage(true);
                            setShowParticipants?.(false);
                            setShowHandRaise?.(false);
                        }
                    }}
                    className={`w-10 h-10 sm:w-11 sm:h-11 rounded-full flex items-center justify-center transition-all active:scale-95 cursor-pointer border ${
                        showMenuPage && activeMenu === "notes"
                            ? "bg-[#0066cc] text-white border-transparent shadow-xs"
                            : "bg-white hover:bg-slate-50 text-[#1d1d1f] border-[#e0e0e0] shadow-xs"
                    }`}
                    title="Meeting Notes"
                >
                    <FilePenLine size={16} />
                </button>

                {/* CHAT */}
                <button
                    onClick={() => {
                        if (showMenuPage && activeMenu === "chat") {
                            setShowMenuPage(false);
                        } else {
                            setActiveMenu?.("chat");
                            setShowMenuPage(true);
                            setShowParticipants?.(false);
                            setShowHandRaise?.(false);
                        }
                    }}
                    className={`relative w-10 h-10 sm:w-11 sm:h-11 rounded-full flex items-center justify-center transition-all active:scale-95 cursor-pointer border ${
                        showMenuPage && activeMenu === "chat"
                            ? "bg-[#0066cc] text-white border-transparent shadow-xs"
                            : "bg-white hover:bg-slate-50 text-[#1d1d1f] border-[#e0e0e0] shadow-xs"
                    }`}
                    title="Chat"
                >
                    <MessageSquare size={16} />
                    {unreadChatCount > 0 && (
                        <span className="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-[#ff3b30] text-[9px] font-bold text-white shadow-xs ring-2 ring-white">
                            {unreadChatCount > 9 ? "9+" : unreadChatCount}
                        </span>
                    )}
                </button>

                {/* AI ASSISTANT */}
                <button
                    onClick={() => {
                        if (showMenuPage && activeMenu === "assistance") {
                            setShowMenuPage(false);
                        } else {
                            setActiveMenu?.("assistance");
                            setShowMenuPage(true);
                            setShowParticipants?.(false);
                            setShowHandRaise?.(false);
                        }
                    }}
                    className={`w-10 h-10 sm:w-11 sm:h-11 rounded-full flex items-center justify-center transition-all cursor-pointer border ${
                        showMenuPage && activeMenu === "assistance"
                            ? "bg-indigo-600 text-white border-indigo-600 shadow-sm"
                            : "bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200"
                    }`}
                    title="AI Meeting Assistant"
                >
                    <Sparkles size={16} />
                </button>
            </div>

            {/* MOBILE SLIDE-UP DRAWER (FOR XS & SM DEVICES) */}
            {showMobileMenu && (
                <div
                    className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex flex-col justify-end sm:hidden animate-fade-in"
                    onClick={() => setShowMobileMenu(false)}
                >
                    <div
                        className="bg-white rounded-t-3xl p-5 shadow-2xl flex flex-col gap-4 animate-slide-up"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                            <span className="font-bold text-sm text-slate-900">Meeting Options</span>
                            <button
                                onClick={() => setShowMobileMenu(false)}
                                className="p-1 rounded-full hover:bg-slate-100 text-slate-500"
                            >
                                <X size={18} />
                            </button>
                        </div>

                        {/* REACTION ROW */}
                        <div className="flex items-center justify-between bg-slate-50 p-2.5 rounded-2xl border border-slate-100">
                            {REACTION_LIST.map(({ emoji, label }) => (
                                <button
                                    key={emoji}
                                    onClick={() => {
                                        onReaction?.(emoji);
                                        setShowMobileMenu(false);
                                    }}
                                    className="hover:scale-125 active:scale-95 transition-transform p-1 cursor-pointer inline-flex items-center justify-center"
                                    title={label}
                                >
                                    <ReactionIcon emoji={emoji} size={22} />
                                </button>
                            ))}
                        </div>

                        {/* GRID OF ACTIONS */}
                        <div className="grid grid-cols-2 gap-2.5">
                            <button
                                onClick={() => {
                                    handleShareClick?.();
                                    setShowMobileMenu(false);
                                }}
                                className="flex items-center gap-3 p-3 rounded-2xl bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-semibold text-left"
                            >
                                <ScreenShareIcon size={16} className="text-indigo-600 shrink-0" />
                                <span>{isLocalScreenSharing ? "Stop Presenting" : "Present Screen"}</span>
                            </button>

                            <button
                                onClick={() => {
                                    setShowParticipants?.(true);
                                    setShowMenuPage?.(false);
                                    setShowHandRaise?.(false);
                                    setShowMobileMenu(false);
                                }}
                                className="flex items-center gap-3 p-3 rounded-2xl bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-semibold text-left"
                            >
                                <Users size={16} className="text-[#0066cc]" />
                                <span>Participants</span>
                            </button>

                            <button
                                onClick={() => {
                                    setActiveMenu?.("chat");
                                    setShowMenuPage?.(true);
                                    setShowParticipants?.(false);
                                    setShowHandRaise?.(false);
                                    setShowMobileMenu(false);
                                }}
                                className="flex items-center gap-3 p-3 rounded-2xl bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-semibold text-left relative"
                            >
                                <MessageSquare size={16} className="text-indigo-600" />
                                <span>Chat {unreadChatCount > 0 && `(${unreadChatCount})`}</span>
                            </button>

                            <button
                                onClick={() => {
                                    setActiveMenu?.("notes");
                                    setShowMenuPage?.(true);
                                    setShowParticipants?.(false);
                                    setShowHandRaise?.(false);
                                    setShowMobileMenu(false);
                                }}
                                className="flex items-center gap-3 p-3 rounded-2xl bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-semibold text-left"
                            >
                                <FilePenLine size={16} className="text-indigo-600" />
                                <span>Notes</span>
                            </button>

                            <button
                                onClick={() => {
                                    setActiveMenu?.("assistance");
                                    setShowMenuPage?.(true);
                                    setShowParticipants?.(false);
                                    setShowHandRaise?.(false);
                                    setShowMobileMenu(false);
                                }}
                                className="flex items-center gap-3 p-3 rounded-2xl bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-semibold text-left"
                            >
                                <Sparkles size={16} className="text-indigo-600" />
                                <span>AI Assistant</span>
                            </button>

                            {userRole === "host" && (
                                <>
                                    <button
                                        onClick={() => {
                                            onAddParticipantsClick?.();
                                            setShowMobileMenu(false);
                                        }}
                                        className="flex items-center gap-3 p-3 rounded-2xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-semibold text-left col-span-2"
                                    >
                                        <UserPlus size={16} />
                                        <span>Invite People</span>
                                    </button>

                                    <button
                                        onClick={() => {
                                            setIsKickDialogOpen(true);
                                            setShowMobileMenu(false);
                                        }}
                                        className="flex items-center gap-3 p-3 rounded-2xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold text-left"
                                    >
                                        <UserMinus size={16} />
                                        <span>Remove Participant</span>
                                    </button>

                                    <button
                                        onClick={() => {
                                            setShowMobileMenu(false);
                                            if (window.confirm("End the meeting for all participants?")) {
                                                handleEndMeeting();
                                            }
                                        }}
                                        className="flex items-center gap-3 p-3 rounded-2xl bg-rose-600 text-white hover:bg-rose-700 text-xs font-semibold text-left"
                                    >
                                        <PhoneOff size={16} />
                                        <span>End Meeting</span>
                                    </button>
                                </>
                            )}
                        </div>
                    </div>
                </div>
            )}

            {/* KICK PARTICIPANT DIALOG MODAL */}
            <Dialog open={isKickDialogOpen} onOpenChange={setIsKickDialogOpen}>
                <DialogContent className="w-[92vw] sm:max-w-md p-6 bg-white border border-slate-200/90 rounded-3xl shadow-2xl text-slate-800">
                    <DialogHeader>
                        <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-2xl bg-rose-50 border border-rose-100 flex items-center justify-center text-rose-600 shrink-0">
                                <UserMinus size={20} />
                            </div>
                            <div>
                                <DialogTitle className="text-base font-bold text-slate-900 leading-tight">
                                    Remove Participant
                                </DialogTitle>
                                <p className="text-xs text-slate-500 mt-0.5">
                                    Select a participant to remove them from the call
                                </p>
                            </div>
                        </div>
                    </DialogHeader>

                    <div className="mt-3 flex flex-col gap-2.5 max-h-72 overflow-y-auto pr-0.5">
                        {liveParticipants.filter((p) => p.user_id !== userId).length === 0 ? (
                            <div className="py-8 flex flex-col items-center justify-center text-center">
                                <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center text-slate-400 mb-2">
                                    <Users size={22} />
                                </div>
                                <p className="text-sm font-semibold text-slate-700">No other participants</p>
                                <p className="text-xs text-slate-400 mt-0.5">There are currently no other people in this meeting.</p>
                            </div>
                        ) : (
                            liveParticipants
                                .filter((p) => p.user_id !== userId)
                                .map((participant) => {
                                    const initial = (participant.name || "P").trim().charAt(0).toUpperCase();
                                    return (
                                        <div
                                            key={participant.user_id}
                                            className="flex items-center justify-between p-3 rounded-2xl bg-slate-50 hover:bg-slate-100/80 border border-slate-200/70 transition-all"
                                        >
                                            <div className="flex items-center gap-3 min-w-0">
                                                <div className="w-9 h-9 rounded-full bg-indigo-100 text-indigo-700 font-bold text-xs flex items-center justify-center shrink-0 border border-indigo-200/60">
                                                    {initial}
                                                </div>
                                                <div className="min-w-0">
                                                    <span className="text-sm font-semibold text-slate-800 block truncate">
                                                        {participant.name || "Participant"}
                                                    </span>
                                                    <span className="flex items-center gap-1.5 text-[10px] text-emerald-600 font-medium">
                                                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                                                        In meeting
                                                    </span>
                                                </div>
                                            </div>

                                            <div className="flex items-center gap-1.5 shrink-0 ml-2">
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        handleKickParticipant?.(participant.user_id, participant.name);
                                                        setIsKickDialogOpen(false);
                                                    }}
                                                    className="px-3.5 py-1.5 rounded-full bg-[#ff3b30] hover:bg-[#ff453a] active:scale-95 text-white text-xs font-semibold tracking-[-0.22px] transition-all cursor-pointer shadow-xs"
                                                >
                                                    Remove
                                                </button>
                                            </div>
                                        </div>
                                    );
                                })
                        )}
                    </div>

                    <div className="mt-2 pt-3 border-t border-slate-100 flex justify-end">
                        <button
                            type="button"
                            onClick={() => setIsKickDialogOpen(false)}
                            className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold cursor-pointer transition-all"
                        >
                            Cancel
                        </button>
                    </div>
                </DialogContent>
            </Dialog>
        </footer>
    );
};

export default Footer;
