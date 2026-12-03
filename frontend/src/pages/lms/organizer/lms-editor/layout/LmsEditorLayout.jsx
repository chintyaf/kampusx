import React, { useState, useEffect, useCallback } from 'react';
import { Outlet, useParams, useLocation, Link } from 'react-router-dom';
import { Menu, ChevronRight, ArrowLeft } from 'lucide-react';
import { Toaster } from 'react-hot-toast';
import LmsEditorSidebar from './LmsEditorSidebar';
import NavbarDashboard from '@/layouts/partials-dashboard/NavbarDashboard';
import api from '@/api/axios';
import { notify } from '@/utils/notify';
import { Spinner } from 'react-bootstrap';

const MOBILE_BREAKPOINT = 992;

const useIsMobile = () => {
	const [isMobile, setIsMobile] = useState(
		typeof window !== 'undefined' ? window.innerWidth < MOBILE_BREAKPOINT : false,
	);

	useEffect(() => {
		const onResize = () => setIsMobile(window.innerWidth < MOBILE_BREAKPOINT);
		window.addEventListener('resize', onResize);
		return () => window.removeEventListener('resize', onResize);
	}, []);

	return isMobile;
};

const LmsEditorLayout = () => {
	const { moduleId, learningId } = useParams();
	const location = useLocation();
	const isMobile = useIsMobile();
	const [module, setModule] = useState(null);
	const [loading, setLoading] = useState(true);
	const [sidebarOpen, setSidebarOpen] = useState(false);

	const fetchModule = useCallback(async () => {
		if (!moduleId) return;
		try {
			const res = await api.get(`/organizer/lms/modules/${moduleId}`);
			if (res.data?.success && res.data?.data) {
				setModule(res.data.data);
			}
		} catch (error) {
			console.error('Error fetching module:', error);
			notify(
				'error',
				'Gagal Memuat Module',
				error.response?.data?.message || 'Tidak dapat mengambil data module.',
			);
		} finally {
			setLoading(false);
		}
	}, [moduleId]);

	useEffect(() => {
		fetchModule();
	}, [fetchModule]);

	// Tutup drawer otomatis saat pindah halaman
	useEffect(() => {
		setSidebarOpen(false);
	}, [location.pathname]);

	// Kalau layar kembali lebar, pastikan drawer tertutup
	useEffect(() => {
		if (!isMobile) setSidebarOpen(false);
	}, [isMobile]);

	return (
		<div style={{ display: 'flex', flexDirection: 'column', height: '100vh' }}>
			<NavbarDashboard />

			<div style={{ display: 'flex', flex: 1, minHeight: 0, position: 'relative' }}>
				<LmsEditorSidebar
					moduleId={moduleId}
					learningId={learningId}
					module={module}
					refreshModule={fetchModule}
					loading={loading}
					isMobile={isMobile}
					open={sidebarOpen}
					onClose={() => setSidebarOpen(false)}
				/>

				{/* Area konten: halaman Module / Lesson / Kuis masuk lewat Outlet */}
				<main
					style={{ flex: 1, minWidth: 0, overflowY: 'auto', background: '#f7f8fa' }}
					className="p-4"
				>
					<Toaster
						position="top-right"
						toastOptions={{
							duration: 3000,
						}}
						containerStyle={{ top: 100, right: 40, zIndex: 99999 }}
					/>

					{isMobile && (
						<button
							type="button"
							onClick={() => setSidebarOpen(true)}
							aria-label="Buka menu module"
							style={{
								display: 'inline-flex',
								alignItems: 'center',
								gap: 8,
								marginBottom: 16,
								padding: '8px 14px',
								border: '1px solid #e5e9f0',
								borderRadius: 8,
								background: '#fff',
								color: '#0f1e3d',
								fontWeight: 600,
								fontSize: 14,
								cursor: 'pointer',
							}}
						>
							<Menu size={18} /> Menu Module
						</button>
					)}

					<div style={{ maxWidth: 920, margin: '0 auto', width: '100%' }}>
						<nav
							aria-label="Breadcrumb"
							style={{
								display: 'flex',
								alignItems: 'center',
								flexWrap: 'wrap',
								gap: 6,
								marginBottom: 16,
								fontSize: 13,
								color: '#6b7488',
							}}
						>
							<Link
								to={`/organizer/learning-path/${learningId}`}
								style={{
									display: 'inline-flex',
									alignItems: 'center',
									gap: 6,
									color: '#0a6a9a',
									fontWeight: 600,
									textDecoration: 'none',
								}}
							>
								<ArrowLeft size={14} />
								Kembali ke Learning Path
							</Link>
							<ChevronRight size={14} />
							<span
								style={{
									color: '#0f1e3d',
									fontWeight: 600,
									overflow: 'hidden',
									textOverflow: 'ellipsis',
									whiteSpace: 'nowrap',
									maxWidth: 420,
								}}
								title={module?.title || 'Module Editor'}
							>
								{module?.title || 'Module Editor'}
							</span>
						</nav>

						{loading && !module ? (
							<div
								className="d-flex justify-content-center align-items-center"
								style={{ minHeight: '300px' }}
							>
								<Spinner animation="border" variant="primary" />
							</div>
						) : (
							<Outlet context={{ module, refreshModule: fetchModule, loading }} />
						)}
					</div>
				</main>
			</div>
		</div>
	);
};

export default LmsEditorLayout;
