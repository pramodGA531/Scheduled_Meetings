import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import { Share2, Sparkles, FileText } from "lucide-react";

export default function SessionCard({ session, isSelected, onToggleSelect, onOpenTranscript }) {
  const navigate = useNavigate();

  return (
    <div className="rounded-xl border border-slate-200/80 hover:border-slate-300 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition-colors">
      {/* Header */}
      <div className="flex justify-between items-center mb-2">
        <div className="flex items-center gap-2.5">
          {onToggleSelect && (
            <input
              type="checkbox"
              checked={isSelected || false}
              onChange={onToggleSelect}
              onClick={(e) => e.stopPropagation()}
              className="w-4 h-4 rounded border-slate-300 text-[#162B66] focus:ring-[#162B66]/20 cursor-pointer"
            />
          )}
          <span className="text-[11px] font-medium text-slate-500 tracking-wide">
            {session.project}
          </span>
        </div>

        {session.status === "Ongoing" && (
          <span className="text-[11px] font-medium text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full flex items-center gap-1.5 border border-emerald-200/60">
            <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-pulse" />
            Live
          </span>
        )}
      </div>

      {/* Title & Description */}
      <h2 className="text-base font-semibold text-slate-900 mb-1">
        {session.title}
      </h2>

      <p className="text-sm text-slate-500 leading-relaxed mb-4">
        {session.description}
      </p>

      {/* Participants & Time */}
      <div className="flex items-center justify-between text-xs text-slate-500 mb-4">
        <div className="flex items-center gap-2">
          <div className="flex -space-x-1.5">
            <img
              src="/avatars/avatar1.png"
              alt="participant"
              className="w-5 h-5 rounded-full ring-2 ring-white object-cover"
              onError={(e) => {
                e.target.src = "https://i.pravatar.cc/50?u=1";
              }}
            />
            <img
              src="/avatars/avatar2.png"
              alt="participant"
              className="w-5 h-5 rounded-full ring-2 ring-white object-cover"
              onError={(e) => {
                e.target.src = "https://i.pravatar.cc/50?u=2";
              }}
            />
          </div>

          <span className="bg-slate-100 text-slate-600 text-[11px] font-medium px-2 py-0.5 rounded-full tabular-nums">
            +{session.participants}
          </span>

          <span className="text-slate-400 tabular-nums">{session.time}</span>
        </div>

        {(session.status === "Scheduled" || session.status === "Completed") &&
          session.date && (
            <span className="text-slate-400 font-medium tabular-nums">{session.date}</span>
          )}
      </div>

      {/* Action Buttons */}
      <div>
        {session.status === "Ongoing" && (
          <div className="flex gap-2 items-center w-full">
            <button
              onClick={() => {
                if (session.isDatabase && session.link) {
                  navigate(session.link);
                } else {
                  navigate("/meeting");
                }
              }}
              className="flex-1 bg-[#162B66] hover:bg-[#1E3A8A] text-white h-9 rounded-xl text-xs font-medium transition-colors cursor-pointer"
            >
              Join Room
            </button>

            {session.title === "Instant Huddle" && (
              <button
                onClick={async () => {
                  const fullLink = `${window.location.origin}${session.link}`;
                  try {
                    await navigator.clipboard.writeText(fullLink);
                    toast.success("Link copied");
                  } catch {
                    toast.error("Failed to copy link");
                  }
                  if (navigator.share) {
                    navigator
                      .share({
                        title: "Join my Huddle Meeting",
                        text: "Click the link to join my huddle meeting",
                        url: fullLink,
                      })
                      .catch(console.warn);
                  }
                }}
                className="shrink-0 bg-slate-50 hover:bg-slate-100 text-slate-600 hover:text-slate-900 border border-slate-200 rounded-xl transition-colors cursor-pointer flex items-center justify-center h-9 w-9"
                title="Share meeting link"
              >
                <Share2 className="size-4" />
              </button>
            )}
          </div>
        )}

        {session.status === "Scheduled" && session.date && (
          <p className="text-slate-400 text-xs">
            Scheduled for {session.date}
          </p>
        )}

        {session.status === "Completed" && (
          <div className="flex items-center gap-2 flex-wrap pt-1">
            <button
              type="button"
              disabled
              aria-disabled="true"
              className="h-8 px-3 rounded-lg bg-indigo-50/70 text-[#162B66] text-xs font-medium flex items-center gap-1.5 opacity-50 cursor-not-allowed"
            >
              <Sparkles className="w-3.5 h-3.5" />
              AI Summary
            </button>

            <button
              onClick={() => onOpenTranscript(session)}
              className="h-8 px-3 rounded-lg bg-white border border-slate-200 hover:border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5 text-slate-500" />
              View Transcript
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
