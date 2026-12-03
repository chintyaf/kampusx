import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Container, Row, Col, Spinner, Alert, Button } from 'react-bootstrap';
import { useParams, useNavigate, useLocation, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import api from '@/api/axios';
import { useAuth } from '@/context/AuthContext'; // sesuaikan: yang penting bisa tahu user sudah login atau belum
import LearningHeader from '@/pages/lms/learner/learning-path/LearningHeader';
import LearningModule from '@/pages/lms/learner/learning-path/LearningModule';
import LearningCert from '@/pages/lms/learner/learning-path/LearningCert';
import LearningBadges from '@/pages/lms/learner/learning-path/LearningBadges';
import LearningAnalytics from '@/pages/lms/learner/learning-path/LearningAnalytics';
import OrganizerCard from '@/pages/lms/learner/learning-path/OrganizerCard';

import 'bootstrap/dist/css/bootstrap.min.css';
import '@/pages/lms/lms.css';

const PAGE_STYLE = { backgroundColor: '#F8FAFC', minHeight: '100vh' };

const EMPTY_MEMBER = { progress: null, achievements: { badges: [], certificate: null } };

/** Gabungkan silabus publik dengan progress member (jika ada). */
const mergeModules = (publicModules = [], progress) => {
	const moduleProgress = new Map((progress?.modules ?? []).map((m) => [m.id, m]));
	const lessonProgress = new Map(
		(progress?.modules ?? []).flatMap((m) => m.lessons.map((l) => [l.id, l])),
	);

	return publicModules.map((module) => {
		const mp = moduleProgress.get(module.id);

		return {
			...module,
			completed_lessons: mp?.completed_lessons ?? 0,
			progress_percent: mp?.progress_percent ?? 0,
			status: mp?.status ?? 'not_started',
			lessons: module.lessons.map((lesson) => ({
				...lesson,
				is_completed: lessonProgress.get(lesson.id)?.is_completed ?? false,
				completed_at: lessonProgress.get(lesson.id)?.completed_at ?? null,
			})),
		};
	});
};

const LearningPathDetailPage = () => {
	// 1. Sesuaikan dengan parameter :slug di React Router
	const { slug } = useParams();
	const { isAuthenticated, loading: authLoading } = useAuth();
	const navigate = useNavigate();
	const location = useLocation();
	const [searchParams, setSearchParams] = useSearchParams();

	// --- Data publik ---
	const [path, setPath] = useState(null);
	const [content, setContent] = useState({ modules: [], metrics: {} });

	// --- Data member (hanya jika login) ---
	const [member, setMember] = useState(EMPTY_MEMBER);

	// --- Status halaman ---
	const [isLoading, setIsLoading] = useState(true);
	const [errorMessage, setErrorMessage] = useState('');
	const [reloadKey, setReloadKey] = useState(0);

	// --- UI state ---
	const [expandedModules, setExpandedModules] = useState({});
	const [isBookmarked, setIsBookmarked] = useState(false);
	const [isEnrolled, setIsEnrolled] = useState(false);
	const [isEnrolling, setIsEnrolling] = useState(false);
	const [pendingOrder, setPendingOrder] = useState(null);
	const roadmapRef = useRef(null);

	useEffect(() => {
		if (!slug || authLoading) return;

		let isCancelled = false;

		const fetchData = async () => {
			setIsLoading(true);
			setErrorMessage('');

			try {
				// 2. Gunakan leading slash '/' & parameter slug
				const publicBase = `/lms/public/learning-paths/${slug}`;
				const memberBase = `/lms/member/learning-paths/${slug}`;

				const [pathRes, contentRes, memberPathRes, progressRes, achievementsRes] =
					await Promise.all([
						api.get(publicBase),
						api.get(`${publicBase}/content`),
						isAuthenticated ? api.get(memberBase).catch(() => null) : null,
						isAuthenticated ? api.get(`${memberBase}/progress`).catch(() => null) : null,
						isAuthenticated
							? api.get(`${memberBase}/achievements`).catch(() => null)
							: null,
					]);

				if (isCancelled) return;

				const contentData = contentRes.data?.data ?? { modules: [], metrics: {} };
				const progressData = progressRes?.data?.data ?? null;
				const memberPathData = memberPathRes?.data?.data ?? null;

				setPath(pathRes.data?.data);
				setContent(contentData);
				setIsEnrolled(Boolean(memberPathData?.enrollment));
				setIsBookmarked(Boolean(memberPathData?.is_bookmarked));
				setPendingOrder(memberPathData?.pending_order ?? null);
				setMember({
					progress: progressData,
					achievements: achievementsRes?.data?.data ?? EMPTY_MEMBER.achievements,
				});

				const merged = mergeModules(contentData.modules, progressData);
				const active = merged.find((m) => m.status === 'in_progress') ?? merged[0];
				setExpandedModules(active ? { [active.id]: true } : {});
			} catch (error) {
				if (isCancelled) return;

				console.error('Gagal mengambil data learning path:', error);
				setErrorMessage(
					error.response?.status === 404
						? 'Learning path tidak ditemukan.'
						: 'Gagal memuat learning path. Silakan coba lagi.',
				);
			} finally {
				if (!isCancelled) setIsLoading(false);
			}
		};

		fetchData();

		return () => {
			isCancelled = true;
		};
	}, [slug, isAuthenticated, authLoading, reloadKey]);

	// Sinkronisasi status order jika user kembali dari portal pembayaran (?order_id=LMS-...)
	useEffect(() => {
		const orderId = searchParams.get('order_id');
		if (!orderId || !isAuthenticated || authLoading) return;

		let cancelled = false;
		const verifyOrder = async () => {
			try {
				const { data } = await api.get(`/lms/member/orders/${encodeURIComponent(orderId)}/status`);
				if (cancelled) return;

				if (data?.enrolled || data?.status === 'paid') {
					setIsEnrolled(true);
					setPendingOrder(null);
					toast.success('Pembayaran berhasil! Anda kini terdaftar di learning path ini.');
				} else if (data?.status === 'pending') {
					toast('Pembayaran masih menunggu konfirmasi.');
				} else if (data?.status) {
					setPendingOrder(null);
					toast.error(`Status pembayaran: ${data.status}`);
				}
			} catch (err) {
				if (!cancelled) {
					console.error('Gagal memeriksa status pembayaran:', err);
				}
			} finally {
				if (!cancelled) {
					const next = new URLSearchParams(searchParams);
					next.delete('order_id');
					setSearchParams(next, { replace: true });
				}
			}
		};

		verifyOrder();
		return () => {
			cancelled = true;
		};
	}, [searchParams, setSearchParams, isAuthenticated, authLoading]);

	const modules = useMemo(
		() => mergeModules(content.modules, member.progress),
		[content.modules, member.progress],
	);

	const metrics = useMemo(
		() => ({
			moduleCount: content.metrics?.moduleCount ?? 0,
			lessonCount: content.metrics?.lessonCount ?? 0,
			completedModules: 0,
			completedLessons: 0,
			progressPercent: 0,
			...member.progress?.metrics,
		}),
		[content.metrics, member.progress],
	);

	// 3. Sisipkan moduleId ke setiap lesson agar bisa dipakai untuk navigasi
	const nextLesson = useMemo(() => {
		const lessons = modules.flatMap((m) => m.lessons.map((l) => ({ ...l, moduleId: m.id })));
		return lessons.find((l) => !l.is_completed) ?? lessons[0] ?? null;
	}, [modules]);

	const handleStart = async () => {
		if (!isAuthenticated) {
			navigate('/login', { state: { from: location } });
			return;
		}
		if (!isEnrolled && path?.id && !isEnrolling) {
			setIsEnrolling(true);
			try {
				const price = Number(path.price ?? 0);
				if (price > 0) {
					const { data } = await api.post(`/lms/member/learning-paths/${path.id}/checkout`);
					if (data?.enrolled) {
						setIsEnrolled(true);
						setPendingOrder(null);
						toast.success(data?.message || 'Berhasil mendaftar ke learning path!');
					} else if (data?.checkout_url) {
						window.location.href = data.checkout_url;
						return;
					} else {
						toast.error(data?.message || 'Gagal memulai pembayaran.');
					}
				} else {
					await api.post('/lms/member/enrollments', { learning_path_id: path.id });
					setIsEnrolled(true);
					toast.success('Berhasil mendaftar ke learning path!');
				}
			} catch (err) {
				console.error('Gagal melakukan enrollment/checkout:', err);
				toast.error(err?.response?.data?.message || 'Gagal memproses pendaftaran.');
			} finally {
				setIsEnrolling(false);
			}
			return;
		}
		if (nextLesson?.moduleId) {
			setExpandedModules((prev) => ({ ...prev, [nextLesson.moduleId]: true }));
		}
		roadmapRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
	};

	const handleToggleBookmark = async () => {
		if (!isAuthenticated) {
			navigate('/login', { state: { from: location } });
			return;
		}
		if (!path?.id) return;

		const wasBookmarked = isBookmarked;
		setIsBookmarked(!wasBookmarked);

		try {
			if (wasBookmarked) {
				await api.delete(`/lms/bookmarks/learning_path/${path.id}`);
			} else {
				await api.post('/lms/bookmarks', { type: 'learning_path', id: path.id });
			}
		} catch (err) {
			setIsBookmarked(wasBookmarked);
			console.error('Gagal memperbarui bookmark:', err);
			toast.error(err?.response?.data?.message || 'Gagal memperbarui bookmark.');
		}
	};

	const toggleModuleExpand = (moduleId) => {
		setExpandedModules((prev) => ({ ...prev, [moduleId]: !prev[moduleId] }));
	};

	if (isLoading || authLoading) {
		return (
			<div className="d-flex justify-content-center align-items-center" style={PAGE_STYLE}>
				<Spinner animation="border" role="status" variant="primary">
					<span className="visually-hidden">Loading...</span>
				</Spinner>
			</div>
		);
	}

	if (errorMessage || !path) {
		return (
			<Container className="py-5" style={{ minHeight: '100vh' }}>
				<Alert variant="danger">{errorMessage || 'Data tidak tersedia.'}</Alert>
				<Button variant="outline-primary" onClick={() => setReloadKey((k) => k + 1)}>
					Coba lagi
				</Button>
			</Container>
		);
	}

	return (
		<div style={{ ...PAGE_STYLE, paddingBottom: '5rem' }}>
			<LearningHeader
				path={path}
				metrics={metrics}
				isAuthenticated={isAuthenticated}
				isEnrolled={isEnrolled}
				isEnrolling={isEnrolling}
				hasPendingOrder={Boolean(pendingOrder?.checkout_url)}
				isBookmarked={isBookmarked}
				onToggleBookmark={handleToggleBookmark}
				onStart={handleStart}
			/>

			<Container className="mt-4">
				<Row className="g-4">
					<Col lg={8}>
						{/* Kirim slug sebagai pathId agar link di dalam LearningModule otomatis memakai slug */}
						<div ref={roadmapRef} id="roadmap-modul">
							<LearningModule
								modules={modules}
								pathId={slug}
								slug={slug}
								expandedModules={expandedModules}
								onToggleModule={toggleModuleExpand}
								isAuthenticated={isAuthenticated}
								isEnrolled={isEnrolled}
							/>
						</div>
					</Col>

					<Col lg={4}>
						{isAuthenticated && (
							<>
								<LearningCert
									pathId={slug}
									slug={slug}
									certificate={member.achievements.certificate}
									progressPercent={metrics.progressPercent}
									totalModules={metrics.moduleCount}
									completedModules={metrics.completedModules}
								/>
								{/* <LearningBadges badges={member.achievements.badges} /> */}
								<LearningAnalytics metrics={metrics} />
							</>
						)}
						<OrganizerCard instructor={path.instructor} />
					</Col>
				</Row>
			</Container>
		</div>
	);
};

export default LearningPathDetailPage;
