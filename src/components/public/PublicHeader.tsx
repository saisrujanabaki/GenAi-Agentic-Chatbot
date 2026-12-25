
import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ChevronDown,
  Menu,
  X,
  GraduationCap,
  Briefcase,
  Trophy,
  Moon,
  Sun,
  Search,
  Bell,
  MessageSquare,
  LogIn,
  Coins,
  User,
  LogOut
} from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';
import { useAuthSession } from '../../context/AuthContext';
import { BrandLogo } from '../common/BrandLogo';
import { SkipLink } from '../common/SkipLink';

export const PublicHeader: React.FC = () => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeDropdown, setActiveDropdown] = useState<string | null>(null);
  const [userDropdownOpen, setUserDropdownOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const navigate = useNavigate();
  const { theme, toggleTheme } = useTheme();
  const { session: user } = useAuthSession();

  // Delayed dropdown closing
  const dropdownTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const cancelDropdownClose = () => {
    if (dropdownTimer.current) {
      clearTimeout(dropdownTimer.current);
      dropdownTimer.current = null;
    }
  };

  const openDropdown = (name: string) => {
    cancelDropdownClose();
    setActiveDropdown(name);
  };

  const scheduleDropdownClose = () => {
    cancelDropdownClose();

    dropdownTimer.current = setTimeout(() => {
      setActiveDropdown(null);
      dropdownTimer.current = null;
    }, 300);
  };

  const closeDropdowns = () => {
    cancelDropdownClose();
    setActiveDropdown(null);
    setUserDropdownOpen(false);
    setNotificationsOpen(false);
  };

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        closeDropdowns();
        setMobileMenuOpen(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      cancelDropdownClose();
    };
  }, []);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (searchQuery.trim()) {
      navigate(`/homejobs?search=${encodeURIComponent(searchQuery.trim())}`);
    }
  };

  const handleLogout = async () => {
    const { apiClient } = await import('../../services/apiClient');
    await apiClient.logout();
    closeDropdowns();
    navigate('/');
  };

  const dropdownClass =
    'absolute top-full left-0 mt-0 w-56 rounded-xl bg-[#1f2937] border border-gray-700 shadow-xl p-2 z-[10001] pointer-events-auto';

  const dropdownLinkClass =
    'block px-3 py-2 rounded-lg text-sm text-gray-200 hover:bg-gray-800 cursor-pointer pointer-events-auto';

  const dropdownWrapperClass = 'relative';

  return (
    <header className="fixed top-0 left-0 right-0 z-[10000] h-[65px] bg-[#111827] border-b border-[#1f2937] shadow-md">
      <SkipLink />

      <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">

        {/* Brand Logo */}
        <Link
          to="/"
          className="flex items-center gap-2.5 shrink-0"
          onClick={closeDropdowns}
        >
          <BrandLogo className="w-[118px] sm:w-[145px]" priority />
        </Link>

        {/* Search / Desktop Navigation */}
        {user ? (
          <form
            onSubmit={handleSearchSubmit}
            className="hidden md:flex flex-1 max-w-md items-center relative"
          >
            <div className="relative w-full">
              <label htmlFor="header-search-input" className="sr-only">
                Search opportunities, profiles, and leagues
              </label>

              <input
                id="header-search-input"
                type="text"
                placeholder="Search for opportunities, profiles, leagues..."
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-4 py-2 rounded-xl bg-[#1f2937]/90 border border-gray-700/80 text-xs sm:text-sm text-gray-200 placeholder-gray-500 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-all shadow-inner"
              />

              <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
            </div>
          </form>
        ) : (
          <nav
            aria-label="Main navigation"
            className="hidden lg:flex items-center gap-1 xl:gap-2"
          >

            {/* LEAGUES */}
            <div
              className={dropdownWrapperClass}
              onMouseEnter={() => openDropdown('leagues')}
              onMouseLeave={scheduleDropdownClose}
            >
              <button
                type="button"
                aria-haspopup="true"
                aria-expanded={activeDropdown === 'leagues'}
                onClick={() =>
                  setActiveDropdown(prev =>
                    prev === 'leagues' ? null : 'leagues'
                  )
                }
                className="flex items-center gap-1 px-3 py-2 text-sm font-medium text-gray-300 hover:text-white rounded-md hover:bg-gray-800/30 transition-colors"
              >
                Leagues
                <ChevronDown className="w-4 h-4 text-gray-400" />
              </button>

              {activeDropdown === 'leagues' && (
                <div
                  className={dropdownClass}
                  onMouseEnter={() => openDropdown('leagues')}
                  onMouseLeave={scheduleDropdownClose}
                >
                  <Link to="/leagues" onClick={closeDropdowns} className={dropdownLinkClass}>
                    <div className="flex items-center gap-2">
                      <Trophy className="w-4 h-4 text-purple-400" />
                      <div>
                        <div className="font-semibold">Explore Leagues</div>
                        <div className="text-xs text-gray-400">Skill quests & XP</div>
                      </div>
                    </div>
                  </Link>

                  <Link to="/arena" onClick={closeDropdowns} className={dropdownLinkClass}>
                    <div className="font-semibold">Arena (Coding)</div>
                    <div className="text-xs text-gray-400">Daily interview problems</div>
                  </Link>

                  <Link to="/hackathons" onClick={closeDropdowns} className={dropdownLinkClass}>
                    Hackathons
                  </Link>

                  <Link to="/awards" onClick={closeDropdowns} className={dropdownLinkClass}>
                    Annual Awards
                  </Link>

                  <Link to="/startupthon" onClick={closeDropdowns} className={dropdownLinkClass}>
                    Startupthon
                  </Link>
                </div>
              )}
            </div>

            {/* JOBS */}
            <div
              className={dropdownWrapperClass}
              onMouseEnter={() => openDropdown('jobs')}
              onMouseLeave={scheduleDropdownClose}
            >
              <button
                type="button"
                onClick={() =>
                  setActiveDropdown(prev =>
                    prev === 'jobs' ? null : 'jobs'
                  )
                }
                className="flex items-center gap-1 px-3 py-2 text-sm font-medium text-gray-300 hover:text-white rounded-md hover:bg-gray-800/30 transition-colors"
              >
                Jobs
                <ChevronDown className="w-4 h-4 text-gray-400" />
              </button>

              {activeDropdown === 'jobs' && (
                <div
                  className={dropdownClass}
                  onMouseEnter={() => openDropdown('jobs')}
                  onMouseLeave={scheduleDropdownClose}
                >
                  <Link to="/intern-with-uptoskills" onClick={closeDropdowns} className={dropdownLinkClass}>
                    <div className="flex items-center gap-2">
                      <Briefcase className="w-4 h-4 text-orange-400" />
                      <div>
                        <div className="font-semibold">Intern With Us</div>
                        <div className="text-xs text-gray-400">Live cohort opportunities</div>
                      </div>
                    </div>
                  </Link>

                  <Link to="/homejobs" onClick={closeDropdowns} className={dropdownLinkClass}>
                    <div className="font-semibold">Browse All Jobs</div>
                    <div className="text-xs text-gray-400">Freshers & apprentice roles</div>
                  </Link>

                  <Link to="/jobflow" onClick={closeDropdowns} className={dropdownLinkClass}>
                    <div className="font-semibold">JobFlow Process</div>
                    <div className="text-xs text-gray-400">Hiring step-by-step</div>
                  </Link>

                  <Link to="/job-fairs" onClick={closeDropdowns} className={dropdownLinkClass}>
                    Job Fairs & Drives
                  </Link>
                </div>
              )}
            </div>

            {/* COMPETE */}
            <div
              className={dropdownWrapperClass}
              onMouseEnter={() => openDropdown('compete')}
              onMouseLeave={scheduleDropdownClose}
            >
              <button
                type="button"
                onClick={() =>
                  setActiveDropdown(prev =>
                    prev === 'compete' ? null : 'compete'
                  )
                }
                className="flex items-center gap-1 px-3 py-2 text-sm font-medium text-gray-300 hover:text-white rounded-md hover:bg-gray-800/30 transition-colors"
              >
                Compete
                <ChevronDown className="w-4 h-4 text-gray-400" />
              </button>

              {activeDropdown === 'compete' && (
                <div
                  className={dropdownClass}
                  onMouseEnter={() => openDropdown('compete')}
                  onMouseLeave={scheduleDropdownClose}
                >
                  <Link to="/events" onClick={closeDropdowns} className={dropdownLinkClass}>
                    <div className="font-semibold">All Competitions</div>
                    <div className="text-xs text-gray-400">Hackathons & CTFs</div>
                  </Link>

                  <Link to="/dashboard" onClick={closeDropdowns} className={dropdownLinkClass}>
                    <div className="font-semibold">Registered Events</div>
                    <div className="text-xs text-gray-400">Track registrations</div>
                  </Link>
                </div>
              )}
            </div>

            {/* DISCOVER */}
            <div
              className={dropdownWrapperClass}
              onMouseEnter={() => openDropdown('discover')}
              onMouseLeave={scheduleDropdownClose}
            >
              <button
                type="button"
                onClick={() =>
                  setActiveDropdown(prev =>
                    prev === 'discover' ? null : 'discover'
                  )
                }
                className="flex items-center gap-1 px-3 py-2 text-sm font-medium text-gray-300 hover:text-white rounded-md hover:bg-gray-800/30 transition-colors"
              >
                Discover
                <ChevronDown className="w-4 h-4 text-gray-400" />
              </button>

              {activeDropdown === 'discover' && (
                <div
                  className={dropdownClass}
                  onMouseEnter={() => openDropdown('discover')}
                  onMouseLeave={scheduleDropdownClose}
                >
                  <Link to="/blog" onClick={closeDropdowns} className={dropdownLinkClass}>
                    <div className="font-semibold">Articles & Blogs</div>
                    <div className="text-xs text-gray-400">Industry career guides</div>
                  </Link>

                  <Link to="/ai-interview" onClick={closeDropdowns} className={dropdownLinkClass}>
                    <div className="font-semibold">AI Interview</div>
                    <div className="text-xs text-gray-400">Real-time mock interviews</div>
                  </Link>

                  <Link to="/ai-resume-builder" onClick={closeDropdowns} className={dropdownLinkClass}>
                    <div className="font-semibold">AI Resume Builder</div>
                    <div className="text-xs text-gray-400">ATS formatting tool</div>
                  </Link>
                </div>
              )}
            </div>
          </nav>
        )}

        {/* RIGHT ACTION CONTROLS */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">

          {user ? (
            <>
              {/* Coins */}
              <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-400 font-bold text-xs">
                <Coins className="w-3.5 h-3.5 text-amber-400" />
                <span>{user.coins ?? 0}</span>
              </div>

              {/* Theme */}
              <button
                type="button"
                onClick={toggleTheme}
                aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
                className="p-2 rounded-lg text-gray-300 hover:text-white hover:bg-gray-800 transition-colors"
              >
                {theme === 'dark'
                  ? <Moon className="w-4 h-4 text-blue-400" />
                  : <Sun className="w-4 h-4 text-amber-400" />}
              </button>

              {/* Notifications */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setNotificationsOpen(prev => !prev);
                    setUserDropdownOpen(false);
                  }}
                  aria-label="View notifications"
                  aria-expanded={notificationsOpen}
                  className="p-2 rounded-lg text-gray-300 hover:text-white hover:bg-gray-800 transition-colors relative"
                >
                  <Bell className="w-4 h-4" />
                  <span className="w-2 h-2 rounded-full bg-orange-500 absolute top-1.5 right-1.5" />
                </button>

                {notificationsOpen && (
                  <div className="absolute right-0 top-full mt-2 w-64 rounded-xl bg-[#1f2937] border border-gray-700 shadow-2xl p-3.5 z-[10001]">
                    <div className="text-xs font-bold text-white">Notifications</div>
                    <p className="mt-1.5 text-[11px] text-gray-400">
                      No new notifications right now.
                    </p>
                    <Link
                      to={user.role === 'intern' || user.role === 'admin' ? '/interns-os/notifications' : '/dashboard'}
                      onClick={closeDropdowns}
                      className="mt-2.5 inline-block text-[11px] font-semibold text-blue-400 hover:underline"
                    >
                      {user.role === 'intern' || user.role === 'admin'
                        ? 'Open notification center'
                        : 'Go to dashboard'}
                    </Link>
                  </div>
                )}
              </div>

              {/* Assistant */}
              <Link
                to={user.role === 'intern' ? '/interns-os/assistant' : '/assistant'}
                className="p-2 rounded-lg text-gray-300 hover:text-white hover:bg-gray-800 transition-colors"
                title={user.role === 'intern' ? 'Interns OS AI Assistant' : 'UpToSkills AI Assistant'}
                aria-label={user.role === 'intern' ? 'Open Interns OS AI Assistant' : 'Open UpToSkills AI Assistant'}
              >
                <MessageSquare className="w-4 h-4" />
              </Link>

              {/* Profile */}
              <div className="relative" onMouseLeave={() => setUserDropdownOpen(false)}>
                <button
                  type="button"
                  onClick={() => {
                    setUserDropdownOpen(prev => !prev);
                    setNotificationsOpen(false);
                  }}
                  aria-label="Open account menu"
                  aria-expanded={userDropdownOpen}
                  className="flex items-center gap-1.5 p-1 rounded-full hover:ring-2 hover:ring-blue-500 transition-all"
                >
                  {user.avatar ? (
                    <img
                      src={user.avatar}
                      alt={user.name}
                      width={32}
                      height={32}
                      loading="lazy"
                      decoding="async"
                      referrerPolicy="no-referrer"
                      className="w-8 h-8 rounded-full border border-blue-500 object-cover"
                    />
                  ) : (
                    <span className="w-8 h-8 rounded-full border border-blue-500 bg-gradient-to-br from-blue-600 to-teal-500 flex items-center justify-center text-white text-xs font-bold">
                      {user.name.charAt(0).toUpperCase()}
                    </span>
                  )}
                </button>

                {userDropdownOpen && (
                  <div className="absolute right-0 top-full mt-2 w-56 rounded-xl bg-[#1f2937] border border-gray-700 shadow-2xl p-2 z-[10001]">
                    <div className="px-3 py-2 border-b border-gray-700/80">
                      <div className="text-xs font-bold text-white truncate">{user.name}</div>
                      <div className="text-[10px] text-gray-400 truncate">{user.email}</div>
                    </div>

                    <Link to="/dashboard" onClick={closeDropdowns} className="flex items-center gap-2 px-3 py-2 rounded-lg text-gray-200 hover:bg-gray-800 hover:text-white">
                      <User className="w-3.5 h-3.5 text-blue-400" />
                      <span>My Dashboard</span>
                    </Link>

                    <Link to="/interns-os/dashboard" onClick={closeDropdowns} className="flex items-center gap-2 px-3 py-2 rounded-lg text-gray-200 hover:bg-gray-800 hover:text-white">
                      <GraduationCap className="w-3.5 h-3.5 text-orange-400" />
                      <span>Interns OS Portal</span>
                    </Link>

                    <button
                      type="button"
                      onClick={handleLogout}
                      className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-red-400 hover:bg-red-950/30 hover:text-red-300 text-left"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>Log out</span>
                    </button>
                  </div>
                )}
              </div>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => navigate('/homejobs')}
                aria-label="Search opportunities"
                className="p-2 rounded-lg text-gray-300 hover:text-white hover:bg-gray-800 transition-colors"
              >
                <Search className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={toggleTheme}
                aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
                className="p-2 rounded-lg text-gray-300 hover:text-white hover:bg-gray-800 transition-colors"
              >
                {theme === 'dark'
                  ? <Moon className="w-4 h-4 text-blue-400" />
                  : <Sun className="w-4 h-4 text-amber-400" />}
              </button>

              <Link
                to="/login"
                className="flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold shadow-md transition-colors"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>Login</span>
              </Link>
            </>
          )}

          {/* Enterprise */}
          <Link
            to="/forcorporate"
            className="hidden sm:inline-flex px-4 py-1.5 rounded-full bg-orange-600 hover:bg-orange-500 text-white text-xs font-bold shadow-md shadow-orange-600/30 transition-colors whitespace-nowrap"
          >
            For Enterprise
          </Link>

          {/* Mobile Menu Button */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen(prev => !prev)}
            aria-expanded={mobileMenuOpen}
            className="lg:hidden p-2 rounded-lg text-gray-300 hover:bg-gray-800 hover:text-white transition-colors"
            aria-label="Toggle navigation menu"
          >
            {mobileMenuOpen
              ? <X className="w-6 h-6" />
              : <Menu className="w-6 h-6" />}
          </button>
        </div>
      </div>

      {/* MOBILE DRAWER */}
      {mobileMenuOpen && (
        <div className="lg:hidden fixed inset-x-0 top-[65px] bottom-0 bg-[#111827] border-t border-gray-800 overflow-y-auto p-4 z-[10000]">
          <div className="flex flex-col gap-2 pb-8">

            <Link to="/" onClick={() => setMobileMenuOpen(false)} className="px-4 py-3 rounded-xl bg-gray-800/40 text-white font-semibold text-base">
              Home
            </Link>

            <Link to="/dashboard" onClick={() => setMobileMenuOpen(false)} className="px-4 py-3 rounded-xl bg-blue-950/40 border border-blue-800 text-blue-300 font-semibold text-base flex items-center justify-between">
              <span>User Dashboard</span>
              <span className="text-xs bg-blue-600 text-white px-2 py-0.5 rounded-full">New</span>
            </Link>

            <div className="p-3 bg-gray-900/60 rounded-xl border border-gray-800/80">
              <div className="text-xs uppercase tracking-wider text-orange-400 font-bold mb-2">Our Products</div>
              <div className="flex flex-col gap-1 pl-2">
                <Link to="/ai-interview" onClick={() => setMobileMenuOpen(false)} className="py-2 text-sm text-gray-300 hover:text-white">AI Interview</Link>
                <Link to="/ai-assessment" onClick={() => setMobileMenuOpen(false)} className="py-2 text-sm text-gray-300 hover:text-white">AI Assessment</Link>
                <Link to="/ai-resume-builder" onClick={() => setMobileMenuOpen(false)} className="py-2 text-sm text-gray-300 hover:text-white">AI Resume Builder</Link>
                <Link to="/forcollege" onClick={() => setMobileMenuOpen(false)} className="py-2 text-sm text-gray-300 hover:text-white">For Colleges</Link>
                <Link to="/forcorporate" onClick={() => setMobileMenuOpen(false)} className="py-2 text-sm text-gray-300 hover:text-white">For Corporate</Link>
              </div>
            </div>

            <div className="p-3 bg-gray-900/60 rounded-xl border border-gray-800/80">
              <div className="text-xs uppercase tracking-wider text-blue-400 font-bold mb-2">Jobs & Opportunities</div>
              <div className="flex flex-col gap-1 pl-2">
                <Link to="/intern-with-uptoskills" onClick={() => setMobileMenuOpen(false)} className="py-2 text-sm text-gray-300 hover:text-white">Intern With UptoSkills</Link>
                <Link to="/homejobs" onClick={() => setMobileMenuOpen(false)} className="py-2 text-sm text-gray-300 hover:text-white">Browse All Jobs</Link>
                <Link to="/jobflow" onClick={() => setMobileMenuOpen(false)} className="py-2 text-sm text-gray-300 hover:text-white">JobFlow Process</Link>
              </div>
            </div>

            <div className="p-3 bg-gray-900/60 rounded-xl border border-gray-800/80">
              <div className="text-xs uppercase tracking-wider text-purple-400 font-bold mb-2">Compete & Learn</div>
              <div className="flex flex-col gap-1 pl-2">
                <Link to="/leagues" onClick={() => setMobileMenuOpen(false)} className="py-2 text-sm text-gray-300 hover:text-white">Skill Leagues</Link>
                <Link to="/arena" onClick={() => setMobileMenuOpen(false)} className="py-2 text-sm text-gray-300 hover:text-white">Coding Arena</Link>
                <Link to="/hackathons" onClick={() => setMobileMenuOpen(false)} className="py-2 text-sm text-gray-300 hover:text-white">Hackathons</Link>
                <Link to="/startupthon" onClick={() => setMobileMenuOpen(false)} className="py-2 text-sm text-gray-300 hover:text-white">Startupthon</Link>
              </div>
            </div>

            <Link to="/blog" onClick={() => setMobileMenuOpen(false)} className="px-4 py-3 rounded-xl bg-gray-800/40 text-gray-200 font-semibold text-base">
              Articles & Blogs
            </Link>

            <Link to="/support" onClick={() => setMobileMenuOpen(false)} className="px-4 py-3 rounded-xl bg-gray-800/40 text-gray-200 font-semibold text-base">
              Help & Support
            </Link>

            <Link to="/interns-os/dashboard" onClick={() => setMobileMenuOpen(false)} className="px-4 py-3 rounded-xl bg-blue-950/80 border border-blue-700/60 text-blue-300 font-semibold text-base flex items-center justify-between">
              <span>Go to Interns OS</span>
              <span className="text-xs bg-blue-600 text-white px-2 py-0.5 rounded-full">Dashboard</span>
            </Link>
          </div>
        </div>
      )}
    </header>
  );
};
