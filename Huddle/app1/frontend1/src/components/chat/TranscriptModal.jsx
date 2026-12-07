import { X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { microserviceApi } from "../../services/api.js";

const getInitials = (name) => {
  const parts = (name || "P").trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] || ""}${parts[1][0] || ""}`.toUpperCase();
};

const formatTime = (timestamp) => {
  if (!timestamp) return "";
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
};

export default function TranscriptModal({ closeTranscript, session }) {
  const scrollRef = useRef(null);
  const [transcripts, setTranscripts] = useState([]);
  const [loading, setLoading] = useState(Boolean(session?.id));
  const [error, setError] = useState(null);

  useEffect(() => {
    let active = true;
    const meetingId = session?.id;
    if (!meetingId) return;

    const loadTranscript = async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await microserviceApi.get(`/api/transcript/${meetingId}/`);
        if (!active) return;
        const list = Array.isArray(res.data?.transcripts) ? res.data.transcripts : [];
        setTranscripts(list);
      } catch {
        if (!active) return;
        setError("Failed to load transcript.");
      } finally {
        if (active) setLoading(false);
      }
    };

    loadTranscript();

    return () => {
      active = false;
    };
  }, [session?.id]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [transcripts]);

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
      <div className="bg-white w-full max-w-[650px] max-h-[90vh] rounded-[12px] border border-blue-500 pt-[21px] pr-[16px] pb-[21px] pl-[16px] flex flex-col gap-[10px] shadow-2xl overflow-hidden">
        {/* HEADER */}
        <div className="flex items-center mb-4">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src="/mic-icon.svg"
              alt="Mic"
              className="w-[28px] h-[28px] pl-2 shrink-0"
            />
            <div className="min-w-0">
              <h1 className="text-[14px] font-bold text-[#0046BB] truncate">
                {session?.title ? `${session.title} — Transcript` : "Meet transcript"}
              </h1>
            </div>
          </div>

          <button
            onClick={closeTranscript}
            className="ml-auto w-[24px] h-[24px] border-2 border-gray-500 rounded-[5px] hover:bg-gray-100 flex items-center justify-center cursor-pointer"
          >
            <X className="w-[20px] h-[20px]" />
          </button>
        </div>

        {/* TRANSCRIPT LIST */}
        <div
          ref={scrollRef}
          className="flex-1 overflow-y-auto space-y-5 pr-2 hide-scrollbar min-h-[180px]"
        >
          {loading ? (
            <div className="py-12 text-center text-sm text-gray-500">
              Loading transcript...
            </div>
          ) : error ? (
            <div className="py-12 text-center text-sm text-red-500">
              {error}
            </div>
          ) : transcripts.length === 0 ? (
            <div className="py-12 text-center text-sm text-gray-400">
              No transcript recorded for this meeting.
            </div>
          ) : (
            transcripts.map((item, index) => {
              const speaker = item.sender || item.name || "Participant";
              const text = item.text || item.message || "";
              const timeStr = formatTime(item.timestamp);
              return (
                <div key={`${item.sender_id || speaker}-${item.timestamp || index}-${index}`} className="flex gap-3 w-full">
                  <div className="w-[34px] h-[34px] rounded-lg shrink-0 bg-[#162B66] text-white text-xs font-bold flex items-center justify-center">
                    {getInitials(speaker)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <h2 className="text-[13px] font-semibold text-gray-600">
                        {speaker}
                      </h2>
                      {timeStr && (
                        <span className="text-[11px] text-gray-400">{timeStr}</span>
                      )}
                    </div>
                    <div className="bg-gray-100 rounded-2xl p-3 shadow-sm">
                      <p className="text-[#434655] leading-relaxed text-sm whitespace-normal break-words">
                        {text}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
