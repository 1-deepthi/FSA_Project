import React from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import Landing from "./pages/Landing";
import Login from "./pages/Login";
import Register from "./pages/Register";
import DashboardLayout from "./layouts/DashboardLayout";
import ProtectedRoute from "./components/ProtectedRoute";
import Dashboard from "./pages/Dashboard";
import AnalyzeJob from "./pages/AnalyzeJob";
import ResumeAnalysis from "./pages/ResumeAnalysis";
import SkillGaps from "./pages/SkillGaps";
import Preparation from "./pages/Preparation";
import Assessments from "./pages/Assessments";
import MockInterview from "./pages/MockInterview";
import Applications from "./pages/Applications";
import Progress from "./pages/Progress";
import Settings from "./pages/Settings";
import NotFound from "./pages/NotFound";

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />

      <Route path="/dashboard" element={<ProtectedRoute><DashboardLayout /></ProtectedRoute>}>
        <Route index element={<Navigate to="/dashboard/overview" replace />} />
        <Route path="overview" element={<Dashboard />} />
        <Route path="analyze-job" element={<AnalyzeJob />} />
        <Route path="resume" element={<ResumeAnalysis />} />
        <Route path="applications" element={<Applications />} />
        <Route path="applications/:id" element={<Applications />} />
        <Route path="skill-gaps" element={<SkillGaps />} />
        <Route path="preparation" element={<Preparation />} />
        <Route path="assessments" element={<Assessments />} />
        <Route path="assessments/:id" element={<Assessments />} />
        <Route path="mock-interview" element={<MockInterview />} />
        <Route path="progress" element={<Progress />} />
        <Route path="settings" element={<Settings />} />
      </Route>

      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
