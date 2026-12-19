import { AnimatePresence, motion } from "framer-motion";
import { BrowserRouter, Route, Routes, useLocation } from "react-router-dom";
import BloodBackground from "./components/BloodBackground";
import Footer from "./components/Footer";
import Navbar from "./components/Navbar";
import VoiceAssistantWidget from "./components/VoiceAssistantWidget";
import { AppProvider, useApp } from "./context/AppContext";
import AboutPage from "./pages/AboutPage";
import AdminPage from "./pages/AdminPage";
import AwarenessPage from "./pages/AwarenessPage";
import CampsPage from "./pages/CampsPage";
import DonateAndEligibilityPage from "./pages/DonateAndEligibilityPage";
import DonorDashboard from "./pages/DonorDashboard";
import EmergencyRequestPage from "./pages/EmergencyRequestPage";
import HomePage from "./pages/HomePage";
import HospitalDashboard from "./pages/HospitalDashboard";
import LiveDemoPage from "./pages/LiveDemoPage";
import LoginPage from "./pages/LoginPage";
import PersonDashboard from "./pages/PersonDashboard";
import RegisterPage from "./pages/RegisterPage";
import SearchPage from "./pages/SearchPage";
import ServicesPage from "./pages/ServicesPage";
import SettingsPage from "./pages/SettingsPage";
import TrackRequestPage from "./pages/TrackRequestPage";
import VirtualCityPage from "./pages/VirtualCityPage";

function AnimatedRoutes() {
  const location = useLocation();
  const { reducedMotion } = useApp();

  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={location.pathname}
        initial={reducedMotion ? false : { opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        exit={reducedMotion ? undefined : { opacity: 0, y: -6 }}
        transition={{ duration: reducedMotion ? 0 : 0.22 }}
      >
        <Routes location={location}>
          <Route path="/" element={<HomePage />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/services" element={<ServicesPage />} />
          <Route path="/awareness" element={<AwarenessPage />} />
          <Route path="/live-demo" element={<LiveDemoPage />} />
          <Route path="/city" element={<VirtualCityPage />} />
          <Route path="/search" element={<SearchPage />} />
          <Route path="/emergency" element={<EmergencyRequestPage />} />
          <Route path="/track" element={<TrackRequestPage />} />
          <Route path="/track/:requestId" element={<TrackRequestPage />} />
          <Route path="/donate" element={<DonateAndEligibilityPage />} />
          <Route path="/camps" element={<CampsPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="/dashboard/user" element={<PersonDashboard />} />
          <Route path="/dashboard/donor" element={<DonorDashboard />} />
          <Route path="/dashboard/hospital" element={<HospitalDashboard />} />
          <Route path="/dashboard/admin" element={<AdminPage />} />
          <Route path="/admin" element={<AdminPage />} />
        </Routes>
      </motion.div>
    </AnimatePresence>
  );
}

function AppShell() {
  const { reducedMotion } = useApp();

  return (
    <div className={`app-shell ${reducedMotion ? "reduced-motion" : ""}`}>
      <BloodBackground />
      <Navbar />
      <main className="main-content">
        <div className="container">
          <AnimatedRoutes />
        </div>
      </main>
      <Footer />
      <VoiceAssistantWidget />
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AppProvider>
        <AppShell />
      </AppProvider>
    </BrowserRouter>
  );
}
