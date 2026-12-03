// src/layouts/DashboardLayout.jsx
import { Outlet, Link, useLocation } from 'react-router-dom';
import { useState } from 'react'; // Tambahkan useState
import { useLoading } from '../context/LoadingContext.jsx';
import { useParams } from 'react-router-dom';

import Sidebar from './partials-dashboard/Sidebar.jsx';
import NavbarDashboard from './partials-dashboard/NavbarDashboard';

import { Toaster } from 'react-hot-toast';

import '../assets/css/dashboard.css';
import 'bootstrap/dist/css/bootstrap.min.css';
import 'bootstrap/dist/js/bootstrap.bundle.min.js';

const OrgLmsLayout = () => {
	var { eventId } = useParams();
	const location = useLocation();
	var pathname = location.pathname;

	const { isPageLoading, setIsPageLoading } = useLoading();
	const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);

	// 1. Definisikan kondisi (Sama dengan di NavbarDashboard)
	const isAdmin = pathname.startsWith('/admin');
	const isInsideEvent = /^\/organizer\/[^/]+\/event-dashboard/.test(pathname);
	const isOrganizer = pathname.startsWith('/organizer') && !isInsideEvent;
	const isModuleEditor =
		pathname.startsWith('/organizer/modules/') ||
		/\/organizer\/learning-path\/[^/]+\/modules\//.test(pathname);

	// 2. Tentukan sidebarType secara aman
	let sidebarType = null; // Default null jika di luar area dashboard

	if (isAdmin) {
		sidebarType = 'admin';
	} else if (isInsideEvent) {
		sidebarType = 'event_detail';
	} else if (isOrganizer) {
		sidebarType = 'organizer';
	}
	// Kondisi kapan sidebar benar-benar dirender
	const showSidebar = pathname !== '/' && !pathname.includes('buat-acara') && !isModuleEditor;

	return (
		<div
			className="d-flex flex-column"
			style={{
				height: '100vh',
				overflow: 'hidden',
				backgroundColor: 'var(--color-bg, #f7f8fa)',
			}}
		>
			{/* Kirim state dan toggle ke NavbarDashboard */}
			<NavbarDashboard
				eventId={eventId}
				toggleSidebar={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
				showToggleBtn={showSidebar}
			/>

			<div
				className="d-flex flex-row"
				style={{
					overflow: 'hidden',
					height: '100vh',
					backgroundColor: 'var(--color-bg)',
				}}
			>
				{showSidebar && (
					<Sidebar
						type={sidebarType}
						isSidebarCollapsed={isSidebarCollapsed}
						setIsSidebarCollapsed={setIsSidebarCollapsed} // ✅ Tambahkan baris ini
					/>
				)}

				{/* GLOBAL LOADING BAR HAS BEEN MOVED TO LoadingContext */}

				<main
					className="" // <-- Padding dinamis: HP (16px), Tablet (24px), Desktop (48px)
					style={{
						// backgroundColor: 'white',
						flex: 1,
						overflowY: 'auto',
						position: 'relative',
						minHeight: '0',
					}}
				>
					{isPageLoading && (
						<>
							<div
								style={{
									position: 'absolute',
									top: 0,
									left: 0,
									right: 0,
									height: '3px',
									background: 'var(--color-primary, #00699e)',
									zIndex: 10000,
									animation: 'loading-bar 2s infinite ease-in-out',
								}}
							/>
							<div
								style={{
									position: 'absolute',
									top: 0,
									left: 0,
									right: 0,
									bottom: 0,
									zIndex: 9999,
									display: 'flex',
									justifyContent: 'center',
									alignItems: 'center',
									backdropFilter: 'blur(2px)',
									backgroundColor: 'rgba(247, 248, 249, 0.7)',
								}}
							>
								<div className="spinner-border text-primary" role="status">
									<span className="visually-hidden">Loading...</span>
								</div>
							</div>
						</>
					)}

					<Toaster
						position="top-right"
						toastOptions={{
							duration: 3000, // <--- Tambahkan ini (3000ms = 3 detik)
						}}
						containerStyle={{ top: 100, right: 40, zIndex: 99999 }}
					/>

					<Outlet
						context={{
							sidebarType,
							setIsPageLoading,
							isPageLoading,
						}}
					/>
				</main>
			</div>
		</div>
	);
};

export default OrgLmsLayout;
