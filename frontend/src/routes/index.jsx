import React, { Suspense, useEffect } from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

// Components & Layouts
import RouteProgressBar from '../components/RouteProgressBar';
import VisitorLayout from '@/layouts/MainLayout';
import AuthLayout from '@/layouts/AuthLayout';
import DashboardLayout from '@/layouts/DashboardLayout';
import MemberLayout from '@/layouts/MemberLayout';
import PublicLayout from '@/layouts/PublicLayout.jsx';

// Route Wrapper / Lists
import ProtectedRoute from './ProtectedRoute';
import visitorRoutes from './PublicRoutes';
import AdminRoutes from './AdminRoutes';
import { OrganizerRoutes } from './OrganizerRoutes';
import LmsRoutes from './LmsRoutes';

// Pages: Auth & Public
import LoginPage from '../pages/auth/LoginPage';
import RegisterPage from '../pages/auth/RegisterPage';
import ForgotPassword from '../pages/auth/ForgotPassword';
import Personalization from '../pages/auth/Personalization';
import LandingPage from '../pages/public/LandingPage';
import PublicProfile from '../pages/public/PublicProfile/index.jsx';
import NearestEventTest from '../pages/public/NearestEventTest';
import AttendVenuePage from '../pages/public/AttendVenuePage';
import LeaderboardPage from '../pages/public/LeaderboardPage/index.jsx';
import TalentDirectory from '../pages/public/TalentDirectory/index.jsx';

// Thesis New Pages
import GamificationDashboardPage from '@/pages/gamification/GamificationDashboardPage';
import TierProgressPage from '@/pages/gamification/TierProgressPage';
import BadgeCollectionPage from '@/pages/gamification/BadgeCollectionPage';
import RewardCatalogPage from '@/pages/rewards/RewardCatalogPage';
import CredentialManagementPage from '@/pages/admin/CredentialManagementPage';
import IntegrationLogsPage from '@/pages/admin/IntegrationLogsPage';
import MyPortfolioPage from '@/pages/member/MyPortfolioPage';
import SeatSelectionPage from '@/pages/event/public/SeatSelectionPage';
import RecruiterDashboardPage from '@/pages/recruiter/RecruiterDashboardPage';

// Pages: Member
import MemberDashboard from '@/pages/member/MemberDashboard';
import MyTickets from '@/pages/member/MyTickets';
import BookmarkPage from '@/pages/member/BookmarkPage';
import ProfileSettings from '@/pages/member/ProfileSettings';
import NotificationsPage from '@/pages/member/NotificationsPage';
import ApplyOrganizerPage from '@/pages/member/ApplyOrganizerPage';
import EventSpace from '@/pages/member/EventSpace';
import PostEventMaterialsPage from '@/pages/member/PostEventMaterialsPage';
import MemberCertificatePage from '@/pages/member/MemberCertificatePage';
import GlobalRewardCatalog from '@/pages/member/GlobalRewardCatalog';
import LocalRewardCatalog from '@/pages/member/LocalRewardCatalog';
import PointHistory from '@/pages/member/PointHistory';

// Pages: Event Management & Checkout
import Checkout from '../pages/event/public/Checkout/index';
import PaymentResultPage from '../pages/event/public/Checkout/PaymentResultPage';
import TicketDetail from '../pages/TicketDetail';
import SurveyPage from '../pages/event/management/EventSurveyPage/SurveyPage';
import EventPreviewPage from '@/pages/event/management/EventDashboardPage/EventPreviewPage';
import EventVenueQrPage from '@/pages/event/management/EventVenueQrPage/index';
import CertificateVerificationPage from '../pages/certificate/CertificateVerificationPage';
import CertificatePublicView from '@/pages/certificate/CertificatePublicView';
import PolygonscanExplorer from '../pages/blockchain/PolygonscanExplorer';

// Pages: Staff & Test/Misc
import StaffLogin from '../pages/staff/StaffLogin';
import SelectPost from '../pages/staff/SelectPost';
import SelectService from '../pages/staff/SelectService';
import StaffDashboard from '../pages/staff/StaffDashboard';
import StaffScanner from '../pages/staff/StaffScanner';
import StaffScanResult from '../pages/staff/StaffScanResult';
import StaffAttendees from '../pages/staff/StaffAttendees';
import KioskModePage from '../pages/organizer/KioskModePage';

import CertificateVaultPage from '../pages/test-chin/CertificateVaultPage';
import CertificateDetailPage from '../pages/test-chin/CertificateDetailPage';
import NotFound from '../pages/NotFoundPage';

const AppRoutes = () => {
	const { isAuthenticated, user, loading } = useAuth();
	const location = useLocation();

	// Membersihkan orphaned Bootstrap modal backdrop saat pindah halaman
	useEffect(() => {
		document.body.classList.remove('modal-open');
		const backdrops = document.querySelectorAll('.modal-backdrop');
		backdrops.forEach((b) => b.remove());
	}, [location.pathname]);

	if (loading) {
		return <RouteProgressBar />;
	}

	return (
		<Suspense fallback={<RouteProgressBar />}>
			<Routes>
				{/* 1. PUBLIC VISITOR PAGES (Tanpa Layout Khusus) */}
				<Route path="/nearest-event" element={<NearestEventTest />} />
				<Route path="/certificate/verify/:ticketCode" element={<CertificateVerificationPage />} />

				{/* 2. VISITOR & TESTING GROUP (Menggunakan VisitorLayout) */}
				<Route element={<VisitorLayout />}>
					<Route path="/certificate/:ticketCode" element={<CertificatePublicView />} />
					{/* Kondisi Halaman Utama ('/') berdasarkan status Auth & Role */}
					{!isAuthenticated ? (
						<Route path="/" element={<LandingPage />} />
					) : user?.role === 'recruiter' ? (
						<Route path="/" element={<Navigate to="/recruiter/candidates" replace />} />
					) : (
						<Route path="/" element={<MemberDashboard />} />
					)}

					{/* Mapping Public Routes (Kecuali Root '/') */}
					{visitorRoutes.map((route, index) => {
						if (route.path === '/') return null;
						return <Route key={index} path={route.path} element={route.element} />;
					})}

					{/* Test & Public Profile Pages */}
					<Route path="/profile/:id" element={<PublicProfile />} />
					<Route path="/leaderboard" element={<LeaderboardPage />} />
					<Route path="/talents" element={<TalentDirectory />} />
					<Route path="/blockchain/explorer" element={<PolygonscanExplorer />} />
					<Route path="/blockchain/explorer/:hash" element={<PolygonscanExplorer />} />
					<Route path="/blockchain/explorer/tx/:hash" element={<PolygonscanExplorer />} />

					<Route path="/attend-venue" element={<AttendVenuePage />} />
					<Route path="/a/:code" element={<AttendVenuePage />} />

					{/* THESIS SPECIFIC DIRECT ROUTES */}
					<Route path="/gamification" element={<GamificationDashboardPage />} />
					<Route path="/tier-progress" element={<TierProgressPage />} />
					<Route path="/badges" element={<BadgeCollectionPage />} />
					<Route path="/reward-catalog" element={<RewardCatalogPage />} />
					<Route path="/rewards" element={<RewardCatalogPage />} />
					<Route path="/certificates" element={<Navigate to="/my-portfolio" replace />} />
					<Route path="/events/:id/select-seat" element={<SeatSelectionPage />} />
					<Route path="/event/:id/select-seat" element={<SeatSelectionPage />} />
					<Route path="/select-seat" element={<SeatSelectionPage />} />
					<Route path="/admin/credential-management" element={<CredentialManagementPage />} />
					<Route path="/admin/credentials" element={<CredentialManagementPage />} />
					<Route path="/admin/integration-logs" element={<IntegrationLogsPage />} />

					{/* PROTECTED RECRUITER ROUTES (Hanya Recruiter & Admin) */}
					<Route element={<ProtectedRoute allowedRole={['recruiter', 'admin']} />}>
						<Route path="/recruiter" element={<Navigate to="/recruiter/candidates" replace />} />
						<Route path="/recruiter/dashboard" element={<RecruiterDashboardPage />} />
						<Route path="/recruiter/candidates" element={<RecruiterDashboardPage />} />
						<Route path="/recruiter/candidate/:id" element={<RecruiterDashboardPage />} />
					</Route>

					{/* PROTECTED MEMBER PAGES (Di dalam VisitorLayout/Navbar) */}
					<Route element={<ProtectedRoute />}>
						<Route path="/my-portfolio" element={<MyPortfolioPage />} />
						<Route path="/bookmarks" element={<BookmarkPage />} />
						<Route path="/settings" element={<ProfileSettings />} />
						<Route path="/checkout/:id" element={<Checkout />} />
						<Route path="/checkout/result" element={<PaymentResultPage />} />
						<Route path="/ticket/:ticketCode" element={<TicketDetail />} />
						<Route path="/event-space/:id" element={<EventSpace />} />
						<Route path="/event-space/:id/materials" element={<PostEventMaterialsPage />} />
						<Route path="/event-space/:id/survey" element={<SurveyPage />} />
						<Route path="/notifications" element={<NotificationsPage />} />
						<Route path="/event-space/:id/rewards" element={<LocalRewardCatalog />} />
						<Route path="/member/points/history" element={<PointHistory />} />
					</Route>
				</Route>

				<Route element={<ProtectedRoute />}>
					<Route element={<MemberLayout />}>
						<Route path="/my-tickets" element={<MyTickets />} />
						<Route path="/apply-organizer" element={<ApplyOrganizerPage />} />
					</Route>
				</Route>

				{/* 4. AUTH PAGES GROUP */}
				<Route element={<AuthLayout />}>
					<Route path="/login" element={<LoginPage />} />
					<Route path="/register" element={<RegisterPage />} />
					<Route path="/forgot-password" element={<ForgotPassword />} />
					<Route path="/personalization" element={<Personalization />} />
				</Route>

				{/* 5. DASHBOARD LAYOUT GROUP (Admin & Organizer) */}
				<Route element={<DashboardLayout />}>
					<Route element={<ProtectedRoute allowedRole={['admin']} />}>{AdminRoutes}</Route>
					<Route element={<ProtectedRoute allowedRole={['admin', 'organizer']} />}>{OrganizerRoutes}</Route>
				</Route>

				{/* 6. STANDALONE ORGANIZER PREVIEW (Protected but outside DashboardLayout) */}
				<Route element={<ProtectedRoute allowedRole={['admin', 'organizer']} />}>
					<Route path="/organizer/:eventId/event-dashboard/preview" element={<EventPreviewPage />} />
					<Route path="/organizer/:eventId/event-dashboard/venue-qr" element={<EventVenueQrPage />} />
				</Route>

				{/* 7. STAFF ROUTES */}
				<Route path="/staff/login" element={<StaffLogin />} />
				<Route path="/staff/select-post" element={<SelectPost />} />
				<Route path="/staff/select-service" element={<SelectService />} />
				<Route path="/staff/dashboard" element={<StaffDashboard />} />
				<Route path="/staff/scanner" element={<StaffScanner />} />
				<Route path="/staff/scan-result" element={<StaffScanResult />} />
				<Route path="/staff/attendees" element={<StaffAttendees />} />
				<Route path="/staff/kiosk" element={<KioskModePage isStaff={true} />} />

				{/* 8. Microlearning */}
				<Route path="/*" element={<LmsRoutes />} />

				{/* 9. 404 NOT FOUND */}
				<Route path="*" element={<NotFound />} />
			</Routes>
		</Suspense>
	);
};

export default AppRoutes;
