import { useEffect, useMemo, useRef, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import {
  Activity, Bell, Bookmark, Check, ChevronDown, Compass, Flame, Heart, Home,
  ImagePlus, LogIn, Menu, MessageCircle, MoreHorizontal, Music2, Play, Plus,
  Search, Send, Settings, Share2, ShieldCheck, Sparkles, TrendingUp, Upload,
  User, UserPlus, Users, Video, X, Volume2, VolumeX, WandSparkles, Zap
} from "lucide-react";
import { supabase } from "./lib/supabase";

type Clip = {
  id: number; creator: string; handle: string; caption: string; tags: string[];
  sound: string; video: string; cover: string; likes: number; comments: number;
  shares: number; avatar: string; following?: boolean;
};

const navItems = [
  { label: "Für dich", icon: Home }, { label: "Folge ich", icon: Users },
  { label: "Entdecken", icon: Compass }, { label: "LIVE", icon: Activity },
  { label: "Nachrichten", icon: MessageCircle }, { label: "Posteingang", icon: Bell },
  { label: "Profil", icon: User }
];

const compact = (n: number) => n >= 1_000_000 ? (n / 1_000_000).toFixed(1).replace(".0", "") + "M" : n >= 1000 ? (n / 1000).toFixed(1).replace(".0", "") + "K" : String(n);

export default function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authMode, setAuthMode] = useState<"login" | "signup">("signup");
  const [authEmail, setAuthEmail] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [authUsername, setAuthUsername] = useState("");
  const [signupPrivate, setSignupPrivate] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [authMessage, setAuthMessage] = useState("");
  const [isPrivateAccount, setIsPrivateAccount] = useState(false);
  const [privacyBusy, setPrivacyBusy] = useState(false);
  const [uploadVisibility, setUploadVisibility] = useState<"public" | "private">("public");
  const [clips, setClips] = useState<Clip[]>([]);
  const [liked, setLiked] = useState<number[]>([]);
  const [saved, setSaved] = useState<number[]>([]);
  const [following, setFollowing] = useState<string[]>([]);
  const [activeNav, setActiveNav] = useState("Für dich");
  const [feed, setFeed] = useState("Für dich");
  const [search, setSearch] = useState("");
  const [showUpload, setShowUpload] = useState(false);
  const [showComments, setShowComments] = useState<number | null>(null);
  const [commentText, setCommentText] = useState("");
  const [comments, setComments] = useState<Record<number, string[]>>({});
  const [muted, setMuted] = useState(true);
  const [mobileMenu, setMobileMenu] = useState(false);
  const [toast, setToast] = useState("");
  const [profileTab, setProfileTab] = useState("Videos");
  const uploadRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!supabase) { setAuthReady(true); return; }
    void supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setAuthReady(true);
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      setAuthReady(true);
    });
    return () => listener.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    const client = supabase;
    if (!client || !session) { setClips([]); return; }
    let cancelled = false;
    const loadAccountData = async () => {
      const { data: profile } = await client.from("profiles").select("is_private").eq("id", session.user.id).maybeSingle();
      if (!cancelled) setIsPrivateAccount(Boolean(profile?.is_private));
      const { data: rows, error } = await client.from("videos")
        .select("id,user_id,storage_path,caption,visibility,created_at")
        .order("created_at", { ascending: false }).limit(50);
      if (error) { if (!cancelled) notify("Videos konnten nicht geladen werden."); return; }
      const loaded = await Promise.all((rows || []).map(async row => {
        const { data: signed } = await client.storage.from("videos").createSignedUrl(row.storage_path, 3600);
        return {
          id: new Date(row.created_at).getTime(),
          creator: row.user_id === session.user.id ? "Du" : "Vibe-Creator",
          handle: row.user_id === session.user.id ? "@deinprofil" : "@creator",
          caption: row.caption || "",
          tags: [],
          sound: "Originalton",
          video: signed?.signedUrl || "",
          cover: "",
          likes: 0, comments: 0, shares: 0,
          avatar: "",
        } as Clip;
      }));
      if (!cancelled) setClips(loaded.filter(clip => clip.video));
    };
    void loadAccountData();
    return () => { cancelled = true; };
  }, [session]);

  const changeAccountPrivacy = async (nextValue: boolean) => {
    const client = supabase;
    if (!client || !session) return;
    setPrivacyBusy(true);
    const { error } = await client.from("profiles").update({ is_private: nextValue }).eq("id", session.user.id);
    setPrivacyBusy(false);
    if (error) { notify("Privatsphäre konnte nicht geändert werden."); return; }
    setIsPrivateAccount(nextValue);
    notify(nextValue ? "Dein Konto ist jetzt privat." : "Dein Konto ist jetzt öffentlich.");
  };

  const visibleClips = useMemo(() => {
    let list = [...clips];
    if (feed === "Folge ich") list = list.filter(c => following.includes(c.handle));
    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter(c => (c.creator + c.handle + c.caption + c.tags.join(" ")).toLowerCase().includes(q));
    }
    return list;
  }, [clips, feed, following, search]);

  const submitAuth = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!supabase) { setAuthMessage("Supabase ist noch nicht richtig konfiguriert."); return; }
    setAuthBusy(true);
    setAuthMessage("");
    try {
      if (authMode === "signup") {
        const { data, error } = await supabase.auth.signUp({
          email: authEmail.trim(),
          password: authPassword,
          options: { data: { username: authUsername.trim(), is_private: signupPrivate } }
        });
        if (error) throw error;
        if (!data.session) setAuthMessage("Fast geschafft! Bitte bestätige deine E-Mail-Adresse über den Link in deinem Postfach.");
        else setAuthMessage("Konto erstellt. Willkommen bei Vibe!");
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email: authEmail.trim(), password: authPassword });
        if (error) throw error;
      }
    } catch (error) {
      setAuthMessage(error instanceof Error ? error.message : "Anmeldung fehlgeschlagen. Bitte versuche es erneut.");
    } finally {
      setAuthBusy(false);
    }
  };

  const notify = (message: string) => {
    setToast(message);
    window.setTimeout(() => setToast(""), 2400);
  };

  const toggleLike = (id: number) => setLiked(old => old.includes(id) ? old.filter(x => x !== id) : [...old, id]);
  const toggleSave = (id: number) => setSaved(old => old.includes(id) ? old.filter(x => x !== id) : [...old, id]);
  const toggleFollow = (handle: string) => setFollowing(old => old.includes(handle) ? old.filter(x => x !== handle) : [...old, handle]);

  const addComment = (id: number) => {
    if (!commentText.trim()) return;
    setComments(old => ({ ...old, [id]: [...(old[id] || []), commentText.trim()] }));
    setCommentText("");
  };

  const onUpload = async (file?: File) => {
    if (!file) return;
    const client = supabase;
    if (!client || !session) { notify("Bitte melde dich zuerst an."); return; }
    if (!file.type.startsWith("video/")) { notify("Bitte wähle eine Videodatei aus."); return; }
    if (file.size > 100 * 1024 * 1024) { notify("Das Video darf höchstens 100 MB groß sein."); return; }
    setAuthBusy(true);
    const extension = file.name.split(".").pop()?.toLowerCase() || "mp4";
    const path = session.user.id + "/" + crypto.randomUUID() + "." + extension;
    const { error: uploadError } = await client.storage.from("videos").upload(path, file, { contentType: file.type, upsert: false });
    if (uploadError) { setAuthBusy(false); notify("Upload fehlgeschlagen: " + uploadError.message); return; }
    const caption = file.name.replace(/\.[^/.]+$/, "");
    const { error: insertError } = await client.from("videos").insert({
      user_id: session.user.id, storage_path: path, caption, visibility: uploadVisibility
    });
    if (insertError) {
      await client.storage.from("videos").remove([path]);
      setAuthBusy(false);
      notify("Video konnte nicht gespeichert werden: " + insertError.message);
      return;
    }
    const { data: signed } = await client.storage.from("videos").createSignedUrl(path, 3600);
    if (signed?.signedUrl) {
      setClips(old => [{
        id: Date.now(), creator: "Du", handle: "@deinprofil", caption, tags: [],
        sound: "Originalton · Du", video: signed.signedUrl, cover: "",
        likes: 0, comments: 0, shares: 0, avatar: ""
      }, ...old]);
    }
    setAuthBusy(false);
    setShowUpload(false);
    setFeed("Für dich");
    setActiveNav("Für dich");
    notify(uploadVisibility === "private" ? "Privates Video sicher gespeichert." : "Video veröffentlicht.");
  };

  const shareClip = async (clip: Clip) => {
    try {
      if (navigator.share) await navigator.share({ title: "Vibe", text: clip.caption, url: window.location.href });
      else { await navigator.clipboard.writeText(window.location.href); notify("Link kopiert!"); }
    } catch { notify("Teilen abgebrochen."); }
  };

  const openNav = (label: string) => {
    setActiveNav(label);
    setMobileMenu(false);
    if (label === "Für dich" || label === "Folge ich") setFeed(label);
    if (label === "Profil") setProfileTab("Videos");
    if (label === "Entdecken") setSearch("");
    if (label === "LIVE") notify("LIVE-Bereich – Streaming wird vorbereitet.");
    if (label === "Nachrichten" || label === "Posteingang") notify("Nachrichten und Benachrichtigungen werden mit Supabase aktiviert.");
  };

  if (!authReady) return <div className="auth-screen"><div className="auth-card"><h1>Vibe</h1><p>Dein Moment lädt…</p></div></div>;

  if (!session) return (
    <div className="auth-screen">
      <div className="auth-card">
        <div className="auth-brand"><span className="brand-mark"><Zap size={19} fill="currentColor" /></span><span>vibe<span className="brand-dot">.</span></span></div>
        <span className="eyebrow">YOUR SPACE. YOUR MOMENT.</span>
        <h1>{authMode === "signup" ? "Werde Teil von Vibe." : "Schön, dass du da bist."}</h1>
        <p className="auth-intro">{authMode === "signup" ? "Erstelle dein Konto und teile deine Momente." : "Melde dich an und entdecke deinen Feed."}</p>
        <form onSubmit={submitAuth} className="auth-form">
          {authMode === "signup" && <><label>Benutzername<input value={authUsername} onChange={e=>setAuthUsername(e.target.value)} placeholder="Dein Name" minLength={3} maxLength={24} required autoComplete="username"/></label><label className="signup-privacy"><input type="checkbox" checked={signupPrivate} onChange={e=>setSignupPrivate(e.target.checked)}/><span><strong>Privates Konto</strong><small>Nur bestätigte Follower können deine öffentlichen Videos sehen.</small></span></label></>}
          <label>E-Mail-Adresse<input type="email" value={authEmail} onChange={e=>setAuthEmail(e.target.value)} placeholder="name@beispiel.de" required autoComplete="email"/></label>
          <label>Passwort<input type="password" value={authPassword} onChange={e=>setAuthPassword(e.target.value)} placeholder="Mindestens 8 Zeichen" minLength={8} required autoComplete={authMode==="signup"?"new-password":"current-password"}/></label>
          <button className="primary-button auth-submit" type="submit" disabled={authBusy}>{authBusy ? "Einen Moment…" : authMode === "signup" ? "Konto erstellen" : "Anmelden"} <Zap size={16}/></button>
        </form>
        {authMessage && <p className="auth-message" role="status">{authMessage}</p>}
        <p className="auth-switch">{authMode === "signup" ? "Du hast schon ein Konto?" : "Noch kein Konto?"} <button onClick={()=>{setAuthMode(authMode==="signup"?"login":"signup");setAuthMessage("");}}>{authMode === "signup" ? "Anmelden" : "Registrieren"}</button></p>
        <p className="auth-footnote">Mit deiner Registrierung akzeptierst du unsere Community-Regeln.</p>
      </div>
    </div>
  );

  return (
    <div className="app-shell">
      <header className="topbar">
        <button className="mobile-menu icon-button" onClick={() => setMobileMenu(!mobileMenu)} aria-label="Menü"><Menu /></button>
        <button className="brand" onClick={() => openNav("Für dich")}><span className="brand-mark"><Zap size={19} fill="currentColor" /></span><span>vibe<span className="brand-dot">.</span></span></button>
        <div className="search-wrap"><Search size={18}/><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Creator, Sounds oder Videos suchen..." /><kbd>⌘ K</kbd></div>
        <div className="top-actions">
          <button className="upload-button" onClick={() => setShowUpload(true)}><Plus size={18}/> <span>Hochladen</span></button>
          <button className="icon-button notification-button" onClick={() => notify("Du bist auf dem neuesten Stand.")} aria-label="Benachrichtigungen"><Bell/><i/></button>
          <button className="avatar-button" onClick={() => openNav("Profil")} title="Profil"><span>{(session.user.email || "V").slice(0,1).toUpperCase()}</span></button>
        </div>
      </header>

      <div className="layout">
        <aside className={`sidebar ${mobileMenu ? "sidebar-open" : ""}`}>
          <div className="sidebar-scroll">
            <div className="nav-section">
              <p className="nav-heading">MENU</p>
              {navItems.map(({label, icon: Icon}) => <button key={label} className={`nav-link ${activeNav === label ? "active" : ""}`} onClick={() => openNav(label)}><Icon size={19}/><span>{label}</span>{label === "LIVE" && <span className="live-pill">LIVE</span>}</button>)}
            </div>
            <div className="sidebar-divider"/>
            <div className="nav-section">
              <p className="nav-heading">DEINE FOLLOWING</p>
              <p className="empty-sidebar-note">Du folgst noch niemandem.</p>
              <button className="see-more" onClick={() => openNav("Entdecken")}>Creator entdecken <ChevronDown size={14}/></button>
            </div>
            <div className="sidebar-promo"><div className="promo-icon"><Sparkles size={18}/></div><strong>Dein Moment.</strong><p>Teile deine Vibes mit der Welt.</p><button onClick={() => setShowUpload(true)}>Jetzt erstellen <Plus size={14}/></button></div>
            <div className="sidebar-footer">Über · Community · Creator · Hilfe<br/>© 2026 Vibe</div>
          </div>
        </aside>

        <main className="main-content">
          {activeNav === "Profil" ? (
            <section className="profile-view">
              <div className="profile-cover"><div className="cover-orb orb-one"/><div className="cover-orb orb-two"/></div>
              <div className="profile-head"><img className="profile-avatar" src="https://i.pravatar.cc/180?img=68" alt="Profilbild"/><div className="profile-info"><h1>{String(session.user.user_metadata?.username || "Dein Profil")} <span className="verified"><ShieldCheck size={15}/></span></h1><p>{session.user.email}</p><div className="profile-stats"><span><b>0</b> Following</span><span><b>0</b> Follower</span><span><b>{liked.length}</b> Likes</span></div></div><button className="outline-button" onClick={async () => { await supabase?.auth.signOut(); }}>Abmelden</button></div>
              <p className="profile-bio">Deine Story beginnt hier. ✨</p>
              <div className="privacy-setting"><div><strong>Privates Konto</strong><small>{isPrivateAccount ? "Nur bestätigte Follower sehen deine öffentlichen Videos." : "Jeder kann dein Profil und öffentliche Videos sehen."}</small></div><button className={isPrivateAccount ? "privacy-toggle enabled" : "privacy-toggle"} disabled={privacyBusy} onClick={() => void changeAccountPrivacy(!isPrivateAccount)} aria-pressed={isPrivateAccount}>{privacyBusy ? "…" : isPrivateAccount ? "Privat" : "Öffentlich"}</button></div>
              <div className="profile-tabs">{["Videos","Favoriten","Geliked"].map(t=><button className={profileTab===t?"selected":""} onClick={()=>setProfileTab(t)} key={t}>{t}</button>)}</div>
              <div className="empty-profile"><Video size={30}/><h3>Noch keine {profileTab.toLowerCase()}</h3><p>Wenn du etwas postest, erscheint es hier.</p><button className="primary-button" onClick={()=>setShowUpload(true)}><Plus size={17}/> Erstes Video posten</button></div>
            </section>
          ) : activeNav === "Entdecken" ? (
            <section className="discover-view"><div className="section-title"><div><span className="eyebrow">FIND YOUR VIBE</span><h1>Entdecken <span>✦</span></h1><p>Finde Videos, Creator und Trends, die zu dir passen.</p></div><div className="title-icon"><Compass/></div></div><div className="trend-chips">{["#fyp","#travel","#foodtok","#gaming","#fashion","#dailyvlog","#music","#comedy"].map(t=><button onClick={()=>setSearch(t.slice(1))}>{t}</button>)}</div><div className="discover-grid">{clips.length ? clips.map(c=><button className="discover-card" key={c.id} onClick={()=>{setActiveNav("Für dich");setFeed("Für dich")}}><img src={c.cover || undefined} alt=""/><span><Play size={14} fill="white"/> {compact(c.likes)}</span></button>) : <div className="empty-feed"><Video size={28}/><h3>Noch keine Videos</h3><p>Sobald Videos veröffentlicht werden, findest du sie hier.</p></div>}</div></section>
          ) : (
            <section className="feed-section">
              <div className="feed-heading"><div><span className="eyebrow">YOUR DAILY DOSE</span><h1>Dein Feed<span className="heading-spark">✦</span></h1></div><div className="feed-tabs"><button className={feed==="Folge ich"?"selected":""} onClick={()=>{setFeed("Folge ich");setActiveNav("Folge ich")}}>Folge ich</button><span/><button className={feed==="Für dich"?"selected":""} onClick={()=>{setFeed("Für dich");setActiveNav("Für dich")}}>Für dich</button></div></div>
              <div className="feed-subtitle"><span className="pulse-dot"/> Gerade angesagt <span className="subtle-separator">·</span> Frisch für dich kuratiert</div>
              {visibleClips.length === 0 ? <div className="empty-feed"><Users size={30}/><h3>Hier ist es noch ruhig</h3><p>Folge Creatorn oder entdecke neue Vibes.</p><button className="primary-button" onClick={()=>openNav("Entdecken")}>Creator entdecken</button></div> :
                <div className="video-list">{visibleClips.map((clip,index)=><article className="video-card" key={clip.id}>
                  <div className="video-frame">
                    <video src={clip.video} poster={clip.cover || undefined} autoPlay={index===0} muted={muted} loop playsInline controls={false} onClick={e=>{const v=e.currentTarget; if(v.paused) void v.play(); else v.pause();}}/>
                    <div className="video-top-label"><span><Flame size={13} fill="currentColor"/> TRENDING</span><button onClick={()=>notify("Weitere Videooptionen folgen.")}><MoreHorizontal/></button></div>
                    <button className="sound-toggle" onClick={()=>setMuted(!muted)}>{muted?<VolumeX size={17}/>:<Volume2 size={17}/>}</button>
                    <div className="video-gradient"/>
                    <div className="video-meta"><div className="creator-line"><img src={clip.avatar} alt=""/><strong>{clip.creator}</strong>{clip.creator!=="Du" && <span className="verified"><ShieldCheck size={13}/></span>}<button className={following.includes(clip.handle)?"follow-btn following":"follow-btn"} onClick={()=>toggleFollow(clip.handle)}>{following.includes(clip.handle)?"Following":"+ Folgen"}</button></div><p>{clip.caption}</p><div className="tag-line">{clip.tags.map(t=><span key={t}>#{t}</span>)}</div><div className="sound-line"><Music2 size={14}/><span>{clip.sound}</span></div></div>
                  </div>
                  <div className="video-actions">
                    <button className={liked.includes(clip.id)?"action-button liked":"action-button"} onClick={()=>toggleLike(clip.id)}><span className="action-icon"><Heart fill={liked.includes(clip.id)?"currentColor":"none"}/></span><b>{compact(clip.likes+(liked.includes(clip.id)?1:0))}</b></button>
                    <button className="action-button" onClick={()=>setShowComments(showComments===clip.id?null:clip.id)}><span className="action-icon"><MessageCircle/></span><b>{compact(clip.comments+(comments[clip.id]?.length||0))}</b></button>
                    <button className={saved.includes(clip.id)?"action-button saved":"action-button"} onClick={()=>toggleSave(clip.id)}><span className="action-icon"><Bookmark fill={saved.includes(clip.id)?"currentColor":"none"}/></span><b>{saved.includes(clip.id)?"Gespeichert":"Merken"}</b></button>
                    <button className="action-button" onClick={()=>shareClip(clip)}><span className="action-icon"><Share2/></span><b>{compact(clip.shares)}</b></button>
                    <button className="sound-disc" onClick={()=>notify("Soundseite wird vorbereitet.")}><Music2 size={19}/></button>
                  </div>
                  {showComments===clip.id && <div className="comments-panel"><div className="comments-title"><strong>Kommentare</strong><button onClick={()=>setShowComments(null)}><X size={17}/></button></div>{(comments[clip.id]||[]).map((c,i)=><p className="comment-item" key={i}><b>Du</b> {c}</p>)}{!(comments[clip.id]?.length) && <p className="no-comments">Sei der Erste, der kommentiert.</p>}<div className="comment-input"><input value={commentText} onChange={e=>setCommentText(e.target.value)} onKeyDown={e=>e.key==="Enter"&&addComment(clip.id)} placeholder="Kommentar hinzufügen..."/><button onClick={()=>addComment(clip.id)}><Send size={16}/></button></div></div>}
                </article>)}</div>
              }
            </section>
          )}
        </main>

        <aside className="right-panel">
          <div className="right-card welcome-card"><div className="welcome-glow"/><span className="eyebrow">WELCOME TO YOUR SPACE</span><h2>Feel the<br/><em>moment.</em></h2><p>Entdecke deine nächste Lieblingsstory.</p><button onClick={()=>setShowUpload(true)}>Dein erstes Video <Plus size={15}/></button><div className="welcome-decoration">v.</div></div>
          <div className="right-card"><div className="card-heading"><h3><TrendingUp size={17}/> Gerade im Trend</h3><button onClick={()=>openNav("Entdecken")}>Entdecken</button></div><p className="empty-sidebar-note">Trends werden angezeigt, sobald echte Videos vorhanden sind.</p></div>
          <div className="right-card creator-card"><div className="card-heading"><h3><Sparkles size={17}/> Creator für dich</h3><button onClick={()=>openNav("Entdecken")}>Mehr</button></div><p className="empty-sidebar-note">Noch keine Creator vorhanden.</p></div>
          <div className="right-footer">Über Vibe · Community-Richtlinien · Datenschutz · Impressum<br/><br/>© 2026 Vibe. Made for your moments.</div>
        </aside>
      </div>

      {showUpload && <div className="modal-backdrop" onClick={()=>setShowUpload(false)}><div className="upload-modal" onClick={e=>e.stopPropagation()}><div className="modal-heading"><div><span className="eyebrow">CREATE SOMETHING</span><h2>Dein Moment. <span>Dein Vibe.</span></h2></div><button className="icon-button" onClick={()=>setShowUpload(false)}><X/></button></div><button className="dropzone" onClick={()=>uploadRef.current?.click()}><div className="upload-symbol"><Upload size={27}/></div><strong>Video hier ablegen oder auswählen</strong><span>MP4, WebM oder MOV · Am besten Hochformat (9:16)</span><span className="choose-file"><ImagePlus size={16}/> Datei auswählen</span></button><label className="visibility-select">Sichtbarkeit des Videos<select value={uploadVisibility} onChange={e=>setUploadVisibility(e.target.value as "public" | "private")}><option value="public">Öffentlich</option><option value="private">Privat – nur ich</option></select></label><input ref={uploadRef} type="file" accept="video/*" hidden onChange={e=>void onUpload(e.target.files?.[0])}/><p className="upload-note"><ShieldCheck size={15}/> Private Videos sind nur für dich sichtbar. Öffentliche Videos eines privaten Kontos sehen nur bestätigte Follower.</p></div></div>}
      {toast && <div className="toast"><Check size={17}/>{toast}</div>}
      <div className="mobile-bottom-nav">{[{label:"Home",icon:Home},{label:"Entdecken",icon:Compass},{label:"Create",icon:Plus},{label:"Inbox",icon:MessageCircle},{label:"Profil",icon:User}].map(({label,icon:Icon})=><button key={label} onClick={()=>label==="Create"?setShowUpload(true):openNav(label==="Home"?"Für dich":label==="Inbox"?"Nachrichten":label)}><Icon size={21}/><small>{label}</small></button>)}</div>
    </div>
  );
}