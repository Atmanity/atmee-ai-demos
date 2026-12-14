// The live call. Everyone has a tile; an avatar's face and voice come from its
// renderer, which publishes on behalf of the avatar's own participant.
import { useEffect, useRef, useState } from 'react';
import { Room, RoomEvent, Track, type Participant, type RemoteTrack, type VideoTrack } from 'livekit-client';
import type { View } from '../engine/types.ts';
import { api } from './api.ts';
import { Portrait } from './Portrait.tsx';

const ON_BEHALF = 'lk.publish_on_behalf';
interface Caption { who: string; text: string }

export function Call({ view, memberKey, watch, onLeave }: { view: View; memberKey: string; watch: boolean; onLeave: () => void }) {
  const room = useRef<Room | null>(null);
  const [videos, setVideos] = useState<Record<string, VideoTrack>>({});
  const [speaking, setSpeaking] = useState<string[]>([]);
  const [here, setHere] = useState<string[]>([]);
  const [caption, setCaption] = useState<Caption | null>(null);
  const [mic, setMic] = useState(false);
  const [cam, setCam] = useState(false);
  const [problem, setProblem] = useState('');
  const leave = useRef(onLeave);
  leave.current = onLeave;

  useEffect(() => {
    const r = new Room({ adaptiveStream: true, dynacast: true });
    room.current = r;
    const sounds = new Map<string, HTMLMediaElement>();
    let closing = false;
    /** Whose tile a participant is: the avatar a renderer publishes for, or themselves. */
    const owner = (p?: Participant): string => {
      const behalf = p?.attributes?.[ON_BEHALF];
      return (behalf ? r.remoteParticipants.get(behalf)?.name : p?.name) ?? '';
    };
    const who = () => setHere([...new Set([...r.remoteParticipants.values(), ...(watch ? [] : [r.localParticipant])].map(owner))]);
    r.on(RoomEvent.TrackSubscribed, (track: RemoteTrack, _pub, p) => {
      if (track.kind === Track.Kind.Audio) {
        const el = track.attach();
        sounds.set(track.sid!, el);
        document.body.append(el);
      } else if (track.kind === Track.Kind.Video) setVideos((v) => ({ ...v, [owner(p)]: track as VideoTrack }));
      who();
    });
    r.on(RoomEvent.TrackUnsubscribed, (track) => {
      if (track.kind === Track.Kind.Audio) track.detach().forEach((el) => el.remove());
      // Its replacement may be here already: only this one goes.
      if (track.kind === Track.Kind.Video) setVideos((v) => Object.fromEntries(Object.entries(v).filter(([, t]) => t !== track)));
    });
    r.on(RoomEvent.ParticipantConnected, who).on(RoomEvent.ParticipantDisconnected, who).on(RoomEvent.ParticipantAttributesChanged, who);
    r.on(RoomEvent.ActiveSpeakersChanged, (ps) => setSpeaking(ps.map(owner)));
    r.on(RoomEvent.Disconnected, () => { if (!closing) leave.current(); });
    // Captions: an avatar's own words as it says them, a person's as they were heard.
    r.registerTextStreamHandler('lk.transcription', async (reader, from) => {
      const speaker = reader.info.attributes?.['atmee.speaker'];
      const p = [r.localParticipant, ...r.remoteParticipants.values()].find((x) => x.identity === (speaker ?? from.identity));
      const name = owner(p) || speaker || '';
      let text = '';
      for await (const chunk of reader) { text += chunk; if (text.trim() && name) setCaption({ who: name, text: text.trim() }); }
    });
    void (async () => {
      try {
        const seat = await api.seat(memberKey, watch);
        if (closing) return;
        await r.connect(seat.url, seat.token);
        who();
        if (!watch) await r.localParticipant.setMicrophoneEnabled(true).then(() => setMic(true), () => setProblem('Your microphone is blocked. Allow it in the address bar to be heard.'));
      } catch { if (!closing) setProblem('Could not join the call.'); }
    })();
    return () => { closing = true; sounds.forEach((el) => el.remove()); void r.disconnect(); };
  }, [memberKey, watch]);

  const toggle = (what: 'mic' | 'cam') => async () => {
    const me = room.current?.localParticipant;
    if (!me) return;
    if (what === 'mic') { await me.setMicrophoneEnabled(!mic).then(() => setMic(!mic), () => setProblem('Your microphone is blocked.')); return; }
    await me.setCameraEnabled(!cam).then(() => {
      setCam(!cam);
      const track = me.getTrackPublication(Track.Source.Camera)?.videoTrack;
      setVideos(({ [view.me.name]: _, ...rest }) => (!cam && track ? { ...rest, [view.me.name]: track } : rest));
    }, () => setProblem('Your camera is blocked.'));
  };

  const tiles = [...view.avatars.map((a) => ({ ...a, avatar: true })), ...view.people.map((p) => ({ ...p, avatar: false }))]
    .filter((m) => m.avatar || here.includes(m.name));
  return (
    <main className="ic-live" data-here={here.length}>
      <header><p className="ic-brand">{view.name}</p>{problem && <p className="ic-error" role="alert">{problem}</p>}</header>
      <div className="ic-tiles" data-count={tiles.length}>
        {tiles.map((m) => (
          <figure key={m.id} className={`${speaking.includes(m.name) ? 'is-speaking' : ''} ${m.avatar ? 'is-avatar' : ''}`}>
            <Portrait {...m} />
            {videos[m.name] && <Video track={videos[m.name]} />}
            <figcaption>{m.name}{m.avatar && <span>avatar</span>}</figcaption>
          </figure>
        ))}
      </div>
      <p className="ic-caption" aria-live="polite">{caption && <><b>{caption.who}</b>{caption.text}</>}</p>
      {!watch && (
        <footer>
          <button onClick={toggle('mic')} aria-pressed={mic}>{mic ? 'Mute' : 'Unmute'}</button>
          <button onClick={toggle('cam')} aria-pressed={cam}>{cam ? 'Camera off' : 'Camera on'}</button>
          <button className="is-leave" onClick={onLeave}>Leave</button>
          <button className="is-end" onClick={() => void api.endCall(memberKey)}>End for everyone</button>
        </footer>
      )}
    </main>
  );
}

/** A live picture, over the portrait: shown only while frames come, so a gap is never a black tile. */
const STALLED_MS = 1500;
function Video({ track }: { track: VideoTrack }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [moving, setMoving] = useState(false);
  useEffect(() => {
    const el = ref.current!;
    track.attach(el);
    let frames = -1;
    let since = 0;
    const id = setInterval(() => {
      const now = el.getVideoPlaybackQuality().totalVideoFrames;
      if (now !== frames) since = performance.now();
      const was = frames;
      frames = now;
      setMoving(now > 0 && was >= 0 && !track.mediaStreamTrack.muted && performance.now() - since < STALLED_MS);
    }, 200);
    return () => { clearInterval(id); track.detach(el); };
  }, [track]);
  return <video ref={ref} className={moving ? 'is-moving' : ''} autoPlay playsInline muted />;
}
