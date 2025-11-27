import React, { useState, useEffect } from 'react';
import { 
  LayoutDashboard, 
  Users, 
  Calendar, 
  Activity, 
  DollarSign, 
  Flask, 
  TrendingUp, 
  Settings as SettingsIcon,
  LogOut,
  Wifi,
  WifiOff,
  Menu,
  X,
  Loader2
} from 'lucide-react';
import { initClient, signIn, signOut, isSignedIn, getConnectionStatus } from './lib/google';

// Import all components
import GamificationEngine from './components/gamification/GamificationEngine';
import PatientForm from './components/patients/PatientForm';
import CloudCalendar from './components/appointments/CloudCalendar';
import CloudBilling from './components/billing/CloudBilling';
import OrthoManager from './components/ortho/OrthoManager';
import LabTracker from './components/lab/LabTracker';
import RevenueDashboard from './components/reports/RevenueDashboard';

type View = 'dashboard' | 'patients' | 'schedule' | 'billing' | 'ortho' | 'lab' | 'reports' | 'settings';

function App() {
  // Authentication state
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [clinicId, setClinicId] = useState('');
  const [isConnecting, setIsConnecting] = useState(false);
  const [connectionError, setConnectionError] = useState<string | null>(null);
  const [connectionStatus, setConnectionStatus] = useState('');

  // Navigation state
  const [view, setView] = useState<View>('dashboard');
  const [showMobileMenu, setShowMobileMenu] = useState(false);

  // Patient form state
  const [showPatientForm, setShowPatientForm] = useState(false);

  // Check connection status periodically
  useEffect(() => {
    const checkStatus = async () => {
      const status = await getConnectionStatus();
      setConnectionStatus(status);
    };

    if (isAuthenticated) {
      checkStatus();
      const interval = setInterval(checkStatus, 30000); // Check every 30 seconds
      return () => clearInterval(interval);
    }
  }, [isAuthenticated]);

  // Handle login
  const handleLogin = async () => {
    if (!clinicId.trim()) {
      setConnectionError('Please enter your Clinic ID (Google Sheet ID)');
      return;
    }

    setIsConnecting(true);
    setConnectionError(null);

    try {
      // Initialize Google Sheets API
      await initClient(clinicId);
      
      // Sign in to Google
      await signIn();

      // Check if signed in
      if (isSignedIn()) {
        setIsAuthenticated(true);
        // Store clinic ID for future sessions
        localStorage.setItem('clinicId', clinicId);
      } else {
        throw new Error('Sign-in was not completed');
      }

    } catch (error: any) {
      console.error('Login failed:', error);
      
      // Handle specific error messages
      if (error.message.includes('Access Denied')) {
        setConnectionError(error.message);
      } else if (error.message.includes('OFFLINE') || error.message.includes('internet')) {
        setConnectionError('⚠️ No internet connection. Please check your connection and try again.');
      } else {
        setConnectionError(error.message || 'Login failed. Please check your Clinic ID and try again.');
      }
    } finally {
      setIsConnecting(false);
    }
  };

  // Handle logout
  const handleLogout = async () => {
    if (confirm('Are you sure you want to logout?')) {
      try {
        await signOut();
        setIsAuthenticated(false);
        setClinicId('');
        setView('dashboard');
        localStorage.removeItem('clinicId');
      } catch (error) {
        console.error('Logout failed:', error);
      }
    }
  };

  // Try auto-login on mount
  useEffect(() => {
    const savedClinicId = localStorage.getItem('clinicId');
    if (savedClinicId) {
      setClinicId(savedClinicId);
    }
  }, []);

  // Login Screen
  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-brand-50 to-orange-100 flex flex-col items-center justify-center p-4">
        <div className="bg-white p-8 rounded-2xl shadow-2xl max-w-md w-full border-t-4 border-brand-500">
          {/* Logo/Icon */}
          <div className="text-center mb-8">
            <div className="bg-brand-100 w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-4 shadow-lg">
              <span className="text-4xl">🦷</span>
            </div>
            <h1 className="text-3xl font-bold text-gray-900 mb-2">Abdullah Dental Cloud</h1>
            <p className="text-gray-600 text-sm">Zero-Cost Cloud SaaS for Dental Clinics</p>
            <div className="mt-3 inline-block px-4 py-1 bg-green-100 text-green-700 rounded-full text-xs font-semibold">
              ☁️ Powered by Google Sheets
            </div>
          </div>

          {/* Login Form */}
          <div className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-gray-700 uppercase mb-2">
                Clinic ID (Google Sheet ID)
              </label>
              <input
                type="text"
                value={clinicId}
                onChange={(e) => setClinicId(e.target.value)}
                onKeyPress={(e) => e.key === 'Enter' && handleLogin()}
                placeholder="Paste your Sheet ID here..."
                className="w-full p-4 border-2 border-gray-300 rounded-lg focus:border-brand-500 focus:ring-2 focus:ring-brand-200 outline-none font-mono text-sm transition"
                disabled={isConnecting}
              />
              <p className="text-xs text-gray-500 mt-2">
                📋 Example: 1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms
              </p>
            </div>

            {/* Error Message */}
            {connectionError && (
              <div className="bg-red-50 border-2 border-red-300 rounded-lg p-3 text-sm text-red-700">
                <p className="font-bold mb-1">⚠️ Connection Error</p>
                <p>{connectionError}</p>
              </div>
            )}

            {/* Login Button */}
            <button
              onClick={handleLogin}
              disabled={!clinicId.trim() || isConnecting}
              className="w-full py-4 bg-gray-900 text-white font-bold rounded-lg hover:bg-gray-800 transition disabled:bg-gray-300 disabled:cursor-not-allowed flex items-center justify-center gap-2 shadow-lg hover:shadow-xl"
            >
              {isConnecting ? (
                <>
                  <Loader2 size={20} className="animate-spin" />
                  Connecting to Cloud...
                </>
              ) : (
                '🔐 Sign in with Google'
              )}
            </button>

            {/* Info */}
            <div className="text-center pt-4 border-t border-gray-200">
              <p className="text-xs text-gray-500 mb-2">
                Secured by Google OAuth • Email Whitelist Active
              </p>
              <p className="text-xs text-gray-400">
                Only authorized emails can access
              </p>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="mt-8 text-center text-xs text-gray-600 max-w-md">
          <p className="mb-2">© 2025 Abdullah Dental Cloud</p>
          <p>Made with ❤️ in Peshawar, Pakistan 🇵🇰</p>
          <p className="mt-2">Dr. Ahmed Abdullah Khan (BDS, MPH) • PMC: 7071-D</p>
        </div>
      </div>
    );
  }

  // Main Application
  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      {/* Top Header */}
      <header className="bg-white border-b border-gray-200 px-4 py-3 sticky top-0 z-40 shadow-sm">
        <div className="flex justify-between items-center">
          <div className="flex items-center gap-3">
            {/* Mobile Menu Toggle */}
            <button
              onClick={() => setShowMobileMenu(!showMobileMenu)}
              className="lg:hidden text-gray-600 hover:text-brand-500 p-2 rounded-lg hover:bg-gray-100 transition"
            >
              {showMobileMenu ? <X size={24} /> : <Menu size={24} />}
            </button>

            {/* Clinic Info */}
            <div>
              <h2 className="font-bold text-gray-800 text-lg flex items-center gap-2">
                🦷 Abdullah Dental Care
              </h2>
              <p className="text-xs text-gray-500 hidden sm:block">Dr. Ahmed Abdullah Khan • BDS, MPH</p>
            </div>
          </div>
          
          {/* Connection Status & Logout */}
          <div className="flex items-center gap-3">
            {/* Connection Status */}
            <div className="hidden md:flex items-center gap-2 text-xs">
              {connectionStatus.includes('🟢') ? (
                <Wifi className="text-green-500" size={16} />
              ) : (
                <WifiOff className="text-red-500" size={16} />
              )}
              <span className="text-gray-600">{connectionStatus.split(' ')[0]}</span>
            </div>
            
            {/* Logout Button */}
            <button
              onClick={handleLogout}
              className="flex items-center gap-2 px-3 py-2 text-gray-600 hover:text-red-600 hover:bg-red-50 rounded-lg transition text-sm font-medium"
              title="Logout"
            >
              <LogOut size={18} />
              <span className="hidden sm:inline">Logout</span>
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Menu Overlay */}
      {showMobileMenu && (
        <div className="lg:hidden fixed inset-0 bg-black/50 z-30" onClick={() => setShowMobileMenu(false)} />
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex overflow-hidden">
        {/* Sidebar Navigation (Desktop) + Mobile Drawer */}
        <nav className={`
          fixed lg:static inset-y-0 left-0 z-30
          w-64 bg-white border-r border-gray-200 shadow-xl lg:shadow-none
          transform transition-transform duration-300 ease-in-out
          ${showMobileMenu ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}
        `}>
          <div className="p-4 space-y-2 overflow-y-auto h-full">
            <NavItem
              icon={<LayoutDashboard size={20} />}
              label="Dashboard"
              active={view === 'dashboard'}
              onClick={() => {
                setView('dashboard');
                setShowMobileMenu(false);
              }}
            />
            <NavItem
              icon={<Users size={20} />}
              label="Patients"
              active={view === 'patients'}
              onClick={() => {
                setView('patients');
                setShowMobileMenu(false);
              }}
            />
            <NavItem
              icon={<Calendar size={20} />}
              label="Schedule"
              active={view === 'schedule'}
              onClick={() => {
                setView('schedule');
                setShowMobileMenu(false);
              }}
            />
            <NavItem
              icon={<DollarSign size={20} />}
              label="Billing"
              active={view === 'billing'}
              onClick={() => {
                setView('billing');
                setShowMobileMenu(false);
              }}
            />
            <NavItem
              icon={<Activity size={20} />}
              label="Orthodontics"
              active={view === 'ortho'}
              onClick={() => {
                setView('ortho');
                setShowMobileMenu(false);
              }}
            />
            <NavItem
              icon={<Flask size={20} />}
              label="Lab Work"
              active={view === 'lab'}
              onClick={() => {
                setView('lab');
                setShowMobileMenu(false);
              }}
            />
            <NavItem
              icon={<TrendingUp size={20} />}
              label="Reports"
              active={view === 'reports'}
              onClick={() => {
                setView('reports');
                setShowMobileMenu(false);
              }}
            />
            <NavItem
              icon={<SettingsIcon size={20} />}
              label="Settings"
              active={view === 'settings'}
              onClick={() => {
                setView('settings');
                setShowMobileMenu(false);
              }}
            />
          </div>
        </nav>

        {/* Main Content */}
        <main className="flex-1 overflow-y-auto p-4 lg:p-6">
          {/* Dashboard View */}
          {view === 'dashboard' && (
            <div className="max-w-7xl mx-auto space-y-6">
              {/* Gamification Header */}
              <GamificationEngine />

              {/* Quick Stats */}
              <div className="bg-white rounded-lg shadow-md p-6">
                <h3 className="text-xl font-bold text-gray-800 mb-4">Quick Access</h3>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <QuickLinkCard
                    icon="👥"
                    title="Patients"
                    description="Manage records"
                    onClick={() => setView('patients')}
                  />
                  <QuickLinkCard
                    icon="📅"
                    title="Schedule"
                    description="Book appointments"
                    onClick={() => setView('schedule')}
                  />
                  <QuickLinkCard
                    icon="💰"
                    title="Billing"
                    description="Generate bills"
                    onClick={() => setView('billing')}
                  />
                  <QuickLinkCard
                    icon="📊"
                    title="Reports"
                    description="View analytics"
                    onClick={() => setView('reports')}
                  />
                </div>
              </div>

              {/* Today's Summary from Revenue Dashboard */}
              <div className="bg-white rounded-lg shadow-md p-6">
                <h3 className="text-xl font-bold text-gray-800 mb-4">Today's Overview</h3>
                <div className="text-center py-8 text-gray-500">
                  <p className="text-sm">Go to Reports for detailed revenue analytics</p>
                </div>
              </div>
            </div>
          )}

          {/* Patients View */}
          {view === 'patients' && (
            <div>
              {showPatientForm ? (
                <PatientForm
                  onSave={() => {
                    setShowPatientForm(false);
                    // Optionally reload patient list
                  }}
                  onCancel={() => setShowPatientForm(false)}
                />
              ) : (
                <div className="max-w-7xl mx-auto">
                  <div className="bg-white rounded-lg shadow-md p-6 mb-6">
                    <div className="flex justify-between items-center">
                      <div>
                        <h2 className="text-2xl font-bold text-gray-800">Patient Registry</h2>
                        <p className="text-sm text-gray-500 mt-1">Manage patient records</p>
                      </div>
                      <button
                        onClick={() => setShowPatientForm(true)}
                        className="px-6 py-3 bg-brand-600 text-white rounded-lg font-semibold hover:bg-brand-700 transition shadow-lg"
                      >
                        + Add Patient
                      </button>
                    </div>
                  </div>
                  <div className="bg-white rounded-lg shadow-md p-6">
                    <p className="text-center text-gray-500">Patient list component would go here</p>
                    <p className="text-center text-sm text-gray-400 mt-2">
                      Integrate PatientList component to display all patients
                    </p>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Schedule View */}
          {view === 'schedule' && <CloudCalendar />}

          {/* Billing View */}
          {view === 'billing' && <CloudBilling />}

          {/* Orthodontics View */}
          {view === 'ortho' && <OrthoManager />}

          {/* Lab Work View */}
          {view === 'lab' && <LabTracker />}

          {/* Reports View */}
          {view === 'reports' && <RevenueDashboard />}

          {/* Settings View */}
          {view === 'settings' && (
            <div className="max-w-4xl mx-auto">
              <div className="bg-white rounded-lg shadow-md p-6">
                <h2 className="text-2xl font-bold text-gray-800 mb-6">Settings</h2>
                
                <div className="space-y-6">
                  {/* Clinic Info */}
                  <div>
                    <h3 className="text-lg font-bold text-gray-800 mb-3">Clinic Information</h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm font-semibold text-gray-700 mb-2">Clinic Name</label>
                        <input
                          type="text"
                          value="Abdullah Dental Care"
                          className="w-full p-3 border-2 border-gray-300 rounded-lg bg-gray-50"
                          disabled
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-semibold text-gray-700 mb-2">Doctor Name</label>
                        <input
                          type="text"
                          value="Dr. Ahmed Abdullah Khan"
                          className="w-full p-3 border-2 border-gray-300 rounded-lg bg-gray-50"
                          disabled
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-semibold text-gray-700 mb-2">PMC Registration</label>
                        <input
                          type="text"
                          value="7071-D"
                          className="w-full p-3 border-2 border-gray-300 rounded-lg bg-gray-50"
                          disabled
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-semibold text-gray-700 mb-2">Phone</label>
                        <input
                          type="text"
                          value="0334-5822-622"
                          className="w-full p-3 border-2 border-gray-300 rounded-lg bg-gray-50"
                          disabled
                        />
                      </div>
                    </div>
                  </div>

                  {/* Financial Settings */}
                  <div className="border-t border-gray-200 pt-6">
                    <h3 className="text-lg font-bold text-gray-800 mb-3">Financial Settings</h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm font-semibold text-gray-700 mb-2">Exchange Rate (USD to PKR)</label>
                        <input
                          type="number"
                          value="290"
                          className="w-full p-3 border-2 border-gray-300 rounded-lg focus:border-brand-500 focus:ring-2 focus:ring-brand-200 outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-semibold text-gray-700 mb-2">Daily Target (PKR)</label>
                        <input
                          type="number"
                          value="50000"
                          className="w-full p-3 border-2 border-gray-300 rounded-lg focus:border-brand-500 focus:ring-2 focus:ring-brand-200 outline-none"
                        />
                      </div>
                    </div>
                  </div>

                  {/* System Info */}
                  <div className="border-t border-gray-200 pt-6">
                    <h3 className="text-lg font-bold text-gray-800 mb-3">System Information</h3>
                    <div className="bg-gray-50 rounded-lg p-4 space-y-2 text-sm">
                      <div className="flex justify-between">
                        <span className="text-gray-600">Clinic ID:</span>
                        <span className="font-mono text-gray-800">{clinicId.slice(0, 20)}...</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-600">Connection Status:</span>
                        <span className="text-green-600 font-semibold">{connectionStatus}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-600">Version:</span>
                        <span className="text-gray-800">1.0.0</span>
                      </div>
                    </div>
                  </div>

                  {/* About */}
                  <div className="border-t border-gray-200 pt-6">
                    <div className="bg-brand-50 border-2 border-brand-200 rounded-lg p-4">
                      <h4 className="font-bold text-brand-800 mb-2">📘 About Abdullah Dental Cloud</h4>
                      <p className="text-sm text-brand-700">
                        Zero-cost, cloud-native dental clinic management system powered by Google Sheets.
                        Built with ❤️ in Peshawar, Pakistan for Abdullah Dental Care.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}

// Navigation Item Component
interface NavItemProps {
  icon: React.ReactElement;
  label: string;
  active: boolean;
  onClick: () => void;
}

const NavItem: React.FC<NavItemProps> = ({ icon, label, active, onClick }) => (
  <button
    onClick={onClick}
    className={`w-full flex items-center gap-3 p-3 rounded-lg transition font-medium ${
      active
        ? 'bg-brand-500 text-white shadow-lg'
        : 'text-gray-600 hover:bg-gray-100 hover:text-brand-600'
    }`}
  >
    {React.cloneElement(icon, { size: 20 })}
    <span>{label}</span>
  </button>
);

// Quick Link Card Component
interface QuickLinkCardProps {
  icon: string;
  title: string;
  description: string;
  onClick: () => void;
}

const QuickLinkCard: React.FC<QuickLinkCardProps> = ({ icon, title, description, onClick }) => (
  <button
    onClick={onClick}
    className="bg-gray-50 hover:bg-brand-50 border-2 border-gray-200 hover:border-brand-300 rounded-lg p-4 transition text-center group"
  >
    <div className="text-3xl mb-2">{icon}</div>
    <p className="font-bold text-gray-800 group-hover:text-brand-600 text-sm">{title}</p>
    <p className="text-xs text-gray-500">{description}</p>
  </button>
);

export default App;
