const { useState, useEffect } = React;
const { HashRouter: BrowserRouter, Routes, Route, Link, useNavigate, useLocation, Navigate } = ReactRouterDOM;

// --- UTILS ---
const formatPoints = (points) => new Intl.NumberFormat().format(points);

// --- COMPONENTS ---
const Navbar = ({ user, onLogout }) => {
  const location = useLocation();
  const isActive = (path) => location.pathname === path ? 'text-emerald-400 border-b-2 border-emerald-400' : 'text-zinc-400 hover:text-zinc-100';

  return (
    <nav className="glass-panel sticky top-0 z-50 px-6 py-4 flex justify-between items-center mb-8">
      <div className="flex items-center gap-2">
        <span className="text-2xl">🌱</span>
        <h1 className="text-xl font-display font-bold tracking-tight text-glow">EcoPulse</h1>
      </div>
      {user && (
        <div className="flex items-center gap-6">
          <div className="hidden md:flex gap-6">
            <Link to="/" className={`pb-1 transition-colors ${isActive('/')}`}>Dashboard</Link>
            <Link to="/leaderboard" className={`pb-1 transition-colors ${isActive('/leaderboard')}`}>Leaderboard</Link>
            <Link to="/rewards" className={`pb-1 transition-colors ${isActive('/rewards')}`}>Rewards</Link>
          </div>
          <div className="flex items-center gap-4 border-l border-zinc-700 pl-6">
            <div className="flex flex-col items-end">
              <span className="text-sm font-medium">{user.name}</span>
              <span className="text-xs text-emerald-400 font-bold">{formatPoints(user.points)} pts</span>
            </div>
            <button onClick={onLogout} className="text-sm text-zinc-500 hover:text-red-400 transition-colors">Logout</button>
          </div>
        </div>
      )}
    </nav>
  );
};

// --- PAGES ---

const AuthPage = () => {
  const navigate = useNavigate();
  const [email, setEmail] = useState('eco@warrior.com');
  const [password, setPassword] = useState('password');
  const [error, setError] = useState('');

  const handleLogin = async (e) => {
    e.preventDefault();
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) setError(error.message);
    else navigate('/');
  };

  return (
    <div className="min-h-[80vh] flex items-center justify-center animate-fade-in">
      <div className="glass-panel p-8 rounded-2xl w-full max-w-md">
        <div className="text-center mb-8">
          <span className="text-4xl mb-4 block">🌍</span>
          <h2 className="text-3xl font-display font-bold mb-2">Welcome Back</h2>
          <p className="text-zinc-400 text-sm">Sign in to track your environmental impact.</p>
        </div>
        
        {error && <div className="bg-red-500/10 border border-red-500/50 text-red-400 p-3 rounded mb-4 text-sm">{error}</div>}
        
        <form onSubmit={handleLogin} className="flex flex-col gap-4">
          <div>
            <label className="block text-xs uppercase tracking-wider text-zinc-500 mb-1 font-medium">Email</label>
            <input 
              type="email" 
              value={email}
              onChange={e => setEmail(e.target.value)}
              className="w-full bg-zinc-900 border border-zinc-800 rounded-lg p-3 text-white focus:outline-none focus:border-emerald-500 transition-colors"
            />
          </div>
          <div>
            <label className="block text-xs uppercase tracking-wider text-zinc-500 mb-1 font-medium">Password</label>
            <input 
              type="password" 
              value={password}
              onChange={e => setPassword(e.target.value)}
              className="w-full bg-zinc-900 border border-zinc-800 rounded-lg p-3 text-white focus:outline-none focus:border-emerald-500 transition-colors"
            />
          </div>
          <button type="submit" className="mt-4 w-full bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-bold py-3 rounded-lg transition-colors">
            Init Sequence
          </button>
        </form>
      </div>
    </div>
  );
};

const DashboardPage = ({ user, setUser }) => {
  const [activities, setActivities] = useState([]);
  const [isVerifying, setIsVerifying] = useState(false);
  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [aiStatus, setAiStatus] = useState([]);

  useEffect(() => {
    const fetchActivities = async () => {
      const { data } = await supabase.from('activities').select('*').eq('userId', user.id).order('date', { ascending: false });
      setActivities(data || []);
    };
    fetchActivities();
  }, [user]);

  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      setSelectedFile(file);
      setPreviewUrl(URL.createObjectURL(file));
      setAiStatus([]);
    }
  };

  const verifyAction = async () => {
    if (!selectedFile) return;
    setIsVerifying(true);
    setAiStatus(['Initialize AI Matrix...', 'Scanning pixel composition...']);
    
    setTimeout(async () => {
      setAiStatus(prev => [...prev, 'Extracting EXIF/Hardware signatures...']);
      
      const handlePenalty = async (reason) => {
        setAiStatus(prev => [...prev, reason, '❌ CONCLUSION: Flagged as Synthetic/Invalid. Penalty: -50 pts.']);
        const newActivity = { userId: user.id, type: 'Fake Upload Penalty', points: -50 };
        await supabase.from('activities').insert(newActivity);
        const updatedUser = { ...user, points: Math.max(0, user.points - 50) };
        await supabase.from('users').eq('id', user.id).update({ points: updatedUser.points });
        const session = JSON.parse(localStorage.getItem('eco_pulse_session') || '{}');
        if (session && session.user) {
          session.user.points = updatedUser.points;
          localStorage.setItem('eco_pulse_session', JSON.stringify(session));
        }
        setUser(updatedUser);
        setActivities(prev => [Object.assign(newActivity, { id: 'temp_pen', date: new Date().toISOString() }), ...prev]);
        setTimeout(() => { setIsVerifying(false); setSelectedFile(null); setPreviewUrl(null); }, 3000);
      };

      try {
        const exifData = await window.exifr.parse(selectedFile);
        setTimeout(async () => {
          if (!exifData || (!exifData.Make && !exifData.Model)) {
             await handlePenalty('❌ ALERT: No hardware signature detected.');
          } else {
             setAiStatus(prev => [...prev, `✅ Signature verified: ${exifData.Make || 'Unknown'} ${exifData.Model || 'Device'}`, '✅ CONCLUSION: Image Authenticated. Awarding points.']);
             const newActivity = { userId: user.id, type: 'Verified Submission', points: 150 };
             await supabase.from('activities').insert(newActivity);
             const updatedUser = { ...user, points: user.points + 150 };
             await supabase.from('users').eq('id', user.id).update({ points: updatedUser.points });
             const session = JSON.parse(localStorage.getItem('eco_pulse_session') || '{}');
             if (session && session.user) {
               session.user.points = updatedUser.points;
               localStorage.setItem('eco_pulse_session', JSON.stringify(session));
             }
             setUser(updatedUser);
             setActivities(prev => [Object.assign(newActivity, { id: 'temp', date: new Date().toISOString() }), ...prev]);
             setTimeout(() => { setIsVerifying(false); setSelectedFile(null); setPreviewUrl(null); }, 3000);
          }
        }, 1500);
      } catch (e) {
        setTimeout(async () => {
          await handlePenalty('❌ ERROR: Corrupt/Invalid metadata structure.');
        }, 1500);
      }
    }, 1000);
  };

  return (
    <div className="animate-fade-in max-w-4xl mx-auto space-y-8 pb-12">
      
      <section className="glass-panel p-8 rounded-2xl flex flex-col md:flex-row items-center justify-between gap-8">
        <div>
          <h2 className="text-4xl font-display font-bold mb-2">Impact Overview</h2>
          <p className="text-zinc-400">You are in the top <span className="text-emerald-400 font-bold">12%</span> of local contributors this week.</p>
        </div>
        <div className="bg-zinc-900/50 p-6 rounded-xl border border-zinc-800/50 text-center min-w-[200px]">
          <div className="text-zinc-500 text-xs tracking-wider uppercase mb-1">Total Score</div>
          <div className="text-5xl font-bold font-display text-glow">{formatPoints(user.points)}</div>
        </div>
      </section>

      <section className="grid grid-cols-1 md:grid-cols-2 gap-8 delay-100">
        <div className="glass-panel p-6 rounded-2xl flex flex-col relative overflow-hidden">
          {isVerifying && <div className="animate-scan-laser w-full h-full absolute inset-0 pointer-events-none"></div>}
          <h3 className="text-xl font-bold mb-4 font-display flex items-center gap-2 border-b border-zinc-800 pb-4 relative z-20">
            📸 Verify Action
          </h3>
          <p className="text-zinc-400 text-sm mb-4 relative z-20">
            Upload an action photo. Our AI will verify EXIF metadata to ensure authenticity.
          </p>

          <div className="flex-grow flex flex-col gap-4 mb-6 relative z-20">
             {!previewUrl ? (
               <label className="border-2 border-dashed border-zinc-700 hover:border-emerald-500 hover:bg-zinc-900/50 transition-all rounded-xl h-40 flex flex-col items-center justify-center cursor-pointer">
                 <span className="text-3xl mb-2">📁</span>
                 <span className="text-sm font-medium text-zinc-300">Select Image/Video</span>
                 <input type="file" accept="image/*,video/*" className="hidden" onChange={handleFileChange} />
               </label>
             ) : (
               <div className="relative h-40 rounded-xl overflow-hidden border border-zinc-700 bg-black flex items-center justify-center">
                 <img src={previewUrl} className="max-h-full max-w-full object-contain" alt="Preview" />
                 {aiStatus.length > 0 && (
                   <div className="absolute inset-0 bg-black/80 p-3 overflow-y-auto font-mono text-xs text-emerald-400 flex flex-col justify-end">
                     {aiStatus.map((status, i) => (
                       <div key={i} className="animate-glitch mb-1">{'> '}{status}</div>
                     ))}
                   </div>
                 )}
                 {!isVerifying && aiStatus.length === 0 && (
                   <button onClick={() => {setSelectedFile(null); setPreviewUrl(null);}} className="absolute top-2 right-2 bg-black/60 p-1 rounded hover:bg-red-500/80 transition text-white leading-none pb-1">✖</button>
                 )}
               </div>
             )}
          </div>

          <button 
            onClick={verifyAction}
            disabled={isVerifying || !selectedFile}
            className={`w-full py-4 rounded-xl font-bold flex items-center justify-center gap-2 transition-all relative z-20 ${isVerifying || !selectedFile ? 'bg-zinc-800 text-zinc-500 cursor-not-allowed' : 'bg-emerald-500 hover:bg-emerald-400 text-zinc-950'}`}
          >
            {isVerifying ? 'AI Analyzing...' : 'Initialize Verification'}
          </button>
        </div>

        <div className="glass-panel p-6 rounded-2xl flex flex-col h-[350px]">
          <h3 className="text-xl font-bold mb-4 font-display border-b border-zinc-800 pb-4">Recent Activity</h3>
          <div className="flex-grow overflow-y-auto pr-2 space-y-3">
            {activities.length === 0 ? (
              <p className="text-zinc-500 text-center mt-10 text-sm">No activity found yet.</p>
            ) : (
              activities.map((act) => (
                <div key={act.id} className="bg-zinc-900/50 p-3 rounded-lg flex justify-between items-center border border-zinc-800/30">
                  <div>
                    <div className="font-medium text-sm">{act.type}</div>
                    <div className="text-xs text-zinc-500">{new Date(act.date).toLocaleDateString()}</div>
                  </div>
                  <div className="text-emerald-400 font-bold text-sm">+{act.points} pts</div>
                </div>
              ))
            )}
          </div>
        </div>
      </section>
    </div>
  );
};

const LeaderboardPage = () => {
  const [leaders, setLeaders] = useState([]);

  useEffect(() => {
    const fetchLeaders = async () => {
      const { data } = await supabase.from('leaderboard').select('*').order('points', { ascending: false });
      setLeaders(data || []);
    };
    fetchLeaders();
  }, []);

  return (
    <div className="animate-fade-in max-w-3xl mx-auto pb-12">
      <div className="text-center mb-10">
        <h2 className="text-4xl font-display font-bold mb-4">Weekly Leaderboard</h2>
        <p className="text-zinc-400">See how you measure up against other eco-warriors.</p>
      </div>

      <div className="glass-panel rounded-2xl overflow-hidden">
        {leaders.map((leader, index) => (
          <div key={leader.id} className={`p-4 flex items-center gap-4 border-b border-zinc-800/50 ${index === 0 ? 'bg-emerald-900/20' : 'hover:bg-zinc-800/30'} transition-colors`}>
            <div className={`w-8 font-display font-bold text-center ${index === 0 ? 'text-yellow-400' : index === 1 ? 'text-zinc-300' : index === 2 ? 'text-amber-600' : 'text-zinc-600'}`}>
              #{index + 1}
            </div>
            <div className="w-12 h-12 rounded-full bg-zinc-800 flex items-center justify-center text-2xl border border-zinc-700">
              {leader.avatar}
            </div>
            <div className="flex-grow">
              <div className="font-medium">{leader.name}</div>
            </div>
            <div className="font-bold font-display text-emerald-400 tracking-wider">
              {formatPoints(leader.points)}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

const RewardsPage = ({ user, setUser }) => {
  const [rewards, setRewards] = useState([]);
  const [unlockingId, setUnlockingId] = useState(null);

  useEffect(() => {
    const fetchRewards = async () => {
      const { data } = await supabase.from('rewards').select('*');
      setRewards(data || []);
    };
    fetchRewards();
  }, []);

  const handleUnlock = async (reward) => {
    if (user.points < reward.cost || reward.unlockedBy.includes(user.id)) return;
    
    const updatedUser = { ...user, points: user.points - reward.cost };
    await supabase.from('users').eq('id', user.id).update({ points: updatedUser.points });
    
    const session = JSON.parse(localStorage.getItem('eco_pulse_session') || '{}');
    if (session && session.user) {
      session.user.points = updatedUser.points;
      localStorage.setItem('eco_pulse_session', JSON.stringify(session));
    }
    
    setUser(updatedUser);
    
    const updatedUnlockedBy = [...reward.unlockedBy, user.id];
    await supabase.from('rewards').eq('id', reward.id).update({ unlockedBy: updatedUnlockedBy });
    
    setRewards(rewards.map(r => r.id === reward.id ? { ...r, unlockedBy: updatedUnlockedBy } : r));
    setUnlockingId(reward.id);
    setTimeout(() => setUnlockingId(null), 600);
  };

  return (
    <div className="animate-fade-in max-w-5xl mx-auto pb-12">
      <div className="flex justify-between items-end mb-10 border-b border-zinc-800 pb-6">
        <div>
          <h2 className="text-4xl font-display font-bold mb-2">Rewards Shop</h2>
          <p className="text-zinc-400">Exchange your hard-earned points for exclusive perks.</p>
        </div>
        <div className="text-right hidden sm:block">
          <div className="text-xs uppercase tracking-wider text-zinc-500 mb-1">Available Balance</div>
          <div className="text-2xl font-bold text-emerald-400">{formatPoints(user.points)} pts</div>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        {rewards.map(reward => {
          const isUnlocked = reward.unlockedBy.includes(user.id);
          const canAfford = user.points >= reward.cost;
          return (
            <div key={reward.id} className={`glass-panel-interactive p-6 rounded-2xl flex flex-col ${isUnlocked ? 'border-emerald-500/50 bg-emerald-900/10' : 'bg-zinc-900/40'} ${unlockingId === reward.id ? 'animate-unlock-pop' : ''}`}>
              <div className="text-4xl mb-4 text-center">{reward.icon}</div>
              <h3 className="font-bold mb-1 text-center">{reward.name}</h3>
              <div className="text-xs text-zinc-500 text-center uppercase tracking-wider mb-4">{reward.type}</div>
              <div className="mt-auto pt-4 border-t border-zinc-800">
                {isUnlocked ? (
                  <button className="w-full py-2 bg-zinc-800 text-zinc-300 rounded-lg text-sm font-medium cursor-not-allowed">
                    Equipped
                  </button>
                ) : (
                  <button onClick={() => handleUnlock(reward)} disabled={!canAfford} className={`w-full py-2 rounded-lg text-sm font-medium transition-colors ${canAfford ? 'bg-zinc-100 hover:bg-white text-zinc-900' : 'bg-zinc-900 text-zinc-600 border border-zinc-800 cursor-not-allowed'}`}>
                    {canAfford ? `Unlock - ${formatPoints(reward.cost)} pts` : `${formatPoints(reward.cost)} pts`}
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};


// --- APP ROOT ---

const App = () => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user ?? null);
      setLoading(false);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
      setLoading(false);
    });

    return () => subscription.unsubscribe();
  }, []);

  const handleLogout = async () => {
    await supabase.auth.signOut();
  };

  if (loading) {
    return <div className="min-h-screen flex items-center justify-center"><div className="text-emerald-500 animate-pulse text-2xl font-display font-bold">Initializing Systems...</div></div>;
  }

  return (
    <BrowserRouter>
      {user && <Navbar user={user} onLogout={handleLogout} />}
      <main className="container mx-auto px-4">
        <Routes>
          <Route path="/auth" element={!user ? <AuthPage /> : <Navigate to="/" replace />} />
          
          <Route path="/" element={user ? <DashboardPage user={user} setUser={setUser} /> : <Navigate to="/auth" replace />} />
          <Route path="/leaderboard" element={user ? <LeaderboardPage /> : <Navigate to="/auth" replace />} />
          <Route path="/rewards" element={user ? <RewardsPage user={user} setUser={setUser} /> : <Navigate to="/auth" replace />} />
          
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
    </BrowserRouter>
  );
};

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(<App />);
