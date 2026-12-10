import { useMemo, useRef, useState } from "react";
import {
  Activity, Bell, Bookmark, Check, ChevronDown, Compass, Flame, Heart, Home,
  ImagePlus, LogIn, Menu, MessageCircle, MoreHorizontal, Music2, Play, Plus,
  Search, Send, Settings, Share2, ShieldCheck, Sparkles, TrendingUp, Upload,
  User, UserPlus, Users, Video, X, Volume2, VolumeX, WandSparkles, Zap
} from "lucide-react";
import { isSupabaseConfigured, supabase } from "./lib/supabase";

type Clip = {
  id: number; creator: string; handle: string; caption: string; tags: string[];
  sound: string; video: string; cover: string; likes: number; comments: number;
  shares: number; avatar: string; following?: boolean;
};

const starterClips: Clip[] = [
  {
    id: 1, creator: "Mila", handle: "@milavibes", caption: "Golden hour hits different ✨🌅", tags: ["goldenhour", "summer", "vibes"],
    sound: "original sound · mila", video: "https://videos.pexels.com/video-files/3129671/3129671-hd_1080_1920_25fps.mp4",
    cover: "https://images.unsplash.com/photo-1470252649378-9c29740c9fa8?w=900&q=85", likes: 24800, comments: 382, shares: 91, avatar: "https://i.pravatar.cc/100?img=47"
  },
  {
    id: 2, creator: "Noah", handle: "@noah.frames", caption: "POV: you finally take that trip 🌊", tags: ["travel", "ocean", "fyp"],
    sound: "waves · ambient edit", video: "https://videos.pexels.com/video-files/854442/854442-hd_1080_1920_25fps.mp4",
    cover: "https://images.unsplash.com/photo-1500375592092-40eb2168fd21?w=900&q=85", likes: 91300, comments: 1204, shares: 1200, avatar: "https://i.pravatar.cc/100?img=12"
  },
  {
    id: 3, creator: "Luca", handle: "@lucacreates", caption: "A little reminder to enjoy the small things. 💜", tags: ["daily", "mindset", "vibe"],
    sound: "Sunset Lover · Petit Biscuit", video: "https://videos.pexels.com/video-files/856857/856857-hd_1080_1920_25fps.mp4",
    cover: "https://images.unsplash.com/photo-1519608487953-e999c86e7455?w=900&q=85", likes: 12600, comments: 204, shares: 44, avatar: "https://i.pravatar.cc/100?img=11"
  }
];

const navItems = [
  { label: "Für dich", icon: Home }, { label: "Folge ich", icon: Users },
  { label: "Entdecken", icon: Compass }, { label: "LIVE", icon: Activity },
  { label: "Nachrichten", icon: MessageCircle }, { label: "Posteingang", icon: Bell },
  { label: "Profil", icon: User }
];

const compact = (n: number) => n >= 1_000_000 ? (n / 1_000_000).toFixed(1).replace(".0", "") + "M" : n >= 1000 ? (n / 1000).toFixed(1).replace(".0", "") + "K" : String(n);

export default function App() {
  const [clips, setClips] = useState(starterClips);
  const [liked, setLiked] = useState<number[]>([]);
  const [saved, setSaved] = useState<number[]>([]);
  const [following, setFollowing] = useState<string[]>(["@milavibes"]);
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

  const visibleClips = useMemo(() => {
    let list = [...clips];
    if (feed === "Folge ich") list = list.filter(c => following.includes(c.handle));
    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter(c => (c.creator + c.handle + c.caption + c.tags.join(" ")).toLowerCase().includes(q));
    }
    return list;
  }, [clips, feed, following, search]);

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
    if (!file.type.startsWith("video/")) { notify("Bitte wähle eine Videodatei aus."); return; }
    const localUrl = URL.createObjectURL(file);
    const newClip: Clip = {
      id: Date.now(), creator: "Du", handle: "@deinprofil", caption: file.name.replace(/\.[^/.]+$/, ""),
      tags: ["new", "vibe"], sound: "Originalton · Du", video: localUrl, cover: "",
      likes: 0, comments: 0, shares: 0, avatar: "https://i.pravatar.cc/100?img=68"
    };
    setClips(old => [newClip, ...old]);
    setShowUpload(false);
    setFeed("Für dich");
    setActiveNav("Für dich");
    notify(isSupabaseConfigured ? "Video lokal hinzugefügt – Storage-Upload wird als Nächstes verbunden." : "Demo-Video hinzugefügt. Verbinde Supabase für dauerhafte Uploads.");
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

  return (
    <div className="app-shell">
      <header className="topbar">
        <button className="mobile-menu icon-button" onClick={() => setMobileMenu(!mobileMenu)} aria-label="Menü"><Menu /></button>
        <button className="brand" onClick={() => openNav("Für dich")}><span className="brand-mark"><Zap size={19} fill="currentColor" /></span><span>vibe<span className="brand-dot">.</span></span></button>
        <div className="search-wrap"><Search size={18}/><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Creator, Sounds oder Videos suchen..." /><kbd>⌘ K</kbd></div>
        <div className="top-actions">
          <button className="upload-button" onClick={() => setShowUpload(true)}><Plus size={18}/> <span>Hochladen</span></button>
          <button className="icon-button notification-button" onClick={() => notify("Du bist auf dem neuesten Stand.")} aria-label="Benachrichtigungen"><Bell/><i/></button>
          <button className="avatar-button" onClick={() => openNav("Profil")}><img src="https://i.pravatar.cc/100?img=68" alt="Profil"/></button>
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
              {starterClips.slice(0,3).map((c,i) => <button key={c.handle} className="creator-row" onClick={() => toggleFollow(c.handle)}><img src={c.avatar} alt=""/><span>{c.creator}</span>{following.includes(c.handle) && <Check size={14} className="following-check"/>}{i===1 && <span className="online-dot"/>}</button>)}
              <button className="see-more" onClick={() => notify("Weitere Creator entdecken.")}>Mehr anzeigen <ChevronDown size={14}/></button>
            </div>
            <div className="sidebar-promo"><div className="promo-icon"><Sparkles size={18}/></div><strong>Dein Moment.</strong><p>Teile deine Vibes mit der Welt.</p><button onClick={() => setShowUpload(true)}>Jetzt erstellen <Plus size={14}/></button></div>
            <div className="sidebar-footer">Über · Community · Creator · Hilfe<br/>© 2026 Vibe</div>
          </div>
        </aside>

        <main className="main-content">
          {activeNav === "Profil" ? (
            <section className="profile-view">
              <div className="profile-cover"><div className="cover-orb orb-one"/><div className="cover-orb orb-two"/></div>
              <div className="profile-head"><img className="profile-avatar" src="https://i.pravatar.cc/180?img=68" alt="Profilbild"/><div className="profile-info"><h1>Dein Profil <span className="verified"><ShieldCheck size={15}/></span></h1><p>@deinprofil</p><div className="profile-stats"><span><b>0</b> Following</span><span><b>0</b> Follower</span><span><b>{liked.length}</b> Likes</span></div></div><button className="outline-button" onClick={() => notify("Profil bearbeiten wird mit Auth aktiviert.")}>Profil bearbeiten</button></div>
              <p className="profile-bio">Deine Story beginnt hier. ✨</p>
              <div className="profile-tabs">{["Videos","Favoriten","Geliked"].map(t=><button className={profileTab===t?"selected":""} onClick={()=>setProfileTab(t)} key={t}>{t}</button>)}</div>
              <div className="empty-profile"><Video size={30}/><h3>Noch keine {profileTab.toLowerCase()}</h3><p>Wenn du etwas postest, erscheint es hier.</p><button className="primary-button" onClick={()=>setShowUpload(true)}><Plus size={17}/> Erstes Video posten</button></div>
            </section>
          ) : activeNav === "Entdecken" ? (
            <section className="discover-view"><div className="section-title"><div><span className="eyebrow">FIND YOUR VIBE</span><h1>Entdecken <span>✦</span></h1><p>Finde Videos, Creator und Trends, die zu dir passen.</p></div><div className="title-icon"><Compass/></div></div><div className="trend-chips">{["#fyp","#travel","#foodtok","#gaming","#fashion","#dailyvlog","#music","#comedy"].map(t=><button onClick={()=>setSearch(t.slice(1))}>{t}</button>)}</div><div className="discover-grid">{clips.map(c=><button className="discover-card" key={c.id} onClick={()=>{setActiveNav("Für dich");setFeed("Für dich")}}><img src={c.cover || "https://images.unsplash.com/photo-1492684223066-81342ee5ff30?w=800"} alt=""/><span><Play size={14} fill="white"/> {compact(c.likes)}</span></button>)}</div></section>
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
          <div className="right-card"><div className="card-heading"><h3><TrendingUp size={17}/> Gerade im Trend</h3><button onClick={()=>openNav("Entdecken")}>Alle</button></div>{[["#summer","2,4 Mio. Videos"],["#dayinmylife","842 Tsd. Videos"],["#gaming","628 Tsd. Videos"],["#aesthetic","410 Tsd. Videos"]].map(([tag,count],i)=><button className="trend-row" key={tag} onClick={()=>setSearch(tag.slice(1))}><span className="trend-number">0{i+1}</span><span><b>{tag}</b><small>{count}</small></span><span className="trend-up">↗</span></button>)}</div>
          <div className="right-card creator-card"><div className="card-heading"><h3><Sparkles size={17}/> Creator für dich</h3><button onClick={()=>openNav("Entdecken")}>Mehr</button></div>{starterClips.map(c=><div className="suggested-creator" key={c.id}><img src={c.avatar} alt=""/><span><b>{c.creator}</b><small>{c.handle}</small></span><button className={following.includes(c.handle)?"mini-follow is-following":"mini-follow"} onClick={()=>toggleFollow(c.handle)}>{following.includes(c.handle)?<Check size={15}/>:<Plus size={15}/>}</button></div>)}</div>
          <div className="right-footer">Über Vibe · Community-Richtlinien · Datenschutz · Impressum<br/><br/>© 2026 Vibe. Made for your moments.</div>
        </aside>
      </div>

      {showUpload && <div className="modal-backdrop" onClick={()=>setShowUpload(false)}><div className="upload-modal" onClick={e=>e.stopPropagation()}><div className="modal-heading"><div><span className="eyebrow">CREATE SOMETHING</span><h2>Dein Moment. <span>Dein Vibe.</span></h2></div><button className="icon-button" onClick={()=>setShowUpload(false)}><X/></button></div><button className="dropzone" onClick={()=>uploadRef.current?.click()}><div className="upload-symbol"><Upload size={27}/></div><strong>Video hier ablegen oder auswählen</strong><span>MP4, WebM oder MOV · Am besten Hochformat (9:16)</span><span className="choose-file"><ImagePlus size={16}/> Datei auswählen</span></button><input ref={uploadRef} type="file" accept="video/*" hidden onChange={e=>void onUpload(e.target.files?.[0])}/><p className="upload-note"><ShieldCheck size={15}/> Deine Inhalte gehören dir. Bitte lade nur Inhalte hoch, für die du die Rechte besitzt.</p></div></div>}
      {toast && <div className="toast"><Check size={17}/>{toast}</div>}
      <div className="mobile-bottom-nav">{[{label:"Home",icon:Home},{label:"Entdecken",icon:Compass},{label:"Create",icon:Plus},{label:"Inbox",icon:MessageCircle},{label:"Profil",icon:User}].map(({label,icon:Icon})=><button key={label} onClick={()=>label==="Create"?setShowUpload(true):openNav(label==="Home"?"Für dich":label==="Inbox"?"Nachrichten":label)}><Icon size={21}/><small>{label}</small></button>)}</div>
    </div>
  );
}