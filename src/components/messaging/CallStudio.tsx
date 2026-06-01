import {
  LoaderCircle,
  Mic,
  MicOff,
  PhoneOff,
  Users,
  Video,
  VideoOff,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import toast from "react-hot-toast";
import type {
  LocalParticipant,
  Participant,
  Room as LiveKitRoom,
  Track as LiveKitTrack,
} from "livekit-client";
import type { MessageCallSession } from "../../types/platform";

interface CallStudioProps {
  session: MessageCallSession;
  participantLabel: string;
  onEndCall: () => Promise<void>;
}

interface MediaTrackView {
  id: string;
  participantId: string;
  participantName: string;
  kind: "audio" | "video";
  isLocal: boolean;
  track: LiveKitTrack;
}

function collectTrackViews(
  room: LiveKitRoom,
  fallbackName: string,
): MediaTrackView[] {
  const items: MediaTrackView[] = [];

  const pushTracks = (
    participant: Participant | LocalParticipant,
    isLocal: boolean,
  ) => {
    participant.trackPublications.forEach((publication) => {
      if (!publication.track) {
        return;
      }

      const kind = publication.track.kind;
      if (kind !== "audio" && kind !== "video") {
        return;
      }

      items.push({
        id: `${participant.identity}:${publication.trackSid}:${kind}`,
        participantId: participant.identity,
        participantName:
          participant.name || (isLocal ? fallbackName : participant.identity),
        kind,
        isLocal,
        track: publication.track,
      });
    });
  };

  pushTracks(room.localParticipant, true);
  room.remoteParticipants.forEach((participant) => {
    pushTracks(participant, false);
  });

  return items;
}

export default function CallStudio({
  session,
  participantLabel,
  onEndCall,
}: CallStudioProps) {
  const roomRef = useRef<LiveKitRoom | null>(null);
  const [status, setStatus] = useState<"connecting" | "connected" | "error">(
    "connecting",
  );
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [mediaTracks, setMediaTracks] = useState<MediaTrackView[]>([]);
  const [remoteParticipantCount, setRemoteParticipantCount] = useState(0);
  const [microphoneEnabled, setMicrophoneEnabled] = useState(true);
  const [cameraEnabled, setCameraEnabled] = useState(session.mode === "video");
  const [endingCall, setEndingCall] = useState(false);

  const videoTracks = useMemo(
    () => mediaTracks.filter((item) => item.kind === "video"),
    [mediaTracks],
  );
  const audioTracks = useMemo(
    () => mediaTracks.filter((item) => item.kind === "audio"),
    [mediaTracks],
  );

  useEffect(() => {
    let isActive = true;

    const connect = async () => {
      if (!session.join_token || !session.server_url) {
        setStatus("error");
        setErrorMessage(
          "LiveKit is not available for this call session in the current environment.",
        );
        return;
      }

      try {
        const livekit = await import("livekit-client");
        const room = new livekit.Room({
          adaptiveStream: true,
          dynacast: true,
        });
        roomRef.current = room;

        const refreshPresence = () => {
          if (!isActive) {
            return;
          }
          setRemoteParticipantCount(room.remoteParticipants.size);
          setMediaTracks(collectTrackViews(room, participantLabel));
        };

        room.on(livekit.RoomEvent.ParticipantConnected, refreshPresence);
        room.on(livekit.RoomEvent.ParticipantDisconnected, refreshPresence);
        room.on(livekit.RoomEvent.TrackSubscribed, refreshPresence);
        room.on(livekit.RoomEvent.TrackUnsubscribed, refreshPresence);
        room.on(livekit.RoomEvent.LocalTrackPublished, refreshPresence);
        room.on(livekit.RoomEvent.LocalTrackUnpublished, refreshPresence);
        room.on(livekit.RoomEvent.Disconnected, () => {
          if (!isActive) {
            return;
          }
          setStatus("error");
          setErrorMessage("The call disconnected.");
        });

        await room.connect(session.server_url, session.join_token, {
          autoSubscribe: true,
        });

        await room.localParticipant.setMicrophoneEnabled(true);
        if (session.mode === "video") {
          await room.localParticipant.setCameraEnabled(true);
        } else {
          await room.localParticipant.setCameraEnabled(false);
        }

        if (!isActive) {
          room.disconnect();
          return;
        }

        setMicrophoneEnabled(true);
        setCameraEnabled(session.mode === "video");
        setStatus("connected");
        setErrorMessage(null);
        refreshPresence();
      } catch (error) {
        if (!isActive) {
          return;
        }
        const message =
          error instanceof Error
            ? error.message
            : "Unable to connect to the LiveKit room.";
        setStatus("error");
        setErrorMessage(message);
      }
    };

    void connect();

    return () => {
      isActive = false;
      roomRef.current?.disconnect();
      roomRef.current = null;
      setMediaTracks([]);
      setRemoteParticipantCount(0);
    };
  }, [participantLabel, session.id, session.join_token, session.mode, session.server_url]);

  const toggleMicrophone = async () => {
    const room = roomRef.current;
    if (!room) {
      return;
    }

    try {
      const next = !microphoneEnabled;
      await room.localParticipant.setMicrophoneEnabled(next);
      setMicrophoneEnabled(next);
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Unable to update microphone state.",
      );
    }
  };

  const toggleCamera = async () => {
    const room = roomRef.current;
    if (!room || session.mode !== "video") {
      return;
    }

    try {
      const next = !cameraEnabled;
      await room.localParticipant.setCameraEnabled(next);
      setCameraEnabled(next);
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Unable to update camera state.",
      );
    }
  };

  const handleEndCall = async () => {
    setEndingCall(true);
    try {
      await onEndCall();
      roomRef.current?.disconnect();
    } finally {
      setEndingCall(false);
    }
  };

  return (
    <div className="rounded-[1.75rem] border border-cyan-200/40 bg-slate-950 p-4 text-white shadow-[0_18px_50px_rgba(8,15,23,0.28)]">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="text-[11px] font-black uppercase tracking-[0.18em] text-cyan-200">
            Live call
          </div>
          <h3 className="mt-2 text-lg font-black text-white">
            {session.mode === "video" ? "Video room" : "Audio room"}
          </h3>
          <p className="mt-1 text-sm text-slate-300">
            {session.initiated_by_name || participantLabel} / {remoteParticipantCount}{" "}
            remote participant{remoteParticipantCount === 1 ? "" : "s"}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-slate-200">
            {status}
          </span>
          <button
            type="button"
            onClick={() => void toggleMicrophone()}
            disabled={status !== "connected"}
            className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/10 bg-white/5 text-slate-100 transition hover:bg-white/10 disabled:opacity-50"
            aria-label={microphoneEnabled ? "Mute microphone" : "Unmute microphone"}
          >
            {microphoneEnabled ? (
              <Mic className="h-4 w-4" />
            ) : (
              <MicOff className="h-4 w-4" />
            )}
          </button>
          {session.mode === "video" ? (
            <button
              type="button"
              onClick={() => void toggleCamera()}
              disabled={status !== "connected"}
              className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/10 bg-white/5 text-slate-100 transition hover:bg-white/10 disabled:opacity-50"
              aria-label={cameraEnabled ? "Disable camera" : "Enable camera"}
            >
              {cameraEnabled ? (
                <Video className="h-4 w-4" />
              ) : (
                <VideoOff className="h-4 w-4" />
              )}
            </button>
          ) : null}
          <button
            type="button"
            onClick={() => void handleEndCall()}
            disabled={endingCall}
            className="inline-flex items-center gap-2 rounded-full border border-rose-300/20 bg-rose-500/20 px-4 py-2.5 text-sm font-semibold text-rose-100 transition hover:bg-rose-500/30 disabled:opacity-60"
          >
            <PhoneOff className="h-4 w-4" />
            {endingCall ? "Ending..." : "End call"}
          </button>
        </div>
      </div>

      {status === "connecting" ? (
        <div className="mt-4 flex items-center gap-2 rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-slate-200">
          <LoaderCircle className="h-4 w-4 animate-spin" />
          Connecting to the LiveKit room...
        </div>
      ) : null}

      {errorMessage ? (
        <div className="mt-4 rounded-2xl border border-amber-300/20 bg-amber-500/15 px-4 py-3 text-sm text-amber-100">
          {errorMessage}
        </div>
      ) : null}

      <div className="mt-4 grid gap-4 lg:grid-cols-[1.2fr,0.8fr]">
        <div className="grid gap-3 md:grid-cols-2">
          {videoTracks.length > 0 ? (
            videoTracks.map((track) => (
              <MediaTrackTile key={track.id} track={track} />
            ))
          ) : (
            <div className="flex min-h-52 flex-col items-center justify-center rounded-[1.5rem] border border-dashed border-white/10 bg-white/5 p-6 text-center">
              <Video className="h-8 w-8 text-cyan-200" />
              <div className="mt-3 text-sm font-semibold text-white">
                {session.mode === "video"
                  ? "Camera feed will appear here"
                  : "Audio call in progress"}
              </div>
              <div className="mt-2 text-sm text-slate-300">
                {session.mode === "video"
                  ? "Once video tracks are published, the room preview appears in this panel."
                  : "Microphone transport is live even though this room does not publish video."}
              </div>
            </div>
          )}
        </div>

        <div className="space-y-3">
          <div className="rounded-[1.5rem] border border-white/10 bg-white/5 p-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-white">
              <Users className="h-4 w-4 text-cyan-200" />
              Room status
            </div>
            <div className="mt-3 space-y-2 text-sm text-slate-300">
              <div>Room: {session.room_name}</div>
              <div>Mode: {session.mode}</div>
              <div>Status: {session.status}</div>
              <div>Remote participants: {remoteParticipantCount}</div>
            </div>
          </div>

          <div className="rounded-[1.5rem] border border-white/10 bg-white/5 p-4">
            <div className="text-sm font-semibold text-white">Published tracks</div>
            <div className="mt-3 space-y-2 text-sm text-slate-300">
              <div>Audio tracks: {audioTracks.length}</div>
              <div>Video tracks: {videoTracks.length}</div>
              <div>Microphone: {microphoneEnabled ? "enabled" : "muted"}</div>
              {session.mode === "video" ? (
                <div>Camera: {cameraEnabled ? "enabled" : "off"}</div>
              ) : null}
            </div>
          </div>
        </div>
      </div>

      <div className="hidden">
        {audioTracks.map((track) => (
          <MediaTrackAudio key={track.id} track={track} />
        ))}
      </div>
    </div>
  );
}

function MediaTrackTile({ track }: { track: MediaTrackView }) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const attachedElement = track.track.attach() as HTMLVideoElement;
    attachedElement.autoplay = true;
    attachedElement.playsInline = true;
    attachedElement.muted = track.isLocal;
    attachedElement.classList.add(
      "h-full",
      "w-full",
      "rounded-[1.35rem]",
      "object-cover",
      "bg-slate-900",
    );
    containerRef.current?.appendChild(attachedElement);

    return () => {
      track.track.detach(attachedElement);
      attachedElement.remove();
    };
  }, [track]);

  return (
    <div className="relative overflow-hidden rounded-[1.5rem] border border-white/10 bg-slate-900">
      <div ref={containerRef} className="min-h-52 bg-slate-900" />
      <div className="absolute inset-x-3 bottom-3 flex items-center justify-between rounded-full bg-slate-950/75 px-3 py-2 text-xs text-slate-100 backdrop-blur">
        <span>{track.participantName}</span>
        <span>{track.isLocal ? "You" : track.kind}</span>
      </div>
    </div>
  );
}

function MediaTrackAudio({ track }: { track: MediaTrackView }) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const attachedElement = track.track.attach() as HTMLAudioElement;
    attachedElement.autoplay = true;
    attachedElement.muted = track.isLocal;
    containerRef.current?.appendChild(attachedElement);

    return () => {
      track.track.detach(attachedElement);
      attachedElement.remove();
    };
  }, [track]);

  return <div ref={containerRef} />;
}
